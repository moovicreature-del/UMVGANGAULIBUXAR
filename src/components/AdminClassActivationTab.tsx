import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  EyeOff,
  GraduationCap,
  Power,
  PowerOff,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { AdmissionRecord, ApprovalStatus } from '../types';
import { resolveApprovalStatus } from '../hooks/useVidyalayaDataStore9';
import {
  ALL_CLASS_ORDER,
  DEFAULT_SCHOOL_CLASSES,
  normalizeClassKey,
} from '../hooks/useClassActivation';

interface AdminClassActivationTabProps {
  admissions: AdmissionRecord[];
  activeClasses: string[];
  isClassActive: (className: string) => boolean;
  onSetClassActive: (className: string, active: boolean) => Promise<void>;
  onSetManyClassesActive: (classNames: string[], active: boolean) => Promise<void>;
  onSetAdmissionApproval: (id: string, nextStatus: ApprovalStatus) => Promise<unknown>;
  onNotify: (msg: string) => void;
}

interface ClassRowStats {
  className: string;
  total: number;
  approved: number;
  pending: number;
  rejected: number;
  pendingIds: string[];
  isActive: boolean;
}

export const AdminClassActivationTab: React.FC<AdminClassActivationTabProps> = ({
  admissions,
  isClassActive,
  onSetClassActive,
  onSetManyClassesActive,
  onSetAdmissionApproval,
  onNotify,
}) => {
  const [busyClass, setBusyClass] = useState<string | null>(null);

  const classRows = useMemo<ClassRowStats[]>(() => {
    const classNames = new Set<string>(DEFAULT_SCHOOL_CLASSES);
    const grouped = new Map<string, AdmissionRecord[]>();

    admissions.forEach((a) => {
      const key = normalizeClassKey(a.className || '');
      classNames.add(key);
      const list = grouped.get(key) || [];
      list.push(a);
      grouped.set(key, list);
    });

    const sortedNames = Array.from(classNames).sort((a, b) => {
      const ia = ALL_CLASS_ORDER.indexOf(a);
      const ib = ALL_CLASS_ORDER.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b);
    });

    return sortedNames.map((cls) => {
      const list = grouped.get(cls) || [];
      let approved = 0;
      let pending = 0;
      let rejected = 0;
      const pendingIds: string[] = [];

      list.forEach((a) => {
        const st = resolveApprovalStatus(
          a.approvalStatus || a.status,
          a.downloadApproved ?? a.status === 'Approved'
        );
        if (st === 'Approved') approved += 1;
        else if (st === 'Rejected') rejected += 1;
        else {
          pending += 1;
          pendingIds.push(a.id);
        }
      });

      return {
        className: cls,
        total: list.length,
        approved,
        pending,
        rejected,
        pendingIds,
        isActive: isClassActive(cls),
      };
    });
  }, [admissions, isClassActive]);

  const summary = useMemo(() => {
    const activeCount = classRows.filter((r) => r.isActive).length;
    const inactiveCount = classRows.length - activeCount;
    const totalStudents = admissions.length;
    const totalPending = classRows.reduce((s, r) => s + r.pending, 0);
    return { activeCount, inactiveCount, totalStudents, totalPending };
  }, [classRows, admissions.length]);

  const approvePendingForClass = async (row: ClassRowStats) => {
    for (const id of row.pendingIds) {
      await onSetAdmissionApproval(id, 'Approved');
    }
  };

  const handleActivateAndApprove = async (row: ClassRowStats) => {
    setBusyClass(row.className);
    if (row.pendingIds.length > 0) {
      await approvePendingForClass(row);
    }
    await onSetClassActive(row.className, true);
    setBusyClass(null);
    onNotify(
      row.pendingIds.length > 0
        ? `${row.className} activated (LIVE) & ${row.pendingIds.length} pending student(s) approved.`
        : `${row.className} student data is now LIVE (Activated).`
    );
  };

  const handleDeactivateClass = async (row: ClassRowStats) => {
    setBusyClass(row.className);
    await onSetClassActive(row.className, false);
    setBusyClass(null);
    onNotify(`${row.className} student data has been DEACTIVATED (hidden from live portal).`);
  };

  const handleBulkActivate = async () => {
    setBusyClass('__ALL__');
    const withData = classRows.filter((r) => r.total > 0);
    for (const row of withData) {
      if (row.pendingIds.length > 0) {
        await approvePendingForClass(row);
      }
    }
    await onSetManyClassesActive(
      withData.map((r) => r.className),
      true
    );
    setBusyClass(null);
    onNotify(`Activated & approved all ${withData.length} class(es) with student data.`);
  };

  const handleBulkDeactivate = async () => {
    setBusyClass('__ALL__');
    await onSetManyClassesActive(
      classRows.map((r) => r.className),
      false
    );
    setBusyClass(null);
    onNotify('All classes have been DEACTIVATED from live portal views.');
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#1E3A8A] flex items-center gap-2">
              <GraduationCap className="w-5 h-5" />
              <span>
                Class-Wise Students Data Live Control · कक्षा-वार छात्र डेटा सक्रिय / निष्क्रिय
              </span>
            </h3>
            <p className="text-xs text-[#57534E] mt-1 max-w-2xl">
              Uploaded class-wise students data remains hidden / pending until you click{' '}
              <strong>Approve &amp; Activate</strong> for that class. You can{' '}
              <strong>Deactivate</strong> any class at any time to immediately take its student data
              offline from public counts, student directory, and library imports.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busyClass !== null}
              onClick={handleBulkActivate}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] disabled:opacity-50"
            >
              <Power className="w-3.5 h-3.5" />
              <span>Activate All With Data</span>
            </button>
            <button
              type="button"
              disabled={busyClass !== null}
              onClick={handleBulkDeactivate}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#B91C1C] rounded-lg hover:bg-[#991B1B] disabled:opacity-50"
            >
              <PowerOff className="w-3.5 h-3.5" />
              <span>Deactivate All Classes</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0]">
            <div className="text-[11px] font-semibold text-[#166534]">Active (Live) Classes</div>
            <div className="text-xl font-bold text-[#15803D]">{summary.activeCount}</div>
          </div>
          <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA]">
            <div className="text-[11px] font-semibold text-[#991B1B]">Deactivated Classes</div>
            <div className="text-xl font-bold text-[#B91C1C]">{summary.inactiveCount}</div>
          </div>
          <div className="p-3 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE]">
            <div className="text-[11px] font-semibold text-[#1E3A8A]">Total Uploaded Students</div>
            <div className="text-xl font-bold text-[#172554]">{summary.totalStudents}</div>
          </div>
          <div className="p-3 rounded-lg bg-[#FFFBEB] border border-[#FDE68A]">
            <div className="text-[11px] font-semibold text-[#92400E]">Pending Approval</div>
            <div className="text-xl font-bold text-[#92400E]">{summary.totalPending}</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {classRows.map((row) => {
          const isBusy = busyClass === row.className || busyClass === '__ALL__';
          return (
            <div
              key={row.className}
              className={`border rounded-xl p-4 bg-white flex flex-col justify-between gap-3 ${
                row.isActive ? 'border-[#86EFAC]' : 'border-[#E5E0D8]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-[#1C1917] flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-[#1E3A8A]" />
                      {row.className}
                    </span>
                    {row.isActive ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0]">
                        <CheckCircle2 className="w-3 h-3" />
                        LIVE · सक्रिय
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]">
                        <EyeOff className="w-3 h-3" />
                        DEACTIVATED · निष्क्रिय
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-[#57534E] flex flex-wrap gap-x-3 gap-y-0.5">
                    <span>
                      Total: <strong>{row.total}</strong>
                    </span>
                    <span className="text-[#15803D]">
                      Approved: <strong>{row.approved}</strong>
                    </span>
                    <span className={row.pending > 0 ? 'text-[#B45309] font-semibold' : ''}>
                      Pending: <strong>{row.pending}</strong>
                    </span>
                    {row.rejected > 0 && (
                      <span className="text-[#B91C1C]">
                        Rejected: <strong>{row.rejected}</strong>
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#EFECE6]">
                {!row.isActive ? (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleActivateAndApprove(row)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] disabled:opacity-50"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>
                      {row.pending > 0
                        ? `Approve (${row.pending}) & Activate Class`
                        : 'Activate Class (Live)'}
                    </span>
                  </button>
                ) : (
                  <>
                    {row.pending > 0 && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleActivateAndApprove(row)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554] disabled:opacity-50"
                      >
                        <Clock className="w-3.5 h-3.5" />
                        <span>Approve {row.pending} Pending</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDeactivateClass(row)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#B91C1C] rounded-lg hover:bg-[#991B1B] disabled:opacity-50"
                    >
                      <PowerOff className="w-3.5 h-3.5" />
                      <span>Deactivate Class</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
