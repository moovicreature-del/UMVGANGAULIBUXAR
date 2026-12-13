export const DD_MM_YYYY_REGEX = /^(0[1-9]|[12][0-9]|3[01])\/(0[1-9]|1[0-2])\/\d{4}$/;

export function normalizeMobileDigits(raw?: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

export function isValidMobile10(raw?: string): boolean {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return false;
  if (digits.length === 10) return true;
  if (digits.length === 12 && digits.startsWith('91')) return true;
  if (digits.length === 11 && digits.startsWith('0')) return true;
  return false;
}

export function isValidOptionalMobile(raw?: string): boolean {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return true;
  return isValidMobile10(trimmed);
}

export function isValidOptionalEmail(raw?: string): boolean {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export function isValidDateDdMmYyyy(raw?: string): boolean {
  const val = String(raw || '').trim();
  if (!DD_MM_YYYY_REGEX.test(val)) return false;
  const [ddStr, mmStr, yyyyStr] = val.split('/');
  const dd = Number(ddStr);
  const mm = Number(mmStr);
  const yyyy = Number(yyyyStr);
  if (yyyy < 1960 || yyyy > 2099) return false;
  const dt = new Date(yyyy, mm - 1, dd);
  return (
    dt.getFullYear() === yyyy &&
    dt.getMonth() === mm - 1 &&
    dt.getDate() === dd
  );
}

export function extractYearFromDdMmYyyy(doj?: string, fallback = '2026'): string {
  const val = String(doj || '').trim();
  if (DD_MM_YYYY_REGEX.test(val)) {
    return val.slice(-4);
  }
  const yearMatch = val.match(/(19|20)\d{2}/);
  return yearMatch ? yearMatch[0] : fallback;
}

export function formatAnyDateToDdMmYyyy(raw?: string, fallbackYear = '2024'): string {
  const trimmed = String(raw || '').trim();
  if (DD_MM_YYYY_REGEX.test(trimmed)) return trimmed;
  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
  }
  const yr = (fallbackYear || '2024').match(/(19|20)\d{2}/)?.[0] || '2024';
  return `01/07/${yr}`;
}
