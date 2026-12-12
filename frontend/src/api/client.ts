import {
  AdminStats,
  Booking,
  EventItem,
  NotificationItem,
  Offer,
  User,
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

async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = localStorage.getItem('eventora_token');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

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
    }
  ) =>
    apiFetch<{ booking: Booking }>(`/events/${id}/book`, {
      method: 'POST',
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
