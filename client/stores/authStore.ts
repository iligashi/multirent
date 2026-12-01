import { create } from 'zustand';
import api, { setAccessToken } from '@/lib/api';
import type { User } from '@/types';

/**
 * The store's customer (`user`) and the admin's staff member (`staffUser`) are separate
 * sessions: a staff identity is not a customer of the store, and the reverse.
 */
interface AuthState {
  user: User | null;
  staffUser: User | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: { email: string; password: string; first_name: string; last_name: string; phone?: string }) => Promise<void>;
  logout: () => void;
  staffLogin: (email: string, password: string) => Promise<void>;
  staffLogout: () => void;
  fetchStaffUser: () => Promise<void>;
}

const clearCookie = (path: string) => {
  api.post(path).catch((error: unknown) => {
    console.error('Failed to clear the refresh-token cookie:', error);
  });
};

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  staffUser: null,
  isLoading: true,
  login: async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    setAccessToken(data.accessToken, 'customer');
    set({ user: data.user });
  },
  register: async (formData) => {
    const { data } = await api.post('/auth/register', formData);
    setAccessToken(data.accessToken, 'customer');
    set({ user: data.user });
  },
  logout: () => {
    setAccessToken(null, 'customer');
    set({ user: null });
    clearCookie('/auth/logout');
  },
  staffLogin: async (email, password) => {
    const { data } = await api.post('/auth/staff/login', { email, password });
    setAccessToken(data.accessToken, 'staff');
    set({ staffUser: data.user, isLoading: false });
  },
  staffLogout: () => {
    setAccessToken(null, 'staff');
    set({ staffUser: null });
    clearCookie('/auth/staff/logout');
  },
  // Called from the admin area, so the request uses (and if needed renews) the staff session.
  fetchStaffUser: async () => {
    try {
      const { data } = await api.get('/auth/me');
      set({ staffUser: data.user, isLoading: false });
    } catch {
      set({ staffUser: null, isLoading: false });
    }
  },
}));
