import { createContext, useContext, type ReactNode } from 'react';
import { useFetch } from '../lib/hooks';
import type { Settings } from '../lib/types';

export const DEFAULT_SITE: Settings = {
  id: 1,
  company_name: 'Rence Homes Limited',
  tagline: 'Real Estate Redefined.',
  phone: '0700 288825',
  whatsapp: '254700288825',
  email: 'rencehomeslimited@gmail.com',
  listings_email: 'rencehomesltd@gmail.com',
  address: 'Philadelphia House, 4th Floor, Nairobi',
  registered: '3 November 2022',
  module_houses: false,
  module_stays: false,
  module_cars: false,
  facebook: '',
  instagram: '',
  updated_at: '',
};

interface SiteContextValue {
  settings: Settings;
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
}

const SiteContext = createContext<SiteContextValue>({ settings: DEFAULT_SITE, loading: true, error: null, reload: async () => {} });

export function SiteProvider({ children }: { children: ReactNode }) {
  const { data, loading, error, reload } = useFetch<Partial<Settings>>('/public-settings');
  return (
    <SiteContext.Provider value={{ settings: { ...DEFAULT_SITE, ...(data || {}) }, loading, error, reload }}>
      {children}
    </SiteContext.Provider>
  );
}

export const useSite = () => useContext(SiteContext);
