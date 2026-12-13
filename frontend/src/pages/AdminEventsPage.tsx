import { useCallback, useEffect, useState } from 'react';
import { Building2, Edit2, Plus, PlusCircle, Trash2 } from 'lucide-react';
import { ApiClientError, eventsApi, venuesApi } from '../api/client';
import { useToast } from '../context/ToastContext';
import { EventCategory, EventItem, Venue } from '../types';
import { formatCurrency, formatDateTime, toLocalDateTimeInput } from '../utils/format';

const CATEGORIES: EventCategory[] = [
  'MOVIE',
  'CONCERT',
  'CONFERENCE',
  'SPORTS',
  'THEATRE',
  'WORKSHOP',
  'FESTIVAL',
  'OTHER',
];

const emptyForm = {
  eventCode: '',
  name: '',
  description: '',
  venue: '',
  venueId: '',
  category: 'CONCERT' as EventCategory,
  dateTime: '',
  ticketPrice: '500',
  availableSeats: '50',
  imageUrl: '',
};

const emptyVenueForm = {
  name: '',
  city: '',
  address: '',
  totalCapacity: '200',
};

export function AdminEventsPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [venues, setVenues] = useState<Venue[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [venueForm, setVenueForm] = useState(emptyVenueForm);
  const [seatInputs, setSeatInputs] = useState<Record<string, string>>({});
  const { showToast } = useToast();

  const loadEvents = useCallback(async () => {
    setLoading(true);
    try {
      const [evRes, venueRes] = await Promise.all([
        eventsApi.listAllAdmin(),
        venuesApi.list().catch(() => ({ venues: [] as Venue[] })),
      ]);
      setEvents(evRes.events);
      setVenues(venueRes.venues);
    } catch (err) {
      showToast(
        err instanceof ApiClientError ? err.message : 'Failed to load events.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        eventCode: form.eventCode,
        name: form.name,
        description: form.description || undefined,
        venue: form.venue,
        ...(form.venueId ? { venueId: form.venueId } : {}),
        category: form.category,
        dateTime: new Date(form.dateTime).toISOString(),
        ticketPrice: Number(form.ticketPrice),
        availableSeats: Number(form.availableSeats),
        imageUrl: form.imageUrl || undefined,
      };
      if (editingId) {
        await eventsApi.update(editingId, payload);
        showToast('Event updated!', 'success');
      } else {
        await eventsApi.create(payload);
        showToast('Event created!', 'success');
      }
      setEditingId(null);
      setForm(emptyForm);
      await loadEvents();
    } catch (err) {
      showToast(
        err instanceof ApiClientError ? err.message : 'Save failed.',
        'error'
      );
    }
  };

  const startEdit = (ev: EventItem) => {
    setEditingId(ev.id);
    setForm({
      eventCode: ev.eventCode,
      name: ev.name,
      description: ev.description ?? '',
      venue: ev.venue,
      venueId: ev.venueId ?? '',
      category: ev.category,
      dateTime: toLocalDateTimeInput(ev.dateTime),
      ticketPrice: String(ev.ticketPrice),
      availableSeats: String(ev.availableSeats),
      imageUrl: ev.imageUrl ?? '',
    });
  };

  const handleCreateVenue = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await venuesApi.create({
        name: venueForm.name,
        city: venueForm.city,
        address: venueForm.address || undefined,
        totalCapacity: Number(venueForm.totalCapacity),
      });
      setVenueForm(emptyVenueForm);
      showToast('Venue added!', 'success');
      await loadEvents();
    } catch (err) {
      showToast(
        err instanceof ApiClientError ? err.message : 'Failed to create venue.',
        'error'
      );
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await eventsApi.remove(id);
      showToast('Event deleted.', 'info');
      await loadEvents();
    } catch (err) {
      showToast(
        err instanceof ApiClientError ? err.message : 'Delete failed.',
        'error'
      );
    }
  };

  const handleAddSeats = async (id: string) => {
    const seats = Number(seatInputs[id] || 0);
    if (!Number.isInteger(seats) || seats < 1) {
      showToast('Enter a positive whole number of seats.', 'error');
      return;
    }
    try {
      await eventsApi.addSeats(id, seats);
      setSeatInputs((prev) => ({ ...prev, [id]: '' }));
      showToast(`Added ${seats} seat(s)!`, 'success');
      await loadEvents();
    } catch (err) {
      showToast(
        err instanceof ApiClientError ? err.message : 'Add seats failed.',
        'error'
      );
    }
  };

  return (
    <div className="space-y-8 pb-12">
      <div>
        <h1 className="font-display text-3xl font-bold text-white">
          Event &amp; Venue Management
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Register normalized venues and create, update, or add seats to events.
        </p>
      </div>

      <form
        onSubmit={handleCreateVenue}
        className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
            <Building2 className="w-4 h-4 text-indigo-400" /> Normalized Venues ({venues.length})
          </h2>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            value={venueForm.name}
            onChange={(e) => setVenueForm({ ...venueForm, name: e.target.value })}
            placeholder="Venue Name (e.g. AMB Cinemas)"
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            required
          />
          <input
            type="text"
            value={venueForm.city}
            onChange={(e) => setVenueForm({ ...venueForm, city: e.target.value })}
            placeholder="City (e.g. Hyderabad)"
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            required
          />
          <input
            type="number"
            min={1}
            value={venueForm.totalCapacity}
            onChange={(e) => setVenueForm({ ...venueForm, totalCapacity: e.target.value })}
            placeholder="Capacity"
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            required
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" /> Add Venue
          </button>
        </div>
      </form>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-800 bg-slate-900/75 p-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-4"
      >
        {venues.length > 0 && (
          <select
            value={form.venueId}
            onChange={(e) => {
              const selected = venues.find((v) => v.id === e.target.value);
              setForm({
                ...form,
                venueId: e.target.value,
                ...(selected ? { venue: `${selected.name}, ${selected.city}` } : {}),
              });
            }}
            aria-label="Select normalized venue"
            className="sm:col-span-2 lg:col-span-3 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
          >
            <option value="">Optional: Link to a registered Venue...</option>
            {venues.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name} — {v.city} (Capacity {v.totalCapacity})
              </option>
            ))}
          </select>
        )}
        <input
          type="text"
          value={form.eventCode}
          onChange={(e) => setForm({ ...form, eventCode: e.target.value })}
          placeholder="Unique Event Code (e.g. EVT-901)"
          className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
          required
        />
        <input
          type="text"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          placeholder="Event Name"
          className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
          required
        />
        <input
          type="text"
          value={form.venue}
          onChange={(e) => setForm({ ...form, venue: e.target.value })}
          placeholder="Venue"
          className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
          required
        />
        <select
          value={form.category}
          onChange={(e) =>
            setForm({ ...form, category: e.target.value as EventCategory })
          }
          className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <input
          type="datetime-local"
          value={form.dateTime}
          onChange={(e) => setForm({ ...form, dateTime: e.target.value })}
          className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
          required
        />
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min={0}
            step="0.01"
            value={form.ticketPrice}
            onChange={(e) => setForm({ ...form, ticketPrice: e.target.value })}
            placeholder="Price ₹"
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
            required
          />
          <input
            type="number"
            min={0}
            value={form.availableSeats}
            onChange={(e) =>
              setForm({ ...form, availableSeats: e.target.value })
            }
            placeholder="Seats"
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
            required
          />
        </div>
        <input
          type="text"
          value={form.imageUrl}
          onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
          placeholder="Image URL or /posters/... path (optional)"
          className="sm:col-span-2 lg:col-span-3 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
        />
        <textarea
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          placeholder="Description (optional)"
          rows={2}
          className="sm:col-span-2 lg:col-span-3 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
        />
        <div className="sm:col-span-2 lg:col-span-3 flex gap-3">
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-semibold text-white inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            {editingId ? 'Update Event' : 'Create Event'}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm(emptyForm);
              }}
              className="px-4 py-2.5 rounded-xl border border-slate-700 text-sm text-slate-300"
            >
              Cancel Edit
            </button>
          )}
        </div>
      </form>

      {loading ? (
        <p className="text-slate-400 text-sm">Loading events...</p>
      ) : (
        <div className="space-y-3">
          {events.map((ev) => (
            <div
              key={ev.id}
              className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-indigo-300">
                    {ev.eventCode}
                  </span>
                  <span className="text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                    {ev.category}
                  </span>
                </div>
                <h2 className="font-display font-bold text-white mt-0.5">
                  {ev.name}
                </h2>
                <p className="text-xs text-slate-400">
                  {formatDateTime(ev.dateTime)} · {ev.venue} ·{' '}
                  {formatCurrency(ev.ticketPrice)} · {ev.availableSeats} /{' '}
                  {ev.totalSeats} seats
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={1}
                    placeholder="+Seats"
                    value={seatInputs[ev.id] || ''}
                    onChange={(e) =>
                      setSeatInputs({ ...seatInputs, [ev.id]: e.target.value })
                    }
                    className="w-24 rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddSeats(ev.id)}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <PlusCircle className="w-3.5 h-3.5" /> Add
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => startEdit(ev)}
                  className="px-3 py-1.5 rounded-xl border border-slate-700 text-xs text-slate-200 inline-flex items-center gap-1"
                >
                  <Edit2 className="w-3.5 h-3.5" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(ev.id)}
                  className="px-3 py-1.5 rounded-xl border border-rose-500/40 text-xs text-rose-300 inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
