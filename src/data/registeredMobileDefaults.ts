import { RegisteredMobileUser } from '../types';

export const DEFAULT_REGISTERED_MOBILES: RegisteredMobileUser[] = [
  {
    id: 'mob-office',
    fullName: 'Anil Kumar Pandey (Principal / Office)',
    mobile: '7979826534',
    role: 'Principal',
    referenceCode: 'UMVG-ADMIN',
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
  {
    id: 'mob-teacher-demo',
    fullName: 'Sri Rajeshwar Prasad (Teacher)',
    mobile: '9431012345',
    role: 'Teacher',
    referenceCode: 'UMVG-STF-02',
    isActive: true,
  },
];

export function normalizeMobileNumber(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}
