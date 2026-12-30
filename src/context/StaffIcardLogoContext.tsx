import { createContext, useContext } from 'react';
import { DEFAULT_ICARD_LOGO } from '../data/logoDefaults';

/**
 * Provides the currently active Staff I-Card logo URL across all Staff/Principal
 * I-Card views and bulk PDF/JPG exporters.
 * Empty string '' indicates the Admin deleted the default logo and has not uploaded a replacement yet.
 */
export const StaffIcardLogoContext = createContext<string>(DEFAULT_ICARD_LOGO);

export function useStaffIcardLogo(): string {
  return useContext(StaffIcardLogoContext);
}
