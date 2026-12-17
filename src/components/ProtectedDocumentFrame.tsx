import React, { useEffect, useState } from 'react';
import { Ban, Clock, Lock, ShieldAlert } from 'lucide-react';
import { ApprovalStatus } from '../types';
import { useLanguage } from '../contexts/LanguageContext';

interface ProtectedDocumentFrameProps {
  isApproved: boolean;
  isAdmin?: boolean;
  approvalStatus?: ApprovalStatus | string;
  documentLabel?: string;
  referenceText?: string;
  children: React.ReactNode;
  className?: string;
}

/**
 * Shields any official school document (I-Card, Appreciation Certificate, Marksheet,
 * Admission Form, Exam Schedule) whenever Admin Approval has NOT been granted yet.
 * Non-admin visitors cannot read, print, right-click save, or capture a usable
 * screenshot of unapproved documents with official stamps, signatures, or QR codes.
 */
export const ProtectedDocumentFrame: React.FC<ProtectedDocumentFrameProps> = ({
  isApproved,
  isAdmin = false,
  approvalStatus = 'Pending',
  documentLabel,
  referenceText,
  children,
  className = '',
}) => {
  const { t } = useLanguage();
  const [curtainBlocked, setCurtainBlocked] = useState(false);

  const normalizedStatus = String(approvalStatus || (isApproved ? 'Approved' : 'Pending'));
  const isRejected = normalizedStatus === 'Rejected';
  const isUnlocked = Boolean(isAdmin) || Boolean(isApproved);

  useEffect(() => {
    if (isUnlocked) return;

    let timer: number | undefined;
    const triggerShield = () => {
      setCurtainBlocked(true);
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText('').catch(() => {});
      }
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => setCurtainBlocked(false), 2400);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key || '';
      const isPrintScreen = key === 'PrintScreen' || e.code === 'PrintScreen';
      const isPrintOrSaveShortcut =
        (e.ctrlKey || e.metaKey) && ['p', 's'].includes(key.toLowerCase());
      const isMacScreenshotCombo =
        e.metaKey && e.shiftKey && ['3', '4', '5'].includes(key);

      if (isPrintScreen || isPrintOrSaveShortcut || isMacScreenshotCombo) {
        e.preventDefault();
        e.stopPropagation();
        triggerShield();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'PrintScreen' || e.code === 'PrintScreen') {
        triggerShield();
      }
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });
    window.addEventListener('keyup', handleKeyUp, { capture: true });
    return () => {
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
      window.removeEventListener('keyup', handleKeyUp, { capture: true });
      if (timer) window.clearTimeout(timer);
    };
  }, [isUnlocked]);

  if (isUnlocked) {
    return <>{children}</>;
  }

  const docName = documentLabel || t('Document', 'दस्तावेज़');

  return (
    <div
      className={`protected-doc-locked no-print relative overflow-hidden rounded-xl border-2 border-[#D97706]/70 bg-[#FBF9F5] select-none ${className}`}
      style={{
        WebkitUserSelect: 'none',
        userSelect: 'none',
        WebkitTouchCallout: 'none',
      }}
      onContextMenu={(e) => e.preventDefault()}
      onCopy={(e) => e.preventDefault()}
      onCut={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
    >
      {/* Heavily obscured & non-interactive document backdrop so stamps/signatures/details cannot be screenshotted */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none blur-[14px] grayscale opacity-20 saturate-50 transition-none"
      >
        {children}
      </div>

      {/* Diagonal Anti-Screenshot Repeating Watermark Grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 overflow-hidden opacity-25 flex flex-wrap items-center justify-center gap-6 -rotate-12 scale-110"
      >
        {Array.from({ length: 12 }).map((_, idx) => (
          <span
            key={idx}
            className="text-[11px] font-extrabold uppercase tracking-widest text-[#9A3412] whitespace-nowrap"
          >
            ADMIN APPROVAL REQUIRED · SCREENSHOT BLOCKED · बिना एडमिन स्वीकृति अमान्य
          </span>
        ))}
      </div>

      {/* Center Lock Overlay */}
      <div className="absolute inset-0 z-20 flex items-center justify-center p-4 sm:p-6 bg-[#1C1917]/15 backdrop-blur-[2px]">
        <div className="w-full max-w-md bg-[#FFFDF7]/95 border-2 border-[#B45309] rounded-2xl p-5 sm:p-6 shadow-2xl text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-[#FEF3C7] border border-[#F59E0B] text-[#9A3412] flex items-center justify-center mx-auto">
            {curtainBlocked ? (
              <ShieldAlert className="w-6 h-6 text-[#DC2626]" />
            ) : (
              <Lock className="w-6 h-6" />
            )}
          </div>

          <div className="flex justify-center">
            {isRejected ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-[11px] font-bold">
                <Ban className="w-3.5 h-3.5" />
                <span>{t('Rejected by Admin', 'एडमिन द्वारा अस्वीकृत')}</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFFBEB] border border-[#FDE68A] text-[#B45309] text-[11px] font-bold">
                <Clock className="w-3.5 h-3.5" />
                <span>{t('Pending Admin Approval', 'एडमिन स्वीकृति लंबित')}</span>
              </span>
            )}
          </div>

          <div className="space-y-1">
            <h3 className="font-display text-base sm:text-lg font-bold text-[#1C1917] leading-snug">
              {t(
                `${docName} Preview & Screenshot Locked`,
                `बिना एडमिन स्वीकृति के ${docName} प्रीव्यू व स्क्रीनशॉट बंद है`
              )}
            </h3>
            <p className="text-xs font-semibold text-[#9A3412]">
              {t(
                'बिना एडमिन अप्रूवल के दस्तावेज़ देखना, प्रिंट करना या स्क्रीनशॉट लेना प्रतिबंधित है।',
                'Preview, printing, and screenshot capture are blocked until Admin approval.'
              )}
            </p>
          </div>

          {referenceText && (
            <p className="text-[11px] font-mono-tabular font-semibold text-[#1E3A8A] bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg px-3 py-1.5">
              {referenceText}
            </p>
          )}

          <p className="text-[11px] text-[#57534E] leading-relaxed">
            {t(
              'Submit your form with mandatory mobile number. Once the Principal / Admin approves your application, this document will unlock clearly for viewing and JPG/PDF download.',
              'कृपया अपना फॉर्म अनिवार्य मोबाइल नंबर के साथ सबमिट करें। प्राचार्य / एडमिन द्वारा स्वीकृत होने के बाद ही आप इसे स्पष्ट देख व JPG/PDF डाउनलोड कर सकेंगे।'
            )}
          </p>
        </div>
      </div>

      {/* Blackout Privacy Shield triggered on PrintScreen / Ctrl+P / Ctrl+S */}
      {curtainBlocked && (
        <div className="absolute inset-0 z-30 bg-[#0F172A] text-white flex flex-col items-center justify-center p-6 text-center space-y-2">
          <ShieldAlert className="w-8 h-8 text-[#FDE68A]" />
          <p className="text-sm font-bold">
            {t(
              'Screenshot & Print Blocked — Admin Approval Required',
              'स्क्रीनशॉट व प्रिंट प्रतिबंधित — एडमिन स्वीकृति आवश्यक है'
            )}
          </p>
        </div>
      )}
    </div>
  );
};
