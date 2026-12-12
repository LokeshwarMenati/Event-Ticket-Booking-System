import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiClientError, wishlistApi } from '../api/client';
import { BookModal } from '../components/BookModal';
import { EventCard } from '../components/EventCard';
import { TicketPassModal } from '../components/TicketPassModal';
import { useToast } from '../context/ToastContext';
import { Booking, EventItem, WishlistItem } from '../types';

export function WishlistPage() {
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [bookingEvent, setBookingEvent] = useState<EventItem | null>(null);
  const [latestTicket, setLatestTicket] = useState<Booking | null>(null);
  const { showToast } = useToast();

  const loadWishlist = useCallback(async () => {
    setLoading(true);
    try {
      const res = await wishlistApi.list();
      setItems(res.wishlist);
    } catch (err) {
      showToast(
        err instanceof ApiClientError ? err.message : 'Failed to load wishlist.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadWishlist();
  }, [loadWishlist]);

  const handleRemove = async (eventId: string) => {
    await wishlistApi.remove(eventId);
    setItems((prev) => prev.filter((i) => i.eventId !== eventId));
    showToast('Removed from wishlist', 'info');
  };

  return (
    <div className="space-y-6 pb-12">
      <div>
        <h1 className="font-display text-3xl font-bold text-white">Wishlist</h1>
        <p className="text-sm text-slate-400 mt-1">
          Events you saved for later.
        </p>
      </div>

      {loading ? (
        <p className="text-slate-400 text-sm">Loading saved events...</p>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 p-12 text-center space-y-3">
          <p className="text-white font-semibold">Your wishlist is empty</p>
          <Link
            to="/events"
            className="inline-block px-5 py-2.5 rounded-xl bg-indigo-600 text-sm font-semibold text-white"
          >
            Discover Events
          </Link>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((w) => (
            <EventCard
              key={w.id}
              event={w.event}
              isWishlisted
              onToggleWishlist={handleRemove}
              onBookClick={setBookingEvent}
            />
          ))}
        </div>
      )}

      {bookingEvent && (
        <BookModal
          event={bookingEvent}
          onClose={() => setBookingEvent(null)}
          onSuccess={(booking) => {
            setBookingEvent(null);
            setLatestTicket(booking);
            loadWishlist();
          }}
        />
      )}

      {latestTicket && (
        <TicketPassModal
          booking={latestTicket}
          justBooked
          onClose={() => setLatestTicket(null)}
        />
      )}
    </div>
  );
}
