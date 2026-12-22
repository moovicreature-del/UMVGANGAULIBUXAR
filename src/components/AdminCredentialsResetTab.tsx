import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Library,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { StaffMember } from '../types';
import { LibrarianAccount } from '../types/library';

interface AdminCredentialsResetTabProps {
  adminSessionId: string | null;
  adminGoogleEmail: string | null;
  staffList: StaffMember[];
  librarianAccounts: LibrarianAccount[];
  onResetAdminCredentials: (
    newUserId: string,
    newPassword: string
  ) => Promise<{ success: boolean; userId?: string; error?: string }>;
  onUpdateStaff: (member: StaffMember) => Promise<unknown>;
  onSetStaffPassword: (
    staffId: string,
    password: string,
    reset?: boolean
  ) => Promise<{ success: boolean; error?: string }>;
  onResetLibrarianCredentials: (
    oldId: string,
    newUserId: string,
    newPassword: string
  ) => Promise<{ ok: boolean; messageEn: string; messageHi: string }>;
  onNotify: (msg: string) => void;
}

const inputCls =
  'w-full px-3 py-2 text-xs sm:text-sm bg-white border border-[#D6CEBE] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/30 focus:border-[#1E3A8A]';

export const AdminCredentialsResetTab: React.FC<AdminCredentialsResetTabProps> = ({
  adminSessionId,
  adminGoogleEmail,
  staffList,
  librarianAccounts,
  onResetAdminCredentials,
  onUpdateStaff,
  onSetStaffPassword,
  onResetLibrarianCredentials,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState<'admin' | 'staff' | 'librarians'>('admin');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Admin reset form
  const [adminNewId, setAdminNewId] = useState(adminSessionId || '');
  const [adminNewPass, setAdminNewPass] = useState('');
  const [adminConfirmPass, setAdminConfirmPass] = useState('');
  const [showAdminPass, setShowAdminPass] = useState(false);
  const [adminBusy, setAdminBusy] = useState(false);

  // Staff reset state
  const [staffSearch, setStaffSearch] = useState('');
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  const [staffDraftCode, setStaffDraftCode] = useState('');
  const [staffDraftPass, setStaffDraftPass] = useState('');
  const [staffBusyId, setStaffBusyId] = useState<string | null>(null);

  // Librarian reset state
  const [libSearch, setLibSearch] = useState('');
  const [editingLibId, setEditingLibId] = useState<string | null>(null);
  const [libDraftUserId, setLibDraftUserId] = useState('');
  const [libDraftPass, setLibDraftPass] = useState('');
  const [libBusyId, setLibBusyId] = useState<string | null>(null);

  const filteredStaff = useMemo(() => {
    const q = staffSearch.trim().toLowerCase();
    if (!q) return staffList;
    return staffList.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.staffCode.toLowerCase().includes(q) ||
        (s.mobileForIdCard || '').toLowerCase().includes(q) ||
        (s.designation || '').toLowerCase().includes(q)
    );
  }, [staffList, staffSearch]);

  const filteredLibrarians = useMemo(() => {
    const q = libSearch.trim().toLowerCase();
    if (!q) return librarianAccounts;
    return librarianAccounts.filter(
      (l) =>
        l.fullName.toLowerCase().includes(q) ||
        l.userId.toLowerCase().includes(q) ||
        l.mobile.toLowerCase().includes(q)
    );
  }, [librarianAccounts, libSearch]);

  const handleAdminReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (adminNewId.trim().length < 4) {
      setFeedback({ kind: 'err', text: 'Admin User ID must be at least 4 characters.' });
      return;
    }
    if (adminNewPass.trim().length < 4) {
      setFeedback({ kind: 'err', text: 'Admin Password must be at least 4 characters.' });
      return;
    }
    if (adminNewPass.trim() !== adminConfirmPass.trim()) {
      setFeedback({ kind: 'err', text: 'New Password and Confirm Password do not match.' });
      return;
    }
    setAdminBusy(true);
    const res = await onResetAdminCredentials(adminNewId.trim(), adminNewPass.trim());
    setAdminBusy(false);
    if (!res.success) {
      setFeedback({ kind: 'err', text: res.error || 'Could not reset Admin credentials.' });
      return;
    }
    setAdminNewPass('');
    setAdminConfirmPass('');
    const msg = `Admin User ID & Password reset successfully! New User ID: ${res.userId || adminNewId.trim()}`;
    setFeedback({ kind: 'ok', text: msg });
    onNotify(msg);
  };

  const handleSaveStaffCredentials = async (member: StaffMember) => {
    setFeedback(null);
    const nextCode = staffDraftCode.trim();
    const nextPass = staffDraftPass.trim();
    if (!nextCode) {
      setFeedback({ kind: 'err', text: 'Staff Code (User ID) cannot be empty.' });
      return;
    }
    if (nextPass && nextPass.length < 4) {
      setFeedback({
        kind: 'err',
        text: 'New Staff Password must be at least 4 characters (or leave blank to keep current password).',
      });
      return;
    }

    setStaffBusyId(member.id);
    if (nextCode !== member.staffCode) {
      await onUpdateStaff({ ...member, staffCode: nextCode });
    }
    if (nextPass) {
      const pwRes = await onSetStaffPassword(member.id, nextPass, false);
      if (!pwRes.success) {
        setStaffBusyId(null);
        setFeedback({ kind: 'err', text: pwRes.error || 'Could not update staff password.' });
        return;
      }
    }
    setStaffBusyId(null);
    setEditingStaffId(null);
    setStaffDraftPass('');
    const msg = `Updated credentials for ${member.name} (User ID: ${nextCode}${nextPass ? ' · Password reset' : ''}).`;
    setFeedback({ kind: 'ok', text: msg });
    onNotify(msg);
  };

  const handleClearStaffPassword = async (member: StaffMember) => {
    setFeedback(null);
    setStaffBusyId(member.id);
    const res = await onSetStaffPassword(member.id, '', true);
    setStaffBusyId(null);
    if (!res.success) {
      setFeedback({ kind: 'err', text: res.error || 'Could not clear staff password.' });
      return;
    }
    const msg = `Password cleared for ${member.name}. They can now set a new password via First-Time Password Setup.`;
    setFeedback({ kind: 'ok', text: msg });
    onNotify(msg);
  };

  const handleSaveLibrarianCredentials = async (acc: LibrarianAccount) => {
    setFeedback(null);
    setLibBusyId(acc.id);
    const res = await onResetLibrarianCredentials(acc.id, libDraftUserId, libDraftPass);
    setLibBusyId(null);
    if (!res.ok) {
      setFeedback({ kind: 'err', text: `${res.messageEn} / ${res.messageHi}` });
      return;
    }
    setEditingLibId(null);
    setLibDraftPass('');
    setFeedback({ kind: 'ok', text: `${res.messageEn} · ${res.messageHi}` });
    onNotify(res.messageEn);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4">
        <div>
          <h3 className="text-base font-bold text-[#1E3A8A] flex items-center gap-2">
            <KeyRound className="w-5 h-5" />
            <span>Reset User ID &amp; Password (All Users) · सभी के User ID व Password रीसेट</span>
          </h3>
          <p className="text-xs text-[#57534E] mt-0.5">
            Reset login User ID and Password securely for <strong>Admin</strong>,{' '}
            <strong>Staff / Teachers / Class Teachers</strong>, and{' '}
            <strong>School Librarians</strong> from one place. Passwords are always stored as salted
            cryptographic hashes — never in plain text.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setSubTab('admin');
              setFeedback(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border ${
              subTab === 'admin'
                ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                : 'bg-[#FBF9F5] text-[#44403C] border-[#D6CEBE] hover:bg-[#F2EDE4]'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Admin Login ID/Pass</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSubTab('staff');
              setFeedback(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border ${
              subTab === 'staff'
                ? 'bg-[#15803D] text-white border-[#15803D]'
                : 'bg-[#FBF9F5] text-[#44403C] border-[#D6CEBE] hover:bg-[#F2EDE4]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Staff &amp; Class Teachers ({staffList.length})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSubTab('librarians');
              setFeedback(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border ${
              subTab === 'librarians'
                ? 'bg-[#6D28D9] text-white border-[#6D28D9]'
                : 'bg-[#FBF9F5] text-[#44403C] border-[#D6CEBE] hover:bg-[#F2EDE4]'
            }`}
          >
            <Library className="w-3.5 h-3.5" />
            <span>School Librarians ({librarianAccounts.length})</span>
          </button>
        </div>

        {feedback && (
          <div
            className={`p-3 rounded-lg border text-xs font-semibold flex items-start gap-2 ${
              feedback.kind === 'ok'
                ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
                : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
            }`}
          >
            {feedback.kind === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}
      </div>

      {/* SECTION 1: ADMIN CREDENTIALS RESET */}
      {subTab === 'admin' && (
        <form
          onSubmit={handleAdminReset}
          className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4 max-w-xl"
        >
          <div className="space-y-1">
            <h4 className="text-sm font-bold text-[#1C1917]">
              Reset Admin Login User ID &amp; Password
            </h4>
            <p className="text-xs text-[#57534E]">
              Active Admin Session:{' '}
              <strong>{adminSessionId || adminGoogleEmail || 'Admin'}</strong>
              {adminGoogleEmail ? ` (Google Sync: ${adminGoogleEmail})` : ''}
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-[#44403C] mb-1">
                New Admin User ID * (min 4 characters)
              </label>
              <input
                value={adminNewId}
                onChange={(e) => setAdminNewId(e.target.value)}
                placeholder="e.g. principal_umvg"
                className={inputCls}
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#44403C] mb-1">
                New Admin Password * (min 4 characters)
              </label>
              <div className="relative">
                <input
                  type={showAdminPass ? 'text' : 'password'}
                  value={adminNewPass}
                  onChange={(e) => setAdminNewPass(e.target.value)}
                  className={`${inputCls} pr-10`}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowAdminPass((p) => !p)}
                  aria-label="Toggle password visibility"
                  className="absolute right-2.5 top-2 text-[#78716C] hover:text-[#1C1917]"
                >
                  {showAdminPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#44403C] mb-1">
                Confirm New Password *
              </label>
              <input
                type={showAdminPass ? 'text' : 'password'}
                value={adminConfirmPass}
                onChange={(e) => setAdminConfirmPass(e.target.value)}
                className={inputCls}
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={adminBusy}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554] disabled:opacity-50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{adminBusy ? 'Resetting...' : 'Reset Admin User ID & Password'}</span>
          </button>
        </form>
      )}

      {/* SECTION 2: STAFF & CLASS TEACHERS CREDENTIALS RESET */}
      {subTab === 'staff' && (
        <div className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-[#1C1917]">
              Staff / Teachers / Class Teachers — Reset User ID (Staff Code) &amp; Password
            </h4>
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-[#78716C] absolute left-2.5 top-2.5" />
              <input
                value={staffSearch}
                onChange={(e) => setStaffSearch(e.target.value)}
                placeholder="Search name, code, mobile..."
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-[#D6CEBE] rounded-lg"
              />
            </div>
          </div>

          <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
            {filteredStaff.length === 0 ? (
              <p className="text-xs text-[#78716C] py-6 text-center">No staff members found.</p>
            ) : (
              filteredStaff.map((s) => {
                const isEditing = editingStaffId === s.id;
                const isBusy = staffBusyId === s.id;
                return (
                  <div
                    key={s.id}
                    className="border border-[#E5E0D8] rounded-xl p-3.5 bg-[#FBF9F5] space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-xs sm:text-sm text-[#1C1917]">
                          {s.name}{' '}
                          <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-[#EFF6FF] text-[#1E3A8A] border border-[#BFDBFE]">
                            ID: {s.staffCode}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#57534E]">
                          {s.designation}
                          {s.isClassTeacher && s.assignedClass
                            ? ` · Class Teacher (${s.assignedClass})`
                            : ''}
                          {s.mobileForIdCard ? ` · Mobile: ${s.mobileForIdCard}` : ''}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            if (isEditing) {
                              setEditingStaffId(null);
                              setStaffDraftPass('');
                            } else {
                              setEditingStaffId(s.id);
                              setStaffDraftCode(s.staffCode);
                              setStaffDraftPass('');
                            }
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534]"
                        >
                          <KeyRound className="w-3 h-3" />
                          <span>{isEditing ? 'Close' : 'Reset ID / Password'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleClearStaffPassword(s)}
                          className="px-2.5 py-1.5 text-xs font-semibold text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-lg hover:bg-[#FEF3C7]"
                        >
                          Clear Password
                        </button>
                      </div>
                    </div>

                    {isEditing && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-[#E5E0D8]">
                        <input
                          value={staffDraftCode}
                          onChange={(e) => setStaffDraftCode(e.target.value)}
                          placeholder="New Staff Code (User ID)"
                          className={inputCls}
                        />
                        <input
                          type="password"
                          value={staffDraftPass}
                          onChange={(e) => setStaffDraftPass(e.target.value)}
                          placeholder="New Password (blank = keep)"
                          className={inputCls}
                        />
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleSaveStaffCredentials(s)}
                          className="px-3 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554] disabled:opacity-50"
                        >
                          {isBusy ? 'Saving...' : 'Save New ID & Password'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* SECTION 3: LIBRARIANS CREDENTIALS RESET */}
      {subTab === 'librarians' && (
        <div className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-[#1C1917]">
              School Librarians — Reset User ID &amp; Password
            </h4>
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-[#78716C] absolute left-2.5 top-2.5" />
              <input
                value={libSearch}
                onChange={(e) => setLibSearch(e.target.value)}
                placeholder="Search librarian name / ID..."
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-[#D6CEBE] rounded-lg"
              />
            </div>
          </div>

          <div className="space-y-2.5">
            {filteredLibrarians.length === 0 ? (
              <p className="text-xs text-[#78716C] py-6 text-center">
                No registered Librarians found yet.
              </p>
            ) : (
              filteredLibrarians.map((acc) => {
                const isEditing = editingLibId === acc.id;
                const isBusy = libBusyId === acc.id;
                return (
                  <div
                    key={acc.id}
                    className="border border-[#E5E0D8] rounded-xl p-3.5 bg-[#FBF9F5] space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-bold text-xs sm:text-sm text-[#1C1917]">
                          {acc.fullName}{' '}
                          <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-[#EFF6FF] text-[#1E3A8A] border border-[#BFDBFE]">
                            ID: {acc.userId}
                          </span>{' '}
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-white border border-[#D6CEBE] text-[#44403C]">
                            {acc.status}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#57534E]">
                          Mobile: {acc.mobile}
                          {acc.designation ? ` · ${acc.designation}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          if (isEditing) {
                            setEditingLibId(null);
                            setLibDraftPass('');
                          } else {
                            setEditingLibId(acc.id);
                            setLibDraftUserId(acc.userId);
                            setLibDraftPass('');
                          }
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-[#6D28D9] rounded-lg hover:bg-[#5B21B6]"
                      >
                        <KeyRound className="w-3 h-3" />
                        <span>{isEditing ? 'Close' : 'Reset ID / Password'}</span>
                      </button>
                    </div>

                    {isEditing && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-[#E5E0D8]">
                        <input
                          value={libDraftUserId}
                          onChange={(e) => setLibDraftUserId(e.target.value)}
                          placeholder="New User ID (min 4 chars)"
                          className={inputCls}
                        />
                        <input
                          type="password"
                          value={libDraftPass}
                          onChange={(e) => setLibDraftPass(e.target.value)}
                          placeholder="New Password (min 6, blank = keep)"
                          className={inputCls}
                        />
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleSaveLibrarianCredentials(acc)}
                          className="px-3 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554] disabled:opacity-50"
                        >
                          {isBusy ? 'Saving...' : 'Save New ID & Password'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
