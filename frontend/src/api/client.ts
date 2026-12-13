import {
  AdminStats,
  Booking,
  EventItem,
  NotificationItem,
  Offer,
  SeatHold,
  User,
  Venue,
  WishlistItem,
} from '../types';

const API_BASE =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

export class ApiClientError extends Error {
  public readonly code: string;
  public readonly status: number;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function getCookieValue(name: string): string | undefined {
  if (typeof document === 'undefined' || !document.cookie) return undefined;
  const match = document.cookie
    .split('; ')
    .find((row) => row.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.split('=').slice(1).join('=')) : undefined;
}

let inFlightRefresh: Promise<string | null> | null = null;

async function trySilentRefresh(): Promise<string | null> {
  if (inFlightRefresh) return inFlightRefresh;
  inFlightRefresh = (async () => {
    try {
      const csrf = getCookieValue('eventora_csrf');
      const headers: Record<string, string> = {};
      if (csrf) headers['x-csrf-token'] = csrf;

      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers,
      });
      if (!res.ok) {
        localStorage.removeItem('eventora_token');
        return null;
      }
      const data = await res.json().catch(() => ({}));
      if (data?.token) {
        localStorage.setItem('eventora_token', data.token);
        return data.token as string;
      }
      return null;
    } catch {
      return null;
    } finally {
      inFlightRefresh = null;
    }
  })();
  return inFlightRefresh;
}

const SKIP_REFRESH_PATHS = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout'];

async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  hasRetried = false
): Promise<T> {
  const token = localStorage.getItem('eventora_token');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const method = (options.method || 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') {
    const csrf = getCookieValue('eventora_csrf');
    if (csrf) {
      headers['x-csrf-token'] = csrf;
    }
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: 'include',
    headers,
  });

  if (
    res.status === 401 &&
    !hasRetried &&
    !SKIP_REFRESH_PATHS.some((p) => path.startsWith(p))
  ) {
    const newToken = await trySilentRefresh();
    if (newToken) {
      return apiFetch<T>(path, options, true);
    }
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const code = data?.error?.code || 'REQUEST_FAILED';
    const message = data?.error?.message || `Request failed (${res.status})`;
    throw new ApiClientError(res.status, code, message);
  }

  return data as T;
}

export const authApi = {
  register: (body: { name: string; email: string; password: string }) =>
    apiFetch<{ user: User; token: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  login: (body: { email: string; password: string }) =>
    apiFetch<{ user: User; token: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  refresh: () =>
    apiFetch<{ token: string }>('/auth/refresh', {
      method: 'POST',
    }),
  logout: () =>
    apiFetch<{ message: string }>('/auth/logout', {
      method: 'POST',
    }),
  forgotPassword: (body: { email: string }) =>
    apiFetch<{ message: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  resetPassword: (body: { token: string; newPassword: string }) =>
    apiFetch<{ message: string }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  requestEmailVerification: () =>
    apiFetch<{ message: string }>('/auth/verify-email/request', {
      method: 'POST',
    }),
  verifyEmail: (body: { token: string }) =>
    apiFetch<{ message: string }>('/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  me: () => apiFetch<{ user: User }>('/auth/me'),
  updateMe: (body: { name: string }) =>
    apiFetch<{ user: User }>('/auth/me', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
};

export interface EventSearchParams {
  name?: string;
  venue?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
  minPrice?: string;
  maxPrice?: string;
  availableOnly?: string;
  sortBy?: string;
}

export const eventsApi = {
  listUpcoming: () => apiFetch<{ events: EventItem[] }>('/events'),
  listAllAdmin: () => apiFetch<{ events: EventItem[] }>('/events/admin/all'),
  search: (params: EventSearchParams) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') qs.set(k, v);
    });
    return apiFetch<{ events: EventItem[] }>(`/events/search?${qs.toString()}`);
  },
  getById: (id: string) => apiFetch<{ event: EventItem }>(`/events/${id}`),
  create: (body: Record<string, unknown>) =>
    apiFetch<{ event: EventItem }>('/events', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  update: (id: string, body: Record<string, unknown>) =>
    apiFetch<{ event: EventItem }>(`/events/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  remove: (id: string) =>
    apiFetch<{ message: string }>(`/events/${id}`, { method: 'DELETE' }),
  book: (
    id: string,
    body: {
      tickets: number;
      seatNumbers?: string[];
      offerId?: string;
      attendeeName?: string;
      attendeeEmail?: string;
      attendeePhone?: string;
    },
    idempotencyKey?: string
  ) =>
    apiFetch<{ booking: Booking }>(`/events/${id}/book`, {
      method: 'POST',
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
      body: JSON.stringify(body),
    }),
  addSeats: (id: string, seats: number) =>
    apiFetch<{ event: EventItem }>(`/events/${id}/add-seats`, {
      method: 'POST',
      body: JSON.stringify({ seats }),
    }),
  subscribe: (id: string) =>
    apiFetch<{ subscription: unknown }>(`/events/${id}/subscribe`, {
      method: 'POST',
    }),
  unsubscribe: (id: string) =>
    apiFetch<{ message: string }>(`/events/${id}/subscribe`, {
      method: 'DELETE',
    }),
};

export const bookingsApi = {
  getMine: () => apiFetch<{ bookings: Booking[] }>('/bookings/me'),
  cancel: (id: string) =>
    apiFetch<{ booking: Booking }>(`/bookings/${id}/cancel`, {
      method: 'POST',
    }),
  sendEmail: (id: string) =>
    apiFetch<{
      sent: boolean;
      configured: boolean;
      recipient: string;
      previewUrl?: string;
      message: string;
    }>(`/bookings/${id}/email`, {
      method: 'POST',
    }),
};

export const offersApi = {
  listActive: () => apiFetch<{ offers: Offer[] }>('/offers'),
  listAllAdmin: () => apiFetch<{ offers: Offer[] }>('/admin/offers'),
  create: (body: Record<string, unknown>) =>
    apiFetch<{ offer: Offer }>('/admin/offers', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  toggle: (id: string) =>
    apiFetch<{ offer: Offer }>(`/admin/offers/${id}/toggle`, {
      method: 'PATCH',
    }),
};

export const wishlistApi = {
  list: () => apiFetch<{ wishlist: WishlistItem[] }>('/wishlist'),
  add: (eventId: string) =>
    apiFetch<{ item: WishlistItem }>(`/wishlist/${eventId}`, {
      method: 'POST',
    }),
  remove: (eventId: string) =>
    apiFetch<{ message: string }>(`/wishlist/${eventId}`, {
      method: 'DELETE',
    }),
};

export const notificationsApi = {
  list: () =>
    apiFetch<{ notifications: NotificationItem[] }>('/notifications'),
  unreadCount: () =>
    apiFetch<{ unreadCount: number }>('/notifications/unread-count'),
  markRead: (id: string) =>
    apiFetch<{ notification: NotificationItem }>(`/notifications/${id}/read`, {
      method: 'PATCH',
    }),
  markAllRead: () =>
    apiFetch<{ message: string }>('/notifications/read-all', {
      method: 'PATCH',
    }),
};

export const adminApi = {
  getStats: () => apiFetch<{ stats: AdminStats }>('/admin/stats'),
};

export const holdsApi = {
  createForEvent: (
    eventId: string,
    body: { seatLabels?: string[]; tickets?: number }
  ) =>
    apiFetch<{ hold: SeatHold }>(`/events/${eventId}/holds`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  release: (holdId: string) =>
    apiFetch<{ hold: SeatHold }>(`/holds/${holdId}`, {
      method: 'DELETE',
    }),
  confirm: (
    holdId: string,
    body: {
      offerId?: string;
      attendeeName?: string;
      attendeeEmail?: string;
      attendeePhone?: string;
    },
    idempotencyKey?: string
  ) =>
    apiFetch<{ booking: Booking }>(`/holds/${holdId}/confirm`, {
      method: 'POST',
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
      body: JSON.stringify(body),
    }),
  listMine: () => apiFetch<{ holds: SeatHold[] }>('/holds/me'),
};

export const ticketsApi = {
  getMine: () =>
    apiFetch<{
      tickets: Array<{
        id: string;
        bookingId: string;
        ticketCode: string;
        seatLabel?: string | null;
        status: string;
        qrPayload: string;
        issuedAt: string;
        event: EventItem;
        booking: { id: string; bookingReference: string; status: string };
      }>;
    }>('/tickets/me'),
};

export const venuesApi = {
  list: () => apiFetch<{ venues: Venue[] }>('/venues'),
  create: (body: {
    name: string;
    city: string;
    address?: string;
    totalCapacity: number;
  }) =>
    apiFetch<{ venue: Venue }>('/venues', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
};

export const paymentsApi = {
  createOrder: (body: {
    holdId: string;
    offerId?: string;
    attendeeName?: string;
    attendeeEmail?: string;
    attendeePhone?: string;
  }) =>
    apiFetch<{
      booking: Booking;
      payment: { id: string; providerOrderId: string; amount: string | number; status: string };
      gateway: {
        provider: string;
        orderId: string;
        amountInMinorUnits: number;
        currency: string;
        sandboxMode: boolean;
      };
    }>('/payments/orders', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  sandboxSign: (body: { providerOrderId: string; providerPaymentId: string }) =>
    apiFetch<{ signature: string }>('/payments/sandbox-sign', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  verify: (body: {
    bookingId: string;
    providerOrderId: string;
    providerPaymentId: string;
    signature: string;
  }) =>
    apiFetch<{ booking: Booking; payment: unknown; alreadyConfirmed?: boolean }>(
      '/payments/verify',
      {
        method: 'POST',
        body: JSON.stringify(body),
      }
    ),
  getStatus: (orderId: string) =>
    apiFetch<{
      payment: { status: string; providerOrderId: string };
      booking: Booking;
    }>(`/payments/${orderId}/status`),
};
