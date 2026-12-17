import React, { useState } from 'react';
import { Ban, CheckCircle2, Lock, Phone, ShieldAlert, X } from 'lucide-react';
import { ApprovalStatus } from '../types';
import { SubmitFingerTap } from './SubmitFingerTap';

interface MobileDownloadGateModalProps {
  isOpen: boolean;
  documentTitle: string;
  isApprovedByAdmin: boolean;
  approvalStatus?: ApprovalStatus;
  onClose: () => void;
  onVerifyMobile: (mobile: string) => Promise<{
    verified: boolean;
    user?: { fullName: string; mobile: string; role: string };
    error?: string;
  }>;
  onApprovedDownload: () => void;
}

export const MobileDownloadGateModal: React.FC<MobileDownloadGateModalProps> = ({
  isOpen,
  documentTitle,
  isApprovedByAdmin,
  approvalStatus,
  onClose,
  onVerifyMobile,
  onApprovedDownload,
}) => {
  const [mobile, setMobile] = useState('');
  const [error, setError] = useState('');
  const [verifying, setVerifying] = useState(false);

  if (!isOpen) return null;

  const isRejected = approvalStatus === 'Rejected';

  const handleClose = () => {
    setMobile('');
    setError('');
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setVerifying(true);
    try {
      const res = await onVerifyMobile(mobile);
      if (res.verified) {
        setMobile('');
        onClose();
        setTimeout(() => {
          onApprovedDownload();
        }, 120);
      } else {
        setError(res.error || 'Registered mobile number verification failed.');
      }
    } catch {
      setError('Verification failed. Please try again.');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="no-print fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-[#E5E0D8] rounded-xl max-w-md w-full p-6 space-y-5 shadow-lg">
        <div className="flex items-start justify-between border-b border-[#E5E0D8] pb-3">
          <div className="space-y-1">
            <p className="text-xs uppercase tracking-widest text-[#9A3412] font-semibold">
              Download Verification · डाउनलोड सत्यापन
            </p>
            <h2 className="font-display text-lg font-bold text-[#1C1917]">{documentTitle}</h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close"
            className="p-1.5 rounded-lg hover:bg-[#F5F0E6]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!isApprovedByAdmin ? (
          isRejected ? (
            <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] space-y-2 text-xs text-[#991B1B]">
              <div className="flex items-center gap-2 font-bold text-sm">
                <Ban className="w-5 h-5 shrink-0" />
                <span>Rejected by Admin · एडमिन द्वारा अस्वीकृत</span>
              </div>
              <p className="leading-relaxed">
                This application/document has been marked <strong>Rejected</strong> by the School
                Admin. Download and printing are disabled (एडमिन द्वारा अस्वीकृत किए जाने के कारण
                यह दस्तावेज़ डाउनलोड नहीं किया जा सकता).
              </p>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] space-y-2 text-xs text-[#92400E]">
              <div className="flex items-center gap-2 font-bold text-sm">
                <ShieldAlert className="w-5 h-5 shrink-0" />
                <span>Pending for Admin Approval · एडमिन स्वीकृति लंबित</span>
              </div>
              <p className="leading-relaxed">
                This document is currently waiting for School Admin approval. Downloads are unlocked
                only after Admin approval (एडमिन के अप्रूवल के बाद ही डाउनलोड किया जा सकता है).
              </p>
            </div>
          )
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="p-3 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] text-xs text-[#166534] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Approved by School Admin · Enter your registered mobile number to download.</span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#44403C] mb-1">
                Registered Mobile Number (10 Digits) *
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  required
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  placeholder="Enter 10-digit registered mobile"
                  className="w-full pl-9 pr-3.5 py-2.5 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular focus:outline-none focus:border-[#1E3A8A]"
                />
              </div>
              <p className="text-[11px] text-[#78716C] mt-1">
                अपना रजिस्टर्ड मोबाइल नंबर दर्ज करें। सत्यापन के तुरंत बाद डाउनलोड/प्रिंट शुरू होगा।
              </p>
            </div>

            {error && (
              <div className="p-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={verifying}
              className="submit-finger-btn w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554] disabled:opacity-60"
            >
              <Lock className="w-4 h-4" />
              <span>{verifying ? 'Verifying Number...' : 'Verify Mobile & Download'}</span>
              <SubmitFingerTap disabled={verifying} />
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
