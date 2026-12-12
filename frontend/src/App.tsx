import { Link, Route, Routes } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { AuthProvider } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AdminEventsPage } from './pages/AdminEventsPage';
import { AdminOffersPage } from './pages/AdminOffersPage';
import { EventDetailsPage } from './pages/EventDetailsPage';
import { ExploreEventsPage } from './pages/ExploreEventsPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { MyBookingsPage } from './pages/MyBookingsPage';
import { MyTicketsPage } from './pages/MyTicketsPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { ProfilePage } from './pages/ProfilePage';
import { RegisterPage } from './pages/RegisterPage';
import { WishlistPage } from './pages/WishlistPage';
import { AdminRoute, ProtectedRoute } from './routes/RouteGuards';

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <NotificationProvider>
            <div className="min-h-screen bg-slate-950 text-slate-100 transition-colors">
            <Navbar />
            <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-8">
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
                  <Route path="/notifications" element={<NotificationsPage />} />
                  <Route path="/profile" element={<ProfilePage />} />
                </Route>

                <Route element={<AdminRoute />}>
                  <Route path="/admin" element={<AdminDashboardPage />} />
                  <Route path="/admin/events" element={<AdminEventsPage />} />
                  <Route path="/admin/offers" element={<AdminOffersPage />} />
                </Route>
              </Routes>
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
  );
}
