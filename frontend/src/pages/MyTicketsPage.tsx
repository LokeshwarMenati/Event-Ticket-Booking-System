import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { Calendar, Maximize2, MapPin } from 'lucide-react';
import { bookingsApi } from '../api/client';
import { TicketPassModal } from '../components/TicketPassModal';
import { Booking } from '../types';
import { formatCurrency, formatDateTime } from '../utils/format';

export function MyTicketsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Booking | null>(null);

  useEffect(() => {
    bookingsApi
      .getMine()
      .then((res) => setBookings(res.bookings))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6 pb-12">
      <div>
        <h1 className="font-display text-3xl font-bold text-white">
          My Digital Tickets
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Each pass is tied to your verified PostgreSQL booking reference. Click any ticket to download or print.
        </p>
      </div>

      {loading ? (
        <p className="text-slate-400 text-sm">Loading tickets...</p>
      ) : bookings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 p-12 text-center space-y-3">
          <p className="text-white font-semibold">No digital tickets yet</p>
          <Link
            to="/events"
            className="inline-block px-5 py-2.5 rounded-xl bg-indigo-600 text-sm font-semibold text-white"
          >
            Browse Events
          </Link>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {bookings.map((b) => {
            const payload = JSON.stringify({
              ref: b.bookingReference,
              bookingId: b.id,
              eventId: b.eventId,
              tickets: b.tickets,
              seats: b.seatNumbers ?? [],
              status: b.status,
            });
            return (
              <div
                key={b.id}
                className="rounded-2xl border border-slate-800 bg-slate-900/75 overflow-hidden flex flex-col hover:border-indigo-500/40 transition"
              >
                <div className="bg-gradient-to-r from-indigo-600/90 to-violet-600/90 px-5 py-4 flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-white">
                    {b.bookingReference}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                      b.status === 'CONFIRMED'
                        ? 'bg-emerald-950/70 text-emerald-300'
                        : 'bg-rose-950/70 text-rose-300'
                    }`}
                  >
                    {b.status}
                  </span>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <h2 className="font-display text-lg font-bold text-white">
                      {b.event.name}
                    </h2>
                    {b.attendeeName && (
                      <p className="text-xs text-slate-300 font-medium">
                        Attendee: {b.attendeeName}
                      </p>
                    )}
                    <p className="text-xs text-slate-400 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-indigo-400" />
                      {formatDateTime(b.event.dateTime)}
                    </p>
                    <p className="text-xs text-slate-400 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-indigo-400" />
                      {b.event.venue}
                    </p>
                  </div>

                  <div className="flex justify-center py-2">
                    <div className="p-3 rounded-xl bg-white">
                      <QRCodeSVG value={payload} size={128} />
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-300 gap-2">
                    <span>
                      {b.tickets} Ticket(s)
                      {b.seatNumbers && b.seatNumbers.length > 0
                        ? ` · ${b.seatNumbers.join(', ')}`
                        : ''}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-white">
                        {formatCurrency(b.totalPrice)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelected(b)}
                        aria-label={`Open pass ${b.bookingReference}`}
                        className="p-1.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-indigo-300"
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selected && (
        <TicketPassModal booking={selected} onClose={() => setSelected(null)} />
      )}
    </div>
  );
}
