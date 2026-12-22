import React, { useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Clock,
  Library,
  ShieldCheck,
  ShieldOff,
  Trash2,
} from 'lucide-react';
import { LibrarianAccount, LibrarianAccountStatus } from '../types/library';

interface AdminLibrariansTabProps {
  accounts: LibrarianAccount[];
  onUpdateStatus: (
    id: string,
    status: LibrarianAccountStatus,
    note?: string
  ) => Promise<{ ok: boolean; messageEn: string; messageHi: string }>;
  onDelete: (id: string) => Promise<{ ok: boolean; messageEn: string; messageHi: string }>;
  onNotify: (msg: string) => void;
}

export const AdminLibrariansTab: React.FC<AdminLibrariansTabProps> = ({
  accounts,
  onUpdateStatus,
  onDelete,
  onNotify,
}) => {
  const [filter, setFilter] = useState<'ALL' | LibrarianAccountStatus>('ALL');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const counts = useMemo(
    () => ({
      total: accounts.length,
      pending: accounts.filter((a) => a.status === 'Pending').length,
      approved: accounts.filter((a) => a.status === 'Approved' && a.isActive).length,
      deactivated: accounts.filter((a) => a.status === 'Deactivated' || (a.status === 'Approved' && !a.isActive)).length,
      rejected: accounts.filter((a) => a.status === 'Rejected').length,
    }),
    [accounts]
  );

  const visible = useMemo(() => {
    if (filter === 'ALL') return accounts;
    return accounts.filter((a) => a.status === filter);
  }, [accounts, filter]);

  const handleAction = async (
    acc: LibrarianAccount,
    status: LibrarianAccountStatus,
    label: string
  ) => {
    setActionError(null);
    setBusyId(acc.id);
    const res = await onUpdateStatus(acc.id, status);
    setBusyId(null);
    if (!res.ok) {
      setActionError(res.messageEn || 'Could not update librarian status.');
      return;
    }
    onNotify(res.messageEn || `Librarian ID "${acc.userId}" — ${label}.`);
  };

  return (
    <div className="space-y-5">
      {actionError && (
        <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs font-semibold text-[#991B1B]">
          {actionError}
        </div>
      )}
      <div className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#1E3A8A] flex items-center gap-2">
              <Library className="w-5 h-5" />
              <span>Librarian User ID &amp; Password Verification · लाइब्रेरियन आईडी सत्यापन</span>
            </h3>
            <p className="text-xs text-[#57534E] mt-0.5">
              Newly registered Librarian User IDs stay inactive until you click{' '}
              <strong>Approve &amp; Activate</strong>. You can <strong>Deactivate</strong> or{' '}
              <strong>Reactivate</strong> any Librarian ID anytime.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-lg bg-[#FFFBEB] border border-[#FDE68A]">
            <div className="text-[11px] font-semibold text-[#92400E]">Pending Verification</div>
            <div className="text-xl font-bold text-[#92400E]">{counts.pending}</div>
          </div>
          <div className="p-3 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0]">
            <div className="text-[11px] font-semibold text-[#166534]">Active / Approved</div>
            <div className="text-xl font-bold text-[#15803D]">{counts.approved}</div>
          </div>
          <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA]">
            <div className="text-[11px] font-semibold text-[#991B1B]">Deactivated</div>
            <div className="text-xl font-bold text-[#B91C1C]">{counts.deactivated}</div>
          </div>
          <div className="p-3 rounded-lg bg-[#F5F0E6] border border-[#E5E0D8]">
            <div className="text-[11px] font-semibold text-[#44403C]">Rejected</div>
            <div className="text-xl font-bold text-[#44403C]">{counts.rejected}</div>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 pt-1">
          {(['ALL', 'Pending', 'Approved', 'Deactivated', 'Rejected'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilter(st)}
              className={`px-3 py-1 rounded-md text-xs font-semibold border ${
                filter === st
                  ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                  : 'bg-[#FBF9F5] text-[#44403C] border-[#D6CEBE] hover:bg-[#F2EDE4]'
              }`}
            >
              {st === 'ALL' ? `All (${counts.total})` : st}
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="bg-white border border-[#E5E0D8] rounded-xl p-8 text-center text-sm text-[#78716C]">
          No Librarian registrations found for this filter.
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((acc) => {
            const isActiveApproved = acc.status === 'Approved' && acc.isActive;
            const isBusy = busyId === acc.id;
            return (
              <div
                key={acc.id}
                className="bg-white border border-[#E5E0D8] rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-[#1C1917]">{acc.fullName}</span>
                    <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-[#EFF6FF] text-[#1E3A8A] border border-[#BFDBFE]">
                      User ID: {acc.userId}
                    </span>
                    {isActiveApproved ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0]">
                        <CheckCircle2 className="w-3 h-3" />
                        Active &amp; Approved
                      </span>
                    ) : acc.status === 'Pending' ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]">
                        <Clock className="w-3 h-3" />
                        Pending Verification
                      </span>
                    ) : acc.status === 'Deactivated' ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]">
                        <ShieldOff className="w-3 h-3" />
                        Deactivated
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-[#F5F0E6] text-[#44403C] border border-[#D6CEBE]">
                        <Ban className="w-3 h-3" />
                        Rejected
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-[#57534E] flex flex-wrap gap-x-3 gap-y-0.5">
                    <span>Mobile: <strong>{acc.mobile}</strong></span>
                    {acc.staffCode && <span>Staff Code: {acc.staffCode}</span>}
                    {acc.designation && <span>Designation: {acc.designation}</span>}
                    {acc.qualification && <span>Qualification: {acc.qualification}</span>}
                    {acc.email && <span>Email: {acc.email}</span>}
                  </div>
                  <div className="text-[11px] text-[#78716C]">
                    Registered: {new Date(acc.createdAtMs).toLocaleString('en-IN')}
                    {acc.approvedBy ? ` · Last updated by: ${acc.approvedBy}` : ''}
                    {' · '}Password stored securely (SHA-256 salted hash)
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {!isActiveApproved && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleAction(acc, 'Approved', 'Approved & Activated')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] disabled:opacity-50"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>
                        {acc.status === 'Deactivated' ? 'Reactivate ID' : 'Approve & Activate'}
                      </span>
                    </button>
                  )}

                  {isActiveApproved && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleAction(acc, 'Deactivated', 'Deactivated')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#B91C1C] rounded-lg hover:bg-[#991B1B] disabled:opacity-50"
                    >
                      <ShieldOff className="w-3.5 h-3.5" />
                      <span>Deactivate ID</span>
                    </button>
                  )}

                  {acc.status === 'Pending' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleAction(acc, 'Rejected', 'Rejected')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-lg hover:bg-[#FEF3C7] disabled:opacity-50"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                  )}

                  {confirmDeleteId === acc.id ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={async () => {
                          setActionError(null);
                          setBusyId(acc.id);
                          const res = await onDelete(acc.id);
                          setBusyId(null);
                          setConfirmDeleteId(null);
                          if (!res.ok) {
                            setActionError(res.messageEn || 'Could not delete librarian account.');
                            return;
                          }
                          onNotify(res.messageEn || `Deleted Librarian ID "${acc.userId}".`);
                        }}
                        className="px-2.5 py-1.5 text-xs font-bold text-white bg-[#991B1B] rounded-lg"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1.5 text-xs border border-[#D6CEBE] rounded-lg"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setConfirmDeleteId(acc.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#B91C1C] border border-[#FECACA] bg-[#FEF2F2] rounded-lg hover:bg-[#FEE2E2] disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
