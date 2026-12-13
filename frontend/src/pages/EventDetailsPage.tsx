import { useCallback, useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Bell,
  BellOff,
  Calendar,
  Heart,
  MapPin,
  Tag,
  Ticket,
} from 'lucide-react';
import { ApiClientError, eventsApi, wishlistApi } from '../api/client';
import { BookModal } from '../components/BookModal';
import { TicketPassModal } from '../components/TicketPassModal';
import { useToast } from '../context/ToastContext';
import { Booking, EventItem } from '../types';
import { formatCurrency, formatDateTime, isEventPast } from '../utils/format';

export function EventDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const [event, setEvent] = useState<EventItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [showBookModal, setShowBookModal] = useState(false);
  const [latestTicket, setLatestTicket] = useState<Booking | null>(null);
  const { showToast } = useToast();

  const loadEvent = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await eventsApi.getById(id);
      setEvent(res.event);
    } catch (err) {
      showToast(
        err instanceof ApiClientError ? err.message : 'Event not found.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [id, showToast]);

  useEffect(() => {
    loadEvent();
  }, [loadEvent]);

  const handleWishlist = async () => {
    if (!event) return;
    try {
      if (event.isWishlisted) {
        await wishlistApi.remove(event.id);
        setEvent({ ...event, isWishlisted: false });
        showToast('Removed from wishlist', 'info');
      } else {
        await wishlistApi.add(event.id);
        setEvent({ ...event, isWishlisted: true });
        showToast('Added to wishlist', 'success');
      }
    } catch (err) {
      showToast(
        err instanceof ApiClientError ? err.message : 'Failed to update wishlist.',
        'error'
      );
    }
  };

  const handleToggleAlert = async () => {
    if (!event) return;
    try {
      if (event.isSubscribed) {
        await eventsApi.unsubscribe(event.id);
        setEvent({ ...event, isSubscribed: false });
        showToast('Availability alert turned off.', 'info');
      } else {
        await eventsApi.subscribe(event.id);
        setEvent({ ...event, isSubscribed: true });
        showToast(
          'Alert active! You will be notified if seats open (first-come, first-served).',
          'success'
        );
      }
    } catch (err) {
      showToast(
        err instanceof ApiClientError ? err.message : 'Subscription failed.',
        'error'
      );
    }
  };

  if (loading) {
    return (
      <div className="py-16 text-center text-slate-400">Loading event...</div>
    );
  }

  if (!event) {
    return (
      <div className="py-16 text-center space-y-3">
        <p className="text-slate-300">Event could not be loaded.</p>
        <Link to="/events" className="text-indigo-400 hover:underline text-sm">
          Back to Explore Events
        </Link>
      </div>
    );
  }

  const comingSoon = event.totalSeats === 0 && event.availableSeats <= 0;
  const soldOut = !comingSoon && event.availableSeats <= 0;
  const unavailableForBooking = comingSoon || soldOut;
  const past = isEventPast(event.dateTime);

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      <Link
        to="/events"
        className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Events
      </Link>

      <div className="rounded-3xl border border-slate-800 bg-slate-900/75 overflow-hidden shadow-2xl">
        {event.imageUrl && (
          event.category === 'MOVIE' ? (
            <div className="relative h-80 sm:h-96 overflow-hidden bg-slate-950">
              <img
                src={event.imageUrl}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 w-full h-full object-cover blur-2xl opacity-45 scale-110"
              />
              <img
                src={event.imageUrl}
                alt={event.name}
                className="relative z-10 mx-auto h-full w-auto max-w-[85%] object-contain py-3 drop-shadow-2xl"
              />
            </div>
          ) : (
            <img
              src={event.imageUrl}
              alt={event.name}
              className="w-full h-64 sm:h-80 object-cover"
            />
          )
        )}

        <div className="p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="px-3 py-1 rounded-full text-xs font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  {event.category}
                </span>
                <span className="px-2.5 py-1 rounded-full text-xs font-mono bg-slate-950 text-slate-300 border border-slate-800">
                  {event.eventCode}
                </span>
              </div>
              <h1 className="font-display text-3xl font-bold text-white">
                {event.name}
              </h1>
            </div>

            <button
              type="button"
              onClick={handleWishlist}
              className="px-4 py-2 rounded-xl border border-slate-700 hover:border-rose-500/50 text-sm text-slate-200 inline-flex items-center gap-2 transition"
            >
              <Heart
                className={`w-4 h-4 ${
                  event.isWishlisted ? 'fill-rose-500 text-rose-500' : ''
                }`}
              />
              {event.isWishlisted ? 'Saved' : 'Save'}
            </button>
          </div>

          {event.description && (
            <p className="text-slate-300 leading-relaxed">{event.description}</p>
          )}

          <div className="grid sm:grid-cols-3 gap-4 rounded-2xl bg-slate-950/80 border border-slate-800 p-5">
            <div className="flex items-center gap-3">
              <Calendar className="w-5 h-5 text-indigo-400 shrink-0" />
              <div>
                <p className="text-xs text-slate-400">Date &amp; Time</p>
                <p className="text-sm font-medium text-white">
                  {formatDateTime(event.dateTime)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <MapPin className="w-5 h-5 text-indigo-400 shrink-0" />
              <div>
                <p className="text-xs text-slate-400">Venue</p>
                <p className="text-sm font-medium text-white">{event.venue}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Ticket className="w-5 h-5 text-indigo-400 shrink-0" />
              <div>
                <p className="text-xs text-slate-400">Price &amp; Seats</p>
                <p className="text-sm font-semibold text-white">
                  {formatCurrency(event.ticketPrice)} ·{' '}
                  {comingSoon
                    ? 'Tickets Not Released Yet'
                    : soldOut
                    ? 'Sold Out'
                    : `${event.availableSeats} left`}
                </p>
              </div>
            </div>
          </div>

          {event.activeOffers && event.activeOffers.length > 0 && (
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-2">
              <p className="text-sm font-semibold text-emerald-300 flex items-center gap-2">
                <Tag className="w-4 h-4" /> Eligible Offers Available
              </p>
              <div className="flex flex-wrap gap-2">
                {event.activeOffers.map((offer) => (
                  <span
                    key={offer.id}
                    className="px-3 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-200"
                  >
                    <strong>{offer.code}</strong> — {offer.discountPercent}% OFF ({offer.title})
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <button
              type="button"
              disabled={unavailableForBooking || past}
              onClick={() => setShowBookModal(true)}
              className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed font-semibold text-white inline-flex items-center gap-2 transition"
            >
              <Ticket className="w-4 h-4" />
              {comingSoon
                ? 'Tickets Releasing Soon'
                : soldOut
                ? 'Sold Out'
                : past
                ? 'Event Started'
                : 'Book Tickets'}
            </button>

            {unavailableForBooking && !past && (
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <button
                  type="button"
                  onClick={handleToggleAlert}
                  className={`px-5 py-3 rounded-xl border font-semibold text-sm inline-flex items-center gap-2 transition ${
                    event.isSubscribed
                      ? 'border-amber-500/50 bg-amber-500/10 text-amber-300'
                      : 'border-slate-700 hover:bg-slate-800 text-white'
                  }`}
                >
                  {event.isSubscribed ? (
                    <>
                      <BellOff className="w-4 h-4" /> Alert Active (Click to Turn Off)
                    </>
                  ) : (
                    <>
                      <Bell className="w-4 h-4" />{' '}
                      {comingSoon
                        ? 'Notify Me When Tickets Release'
                        : 'Notify Me When Seats Open'}
                    </>
                  )}
                </button>
                <span className="text-xs text-slate-400">
                  Alerts do not reserve tickets; seats remain first-come, first-served.
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {showBookModal && (
        <BookModal
          event={event}
          offers={event.activeOffers ?? []}
          onClose={() => setShowBookModal(false)}
          onSuccess={(booking) => {
            setShowBookModal(false);
            setLatestTicket(booking);
            loadEvent();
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
