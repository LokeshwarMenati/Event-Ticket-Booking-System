import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Calendar, Heart, MapPin, Ticket } from 'lucide-react';
import { EventItem } from '../types';
import { formatCurrency, formatDateTime, isEventPast } from '../utils/format';

interface EventCardProps {
  event: EventItem;
  isWishlisted?: boolean;
  onToggleWishlist?: (eventId: string) => void;
  onBookClick?: (event: EventItem) => void;
}

const FALLBACK_IMAGE = '/banners/midnight-symphony.jpg';

const CATEGORY_COLORS: Record<string, string> = {
  MOVIE: 'bg-rose-500/90',
  CONCERT: 'bg-fuchsia-500/85',
  CONFERENCE: 'bg-sky-500/85',
  SPORTS: 'bg-emerald-500/85',
  THEATRE: 'bg-amber-500/85',
  WORKSHOP: 'bg-cyan-500/85',
  FESTIVAL: 'bg-violet-500/85',
  OTHER: 'bg-indigo-500/85',
};

export function EventCard({
  event,
  isWishlisted = false,
  onToggleWishlist,
  onBookClick,
}: EventCardProps) {
  const comingSoon = event.totalSeats === 0 && event.availableSeats <= 0;
  const soldOut = !comingSoon && event.availableSeats <= 0;
  const past = isEventPast(event.dateTime);
  const disabled = comingSoon || soldOut || past;
  const total = Math.max(event.totalSeats || 1, event.availableSeats, 1);
  const remainingPct = comingSoon
    ? 0
    : Math.min(100, Math.round((event.availableSeats / total) * 100));

  return (
    <motion.article
      whileHover={{ y: -5 }}
      transition={{ duration: 0.2 }}
      className="group rounded-3xl border border-slate-800/90 bg-slate-900/75 backdrop-blur-sm overflow-hidden flex flex-col shadow-xl hover:border-indigo-500/50 hover:shadow-indigo-500/10 transition-all"
    >
      <div
        className={`relative overflow-hidden bg-slate-950 ${
          event.category === 'MOVIE' ? 'h-60' : 'h-48 bg-slate-800'
        }`}
      >
        {event.category === 'MOVIE' ? (
          <>
            <img
              src={event.imageUrl || FALLBACK_IMAGE}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover blur-xl opacity-45 scale-110"
            />
            <img
              src={event.imageUrl || FALLBACK_IMAGE}
              alt={event.name}
              className="relative z-10 mx-auto h-full w-auto max-w-[78%] object-contain drop-shadow-2xl group-hover:scale-105 transition-transform duration-500"
            />
          </>
        ) : (
          <img
            src={event.imageUrl || FALLBACK_IMAGE}
            alt={event.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        )}
        <div className="absolute inset-0 z-10 bg-gradient-to-t from-slate-950 via-slate-950/25 to-transparent pointer-events-none" />
        <div className="absolute top-3.5 left-3.5 z-20 flex items-center gap-2">
          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold tracking-wide text-white backdrop-blur-md ${
              CATEGORY_COLORS[event.category] || 'bg-indigo-500/85'
            }`}
          >
            {event.category}
          </span>
          <span className="px-2.5 py-1 rounded-full text-[11px] font-mono bg-slate-950/80 text-slate-300 border border-slate-700/70">
            {event.eventCode}
          </span>
        </div>
        {onToggleWishlist && (
          <button
            type="button"
            onClick={() => onToggleWishlist(event.id)}
            aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
            className="absolute top-3.5 right-3.5 z-20 p-2 rounded-full bg-slate-950/75 border border-slate-700/70 text-slate-200 hover:text-rose-400 transition"
          >
            <Heart
              className={`w-4 h-4 ${isWishlisted ? 'fill-rose-500 text-rose-500' : ''}`}
            />
          </button>
        )}
        <div className="absolute bottom-3 left-4 right-4 z-20 flex items-end justify-between">
          <span className="text-lg font-display font-bold text-white drop-shadow">
            {formatCurrency(event.ticketPrice)}
          </span>
          <span
            className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold backdrop-blur-md ${
              comingSoon
                ? 'bg-amber-500/20 text-amber-200 border border-amber-500/40'
                : soldOut
                ? 'bg-rose-500/25 text-rose-200 border border-rose-500/40'
                : past
                ? 'bg-slate-800/90 text-slate-300 border border-slate-700'
                : 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/35'
            }`}
          >
            {comingSoon
              ? 'Coming Soon'
              : soldOut
              ? 'Sold Out'
              : past
              ? 'Started'
              : `${event.availableSeats} seats left`}
          </span>
        </div>
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-2.5">
          <Link
            to={`/events/${event.id}`}
            className="block font-display text-lg font-bold text-white group-hover:text-indigo-300 transition line-clamp-1"
          >
            {event.name}
          </Link>

          <div className="space-y-1.5 text-xs text-slate-400">
            <p className="flex items-center gap-2">
              <Calendar className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
              <span>{formatDateTime(event.dateTime)}</span>
            </p>
            <p className="flex items-center gap-2">
              <MapPin className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
              <span className="truncate">{event.venue}</span>
            </p>
          </div>

          <div className="pt-1">
            <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  soldOut
                    ? 'bg-rose-500'
                    : remainingPct < 25
                    ? 'bg-amber-400'
                    : 'bg-indigo-500'
                }`}
                style={{ width: `${remainingPct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2.5">
          <Link
            to={`/events/${event.id}`}
            className="flex-1 text-center px-3 py-2 rounded-xl border border-slate-700/80 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition"
          >
            View Details
          </Link>
          {onBookClick && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => onBookClick(event)}
              className="flex-1 px-3.5 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 transition"
            >
              <Ticket className="w-3.5 h-3.5" />
              {comingSoon
                ? 'Bookings Soon'
                : soldOut
                ? 'Sold Out'
                : past
                ? 'Started'
                : 'Book'}
            </button>
          )}
        </div>
      </div>
    </motion.article>
  );
}
