import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MapPin, RotateCcw, Search } from 'lucide-react';
import { ApiClientError, eventsApi, offersApi, wishlistApi } from '../api/client';
import { BookModal } from '../components/BookModal';
import { EventCard } from '../components/EventCard';
import { EventCardSkeleton } from '../components/Skeletons';
import { TicketPassModal } from '../components/TicketPassModal';
import { useToast } from '../context/ToastContext';
import { Booking, EventCategory, EventItem, Offer } from '../types';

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

const CITIES = [
  'Mumbai',
  'Bengaluru',
  'Hyderabad',
  'New Delhi',
  'Chennai',
  'Kochi',
  'Pune',
  'Goa',
  'Kolkata',
  'Ahmedabad',
];

const TOPIC_FILTERS = ['Cricket', 'Movie', 'Concert', 'Comedy', 'Summit', 'Workshop', 'Festival'];

const CINEMA_FILTERS = [
  'Tollywood',
  'Bollywood',
  'Kollywood',
  'Mollywood',
  'Sandalwood',
  'Pan-India',
  'Now Showing',
  'Upcoming',
];

export function ExploreEventsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCat = searchParams.get('category') || '';
  const initialVenue = searchParams.get('venue') || '';
  const [events, setEvents] = useState<EventItem[]>([]);
  const [wishlistIds, setWishlistIds] = useState<Set<string>>(new Set());
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);
  const [bookingEvent, setBookingEvent] = useState<EventItem | null>(null);
  const [latestTicket, setLatestTicket] = useState<Booking | null>(null);

  const [name, setName] = useState('');
  const [venue, setVenue] = useState(initialVenue);
  const [category, setCategory] = useState(initialCat);
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [sortBy, setSortBy] = useState('date_asc');

  const { showToast } = useToast();
  const isFirstRender = useRef(true);

  const loadInitial = useCallback(async () => {
    setLoading(true);
    try {
      const [evRes, wishRes, offRes] = await Promise.all([
        initialCat || initialVenue
          ? eventsApi.search({
              category: initialCat || undefined,
              venue: initialVenue || undefined,
            })
          : eventsApi.listUpcoming(),
        wishlistApi.list(),
        offersApi.listActive(),
      ]);
      setEvents(evRes.events);
      setWishlistIds(new Set(wishRes.wishlist.map((w) => w.eventId)));
      setOffers(offRes.offers);
    } catch (err) {
      showToast(
        err instanceof ApiClientError ? err.message : 'Failed to load events.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [initialCat, initialVenue, showToast]);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  const runSearch = useCallback(
    async (overrides?: {
      category?: string;
      name?: string;
      venue?: string;
      availableOnly?: boolean;
      sortBy?: string;
    }) => {
      const activeCat =
        overrides?.category !== undefined ? overrides.category : category;
      const activeName =
        overrides?.name !== undefined ? overrides.name : name;
      const activeVenue =
        overrides?.venue !== undefined ? overrides.venue : venue;
      const activeAvail =
        overrides?.availableOnly !== undefined
          ? overrides.availableOnly
          : availableOnly;
      const activeSort =
        overrides?.sortBy !== undefined ? overrides.sortBy : sortBy;

      setLoading(true);
      try {
        const res = await eventsApi.search({
          name: activeName.trim() || undefined,
          venue: activeVenue.trim() || undefined,
          category: activeCat || undefined,
          minPrice: minPrice || undefined,
          maxPrice: maxPrice || undefined,
          startDate: startDate ? new Date(startDate).toISOString() : undefined,
          endDate: endDate ? new Date(endDate).toISOString() : undefined,
          availableOnly: activeAvail ? 'true' : undefined,
          sortBy: activeSort || undefined,
        });
        setEvents(res.events);
      } catch (err) {
        showToast(
          err instanceof ApiClientError ? err.message : 'Search failed.',
          'error'
        );
      } finally {
        setLoading(false);
      }
    },
    [availableOnly, category, endDate, maxPrice, minPrice, name, showToast, sortBy, startDate, venue]
  );

  // Live 350ms debounced search when typing name or venue
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    const timer = setTimeout(() => {
      runSearch();
    }, 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, venue]);

  const handleCityPill = async (city: string) => {
    const cityNamesLower = CITIES.map((c) => c.toLowerCase()).concat(['delhi']);
    const nextName = cityNamesLower.includes(name.trim().toLowerCase()) ? '' : name;
    if (nextName !== name) {
      setName(nextName);
    }
    setVenue(city);
    await runSearch({ venue: city, name: nextName });
  };

  const handleQuickTopic = async (keyword: string) => {
    const nextName = name.toLowerCase() === keyword.toLowerCase() ? '' : keyword;
    setName(nextName);
    setCategory('');
    await runSearch({ category: '', name: nextName });
  };

  const handleCinemaFilter = async (industry: string) => {
    const nextName = name.toLowerCase() === industry.toLowerCase() ? '' : industry;
    setName(nextName);
    setCategory('MOVIE');
    await runSearch({ category: 'MOVIE', name: nextName });
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    await runSearch();
  };

  const handleCategoryPill = async (cat: string) => {
    setCategory(cat);
    await runSearch({ category: cat });
  };

  const handleReset = async () => {
    setName('');
    setVenue('');
    setCategory('');
    setMinPrice('');
    setMaxPrice('');
    setStartDate('');
    setEndDate('');
    setAvailableOnly(false);
    setSortBy('date_asc');
    if (searchParams.toString()) {
      setSearchParams({});
    }
    setLoading(true);
    try {
      const res = await eventsApi.listUpcoming();
      setEvents(res.events);
    } catch (err) {
      showToast(
        err instanceof ApiClientError ? err.message : 'Failed to reset events.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleToggleWishlist = async (eventId: string) => {
    try {
      if (wishlistIds.has(eventId)) {
        await wishlistApi.remove(eventId);
        setWishlistIds((prev) => {
          const next = new Set(prev);
          next.delete(eventId);
          return next;
        });
        showToast('Removed from wishlist', 'info');
      } else {
        await wishlistApi.add(eventId);
        setWishlistIds((prev) => new Set(prev).add(eventId));
        showToast('Saved to wishlist', 'success');
      }
    } catch (err) {
      showToast(
        err instanceof ApiClientError ? err.message : 'Wishlist update failed.',
        'error'
      );
    }
  };

  const eligibleOffersFor = (eventId: string) =>
    offers.filter((o) => !o.eventId || o.eventId === eventId);

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-bold text-white">
            Explore Upcoming Events
          </h1>
          <p className="text-slate-400 text-sm">
            Search by event name, venue, category, date range, or ticket price.
          </p>
        </div>
        <span className="text-xs font-medium px-3 py-1.5 rounded-full border border-slate-800 bg-slate-900/80 text-slate-300">
          Showing {events.length} event(s)
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-slate-400 mr-1 inline-flex items-center gap-1">
          <MapPin className="w-3.5 h-3.5 text-indigo-400" /> Cities:
        </span>
        <button
          type="button"
          onClick={() => handleCityPill('')}
          className={`px-3 py-1 rounded-full text-xs font-medium transition ${
            venue === ''
              ? 'bg-indigo-600 text-white'
              : 'bg-slate-900/70 border border-slate-800 text-slate-300 hover:border-slate-700'
          }`}
        >
          All India
        </button>
        {CITIES.map((city) => (
          <button
            key={city}
            type="button"
            onClick={() => handleCityPill(city)}
            className={`px-3 py-1 rounded-full text-xs font-medium transition ${
              venue.toLowerCase() === city.toLowerCase()
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-900/70 border border-slate-800 text-slate-300 hover:border-indigo-500/50 hover:text-white'
            }`}
          >
            {city}
          </button>
        ))}
        {venue && (
          <span className="ml-2 text-xs text-indigo-300 font-medium">
            Showing {events.length} experience(s) in {venue}
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-slate-400 mr-1">
          Trending in India:
        </span>
        {TOPIC_FILTERS.map(
          (topic) => (
            <button
              key={topic}
              type="button"
              onClick={() => handleQuickTopic(topic)}
              className={`px-3 py-1 rounded-full text-xs font-medium transition ${
                name.toLowerCase() === topic.toLowerCase()
                  ? 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-300'
                  : 'bg-slate-900/70 border border-slate-800 text-slate-300 hover:border-indigo-500/50 hover:text-white'
              }`}
            >
              {topic}
            </button>
          )
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-amber-300 mr-1">
          Indian Cinemas:
        </span>
        {CINEMA_FILTERS.map((industry) => (
          <button
            key={industry}
            type="button"
            onClick={() => handleCinemaFilter(industry)}
            className={`px-3 py-1 rounded-full text-xs font-medium transition ${
              category === 'MOVIE' && name.toLowerCase() === industry.toLowerCase()
                ? 'bg-amber-500/20 border border-amber-500/50 text-amber-200'
                : 'bg-slate-900/70 border border-slate-800 text-slate-300 hover:border-amber-500/40 hover:text-white'
            }`}
          >
            {industry}
          </button>
        ))}
      </div>

      <form
        onSubmit={handleSearch}
        className="rounded-3xl border border-slate-800/90 bg-slate-900/70 backdrop-blur-md p-5 grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5"
      >
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Search movies, cricket, concerts, city..."
          aria-label="Search by name"
          className="rounded-xl border border-slate-700 bg-slate-950/90 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
        />
        <input
          type="text"
          value={venue}
          onChange={(e) => setVenue(e.target.value)}
          placeholder="Filter by venue..."
          aria-label="Filter by venue"
          className="rounded-xl border border-slate-700 bg-slate-950/90 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          aria-label="Filter by category"
          className="rounded-xl border border-slate-700 bg-slate-950/90 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
        >
          <option value="">All Categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min={0}
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            placeholder="Min ₹"
            aria-label="Minimum price"
            className="rounded-xl border border-slate-700 bg-slate-950/90 px-3 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
          />
          <input
            type="number"
            min={0}
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            placeholder="Max ₹"
            aria-label="Maximum price"
            className="rounded-xl border border-slate-700 bg-slate-950/90 px-3 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <input
          type="datetime-local"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          aria-label="Start date"
          className="rounded-xl border border-slate-700 bg-slate-950/90 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
        />
        <input
          type="datetime-local"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          aria-label="End date"
          className="rounded-xl border border-slate-700 bg-slate-950/90 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
        />

        <select
          value={sortBy}
          onChange={(e) => {
            setSortBy(e.target.value);
            runSearch({ sortBy: e.target.value });
          }}
          aria-label="Sort events"
          className="rounded-xl border border-slate-700 bg-slate-950/90 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
        >
          <option value="date_asc">Sort: Soonest First</option>
          <option value="date_desc">Sort: Latest First</option>
          <option value="price_asc">Sort: Price Low to High</option>
          <option value="price_desc">Sort: Price High to Low</option>
        </select>

        <div className="flex items-center justify-between gap-2">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={availableOnly}
              onChange={(e) => {
                setAvailableOnly(e.target.checked);
                runSearch({ availableOnly: e.target.checked });
              }}
              className="rounded border-slate-700 bg-slate-950 text-indigo-600 focus:ring-indigo-500"
            />
            Available Only
          </label>
          <div className="flex gap-2">
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition"
            >
              <Search className="w-3.5 h-3.5" /> Apply
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="px-3 py-2.5 rounded-xl border border-slate-700 hover:bg-slate-800 text-xs text-slate-300 inline-flex items-center gap-1 transition"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
          </div>
        </div>
      </form>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => handleCategoryPill('')}
          className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
            category === ''
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/25'
              : 'bg-slate-900/80 border border-slate-800 text-slate-300 hover:border-slate-700'
          }`}
        >
          All
        </button>
        {CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => handleCategoryPill(c)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
              category === c
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/25'
                : 'bg-slate-900/80 border border-slate-800 text-slate-300 hover:border-slate-700'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <EventCardSkeleton key={i} />
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-800 p-12 text-center space-y-3">
          <p className="font-display text-lg font-semibold text-white">
            No matching upcoming events
          </p>
          <p className="text-sm text-slate-400">
            Active filters did not match any upcoming event. Try resetting filters to view all cities and categories.
          </p>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white transition"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset All Filters
          </button>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {events.map((ev) => (
            <EventCard
              key={ev.id}
              event={ev}
              isWishlisted={wishlistIds.has(ev.id)}
              onToggleWishlist={handleToggleWishlist}
              onBookClick={setBookingEvent}
            />
          ))}
        </div>
      )}

      {bookingEvent && (
        <BookModal
          event={bookingEvent}
          offers={eligibleOffersFor(bookingEvent.id)}
          onClose={() => setBookingEvent(null)}
          onSuccess={(booking) => {
            setBookingEvent(null);
            setLatestTicket(booking);
            loadInitial();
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
