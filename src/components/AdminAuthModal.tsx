import React, { useEffect, useState } from 'react';
import { AlertTriangle, KeyRound, Lock, ShieldCheck, X } from 'lucide-react';
import { fetchAdminAuthStatus } from '../utils/adminAuthClient';
import { SubmitFingerTap } from './SubmitFingerTap';

interface GoogleLoginResult {
  success: boolean;
  error?: string;
  errorCode?: string;
  unauthorizedDomain?: string;
}

interface AdminAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onClaimAdmin: (
    userId: string,
    password: string
  ) => Promise<{ success: boolean; userId?: string; error?: string }>;
  onLoginAdmin: (
    userId: string,
    password: string
  ) => Promise<{ success: boolean; userId?: string; error?: string }>;
  onGoogleLogin: () => Promise<GoogleLoginResult>;
}

export const AdminAuthModal: React.FC<AdminAuthModalProps> = ({
  isOpen,
  onClose,
  onClaimAdmin,
  onLoginAdmin,
  onGoogleLogin,
}) => {
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [configured, setConfigured] = useState<boolean>(true);
  const [modeLabel, setModeLabel] = useState<'server' | 'preview'>('server');
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [unauthorizedDomain, setUnauthorizedDomain] = useState('');

  useEffect(() => {
    if (!isOpen) {
      setUserId('');
      setPassword('');
      setError('');
      setUnauthorizedDomain('');
      return;
    }
    let active = true;
    setLoadingStatus(true);
    setError('');
    setUnauthorizedDomain('');
    fetchAdminAuthStatus()
      .then((status) => {
        if (!active) return;
        setConfigured(status.configured);
        setModeLabel(status.mode);
      })
      .catch(() => {
        if (active) setError('Could not verify admin login status.');
      })
      .finally(() => {
        if (active) setLoadingStatus(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setUnauthorizedDomain('');
    setSubmitting(true);
    try {
      const res = configured
        ? await onLoginAdmin(userId, password)
        : await onClaimAdmin(userId, password);
      if (res.success) {
        setUserId('');
        setPassword('');
        onClose();
      } else {
        setError(res.error || 'Authentication failed.');
      }
    } catch {
      setError('Authentication failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="no-print fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-[#E5E0D8] rounded-xl max-w-md w-full p-6 space-y-5 shadow-lg max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between border-b border-[#E5E0D8] pb-3">
          <div className="space-y-1">
            <p className="text-xs uppercase tracking-widest text-[#9A3412] font-semibold">
              {configured ? 'Admin Access · एडमिन लॉगिन' : 'First-Time Admin Setup · प्रथम सेटअप'}
            </p>
            <h2 className="font-display text-xl font-bold text-[#1C1917]">
              {configured ? 'Principal / Admin Sign In' : 'Claim Admin User ID & Password'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg hover:bg-[#F5F0E6]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-3.5 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] space-y-2.5">
          <div className="space-y-0.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#1E3A8A]">
              Recommended · Cloud Auto-Sync Login
            </p>
            <p className="text-xs text-[#1E40AF]">
              AI Studio, Vercel Website Link, GitHub और App पर सभी बदलाव तुरंत ऑटो-सिंक करने के
              लिए Google (<span className="font-mono-tabular font-semibold">moovicreature@gmail.com</span>)
              से लॉगिन करें:
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={async () => {
              setError('');
              setUnauthorizedDomain('');
              setSubmitting(true);
              try {
                const res = await onGoogleLogin();
                if (res.success) {
                  setUserId('');
                  setPassword('');
                  onClose();
                } else {
                  setError(res.error || 'Google sign-in could not be completed. Please try again.');
                  if (res.errorCode === 'auth/unauthorized-domain' && res.unauthorizedDomain) {
                    setUnauthorizedDomain(res.unauthorizedDomain);
                  }
                }
              } catch {
                setError('Google sign-in could not be completed. Please try again.');
              } finally {
                setSubmitting(false);
              }
            }}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554] disabled:opacity-60"
          >
            <ShieldCheck className="w-4 h-4 text-[#FDE68A]" />
            <span>Sign In with Google (Cloud Auto-Sync · सभी जगह सिंक)</span>
          </button>

          {unauthorizedDomain && (
            <div className="p-3 rounded-lg bg-[#FFFBEB] border border-[#F59E0B] text-[11px] text-[#92400E] space-y-1.5">
              <p className="font-bold flex items-center gap-1.5 text-[#B45309]">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>Domain Authorization Required (एक बार की सेटिंग)</span>
              </p>
              <p>
                इस लिंक से Google Sign-In चालू करने के लिए Firebase Console में यह डोमेन जोड़ें:
              </p>
              <p className="px-2 py-1 rounded bg-white border border-[#FDE68A] font-mono-tabular font-bold text-[#1C1917] select-all">
                {unauthorizedDomain}
              </p>
              <p className="text-[10px] leading-relaxed">
                Firebase Console (<strong>gen-lang-client-0584352717</strong>) →{' '}
                <strong>Authentication</strong> → <strong>Settings</strong> →{' '}
                <strong>Authorized domains</strong> → <strong>Add domain</strong> में{' '}
                <span className="font-mono-tabular font-semibold">{unauthorizedDomain}</span> जोड़ें।
              </p>
            </div>
          )}
        </div>

        <div className="relative flex items-center py-0.5">
          <div className="flex-grow border-t border-[#E5E0D8]" />
          <span className="shrink mx-3 text-[10px] uppercase tracking-wider font-semibold text-[#78716C]">
            Or Admin User ID & Password
          </span>
          <div className="flex-grow border-t border-[#E5E0D8]" />
        </div>

        <p className="text-[11px] text-[#57534E] leading-relaxed -mt-2">
          User ID &amp; Password से किए गए बदलाव पहले इसी ब्राउज़र में सेव होते हैं और Google Sign-In
          कनेक्ट होते ही सभी लिंक व ऐप में ऑटोमैटिक सिंक हो जाते हैं।
        </p>

        {loadingStatus ? (
          <div className="py-6 text-center text-xs text-[#57534E]">
            Checking Admin authentication status...
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {!configured && (
              <div className="p-3 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#92400E] space-y-1">
                <p className="font-semibold flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 shrink-0" />
                  <span>First-Run Setup ({modeLabel === 'server' ? 'Server Verified' : 'Preview Session'})</span>
                </p>
                <p>
                  Enter your Admin User ID and Password to activate Admin Control. Any edits sync to
                  Cloud once Google Sign-In is connected.
                </p>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#44403C] mb-1">
                Admin User ID *
              </label>
              <input
                type="text"
                required
                autoComplete="username"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                placeholder="Enter Admin User ID"
                className="w-full px-3.5 py-2.5 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular focus:outline-none focus:border-[#1E3A8A]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#44403C] mb-1">
                Password *
              </label>
              <input
                type="password"
                required
                autoComplete={configured ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter Password"
                className="w-full px-3.5 py-2.5 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular focus:outline-none focus:border-[#1E3A8A]"
              />
            </div>

            {error && !unauthorizedDomain && (
              <div className="p-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="submit-finger-btn w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#1C1917] bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg hover:bg-[#F2EDE4] disabled:opacity-60"
            >
              <Lock className="w-4 h-4 text-[#9A3412]" />
              <span>
                {submitting
                  ? 'Verifying...'
                  : configured
                    ? 'Sign In with Admin User ID'
                    : 'Set Admin Credentials & Sign In'}
              </span>
              <SubmitFingerTap disabled={submitting} />
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
