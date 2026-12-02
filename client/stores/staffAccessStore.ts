import { create } from 'zustand';
import api, { setStaffTenant } from '@/lib/api';
import type { StaffAccess, StaffCompany } from '@/types';

const storageKey = 'nexora-staff-company';

/** Drivers have their own app; the admin is for the other company roles. */
const adminRoles: ReadonlyArray<StaffCompany['role']> = ['owner', 'manager', 'staff'];

const readStoredCompany = (): string | null => {
  try {
    return localStorage.getItem(storageKey);
  } catch {
    return null;
  }
};

const storeCompany = (id: string) => {
  try {
    localStorage.setItem(storageKey, id);
  } catch {
    // Private mode or blocked storage: the choice lasts until the page is reloaded.
  }
};

/**
 * Where the signed-in staff member can work: their companies (one is chosen and sent as
 * X-Tenant-Id) and their platform permissions. The API checks both on every request; this only
 * decides what the admin shows.
 */
interface StaffAccessState {
  companies: StaffCompany[];
  platformPermissions: string[];
  companyId: string | null;
  loaded: boolean;
  fetchAccess: () => Promise<void>;
  selectCompany: (id: string) => void;
  reset: () => void;
}

export const useStaffAccessStore = create<StaffAccessState>((set, get) => ({
  companies: [],
  platformPermissions: [],
  companyId: null,
  loaded: false,
  fetchAccess: async () => {
    try {
      const { data } = await api.get<StaffAccess>('/auth/staff/access');
      const companies = data.companies.filter((company) => adminRoles.includes(company.role));
      const stored = readStoredCompany();
      const companyId = companies.find((company) => company.id === stored)?.id ?? companies[0]?.id ?? null;
      setStaffTenant(companyId);
      set({ companies, platformPermissions: data.platform.permissions, companyId, loaded: true });
    } catch {
      setStaffTenant(null);
      set({ companies: [], platformPermissions: [], companyId: null, loaded: true });
    }
  },
  selectCompany: (id) => {
    if (!get().companies.some((company) => company.id === id)) return;
    storeCompany(id);
    setStaffTenant(id);
    set({ companyId: id });
  },
  reset: () => {
    setStaffTenant(null);
    set({ companies: [], platformPermissions: [], companyId: null, loaded: false });
  },
}));
