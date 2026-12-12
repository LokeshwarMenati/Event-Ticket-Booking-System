import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  Calendar,
  CheckCircle2,
  Download,
  Mail,
  MapPin,
  Printer,
  X,
} from 'lucide-react';
import { ApiClientError, bookingsApi } from '../api/client';
import { useToast } from '../context/ToastContext';
import { Booking } from '../types';
import { formatCurrency, formatDateTime } from '../utils/format';

interface TicketPassModalProps {
  booking: Booking;
  justBooked?: boolean;
  onClose: () => void;
}

export function TicketPassModal({
  booking,
  justBooked = false,
  onClose,
}: TicketPassModalProps) {
  const qrContainerRef = useRef<HTMLDivElement>(null);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailStatus, setEmailStatus] = useState<{
    sent: boolean;
    previewUrl?: string;
    message: string;
  } | null>(null);
  const { showToast } = useToast();

  const qrPayload = JSON.stringify({
    ref: booking.bookingReference,
    bookingId: booking.id,
    eventId: booking.eventId,
    tickets: booking.tickets,
    seats: booking.seatNumbers ?? [],
    status: booking.status,
  });

  const handleDownloadQr = () => {
    const svg = qrContainerRef.current?.querySelector('svg');
    if (!svg) return;
    const serialized = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${booking.bookingReference}-ticket-qr.svg`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleSendEmail = async () => {
    setSendingEmail(true);
    try {
      const res = await bookingsApi.sendEmail(booking.id);
      setEmailStatus({
        sent: res.sent,
        previewUrl: res.previewUrl,
        message: res.message,
      });
      showToast(res.message, res.sent ? 'success' : 'info');
    } catch (err) {
      const msg =
        err instanceof ApiClientError ? err.message : 'Unable to send email.';
      setEmailStatus({ sent: false, message: msg });
      showToast(msg, 'error');
    } finally {
      setSendingEmail(false);
    }
  };

  return createPortal(
    <div className="ticket-print-root fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="ticket-print-card w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 overflow-hidden shadow-2xl my-6">
        {justBooked && (
          <div className="print:hidden bg-emerald-500/15 border-b border-emerald-500/30 px-5 py-3 flex items-center gap-2.5 text-emerald-300">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <div>
              <p className="text-sm font-bold text-white">
                Congratulations! Booking Confirmed
              </p>
              <p className="text-xs text-emerald-200">
                Your digital ticket pass is ready below.
              </p>
            </div>
          </div>
        )}

        <div className="bg-gradient-to-r from-indigo-600 to-violet-600 p-5 flex items-start justify-between">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-100">
              Eventora Digital Ticket Pass
            </span>
            <h2 className="font-display text-xl font-bold text-white mt-0.5">
              {booking.event.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="print:hidden p-1 rounded-lg text-white/80 hover:text-white hover:bg-white/10"
            aria-label="Close ticket modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="flex justify-center">
            <div ref={qrContainerRef} className="p-4 rounded-2xl bg-white shadow-inner">
              <QRCodeSVG value={qrPayload} size={168} level="M" />
            </div>
          </div>

          <div className="text-center space-y-1">
            <p className="text-xs text-slate-400">Booking Reference</p>
            <p className="font-mono text-lg font-bold tracking-wider text-indigo-300">
              {booking.bookingReference}
            </p>
            <span
              className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                booking.status === 'CONFIRMED'
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                  : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
              }`}
            >
              {booking.status}
            </span>
          </div>

          <div className="rounded-xl bg-slate-950/80 border border-slate-800 p-4 space-y-2 text-sm">
            {booking.attendeeName && (
              <div className="pb-2 border-b border-slate-800 text-xs text-slate-300 flex justify-between gap-2">
                <span className="font-semibold text-white">
                  {booking.attendeeName}
                </span>
                {booking.attendeeEmail && (
                  <span className="text-slate-400 truncate">
                    {booking.attendeeEmail}
                  </span>
                )}
              </div>
            )}
            <p className="flex items-center gap-2 text-slate-300">
              <Calendar className="w-4 h-4 text-indigo-400 shrink-0" />
              <span>{formatDateTime(booking.event.dateTime)}</span>
            </p>
            <p className="flex items-center gap-2 text-slate-300">
              <MapPin className="w-4 h-4 text-indigo-400 shrink-0" />
              <span>{booking.event.venue}</span>
            </p>
            <div className="flex justify-between pt-2 border-t border-slate-800 text-slate-300">
              <span>
                Tickets: {booking.tickets}
                {booking.seatNumbers && booking.seatNumbers.length > 0
                  ? ` (${booking.seatNumbers.join(', ')})`
                  : ''}
              </span>
              <span className="font-semibold text-white">
                Paid: {formatCurrency(booking.totalPrice)}
              </span>
            </div>
          </div>

          {emailStatus && (
            <div
              className={`print:hidden text-xs rounded-xl px-3 py-2 border space-y-1 ${
                emailStatus.sent
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                  : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
              }`}
            >
              <p>{emailStatus.message}</p>
              {emailStatus.previewUrl && (
                <a
                  href={emailStatus.previewUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block font-semibold underline text-indigo-300 hover:text-indigo-200"
                >
                  Open Sent Ticket Email Preview ↗
                </a>
              )}
            </div>
          )}

          <div className="print:hidden grid grid-cols-3 gap-2 pt-1">
            <button
              type="button"
              onClick={handleDownloadQr}
              className="px-2.5 py-2 rounded-xl border border-slate-700 hover:bg-slate-800 text-xs font-semibold text-white inline-flex items-center justify-center gap-1"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" /> QR SVG
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-2.5 py-2 rounded-xl border border-slate-700 hover:bg-slate-800 text-xs font-semibold text-white inline-flex items-center justify-center gap-1"
            >
              <Printer className="w-3.5 h-3.5 text-indigo-400" /> Print / PDF
            </button>
            <button
              type="button"
              disabled={sendingEmail}
              onClick={handleSendEmail}
              className="px-2.5 py-2 rounded-xl border border-slate-700 hover:bg-slate-800 disabled:opacity-60 text-xs font-semibold text-white inline-flex items-center justify-center gap-1"
            >
              <Mail className="w-3.5 h-3.5 text-violet-400" />
              {sendingEmail ? 'Sending...' : 'Email'}
            </button>
          </div>

          <p className="hidden print:block text-[11px] text-center text-slate-400 pt-1">
            Verified Eventora Digital Ticket Pass · {booking.bookingReference}
          </p>
        </div>
      </div>
    </div>,
    document.body
  );
}
