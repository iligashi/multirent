import { create } from 'zustand';
import api, { setStaffTenant, setSupportSession } from '@/lib/api';
import type { StaffAccess, StaffCompany, SupportSession } from '@/types';

const storageKey = 'nexora-staff-company';
const supportStorageKey = 'nexora-support-session';

/** Drivers have their own app; the admin is for the other company roles. */
const adminRoles: ReadonlyArray<StaffCompany['role']> = ['owner', 'manager', 'staff'];

const readStored = (storage: () => Storage, key: string): string | null => {
  try {
    return storage().getItem(key);
  } catch {
    return null;
  }
};

const writeStored = (storage: () => Storage, key: string, value: string | null) => {
  try {
    if (value === null) storage().removeItem(key);
    else storage().setItem(key, value);
  } catch {
    // Private mode or blocked storage: the choice lasts until the page is reloaded.
  }
};

const local = () => localStorage;
// Per tab: a support session is not carried into other tabs or later browser sessions.
const perTab = () => sessionStorage;

/**
 * Where the signed-in staff member can work: their companies (one is chosen and sent as
 * X-Tenant-Id), their platform permissions, and an open support session of the platform
 * (sent as X-Support-Session instead). The API checks all of it on every request; this only
 * decides what the admin shows.
 */
interface StaffAccessState {
  companies: StaffCompany[];
  platformPermissions: string[];
  companyId: string | null;
  supportSession: SupportSession | null;
  loaded: boolean;
  fetchAccess: () => Promise<void>;
  selectCompany: (id: string) => void;
  startSupport: (session: SupportSession) => void;
  /** Ends the session on the API; the admin leaves it even if that fails (it expires anyway). */
  endSupport: () => Promise<void>;
  /** Leaves a session that already ended or expired. */
  clearSupport: () => void;
  reset: () => void;
}

/** The open session the tab was using, if the API still lists it. */
const restoreSupport = async (permissions: string[]): Promise<SupportSession | null> => {
  const stored = readStored(perTab, supportStorageKey);
  if (!stored || !permissions.includes('platform.support.read')) return null;
  try {
    const { data } = await api.get<{ support_sessions: SupportSession[] }>('/platform/support-sessions');
    return data.support_sessions.find((session) => session.id === stored) ?? null;
  } catch {
    return null;
  }
};

/**
 * Whether the member works only at some branches of the chosen company (ADR 18 in nexorarent-api).
 * A support session always covers the whole company.
 */
export const selectBranchScoped = (state: Pick<StaffAccessState, 'companies' | 'companyId' | 'supportSession'>) =>
  !state.supportSession && Array.isArray(state.companies.find((c) => c.id === state.companyId)?.branch_ids);

export const useStaffAccessStore = create<StaffAccessState>((set, get) => ({
  companies: [],
  platformPermissions: [],
  companyId: null,
  supportSession: null,
  loaded: false,
  fetchAccess: async () => {
    try {
      const { data } = await api.get<StaffAccess>('/auth/staff/access');
      const companies = data.companies.filter((company) => adminRoles.includes(company.role));
      const stored = readStored(local, storageKey);
      const companyId = companies.find((company) => company.id === stored)?.id ?? companies[0]?.id ?? null;
      const supportSession = await restoreSupport(data.platform.permissions);
      if (!supportSession) writeStored(perTab, supportStorageKey, null);
      setStaffTenant(companyId);
      setSupportSession(supportSession?.id ?? null);
      set({ companies, platformPermissions: data.platform.permissions, companyId, supportSession, loaded: true });
    } catch {
      setStaffTenant(null);
      setSupportSession(null);
      set({ companies: [], platformPermissions: [], companyId: null, supportSession: null, loaded: true });
    }
  },
  selectCompany: (id) => {
    if (!get().companies.some((company) => company.id === id)) return;
    writeStored(local, storageKey, id);
    setStaffTenant(id);
    set({ companyId: id });
  },
  startSupport: (session) => {
    writeStored(perTab, supportStorageKey, session.id);
    setSupportSession(session.id);
    set({ supportSession: session });
  },
  endSupport: async () => {
    const session = get().supportSession;
    get().clearSupport();
    if (!session) return;
    try {
      await api.post(`/platform/support-sessions/${session.id}/end`);
    } catch {
      // Already ended or expired: nothing is left open.
    }
  },
  clearSupport: () => {
    writeStored(perTab, supportStorageKey, null);
    setSupportSession(null);
    set({ supportSession: null });
  },
  reset: () => {
    writeStored(perTab, supportStorageKey, null);
    setStaffTenant(null);
    setSupportSession(null);
    set({ companies: [], platformPermissions: [], companyId: null, supportSession: null, loaded: false });
  },
}));
