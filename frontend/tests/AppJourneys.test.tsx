import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import App from '../src/App';

describe('Eventora Frontend User Journeys', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('renders login form and logs in a user', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.endsWith('/auth/login')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              token: 'fake-jwt',
              user: { id: 'u1', name: 'Aarav', email: 'aarav@test.com', role: 'USER', createdAt: new Date().toISOString() },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        );
      }
      if (url.endsWith('/events')) {
        return Promise.resolve(new Response(JSON.stringify({ events: [] }), { status: 200 }));
      }
      if (url.endsWith('/notifications')) {
        return Promise.resolve(new Response(JSON.stringify({ notifications: [] }), { status: 200 }));
      }
      if (url.endsWith('/notifications/unread-count')) {
        return Promise.resolve(new Response(JSON.stringify({ unreadCount: 0 }), { status: 200 }));
      }
      return Promise.resolve(new Response(JSON.stringify({}), { status: 200 }));
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter initialEntries={['/login']}>
        <App />
      </MemoryRouter>
    );

    const user = userEvent.setup();
    const emailInput = await screen.findByLabelText(/email/i);
    await user.type(emailInput, 'aarav@test.com');
    await user.type(screen.getByLabelText(/password/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(localStorage.getItem('eventora_token')).toBe('fake-jwt');
    });
  });

  it('disables Book button for sold-out events and enables it for available upcoming events', async () => {
    localStorage.setItem('eventora_token', 'fake-jwt');
    const future = new Date(Date.now() + 5 * 86400000).toISOString();

    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.endsWith('/auth/me')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              user: { id: 'u1', name: 'Aarav', email: 'aarav@test.com', role: 'USER', createdAt: future },
            }),
            { status: 200 }
          )
        );
      }
      if (url.includes('/events')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              events: [
                {
                  id: 'e1',
                  eventCode: 'EV-1',
                  name: 'Available Concert',
                  venue: 'Arena',
                  category: 'CONCERT',
                  dateTime: future,
                  ticketPrice: '500',
                  availableSeats: 10,
                  totalSeats: 10,
                },
                {
                  id: 'e2',
                  eventCode: 'EV-2',
                  name: 'Sold Out Expo',
                  venue: 'Hall',
                  category: 'CONFERENCE',
                  dateTime: future,
                  ticketPrice: '800',
                  availableSeats: 0,
                  totalSeats: 50,
                },
              ],
            }),
            { status: 200 }
          )
        );
      }
      if (url.endsWith('/wishlist')) {
        return Promise.resolve(new Response(JSON.stringify({ wishlist: [] }), { status: 200 }));
      }
      if (url.endsWith('/notifications')) {
        return Promise.resolve(new Response(JSON.stringify({ notifications: [] }), { status: 200 }));
      }
      if (url.endsWith('/notifications/unread-count')) {
        return Promise.resolve(new Response(JSON.stringify({ unreadCount: 0 }), { status: 200 }));
      }
      return Promise.resolve(new Response(JSON.stringify({}), { status: 200 }));
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter initialEntries={['/events']}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Available Concert')).toBeInTheDocument();
      expect(screen.getByText('Sold Out Expo')).toBeInTheDocument();
    });

    const bookButtons = screen.getAllByRole('button', { name: /book|sold out/i });
    expect(bookButtons[0]).toBeEnabled();
    expect(bookButtons[1]).toBeDisabled();
  });

  it('blocks non-admin USER from accessing /admin', async () => {
    localStorage.setItem('eventora_token', 'fake-jwt');
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.endsWith('/auth/me')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              user: { id: 'u1', name: 'Aarav', email: 'aarav@test.com', role: 'USER', createdAt: new Date().toISOString() },
            }),
            { status: 200 }
          )
        );
      }
      if (url.endsWith('/notifications')) {
        return Promise.resolve(new Response(JSON.stringify({ notifications: [] }), { status: 200 }));
      }
      if (url.endsWith('/notifications/unread-count')) {
        return Promise.resolve(new Response(JSON.stringify({ unreadCount: 0 }), { status: 200 }));
      }
      return Promise.resolve(new Response(JSON.stringify({ events: [] }), { status: 200 }));
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.queryByText(/admin dashboard/i)).not.toBeInTheDocument();
    });
  });

  it('toggles between dark and light theme and persists selection', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(JSON.stringify({}), { status: 200 }))
    );

    render(
      <MemoryRouter initialEntries={['/login']}>
        <App />
      </MemoryRouter>
    );

    const user = userEvent.setup();
    const toggleBtn = screen.getByRole('button', { name: /toggle color theme/i });
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    await user.click(toggleBtn);
    expect(document.documentElement.classList.contains('light')).toBe(true);
    expect(localStorage.getItem('eventora_theme')).toBe('light');
  });
});
