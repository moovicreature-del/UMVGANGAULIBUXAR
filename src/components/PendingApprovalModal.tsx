import React from 'react';
import { CheckCircle2, Clock, FileCheck2, Phone, UserCheck, X } from 'lucide-react';

export interface PendingApprovalPayload {
  docType: string;
  applicantName: string;
  referenceNo?: string;
  mobile?: string;
  extraNote?: string;
}

interface PendingApprovalModalProps {
  payload: PendingApprovalPayload | null;
  onClose: () => void;
}

export const PendingApprovalModal: React.FC<PendingApprovalModalProps> = ({
  payload,
  onClose,
}) => {
  if (!payload) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pending-approval-title"
    >
      <div className="bg-white border border-[#E5E0D8] rounded-xl max-w-md w-full p-6 space-y-5 shadow-xl">
        <div className="flex items-start justify-between border-b border-[#E5E0D8] pb-3.5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#FEF3C7] border border-[#FDE68A] flex items-center justify-center text-[#B45309] shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-widest text-[#9A3412] font-semibold">
                Form Submitted &amp; Saved · सबमिट एवं सेव
              </p>
              <h2
                id="pending-approval-title"
                className="font-display text-lg font-bold text-[#1C1917]"
              >
                Pending for Admin Approval
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg hover:bg-[#F5F0E6] text-[#57534E]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-3.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-bold text-[#92400E]">
            <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" />
            <span>Status: Pending for Admin Approval (एडमिन स्वीकृति लंबित)</span>
          </div>
          <p className="text-xs text-[#78350F] leading-relaxed">
            आपका विवरण सफलतापूर्वक सबमिट और सेव कर लिया गया है। एडमिन लॉगिन से{' '}
            <strong>Approve</strong> होने के बाद ही डाउनलोड एवं प्रिंट उपलब्ध होगा।
          </p>
        </div>

        <div className="bg-[#FBF9F5] border border-[#E5E0D8] rounded-lg p-3.5 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#78716C] inline-flex items-center gap-1.5">
              <FileCheck2 className="w-3.5 h-3.5" />
              Form / Document:
            </span>
            <span className="font-bold text-[#1C1917] text-right">{payload.docType}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#78716C] inline-flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5" />
              Name / Applicant:
            </span>
            <span className="font-bold text-[#1C1917] text-right">{payload.applicantName}</span>
          </div>
          {payload.referenceNo && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#78716C]">Reference / Code:</span>
              <span className="font-mono-tabular font-semibold text-[#1E3A8A]">
                {payload.referenceNo}
              </span>
            </div>
          )}
          {payload.mobile && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#78716C] inline-flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5" />
                Mobile No.:
              </span>
              <span className="font-mono-tabular font-semibold text-[#1C1917]">
                {payload.mobile}
              </span>
            </div>
          )}
          {payload.extraNote && (
            <p className="pt-1.5 border-t border-[#E5E0D8] text-[11px] text-[#57534E]">
              {payload.extraNote}
            </p>
          )}
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-5 py-2.5 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554] transition-colors"
          >
            OK · ठीक है
          </button>
        </div>
      </div>
    </div>
  );
};
