import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  BellRing,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Compass,
  Film,
  Flame,
  MapPin,
  Mic2,
  Music,
  QrCode,
  ShieldCheck,
  Sparkles,
  Tag,
  Ticket,
  Trophy,
  Users,
} from 'lucide-react';
import { eventsApi } from '../api/client';
import { EventCard } from '../components/EventCard';
import { EventCardSkeleton } from '../components/Skeletons';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { EventItem } from '../types';
import { formatCurrency, formatDateTime } from '../utils/format';

const EXPERIENCE_CATEGORIES = [
  {
    title: 'Movies & IMAX',
    subtitle: '4DX, Laser IMAX & FDFS screenings',
    icon: Film,
    gradient: 'from-rose-500/20 to-orange-500/10 border-rose-500/30',
    iconColor: 'text-rose-400',
    image: '/posters/king.jpg',
  },
  {
    title: 'Cricket & Stadiums',
    subtitle: 'T20 internationals & IPL clashes',
    icon: Trophy,
    gradient: 'from-emerald-500/20 to-teal-500/10 border-emerald-500/30',
    iconColor: 'text-emerald-400',
    image: '/banners/cricket-ind-aus.jpg',
  },
  {
    title: 'Concerts & Festivals',
    subtitle: 'Live tours, acoustic nights & DJ stages',
    icon: Music,
    gradient: 'from-fuchsia-500/20 to-purple-500/10 border-fuchsia-500/30',
    iconColor: 'text-fuchsia-400',
    image: '/banners/sunburn-goa.jpg',
  },
  {
    title: 'Theatre & Comedy',
    subtitle: 'Stand-up specials & stage dramas',
    icon: Mic2,
    gradient: 'from-amber-500/20 to-yellow-500/10 border-amber-500/30',
    iconColor: 'text-amber-400',
    image: '/banners/standup-comedy-gala.jpg',
  },
  {
    title: 'Tech & Summits',
    subtitle: 'AI conferences & builder meetups',
    icon: Users,
    gradient: 'from-sky-500/20 to-indigo-500/10 border-sky-500/30',
    iconColor: 'text-sky-400',
    image: '/banners/tech-ai-summit.jpg',
  },
  {
    title: 'Workshops & Camps',
    subtitle: 'Hands-on labs & outdoor stargazing',
    icon: Compass,
    gradient: 'from-cyan-500/20 to-blue-500/10 border-cyan-500/30',
    iconColor: 'text-cyan-400',
    image: '/banners/stargazing-nandi-hills.jpg',
  },
];

export function HomePage() {
  const { user, login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [slideIdx, setSlideIdx] = useState(0);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    eventsApi
      .listUpcoming()
      .then((res) => setEvents(res.events))
      .catch(() => setEvents([]))
      .finally(() => setLoading(false));
  }, [user]);

  const spotlight = events.slice(0, 4);

  useEffect(() => {
    if (spotlight.length <= 1) return;
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % spotlight.length);
    }, 5500);
    return () => clearInterval(timer);
  }, [spotlight.length]);

  const handleInstantDemo = async () => {
    setDemoLoading(true);
    try {
      const demoUser = await login('demo@eventora.dev', 'DemoUser123!');
      showToast(`Signed in as ${demoUser.name}`, 'success');
      navigate('/events');
    } catch {
      navigate('/login');
    } finally {
      setDemoLoading(false);
    }
  };

  const activeSlide = spotlight[slideIdx];
  const movieEvents = events.filter((e) => e.category === 'MOVIE').slice(0, 6);
  const sportsEvents = events.filter((e) => e.category === 'SPORTS').slice(0, 3);
  const theatreEvents = events.filter((e) => e.category === 'THEATRE').slice(0, 3);
  const musicEvents = events
    .filter((e) => e.category === 'CONCERT' || e.category === 'FESTIVAL')
    .slice(0, 3);

  return (
    <div className="space-y-14 pb-16">
      {user && spotlight.length > 0 && activeSlide ? (
        <section className="relative overflow-hidden rounded-3xl border border-slate-800 bg-slate-900 shadow-2xl min-h-[380px] flex items-end">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeSlide.id}
              initial={{ opacity: 0.3 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0.3 }}
              transition={{ duration: 0.45 }}
              className="absolute inset-0"
            >
              {activeSlide.imageUrl && (
                activeSlide.category === 'MOVIE' ? (
                  <>
                    <img
                      src={activeSlide.imageUrl}
                      alt=""
                      aria-hidden="true"
                      className="w-full h-full object-cover blur-2xl opacity-45 scale-110"
                    />
                    <img
                      src={activeSlide.imageUrl}
                      alt={activeSlide.name}
                      className="absolute right-8 top-4 bottom-4 hidden md:block h-[90%] w-auto rounded-2xl object-contain shadow-2xl"
                    />
                  </>
                ) : (
                  <img
                    src={activeSlide.imageUrl}
                    alt={activeSlide.name}
                    className="w-full h-full object-cover"
                  />
                )
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/75 to-slate-950/30" />
            </motion.div>
          </AnimatePresence>

          <div className="relative z-10 w-full p-6 sm:p-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-3">
              <div className="flex items-center gap-2">
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-indigo-600 text-white">
                  SPOTLIGHT · {activeSlide.category}
                </span>
                <span className="px-2.5 py-1 rounded-full text-xs font-mono bg-slate-950/80 text-slate-200 border border-slate-700">
                  {activeSlide.eventCode}
                </span>
              </div>
              <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-white leading-tight">
                {activeSlide.name}
              </h1>
              <div className="flex flex-wrap gap-4 text-sm text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-indigo-400" />
                  {formatDateTime(activeSlide.dateTime)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-indigo-400" />
                  {activeSlide.venue}
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:items-end gap-3 shrink-0">
              <div className="text-left sm:text-right">
                <p className="text-xs text-slate-300">
                  {activeSlide.availableSeats > 0
                    ? `${activeSlide.availableSeats} seats remaining`
                    : 'Currently Sold Out'}
                </p>
                <p className="font-display text-2xl font-bold text-white">
                  {formatCurrency(activeSlide.ticketPrice)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  to={`/events/${activeSlide.id}`}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-sm font-semibold text-white inline-flex items-center gap-2 shadow-lg shadow-indigo-600/30"
                >
                  View &amp; Book <ArrowRight className="w-4 h-4" />
                </Link>
                {spotlight.length > 1 && (
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      aria-label="Previous spotlight event"
                      onClick={() =>
                        setSlideIdx(
                          (prev) => (prev - 1 + spotlight.length) % spotlight.length
                        )
                      }
                      className="p-2.5 rounded-xl bg-slate-950/80 border border-slate-700 text-slate-200 hover:text-white"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Next spotlight event"
                      onClick={() =>
                        setSlideIdx((prev) => (prev + 1) % spotlight.length)
                      }
                      className="p-2.5 rounded-xl bg-slate-950/80 border border-slate-700 text-slate-200 hover:text-white"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      ) : (
        <section className="relative overflow-hidden rounded-3xl border border-slate-800/90 bg-gradient-to-br from-slate-900 via-indigo-950/60 to-slate-950 p-7 sm:p-12 shadow-2xl">
          <div className="grid lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 text-xs font-semibold">
                <Flame className="w-3.5 h-3.5 text-amber-400" /> India&apos;s Live Movies, Cricket &amp; Concerts Hub
              </div>

              <motion.h1
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.08]"
              >
                Movies. Cricket. Concerts.{' '}
                <span className="bg-gradient-to-r from-indigo-400 via-violet-400 to-rose-400 bg-clip-text text-transparent">
                  Your seat, locked live.
                </span>
              </motion.h1>

              <p className="text-slate-300 text-base sm:text-lg leading-relaxed max-w-2xl">
                Pick your city, select your exact seats from the interactive map, apply
                verified festival offers, and get instant scannable QR digital tickets.
              </p>

              <div className="flex flex-wrap gap-2">
                {['Mumbai', 'Bengaluru', 'Hyderabad', 'New Delhi', 'Chennai', 'Goa'].map(
                  (city) => (
                    <Link
                      key={city}
                      to={user ? `/events?venue=${city}` : '/login'}
                      className="px-3 py-1 rounded-full text-xs font-medium bg-slate-950/70 border border-slate-800 text-slate-300 hover:border-indigo-500/50 hover:text-white inline-flex items-center gap-1 transition"
                    >
                      <MapPin className="w-3 h-3 text-indigo-400" /> {city}
                    </Link>
                  )
                )}
              </div>

              <div className="flex flex-wrap gap-3 pt-1">
                {user ? (
                  <Link
                    to="/events"
                    className="px-6 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-semibold inline-flex items-center gap-2 shadow-lg shadow-indigo-600/25 transition"
                  >
                    Explore Upcoming Events <ArrowRight className="w-4 h-4" />
                  </Link>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={demoLoading}
                      onClick={handleInstantDemo}
                      className="px-6 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60 text-white font-semibold inline-flex items-center gap-2 shadow-lg shadow-indigo-600/30 transition"
                    >
                      <Sparkles className="w-4 h-4" />
                      {demoLoading ? 'Entering Demo...' : 'Instant Demo Explore'}
                    </button>
                    <Link
                      to="/register"
                      className="px-6 py-3 rounded-xl border border-slate-700 hover:bg-slate-800/70 text-slate-200 font-semibold transition"
                    >
                      Create Account
                    </Link>
                    <Link
                      to="/login"
                      className="px-5 py-3 rounded-xl text-slate-300 hover:text-white font-medium transition"
                    >
                      Sign In
                    </Link>
                  </>
                )}
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-3xl border border-slate-800 bg-slate-950/90 p-5 shadow-2xl space-y-4">
                <div className="relative h-44 rounded-2xl overflow-hidden">
                  <img
                    src="https://images.unsplash.com/photo-1501281668745-f7f57925c3b4?auto=format&fit=crop&w=900&q=80"
                    alt="Live concert stage preview"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent" />
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-[11px] font-bold bg-indigo-600 text-white">
                    SAMPLE PASS PREVIEW
                  </span>
                  <div className="absolute bottom-3 left-3 right-3 flex justify-between items-end">
                    <div>
                      <p className="font-display font-bold text-white text-base">
                        Live Stadium &amp; IMAX Access
                      </p>
                      <p className="text-xs text-slate-300">
                        Pick Seats · Apply Offers · Instant QR
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-6 gap-1.5">
                  {['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'B1', 'B2', 'B3', 'B4', 'B5', 'B6'].map(
                    (seat, i) => (
                      <div
                        key={seat}
                        className={`h-7 rounded-lg border text-[11px] font-mono flex items-center justify-center font-semibold ${
                          i === 2 || i === 3
                            ? 'bg-indigo-600 border-indigo-400 text-white'
                            : i === 0 || i === 7
                            ? 'bg-slate-800 border-slate-700 text-slate-500 line-through'
                            : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                        }`}
                      >
                        {seat}
                      </div>
                    )
                  )}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-800 text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1.5 text-emerald-400 font-medium">
                    <Ticket className="w-4 h-4" /> Real-time seat conflict guard
                  </span>
                  <span className="font-mono text-indigo-300">EVT-QR-PASS</span>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {!user && (
        <section className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                Explore Every Experience
              </h2>
              <p className="text-sm text-slate-400 mt-1">
                Sign in or launch the 1-click demo to browse live inventory and book seats.
              </p>
            </div>
            <button
              type="button"
              onClick={handleInstantDemo}
              className="text-sm font-semibold text-indigo-400 hover:text-indigo-300 inline-flex items-center gap-1"
            >
              Open Live Catalog <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {EXPERIENCE_CATEGORIES.map((cat) => (
              <Link
                key={cat.title}
                to="/login"
                className={`group relative overflow-hidden rounded-3xl border bg-gradient-to-br ${cat.gradient} p-5 flex items-center gap-4 hover:scale-[1.01] transition`}
              >
                <img
                  src={cat.image}
                  alt={cat.title}
                  className="w-20 h-20 rounded-2xl object-cover shrink-0 border border-white/10"
                />
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <cat.icon className={`w-4 h-4 ${cat.iconColor}`} />
                    <h3 className="font-display font-bold text-white truncate">
                      {cat.title}
                    </h3>
                  </div>
                  <p className="text-xs text-slate-300">{cat.subtitle}</p>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-300 pt-1">
                    Browse shows <ArrowRight className="w-3 h-3" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {user && loading && (
        <div className="grid md:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <EventCardSkeleton key={i} />
          ))}
        </div>
      )}

      {user && movieEvents.length > 0 && (
        <section className="space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2.5">
              <Film className="w-6 h-6 text-rose-400" /> Upcoming Movies in India
            </h2>
            <Link
              to="/events?category=MOVIE"
              className="text-sm font-medium text-indigo-400 hover:text-indigo-300 inline-flex items-center gap-1"
            >
              See all movies <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {movieEvents.map((ev) => (
              <EventCard key={ev.id} event={ev} />
            ))}
          </div>
        </section>
      )}

      {user && sportsEvents.length > 0 && (
        <section className="space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2.5">
              <Trophy className="w-6 h-6 text-emerald-400" /> Live Cricket &amp; Sports
            </h2>
            <Link
              to="/events?category=SPORTS"
              className="text-sm font-medium text-indigo-400 hover:text-indigo-300 inline-flex items-center gap-1"
            >
              See all <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {sportsEvents.map((ev) => (
              <EventCard key={ev.id} event={ev} />
            ))}
          </div>
        </section>
      )}

      {user && theatreEvents.length > 0 && (
        <section className="space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2.5">
              <Mic2 className="w-6 h-6 text-amber-400" /> Theatre &amp; Comedy
            </h2>
            <Link
              to="/events?category=THEATRE"
              className="text-sm font-medium text-indigo-400 hover:text-indigo-300 inline-flex items-center gap-1"
            >
              See all <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {theatreEvents.map((ev) => (
              <EventCard key={ev.id} event={ev} />
            ))}
          </div>
        </section>
      )}

      {user && musicEvents.length > 0 && (
        <section className="space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2.5">
              <Music className="w-6 h-6 text-fuchsia-400" /> Concerts &amp; Festivals
            </h2>
            <Link
              to="/events?category=CONCERT"
              className="text-sm font-medium text-indigo-400 hover:text-indigo-300 inline-flex items-center gap-1"
            >
              See all <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {musicEvents.map((ev) => (
              <EventCard key={ev.id} event={ev} />
            ))}
          </div>
        </section>
      )}

      <section className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {[
          {
            icon: ShieldCheck,
            title: 'Atomic Seat Locking',
            desc: 'Concurrent booking requests serialize inside PostgreSQL transactions so seats never oversell.',
          },
          {
            icon: Tag,
            title: 'Verified Offers',
            desc: 'Backend-validated promotional discounts with immutable price snapshots per booking.',
          },
          {
            icon: BellRing,
            title: 'Restock Alerts',
            desc: 'Subscribe to sold-out events and get notified immediately when seats return.',
          },
          {
            icon: QrCode,
            title: 'Digital QR Passes',
            desc: 'Every confirmed booking generates a unique reference and downloadable QR pass.',
          },
        ].map((item) => (
          <div
            key={item.title}
            className="rounded-3xl border border-slate-800/90 bg-slate-900/60 backdrop-blur-sm p-6 space-y-3 hover:border-slate-700 transition"
          >
            <div className="w-10 h-10 rounded-2xl bg-indigo-500/15 border border-indigo-500/25 flex items-center justify-center">
              <item.icon className="w-5 h-5 text-indigo-400" />
            </div>
            <h2 className="font-display font-bold text-white">{item.title}</h2>
            <p className="text-sm text-slate-400 leading-relaxed">{item.desc}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
