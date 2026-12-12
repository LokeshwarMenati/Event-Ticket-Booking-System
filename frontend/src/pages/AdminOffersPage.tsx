import { useCallback, useEffect, useState } from 'react';
import { Plus, Power } from 'lucide-react';
import { ApiClientError, eventsApi, offersApi } from '../api/client';
import { useToast } from '../context/ToastContext';
import { EventItem, Offer } from '../types';
import { formatDateTime } from '../utils/format';

export function AdminOffersPage() {
  const [offers, setOffers] = useState<Offer[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [discountPercent, setDiscountPercent] = useState('15');
  const [eventId, setEventId] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const { showToast } = useToast();

  const loadData = useCallback(async () => {
    try {
      const [offRes, evRes] = await Promise.all([
        offersApi.listAllAdmin(),
        eventsApi.listAllAdmin(),
      ]);
      setOffers(offRes.offers);
      setEvents(evRes.events);
    } catch (err) {
      showToast(
        err instanceof ApiClientError ? err.message : 'Failed to load offers.',
        'error'
      );
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await offersApi.create({
        code,
        title,
        discountPercent: Number(discountPercent),
        eventId: eventId || null,
        startsAt: new Date(startsAt).toISOString(),
        endsAt: new Date(endsAt).toISOString(),
      });
      setCode('');
      setTitle('');
      setEventId('');
      showToast('Offer created!', 'success');
      await loadData();
    } catch (err) {
      showToast(
        err instanceof ApiClientError ? err.message : 'Offer creation failed.',
        'error'
      );
    }
  };

  const handleToggle = async (id: string) => {
    try {
      await offersApi.toggle(id);
      showToast('Offer status updated.', 'success');
      await loadData();
    } catch (err) {
      showToast(
        err instanceof ApiClientError ? err.message : 'Toggle failed.',
        'error'
      );
    }
  };

  return (
    <div className="space-y-8 pb-12">
      <div>
        <h1 className="font-display text-3xl font-bold text-white">
          Offer &amp; Promotion Management
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Create event-specific or platform-wide percentage discounts.
        </p>
      </div>

      <form
        onSubmit={handleCreate}
        className="rounded-2xl border border-slate-800 bg-slate-900/75 p-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-4"
      >
        <input
          type="text"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Code (e.g. FEST20)"
          className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
          required
        />
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Offer Title"
          className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
          required
        />
        <input
          type="number"
          min={1}
          max={90}
          value={discountPercent}
          onChange={(e) => setDiscountPercent(e.target.value)}
          placeholder="Discount %"
          className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
          required
        />
        <select
          value={eventId}
          onChange={(e) => setEventId(e.target.value)}
          className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
        >
          <option value="">All Events (Global)</option>
          {events.map((ev) => (
            <option key={ev.id} value={ev.id}>
              {ev.eventCode} — {ev.name}
            </option>
          ))}
        </select>
        <input
          type="datetime-local"
          value={startsAt}
          onChange={(e) => setStartsAt(e.target.value)}
          className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
          required
        />
        <input
          type="datetime-local"
          value={endsAt}
          onChange={(e) => setEndsAt(e.target.value)}
          className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
          required
        />
        <div className="sm:col-span-2 lg:col-span-3">
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-semibold text-white inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" /> Create Offer
          </button>
        </div>
      </form>

      <div className="space-y-3">
        {offers.map((o) => (
          <div
            key={o.id}
            className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300">
                  {o.code}
                </span>
                <span className="text-xs font-semibold text-emerald-400">
                  {o.discountPercent}% OFF
                </span>
                <span
                  className={`text-[11px] px-2 py-0.5 rounded-full ${
                    o.isActive
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {o.isActive ? 'ACTIVE' : 'INACTIVE'}
                </span>
              </div>
              <p className="font-semibold text-white mt-1">{o.title}</p>
              <p className="text-xs text-slate-400">
                {o.event ? `Event: ${o.event.name}` : 'Global Offer'} ·{' '}
                {formatDateTime(o.startsAt)} → {formatDateTime(o.endsAt)}
              </p>
            </div>

            <button
              type="button"
              onClick={() => handleToggle(o.id)}
              className="px-4 py-2 rounded-xl border border-slate-700 hover:bg-slate-800 text-xs font-semibold text-white inline-flex items-center gap-1.5 self-start sm:self-center"
            >
              <Power className="w-3.5 h-3.5" />
              {o.isActive ? 'Deactivate' : 'Activate'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
