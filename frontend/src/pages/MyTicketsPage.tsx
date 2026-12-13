import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { QRCodeSVG } from 'qrcode.react';
import { Calendar, Maximize2, MapPin, Ban } from 'lucide-react';
import { bookingsApi, ticketsApi } from '../api/client';
import { TicketPassModal } from '../components/TicketPassModal';
import { Booking } from '../types';
import { formatCurrency, formatDateTime } from '../utils/format';

export function MyTicketsPage() {
  const [selected, setSelected] = useState<Booking | null>(null);
  const [tab, setTab] = useState<'ACTIVE' | 'CANCELLED'>('ACTIVE');

  const { data: bookings = [], isLoading: loading } = useQuery({
    queryKey: ['bookings', 'me'],
    queryFn: async () => (await bookingsApi.getMine()).bookings,
  });

  const { data: issuedTickets = [] } = useQuery({
    queryKey: ['tickets', 'me'],
    queryFn: async () => (await ticketsApi.getMine()).tickets,
  });

  const ticketsByBooking = issuedTickets.reduce<
    Record<string, Array<{ id: string; ticketCode: string; seatLabel?: string | null; status: string }>>
  >((acc, t) => {
    const list = acc[t.bookingId] ?? [];
    list.push(t);
    acc[t.bookingId] = list;
    return acc;
  }, {});

  const activeTickets = bookings.filter((b) => b.status === 'CONFIRMED');
  const cancelledTickets = bookings.filter(
    (b) => b.status === 'CANCELLED' || b.status === 'REFUNDED' || b.status === 'PAYMENT_FAILED'
  );
  const visibleTickets = tab === 'ACTIVE' ? activeTickets : cancelledTickets;

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">
            My Digital Tickets
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Active passes tied to your verified PostgreSQL bookings. Cancelled or refunded tickets are hidden from Active Tickets.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-800 bg-slate-900/75 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setTab('ACTIVE')}
            className={`px-3.5 py-1.5 rounded-lg transition ${
              tab === 'ACTIVE'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Active ({activeTickets.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('CANCELLED')}
            className={`px-3.5 py-1.5 rounded-lg transition ${
              tab === 'CANCELLED'
                ? 'bg-rose-600/80 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Cancelled ({cancelledTickets.length})
          </button>
        </div>
      </div>

      {loading ? (
        <p className="text-slate-400 text-sm">Loading tickets...</p>
      ) : visibleTickets.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 p-12 text-center space-y-3">
          <p className="text-white font-semibold">
            {tab === 'ACTIVE'
              ? 'No active digital tickets'
              : 'No cancelled or refunded tickets'}
          </p>
          {tab === 'ACTIVE' && (
            <Link
              to="/events"
              className="inline-block px-5 py-2.5 rounded-xl bg-indigo-600 text-sm font-semibold text-white"
            >
              Browse Events
            </Link>
          )}
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleTickets.map((b) => {
            const isConfirmed = b.status === 'CONFIRMED';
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
                className={`rounded-2xl border bg-slate-900/75 overflow-hidden flex flex-col transition ${
                  isConfirmed
                    ? 'border-slate-800 hover:border-indigo-500/40'
                    : 'border-rose-500/20 opacity-75'
                }`}
              >
                <div
                  className={`px-5 py-4 flex items-center justify-between ${
                    isConfirmed
                      ? 'bg-gradient-to-r from-indigo-600/90 to-violet-600/90'
                      : 'bg-slate-800/90'
                  }`}
                >
                  <span className="font-mono text-xs font-bold text-white">
                    {b.bookingReference}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                      isConfirmed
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
                    {isConfirmed ? (
                      <div className="p-3 rounded-xl bg-white">
                        <QRCodeSVG value={payload} size={128} />
                      </div>
                    ) : (
                      <div className="w-32 h-32 rounded-xl border border-dashed border-rose-500/30 bg-rose-500/5 flex flex-col items-center justify-center gap-1 text-rose-300 text-xs font-semibold">
                        <Ban className="w-6 h-6" />
                        <span>Ticket Void</span>
                      </div>
                    )}
                  </div>

                  {ticketsByBooking[b.id] && ticketsByBooking[b.id].length > 0 && (
                    <div className="flex flex-wrap gap-1.5 justify-center">
                      {ticketsByBooking[b.id].map((tk) => (
                        <span
                          key={tk.id}
                          className="px-2 py-0.5 rounded-md bg-slate-950 border border-slate-800 font-mono text-[10px] text-indigo-300"
                        >
                          {tk.ticketCode}
                          {tk.seatLabel ? ` · ${tk.seatLabel}` : ''}
                        </span>
                      ))}
                    </div>
                  )}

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
                      {isConfirmed && (
                        <button
                          type="button"
                          onClick={() => setSelected(b)}
                          aria-label={`Open pass ${b.bookingReference}`}
                          className="p-1.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-indigo-300"
                        >
                          <Maximize2 className="w-3.5 h-3.5" />
                        </button>
                      )}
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
