import { create } from 'zustand';

interface CheckoutDraft {
  eventId: string | null;
  holdId: string | null;
  holdExpiresAt: string | null;
  selectedSeats: string[];
  offerId: string;
  setDraft: (patch: Partial<Omit<CheckoutDraft, 'setDraft' | 'clearDraft'>>) => void;
  clearDraft: () => void;
}

export const useCheckoutStore = create<CheckoutDraft>((set) => ({
  eventId: null,
  holdId: null,
  holdExpiresAt: null,
  selectedSeats: [],
  offerId: '',
  setDraft: (patch) => set((state) => ({ ...state, ...patch })),
  clearDraft: () =>
    set({
      eventId: null,
      holdId: null,
      holdExpiresAt: null,
      selectedSeats: [],
      offerId: '',
    }),
}));
