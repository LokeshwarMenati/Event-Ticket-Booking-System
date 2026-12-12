import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  RotateCcw,
  Sparkles,
  Tag,
  Ticket,
  X,
} from 'lucide-react';
import { eventsApi, ApiClientError } from '../api/client';
import { Booking, EventItem, Offer } from '../types';
import { formatCurrency } from '../utils/format';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useNotifications } from '../context/NotificationContext';

interface BookModalProps {
  event: EventItem;
  offers?: Offer[];
  onClose: () => void;
  onSuccess: (booking: Booking) => void;
}

const ROW_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K'];
const COLS = [1, 2, 3, 4, 5, 6, 7, 8];

export function BookModal({
  event,
  offers = [],
  onClose,
  onSuccess,
}: BookModalProps) {
  const { user } = useAuth();
  const [step, setStep] = useState<1 | 2>(1);
  const [selectedSeats, setSelectedSeats] = useState<string[]>([]);
  const [bookedSeats, setBookedSeats] = useState<Set<string>>(
    new Set(event.bookedSeats ?? [])
  );
  const [tickets, setTickets] = useState(1);
  const [attendeeName, setAttendeeName] = useState(user?.name ?? '');
  const [attendeeEmail, setAttendeeEmail] = useState(user?.email ?? '');
  const [attendeePhone, setAttendeePhone] = useState('');
  const [selectedOfferId, setSelectedOfferId] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { showToast } = useToast();
  const { refreshNotifications } = useNotifications();

  // Dynamically size seat map rows to venue capacity (between 32 and 80 seats)
  const rowCount = useMemo(() => {
    const cap = Math.min(80, Math.max(32, event.totalSeats || 32));
    return Math.min(ROW_LETTERS.length, Math.ceil(cap / COLS.length));
  }, [event.totalSeats]);

  const activeRows = useMemo(() => ROW_LETTERS.slice(0, rowCount), [rowCount]);
  const allGridSeats = useMemo(
    () => activeRows.flatMap((r) => COLS.map((c) => `${r}${c}`)),
    [activeRows]
  );

  useEffect(() => {
    eventsApi
      .getById(event.id)
      .then((res) => {
        if (res.event.bookedSeats) {
          setBookedSeats(new Set(res.event.bookedSeats));
        }
      })
      .catch(() => {
        // Keep passed bookedSeats
      });
  }, [event.id]);

  const openGridSeats = useMemo(
    () => allGridSeats.filter((s) => !bookedSeats.has(s)),
    [allGridSeats, bookedSeats]
  );

  useEffect(() => {
    if (selectedSeats.length === 0 && openGridSeats.length > 0) {
      setSelectedSeats([openGridSeats[0]]);
      setTickets(1);
    }
  }, [openGridSeats, selectedSeats.length]);

  const toggleSeat = (seatId: string) => {
    if (bookedSeats.has(seatId)) return;
    setSelectedSeats((prev) => {
      if (prev.includes(seatId)) {
        const next = prev.filter((s) => s !== seatId);
        setTickets(Math.max(1, next.length));
        return next;
      }
      if (prev.length >= event.availableSeats) {
        showToast(`Only ${event.availableSeats} seat(s) available.`, 'error');
        return prev;
      }
      const next = [...prev, seatId];
      setTickets(next.length);
      return next;
    });
  };

  const handleAutoPick = () => {
    const count = Math.min(tickets, openGridSeats.length);
    if (count > 0) {
      setSelectedSeats(openGridSeats.slice(0, count));
    }
  };

  const handleClearSeats = () => {
    setSelectedSeats([]);
  };

  const handleTicketCountChange = (val: number) => {
    const count = Math.min(event.availableSeats, Math.max(1, val));
    setTickets(count);
    if (count <= openGridSeats.length) {
      setSelectedSeats(openGridSeats.slice(0, count));
    } else {
      setSelectedSeats([]);
    }
  };

  const tierLabel = (row: string) => {
    if (row === 'A' || row === 'B') return 'Front';
    if (row === 'C' || row === 'D' || row === 'E') return 'Std';
    return 'Upper';
  };

  const unitPrice = Number(event.ticketPrice);
  const selectedOffer = offers.find((o) => o.id === selectedOfferId);
  const discount = selectedOffer ? selectedOffer.discountPercent : 0;
  const total = unitPrice * tickets * ((100 - discount) / 100);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 1) {
      if (selectedSeats.length > 0 && selectedSeats.length !== tickets) {
        setError(`Please select ${tickets} seat(s) or click Auto-Pick / Clear.`);
        return;
      }
      setError(null);
      setStep(2);
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const res = await eventsApi.book(event.id, {
        tickets,
        ...(selectedSeats.length === tickets ? { seatNumbers: selectedSeats } : {}),
        attendeeName: attendeeName.trim() || undefined,
        attendeeEmail: attendeeEmail.trim() || undefined,
        attendeePhone: attendeePhone.trim() || undefined,
        ...(selectedOfferId ? { offerId: selectedOfferId } : {}),
      });
      await refreshNotifications();
      showToast(
        `Booked ${tickets} ticket(s)! Ref: ${res.booking.bookingReference}`,
        'success'
      );
      onSuccess(res.booking);
    } catch (err) {
      const msg =
        err instanceof ApiClientError
          ? err.message
          : 'Unable to complete booking.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-xl rounded-3xl border border-slate-800 bg-slate-900 p-6 shadow-2xl space-y-4 my-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-indigo-400">
              <span>Step {step} of 2</span>
              <span>·</span>
              <span>
                {step === 1 ? 'Pick Your Seats & Attendee' : 'Offers & Checkout'}
              </span>
            </div>
            <h2 className="font-display text-xl font-bold text-white mt-0.5">
              {event.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            aria-label="Close booking modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {step === 1 ? (
            <>
              <div className="rounded-2xl border border-slate-800 bg-slate-950/85 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  <span>
                    Seat Map ({allGridSeats.length} shown · {event.availableSeats} total left)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleAutoPick}
                      className="px-2.5 py-1 rounded-lg bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 hover:bg-indigo-500/25 inline-flex items-center gap-1"
                    >
                      <Sparkles className="w-3 h-3" /> Auto-Pick
                    </button>
                    <button
                      type="button"
                      onClick={handleClearSeats}
                      className="px-2.5 py-1 rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800 inline-flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" /> Clear
                    </button>
                  </div>
                </div>

                <div className="text-center py-1 rounded-lg bg-slate-900 border border-slate-800 text-[10px] font-semibold tracking-widest uppercase text-slate-400">
                  Stage / Screen / Arena Front
                </div>

                <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                  {activeRows.map((row) => (
                    <div key={row} className="flex items-center gap-2">
                      <span className="w-11 text-[10px] font-semibold text-slate-500 shrink-0">
                        {row} · {tierLabel(row)}
                      </span>
                      <div className="flex-1 grid grid-cols-8 gap-1.5">
                        {COLS.map((col) => {
                          const seatId = `${row}${col}`;
                          const isTaken = bookedSeats.has(seatId);
                          const isPicked = selectedSeats.includes(seatId);
                          return (
                            <button
                              key={seatId}
                              type="button"
                              disabled={isTaken}
                              onClick={() => toggleSeat(seatId)}
                              className={`h-7 rounded-lg border text-[11px] font-mono font-semibold transition ${
                                isTaken
                                  ? 'bg-slate-800/70 border-slate-700/40 text-slate-600 cursor-not-allowed line-through'
                                  : isPicked
                                  ? 'bg-indigo-600 border-indigo-400 text-white shadow-sm shadow-indigo-500/40'
                                  : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/20'
                              }`}
                            >
                              {seatId}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 pt-1">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded bg-indigo-600 inline-block" /> Selected
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded bg-emerald-500/30 inline-block" /> Open
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded bg-slate-800 inline-block" /> Booked
                    </span>
                  </div>
                  {selectedSeats.length > 0 && (
                    <span className="text-indigo-300 font-mono">
                      {selectedSeats.join(', ')}
                    </span>
                  )}
                </div>
              </div>

              <div>
                <label
                  htmlFor="ticket-qty"
                  className="block text-xs font-medium text-slate-300 mb-1"
                >
                  Number of Tickets (Max {event.availableSeats})
                </label>
                <input
                  id="ticket-qty"
                  type="number"
                  min={1}
                  max={event.availableSeats}
                  step={1}
                  value={tickets}
                  onChange={(e) => handleTicketCountChange(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="attendee-name"
                  className="block text-xs font-medium text-slate-300 mb-1"
                >
                  Attendee Full Name
                </label>
                <input
                  id="attendee-name"
                  type="text"
                  minLength={2}
                  value={attendeeName}
                  onChange={(e) => setAttendeeName(e.target.value)}
                  placeholder="Full name on ticket"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="attendee-email"
                    className="block text-xs font-medium text-slate-300 mb-1"
                  >
                    Attendee Email
                  </label>
                  <input
                    id="attendee-email"
                    type="email"
                    value={attendeeEmail}
                    onChange={(e) => setAttendeeEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label
                    htmlFor="attendee-phone"
                    className="block text-xs font-medium text-slate-300 mb-1"
                  >
                    Phone (Optional)
                  </label>
                  <input
                    id="attendee-phone"
                    type="tel"
                    value={attendeePhone}
                    onChange={(e) => setAttendeePhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="rounded-2xl border border-slate-800 bg-slate-950/80 p-4 text-xs text-slate-300 space-y-1">
                <p className="flex items-center gap-1.5 text-emerald-400 font-semibold">
                  <CheckCircle2 className="w-4 h-4" /> Attendee &amp; Seats Ready
                </p>
                <p>
                  <strong>{attendeeName}</strong> ({attendeeEmail}) · {tickets} ticket(s)
                </p>
                {selectedSeats.length > 0 && (
                  <p className="font-mono text-indigo-300">
                    Selected Seats: {selectedSeats.join(', ')}
                  </p>
                )}
              </div>

              {offers.length > 0 && (
                <div>
                  <label
                    htmlFor="offer-select"
                    className="block text-xs font-medium text-slate-300 mb-1"
                  >
                    Apply Eligible Offer (Optional)
                  </label>
                  <div className="relative">
                    <Tag className="w-4 h-4 text-emerald-400 absolute left-3.5 top-2.5" />
                    <select
                      id="offer-select"
                      value={selectedOfferId}
                      onChange={(e) => setSelectedOfferId(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 pl-10 pr-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                    >
                      <option value="">No offer applied</option>
                      {offers.map((offer) => (
                        <option key={offer.id} value={offer.id}>
                          {offer.code} — {offer.discountPercent}% OFF ({offer.title})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div className="rounded-2xl bg-slate-950/90 border border-slate-800 p-4 space-y-1.5 text-sm">
                <div className="flex justify-between text-slate-400">
                  <span>
                    {formatCurrency(unitPrice)} × {tickets}
                  </span>
                  <span>{formatCurrency(unitPrice * tickets)}</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-emerald-400">
                    <span>Offer Discount ({discount}%)</span>
                    <span>-{formatCurrency(unitPrice * tickets - total)}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-white pt-2 border-t border-slate-800 text-base">
                  <span>Total Charge</span>
                  <span>{formatCurrency(total)}</span>
                </div>
              </div>
            </>
          )}

          {error && (
            <p className="text-sm text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3.5 py-2">
              {error}
            </p>
          )}

          <div className="flex gap-3 pt-1">
            {step === 1 ? (
              <>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-2.5 rounded-xl border border-slate-700 text-sm font-medium text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-sm font-semibold text-white inline-flex items-center justify-center gap-2"
                >
                  Review &amp; Offers <ArrowRight className="w-4 h-4" />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-4 py-2.5 rounded-xl border border-slate-700 text-sm font-medium text-slate-300 hover:bg-slate-800 inline-flex items-center gap-1.5"
                >
                  <ArrowLeft className="w-4 h-4" /> Back
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60 text-sm font-semibold text-white inline-flex items-center justify-center gap-2"
                >
                  <Ticket className="w-4 h-4" />
                  {submitting ? 'Confirming...' : 'Confirm Booking'}
                </button>
              </>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
