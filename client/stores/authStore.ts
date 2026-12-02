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
  /** Signs in, or for a user with two-factor sign-in on returns the token of the code step. */
  staffLogin: (email: string, password: string) => Promise<{ mfaToken: string } | null>;
  /** The second step: a code from the authenticator app, or a recovery code. */
  staffLoginMfa: (mfaToken: string, proof: { code: string } | { recovery_code: string }) => Promise<void>;
  /** A new access token for the signed-in staff user, after two-factor sign-in was turned on. */
  setStaffSession: (accessToken: string, user: User) => void;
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
    if (data.mfa_required) return { mfaToken: data.mfa_token as string };
    setAccessToken(data.accessToken, 'staff');
    set({ staffUser: data.user, isLoading: false });
    return null;
  },
  staffLoginMfa: async (mfaToken, proof) => {
    const { data } = await api.post('/auth/staff/login/mfa', { mfa_token: mfaToken, ...proof });
    setAccessToken(data.accessToken, 'staff');
    set({ staffUser: data.user, isLoading: false });
  },
  setStaffSession: (accessToken, user) => {
    setAccessToken(accessToken, 'staff');
    set({ staffUser: user });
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
