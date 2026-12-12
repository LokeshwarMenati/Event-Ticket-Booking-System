import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, Calendar, IndianRupee, Plus, Tag, Ticket } from 'lucide-react';
import { adminApi, ApiClientError } from '../api/client';
import { useToast } from '../context/ToastContext';
import { AdminStats } from '../types';
import { formatCurrency, formatDateTime } from '../utils/format';

export function AdminDashboardPage() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const { showToast } = useToast();

  useEffect(() => {
    adminApi
      .getStats()
      .then((res) => setStats(res.stats))
      .catch((err) => {
        showToast(
          err instanceof ApiClientError ? err.message : 'Failed to load stats.',
          'error'
        );
      })
      .finally(() => setLoading(false));
  }, [showToast]);

  const categories = stats?.categoryBreakdown ?? [];
  const maxEvents = Math.max(1, ...categories.map((c) => c.events));

  return (
    <div className="space-y-8 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">
            Admin Dashboard
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Live operational analytics &amp; inventory metrics from PostgreSQL.
          </p>
        </div>

        <div className="flex gap-3">
          <Link
            to="/admin/events"
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-sm font-semibold text-white inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" /> Manage Events
          </Link>
          <Link
            to="/admin/offers"
            className="px-4 py-2.5 rounded-xl border border-slate-700 hover:bg-slate-800 text-sm font-semibold text-white inline-flex items-center gap-2"
          >
            <Tag className="w-4 h-4" /> Manage Offers
          </Link>
        </div>
      </div>

      {loading || !stats ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 rounded-2xl border border-slate-800 bg-slate-900/60 animate-pulse"
            />
          ))}
        </div>
      ) : (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 space-y-2">
              <div className="flex items-center justify-between text-slate-400 text-xs">
                <span>Upcoming / Total Events</span>
                <Calendar className="w-4 h-4 text-indigo-400" />
              </div>
              <p className="font-display text-2xl font-bold text-white">
                {stats.upcomingEvents} / {stats.totalEvents}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 space-y-2">
              <div className="flex items-center justify-between text-slate-400 text-xs">
                <span>Confirmed Bookings (Tickets)</span>
                <Ticket className="w-4 h-4 text-emerald-400" />
              </div>
              <p className="font-display text-2xl font-bold text-white">
                {stats.confirmedBookings} ({stats.ticketsSold})
              </p>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 space-y-2">
              <div className="flex items-center justify-between text-slate-400 text-xs">
                <span>Confirmed Revenue</span>
                <IndianRupee className="w-4 h-4 text-amber-400" />
              </div>
              <p className="font-display text-2xl font-bold text-white">
                {formatCurrency(stats.totalRevenue)}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 space-y-2">
              <div className="flex items-center justify-between text-slate-400 text-xs">
                <span>Active Offers / Cancelled</span>
                <Tag className="w-4 h-4 text-violet-400" />
              </div>
              <p className="font-display text-2xl font-bold text-white">
                {stats.activeOffers} / {stats.cancelledBookings}
              </p>
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <div className="rounded-3xl border border-slate-800 bg-slate-900/70 p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-indigo-400" /> Inventory &amp; Revenue by Category
              </h2>
              {categories.length === 0 ? (
                <p className="text-sm text-slate-400">No category data yet.</p>
              ) : (
                <div className="space-y-3.5">
                  {categories.map((cat) => {
                    const widthPct = Math.max(
                      8,
                      Math.round((cat.events / maxEvents) * 100)
                    );
                    const utilPct =
                      cat.capacity > 0
                        ? Math.round((cat.bookedSeats / cat.capacity) * 100)
                        : 0;
                    return (
                      <div key={cat.category} className="space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="font-semibold text-white">
                            {cat.category} ({cat.events} events)
                          </span>
                          <span className="text-slate-400">
                            {utilPct}% filled · {formatCurrency(cat.revenue)}
                          </span>
                        </div>
                        <div className="h-2.5 rounded-full bg-slate-950 overflow-hidden border border-slate-800">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="rounded-3xl border border-slate-800 bg-slate-900/70 p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-white">
                Recent Bookings
              </h2>
              {(stats.recentBookings ?? []).length === 0 ? (
                <p className="text-sm text-slate-400">No bookings recorded yet.</p>
              ) : (
                <div className="divide-y divide-slate-800/80">
                  {stats.recentBookings!.map((rb) => (
                    <div
                      key={rb.id}
                      className="py-3 flex items-center justify-between gap-3 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-white truncate">
                          {rb.eventName}
                        </p>
                        <p className="text-xs text-slate-400 truncate">
                          {rb.userName} · {rb.bookingReference} ·{' '}
                          {formatDateTime(rb.bookedAt)}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-semibold text-white">
                          {formatCurrency(rb.totalPrice)}
                        </p>
                        <span
                          className={`text-[11px] font-semibold ${
                            rb.status === 'CONFIRMED'
                              ? 'text-emerald-400'
                              : 'text-rose-400'
                          }`}
                        >
                          {rb.status} ({rb.tickets})
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
