export type Role = 'USER' | 'ADMIN';

export type EventCategory =
  | 'MOVIE'
  | 'CONCERT'
  | 'CONFERENCE'
  | 'SPORTS'
  | 'THEATRE'
  | 'WORKSHOP'
  | 'FESTIVAL'
  | 'OTHER';

export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export type NotificationType =
  | 'BOOKING_CONFIRMED'
  | 'BOOKING_CANCELLED'
  | 'EVENT_UPDATED'
  | 'TICKET_AVAILABLE'
  | 'OFFER_PROMOTION';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt: string;
}

export interface Offer {
  id: string;
  code: string;
  title: string;
  description?: string | null;
  discountPercent: number;
  eventId?: string | null;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
  event?: {
    id: string;
    name: string;
    eventCode: string;
    dateTime?: string;
  } | null;
}

export interface EventItem {
  id: string;
  eventCode: string;
  name: string;
  description?: string | null;
  venue: string;
  category: EventCategory;
  dateTime: string;
  ticketPrice: string | number;
  availableSeats: number;
  totalSeats: number;
  imageUrl?: string | null;
  activeOffers?: Offer[];
  bookedSeats?: string[];
  isWishlisted?: boolean;
  isSubscribed?: boolean;
}

export interface Booking {
  id: string;
  bookingReference: string;
  userId: string;
  eventId: string;
  offerId?: string | null;
  tickets: number;
  seatNumbers?: string[];
  attendeeName?: string | null;
  attendeeEmail?: string | null;
  attendeePhone?: string | null;
  unitPriceSnapshot: string | number;
  discountPercentSnapshot: number;
  totalPrice: string | number;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt?: string | null;
  event: EventItem;
  offer?: Offer | null;
}

export interface NotificationItem {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  linkUrl?: string | null;
  isRead: boolean;
  eventId?: string | null;
  createdAt: string;
}

export interface WishlistItem {
  id: string;
  userId: string;
  eventId: string;
  createdAt: string;
  event: EventItem;
}

export interface CategoryStat {
  category: string;
  events: number;
  ticketsSold: number;
  revenue: number;
  capacity: number;
  bookedSeats: number;
}

export interface RecentAdminBooking {
  id: string;
  bookingReference: string;
  userName: string;
  eventName: string;
  eventCode: string;
  tickets: number;
  totalPrice: number;
  status: BookingStatus;
  bookedAt: string;
}

export interface AdminStats {
  totalEvents: number;
  upcomingEvents: number;
  confirmedBookings: number;
  cancelledBookings: number;
  ticketsSold: number;
  totalRevenue: number;
  activeOffers: number;
  categoryBreakdown?: CategoryStat[];
  recentBookings?: RecentAdminBooking[];
}
