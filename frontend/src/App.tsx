import { lazy, Suspense } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { AuthProvider } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { AdminRoute, ProtectedRoute } from './routes/RouteGuards';

// Route-level code splitting for faster initial bundle load
const HomePage = lazy(() =>
  import('./pages/HomePage').then((m) => ({ default: m.HomePage }))
);
const LoginPage = lazy(() =>
  import('./pages/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const RegisterPage = lazy(() =>
  import('./pages/RegisterPage').then((m) => ({ default: m.RegisterPage }))
);
const ExploreEventsPage = lazy(() =>
  import('./pages/ExploreEventsPage').then((m) => ({
    default: m.ExploreEventsPage,
  }))
);
const EventDetailsPage = lazy(() =>
  import('./pages/EventDetailsPage').then((m) => ({
    default: m.EventDetailsPage,
  }))
);
const MyBookingsPage = lazy(() =>
  import('./pages/MyBookingsPage').then((m) => ({ default: m.MyBookingsPage }))
);
const MyTicketsPage = lazy(() =>
  import('./pages/MyTicketsPage').then((m) => ({ default: m.MyTicketsPage }))
);
const WishlistPage = lazy(() =>
  import('./pages/WishlistPage').then((m) => ({ default: m.WishlistPage }))
);
const NotificationsPage = lazy(() =>
  import('./pages/NotificationsPage').then((m) => ({
    default: m.NotificationsPage,
  }))
);
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);
const AdminDashboardPage = lazy(() =>
  import('./pages/AdminDashboardPage').then((m) => ({
    default: m.AdminDashboardPage,
  }))
);
const AdminEventsPage = lazy(() =>
  import('./pages/AdminEventsPage').then((m) => ({
    default: m.AdminEventsPage,
  }))
);
const AdminOffersPage = lazy(() =>
  import('./pages/AdminOffersPage').then((m) => ({
    default: m.AdminOffersPage,
  }))
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <NotificationProvider>
              <div className="min-h-screen bg-slate-950 text-slate-100 transition-colors">
                <Navbar />
                <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-8">
                  <ErrorBoundary>
                    <Suspense
                      fallback={
                        <div className="py-20 text-center text-sm text-slate-400">
                          Loading page...
                        </div>
                      }
                    >
                      <Routes>
                        <Route path="/" element={<HomePage />} />
                        <Route path="/login" element={<LoginPage />} />
                        <Route path="/register" element={<RegisterPage />} />

                        <Route element={<ProtectedRoute />}>
                          <Route path="/events" element={<ExploreEventsPage />} />
                          <Route path="/events/:id" element={<EventDetailsPage />} />
                          <Route path="/bookings" element={<MyBookingsPage />} />
                          <Route path="/tickets" element={<MyTicketsPage />} />
                          <Route path="/wishlist" element={<WishlistPage />} />
                          <Route
                            path="/notifications"
                            element={<NotificationsPage />}
                          />
                          <Route path="/profile" element={<ProfilePage />} />
                        </Route>

                        <Route element={<AdminRoute />}>
                          <Route path="/admin" element={<AdminDashboardPage />} />
                          <Route
                            path="/admin/events"
                            element={<AdminEventsPage />}
                          />
                          <Route
                            path="/admin/offers"
                            element={<AdminOffersPage />}
                          />
                        </Route>
                      </Routes>
                    </Suspense>
                  </ErrorBoundary>
                </main>
                <footer className="border-t border-slate-800/80 mt-12 py-8">
                  <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
                    <p className="font-medium text-slate-300">
                      EVENTORA — Event Discovery &amp; Ticket Booking Platform
                    </p>
                    <div className="flex flex-wrap items-center gap-5">
                      <Link to="/events" className="hover:text-white transition">
                        Explore Events
                      </Link>
                      <Link to="/bookings" className="hover:text-white transition">
                        My Bookings
                      </Link>
                      <Link to="/tickets" className="hover:text-white transition">
                        Digital Tickets
                      </Link>
                      <Link to="/wishlist" className="hover:text-white transition">
                        Wishlist
                      </Link>
                    </div>
                  </div>
                </footer>
              </div>
            </NotificationProvider>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
