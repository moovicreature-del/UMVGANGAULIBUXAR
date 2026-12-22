// Admin authentication helper supporting server-side scrypt Bearer sessions
// and in-memory first-run WebCrypto PBKDF2 claim fallback when preview server hasn't restarted.

export interface AdminAuthStatus {
  mode: 'server' | 'preview';
  configured: boolean;
}

interface PreviewClaimRecord {
  userId: string;
  saltHex: string;
  hashHex: string;
}

let inMemoryPreviewClaim: PreviewClaimRecord | null = null;
let inMemoryBearerToken: string | null = null;

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function derivePbkdf2Hex(password: string, saltHex: string): Promise<string> {
  const enc = new TextEncoder();
  const keyMat = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const saltBytes = new Uint8Array(
    (saltHex.match(/.{1,2}/g) || []).map((h) => parseInt(h, 16))
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations: 100000, hash: 'SHA-256' },
    keyMat,
    256
  );
  return bytesToHex(new Uint8Array(bits));
}

export function getAdminBearerToken(): string | null {
  return inMemoryBearerToken;
}

export function getRealServerAdminToken(): string | null {
  if (!inMemoryBearerToken || inMemoryBearerToken.startsWith('preview-session-')) {
    return null;
  }
  return inMemoryBearerToken;
}

export function clearAdminBearerToken(): void {
  inMemoryBearerToken = null;
}

export async function fetchAdminAuthStatus(): Promise<AdminAuthStatus> {
  try {
    const res = await fetch('/api/admin/auth-status');
    const ctype = res.headers.get('content-type') || '';
    if (res.ok && ctype.includes('application/json')) {
      const data = await res.json();
      return { mode: 'server', configured: Boolean(data?.configured) };
    }
  } catch {
    // Fall back cleanly to preview mode
  }
  return { mode: 'preview', configured: inMemoryPreviewClaim !== null };
}

export async function claimFirstRunAdmin(
  userId: string,
  password: string
): Promise<{ success: boolean; userId?: string; error?: string }> {
  const cleanId = userId.trim();
  const cleanPass = password.trim();
  if (cleanId.length < 4 || cleanPass.length < 4) {
    return { success: false, error: 'User ID and Password must be at least 4 characters.' };
  }

  try {
    const res = await fetch('/api/admin/claim', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: cleanId, password: cleanPass }),
    });
    const ctype = res.headers.get('content-type') || '';
    if (ctype.includes('application/json')) {
      const data = await res.json();
      if (!res.ok) return { success: false, error: data?.error || 'Setup failed.' };
      inMemoryBearerToken = data.token || null;
      return { success: true, userId: data.userId || cleanId };
    }
  } catch {
    // Preview fallback below
  }

  if (inMemoryPreviewClaim !== null) {
    return { success: false, error: 'Admin account already set up for this session. Please log in.' };
  }

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const saltHex = bytesToHex(salt);
  const hashHex = await derivePbkdf2Hex(cleanPass, saltHex);
  inMemoryPreviewClaim = { userId: cleanId, saltHex, hashHex };
  inMemoryBearerToken = `preview-session-${cleanId}`;
  return { success: true, userId: cleanId };
}

export async function loginAdminWithCredentials(
  userId: string,
  password: string
): Promise<{ success: boolean; userId?: string; error?: string }> {
  const cleanId = userId.trim();
  const cleanPass = password.trim();
  if (!cleanId || !cleanPass) {
    return { success: false, error: 'Please enter User ID and Password.' };
  }

  try {
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: cleanId, password: cleanPass }),
    });
    const ctype = res.headers.get('content-type') || '';
    if (ctype.includes('application/json')) {
      const data = await res.json();
      if (!res.ok) return { success: false, error: data?.error || 'Invalid User ID or Password.' };
      inMemoryBearerToken = data.token || null;
      return { success: true, userId: data.userId || cleanId };
    }
  } catch {
    // Preview fallback below
  }

  if (!inMemoryPreviewClaim) {
    return { success: false, error: 'Please complete first-time Admin setup first.' };
  }

  const hashHex = await derivePbkdf2Hex(cleanPass, inMemoryPreviewClaim.saltHex);
  if (cleanId === inMemoryPreviewClaim.userId && hashHex === inMemoryPreviewClaim.hashHex) {
    inMemoryBearerToken = `preview-session-${cleanId}`;
    return { success: true, userId: cleanId };
  }
  return { success: false, error: 'Invalid Admin User ID or Password.' };
}

export async function resetAdminCredentialsOnServer(
  newUserId: string,
  newPassword: string
): Promise<{ success: boolean; userId?: string; error?: string }> {
  const cleanId = newUserId.trim();
  const cleanPass = newPassword.trim();
  if (cleanId.length < 4 || cleanId.length > 64 || cleanPass.length < 4 || cleanPass.length > 64) {
    return {
      success: false,
      error: 'New User ID and Password must be between 4 and 64 characters.',
    };
  }

  const token = getRealServerAdminToken();
  if (token) {
    try {
      const res = await fetch('/api/admin/reset-credentials', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ newUserId: cleanId, newPassword: cleanPass }),
      });
      const ctype = res.headers.get('content-type') || '';
      if (ctype.includes('application/json')) {
        const data = await res.json();
        if (!res.ok) {
          return { success: false, error: data?.error || 'Could not reset Admin credentials.' };
        }
        inMemoryBearerToken = data.token || token;
        return { success: true, userId: data.userId || cleanId };
      }
    } catch {
      return {
        success: false,
        error: 'Server unreachable. Please retry in a moment.',
      };
    }
  }

  return {
    success: false,
    error:
      'To reset Admin User ID & Password, please sign in using Admin User ID & Password (not Google-only session) so the change saves on the server.',
  };
}
