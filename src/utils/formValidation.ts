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
  if (yyyy < 1940 || yyyy > 2099) return false;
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

export function formatIsoToDdMmYyyyIfPresent(raw?: string): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
  }
  return trimmed;
}

export function formatDdMmYyyyToIsoIfValid(raw?: string): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  if (DD_MM_YYYY_REGEX.test(trimmed)) {
    const [dd, mm, yyyy] = trimmed.split('/');
    return `${yyyy}-${mm}-${dd}`;
  }
  return trimmed;
}

/**
 * Formats user typing in real time into DD/MM/YYYY with automatic slashes:
 * - Typing "15" -> "15/"
 * - Typing "1508" -> "15/08/"
 * - Typing "15082023" -> "15/08/2023"
 * - Preserves natural Backspace/Delete without trapping the cursor on "/"
 * - Converts pasted YYYY-MM-DD directly into DD/MM/YYYY
 */
export function formatDateInputDdMmYyyy(raw: string, prev = ''): string {
  const rawStr = String(raw || '');
  const isoPaste = rawStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoPaste) {
    return `${isoPaste[3]}/${isoPaste[2]}/${isoPaste[1]}`;
  }

  const digits = rawStr.replace(/\D/g, '').slice(0, 8);
  if (!digits) return '';

  const isDeleting = rawStr.length < String(prev || '').length;

  if (digits.length <= 2) {
    if (!isDeleting && digits.length === 2) {
      return `${digits}/`;
    }
    return digits;
  }

  if (digits.length <= 4) {
    const dd = digits.slice(0, 2);
    const mm = digits.slice(2);
    if (!isDeleting && digits.length === 4) {
      return `${dd}/${mm}/`;
    }
    return `${dd}/${mm}`;
  }

  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4, 8)}`;
}

/**
 * Auto-formats numeric date typing as DD/MM/YYYY while allowing named-month dates
 * (e.g. "16 Feb 2027") if the user explicitly types letters.
 */
export function formatFlexibleDateInputDdMmYyyy(raw: string, prev = ''): string {
  const rawStr = String(raw || '');
  if (/[a-zA-Z]/.test(rawStr)) {
    return rawStr;
  }
  return formatDateInputDdMmYyyy(rawStr, prev);
}

