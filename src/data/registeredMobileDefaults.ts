import { RegisteredMobileUser } from '../types';

export const DEFAULT_REGISTERED_MOBILES: RegisteredMobileUser[] = [
  {
    id: 'mob-office',
    fullName: 'Anil Kumar Pandey (Principal / Office)',
    mobile: '7979826534',
    role: 'Principal',
    referenceCode: '72534786',
    isActive: true,
  },
  {
    id: 'mob-staff-staff-1797061081099-at5y8',
    fullName: 'Pratima Kumari Rai (TGT - हिंदी)',
    mobile: '6301549598',
    role: 'Teacher',
    referenceCode: '24195940',
    isActive: true,
  },
  {
    id: 'mob-staff-staff-1797425405138-7fzhn',
    fullName: 'Om Prakash Kumar (PGT - Political Science)',
    mobile: '9122731206',
    role: 'Teacher',
    referenceCode: '24225333',
    isActive: true,
  },
  {
    id: 'mob-student-demo',
    fullName: 'Aarav Kumar Singh (Class 10)',
    mobile: '9876543210',
    role: 'Student',
    referenceCode: 'UMVG-2026-001',
    isActive: true,
  },
];

export function normalizeMobileNumber(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}
