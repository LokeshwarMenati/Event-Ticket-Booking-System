import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, MapPin, QrCode, XCircle } from 'lucide-react';
import { ApiClientError, bookingsApi } from '../api/client';
import { TicketPassModal } from '../components/TicketPassModal';
import { useNotifications } from '../context/NotificationContext';
import { useToast } from '../context/ToastContext';
import { Booking } from '../types';
import { formatCurrency, formatDateTime, isEventPast } from '../utils/format';

export function MyBookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTicket, setSelectedTicket] = useState<Booking | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const { showToast } = useToast();
  const { refreshNotifications } = useNotifications();

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await bookingsApi.getMine();
      setBookings(res.bookings);
    } catch (err) {
      showToast(
        err instanceof ApiClientError
          ? err.message
          : 'Failed to load bookings.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleCancel = async (bookingId: string) => {
    setCancellingId(bookingId);
    try {
      await bookingsApi.cancel(bookingId);
      await refreshNotifications();
      showToast('Booking cancelled and seats restored.', 'success');
      await loadBookings();
    } catch (err) {
      showToast(
        err instanceof ApiClientError ? err.message : 'Cancellation failed.',
        'error'
      );
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      <div>
        <h1 className="font-display text-3xl font-bold text-white">
          My Bookings
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          View your booking history, open digital tickets, or cancel upcoming bookings.
        </p>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-32 rounded-2xl border border-slate-800 bg-slate-900/60 animate-pulse"
            />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 p-12 text-center space-y-3">
          <p className="font-display text-lg font-semibold text-white">
            No bookings yet
          </p>
          <p className="text-sm text-slate-400">
            Explore upcoming events to book your first tickets.
          </p>
          <Link
            to="/events"
            className="inline-block px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-semibold text-white"
          >
            Explore Events
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((b) => {
            const canCancel =
              b.status === 'CONFIRMED' && !isEventPast(b.event.dateTime);
            return (
              <div
                key={b.id}
                className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-xs px-2.5 py-0.5 rounded-md bg-slate-950 border border-slate-800 text-indigo-300">
                      {b.bookingReference}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                        b.status === 'CONFIRMED'
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                          : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                      }`}
                    >
                      {b.status}
                    </span>
                    {b.discountPercentSnapshot > 0 && (
                      <span className="text-xs text-emerald-400">
                        {b.discountPercentSnapshot}% discount applied
                      </span>
                    )}
                  </div>

                  <Link
                    to={`/events/${b.eventId}`}
                    className="block font-display text-lg font-bold text-white hover:text-indigo-300"
                  >
                    {b.event.name}
                  </Link>

                  <div className="flex flex-wrap gap-4 text-xs text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-indigo-400" />
                      {formatDateTime(b.event.dateTime)}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-indigo-400" />
                      {b.event.venue}
                    </span>
                    <span>
                      {b.tickets} ticket(s) · Total:{' '}
                      <strong className="text-white">
                        {formatCurrency(b.totalPrice)}
                      </strong>
                    </span>
                    {b.seatNumbers && b.seatNumbers.length > 0 && (
                      <span className="font-mono text-indigo-300">
                        Seats: {b.seatNumbers.join(', ')}
                      </span>
                    )}
                    {b.attendeeName && (
                      <span>
                        Attendee: <strong className="text-slate-200">{b.attendeeName}</strong>
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setSelectedTicket(b)}
                    className="px-4 py-2 rounded-xl border border-slate-700 hover:bg-slate-800 text-xs font-semibold text-white inline-flex items-center gap-1.5"
                  >
                    <QrCode className="w-4 h-4 text-indigo-400" /> View Ticket
                  </button>

                  {canCancel && (
                    <button
                      type="button"
                      disabled={cancellingId === b.id}
                      onClick={() => handleCancel(b.id)}
                      className="px-4 py-2 rounded-xl border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-60 text-xs font-semibold text-rose-300 inline-flex items-center gap-1.5"
                    >
                      <XCircle className="w-4 h-4" />
                      {cancellingId === b.id ? 'Cancelling...' : 'Cancel'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedTicket && (
        <TicketPassModal
          booking={selectedTicket}
          onClose={() => setSelectedTicket(null)}
        />
      )}
    </div>
  );
}
