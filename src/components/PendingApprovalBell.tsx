import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Bell,
  Calendar,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  FileSpreadsheet,
  GraduationCap,
  ShieldCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { PortalSection } from '../types';
import { useLanguage } from '../contexts/LanguageContext';

export type PendingApprovalCategory =
  | 'admission-student-id'
  | 'staff-id'
  | 'certificate'
  | 'marksheet'
  | 'exam-schedule';

export interface PendingApprovalNotificationItem {
  key: string;
  id: string;
  category: PendingApprovalCategory;
  categoryLabelEn: string;
  categoryLabelHi: string;
  title: string;
  subtitle: string;
  mobile?: string;
  sectionTarget: PortalSection;
  onQuickApprove?: () => Promise<unknown> | unknown;
}

interface PendingApprovalBellProps {
  items: PendingApprovalNotificationItem[];
  isAdmin: boolean;
  onOpenApprovalCenter: (category?: PendingApprovalCategory | 'all') => void;
  onAdminLogin: () => void;
  onNavigateSection: (section: PortalSection) => void;
}

const CATEGORY_ORDER: PendingApprovalCategory[] = [
  'staff-id',
  'admission-student-id',
  'certificate',
  'marksheet',
  'exam-schedule',
];

function getCategoryIcon(category: PendingApprovalCategory) {
  switch (category) {
    case 'staff-id':
      return CreditCard;
    case 'admission-student-id':
      return UserPlus;
    case 'certificate':
      return Award;
    case 'marksheet':
      return FileSpreadsheet;
    case 'exam-schedule':
      return Calendar;
    default:
      return GraduationCap;
  }
}

function getCategoryColors(category: PendingApprovalCategory): string {
  switch (category) {
    case 'staff-id':
      return 'bg-[#EFF6FF] text-[#1E3A8A] border-[#BFDBFE]';
    case 'admission-student-id':
      return 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]';
    case 'certificate':
      return 'bg-[#FFF7ED] text-[#9A3412] border-[#FED7AA]';
    case 'marksheet':
      return 'bg-[#FAF5FF] text-[#6B21A8] border-[#E9D5FF]';
    case 'exam-schedule':
      return 'bg-[#F0FDFA] text-[#0F766E] border-[#99F6E4]';
    default:
      return 'bg-[#F5F0E6] text-[#44403C] border-[#D6CEBE]';
  }
}

export const PendingApprovalBell: React.FC<PendingApprovalBellProps> = ({
  items,
  isAdmin,
  onOpenApprovalCenter,
  onAdminLogin,
  onNavigateSection,
}) => {
  const { t } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<PendingApprovalCategory | 'all'>('all');
  const [approvingKey, setApprovingKey] = useState<string | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const count = items.length;

  useEffect(() => {
    if (!isOpen) return;

    const handleOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (wrapperRef.current && target && !wrapperRef.current.contains(target)) {
        setIsOpen(false);
      }
    };

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [isOpen]);

  const categoryBreakdown = useMemo(() => {
    return CATEGORY_ORDER.map((cat) => {
      const matched = items.filter((item) => item.category === cat);
      return {
        category: cat,
        count: matched.length,
        labelEn: matched[0]?.categoryLabelEn || cat,
        labelHi: matched[0]?.categoryLabelHi || cat,
      };
    }).filter((entry) => entry.count > 0);
  }, [items]);

  const effectiveCategory =
    activeCategory !== 'all' && !items.some((i) => i.category === activeCategory)
      ? 'all'
      : activeCategory;

  const visibleItems = useMemo(() => {
    if (effectiveCategory === 'all') return items;
    return items.filter((i) => i.category === effectiveCategory);
  }, [items, effectiveCategory]);

  const handleQuickApprove = async (
    e: React.MouseEvent,
    item: PendingApprovalNotificationItem
  ) => {
    e.stopPropagation();
    if (!isAdmin || !item.onQuickApprove || approvingKey) return;
    try {
      setApprovingKey(item.key);
      await item.onQuickApprove();
    } finally {
      setApprovingKey(null);
    }
  };

  return (
    <div ref={wrapperRef} className="sm:relative">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="true"
        aria-label={t(
          `Pending Approvals Notification (${count})`,
          `लंबित एडमिन स्वीकृति सूचना (${count})`
        )}
        title={
          count > 0
            ? t(
                `${count} pending application(s) waiting for Admin approval`,
                `${count} आवेदन एडमिन स्वीकृति के लिए लंबित हैं`
              )
            : t('No pending approvals', 'कोई लंबित आवेदन नहीं')
        }
        className={`relative inline-flex items-center justify-center gap-1.5 h-9 px-2.5 rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
          count > 0
            ? 'bg-[#FFFBEB] border-[#F59E0B] text-[#9A3412] hover:bg-[#FEF3C7]'
            : 'bg-white border-[#E5E0D8] text-[#44403C] hover:bg-[#F5F0E6]'
        }`}
      >
        <Bell className={`w-4 h-4 ${count > 0 ? 'text-[#B45309]' : 'text-[#57534E]'}`} />
        {count > 0 && (
          <>
            <span className="hidden xl:inline text-[11px] font-bold">
              {t('Pending', 'लंबित')}
            </span>
            <span className=" -top-1.5 -right-1.5 absolute min-w-[1.2rem] h-[1.2rem] px-1 rounded-full bg-[#DC2626] text-white text-[10px] font-bold leading-none flex items-center justify-center shadow-xs border border-white font-mono-tabular">
              {count > 99 ? '99+' : count}
            </span>
          </>
        )}
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label={t('Pending Approvals Panel', 'लंबित स्वीकृति पैनल')}
          className="absolute left-3 right-3 top-full mt-1.5 sm:left-auto sm:right-0 sm:mt-2 sm:w-[26rem] bg-white border border-[#D6CEBE] rounded-2xl shadow-2xl overflow-hidden z-50"
        >
          {/* Header */}
          <div className="bg-[#172554] text-white px-4 py-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[#1E3A8A] border border-[#3B82F6]/40 flex items-center justify-center shrink-0">
                <Bell className="w-4 h-4 text-[#FDE68A]" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold truncate">
                  {t('Pending Admin Approvals', 'एडमिन स्वीकृति हेतु लंबित')}
                </p>
                <p className="text-[11px] text-[#BFDBFE] truncate">
                  {count > 0
                    ? t(
                        `${count} request(s) awaiting Principal / Admin approval`,
                        `${count} फॉर्म / कार्ड / प्रमाण-पत्र स्वीकृति के लिए लंबित`
                      )
                    : t(
                        'All submitted forms & certificates reviewed',
                        'सभी फॉर्म व प्रमाण-पत्र की जांच हो चुकी है'
                      )}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label={t('Close notifications', 'सूचना बंद करें')}
              className="p-1.5 rounded-lg text-[#DBEAFE] hover:bg-[#1E3A8A] hover:text-white shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Category Quick Filters when pending items exist */}
          {categoryBreakdown.length > 0 && (
            <div className="bg-[#FBF9F5] border-b border-[#E5E0D8] px-3 py-2 flex items-center gap-1.5 overflow-x-auto">
              <button
                type="button"
                onClick={() => setActiveCategory('all')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border whitespace-nowrap transition-colors ${
                  effectiveCategory === 'all'
                    ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                    : 'bg-white text-[#44403C] border-[#D6CEBE] hover:bg-[#F2EDE4]'
                }`}
              >
                {t(`All (${count})`, `सभी (${count})`)}
              </button>
              {categoryBreakdown.map((cat) => (
                <button
                  key={cat.category}
                  type="button"
                  onClick={() => setActiveCategory(cat.category)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border whitespace-nowrap transition-colors ${
                    effectiveCategory === cat.category
                      ? 'bg-[#B45309] text-white border-[#B45309]'
                      : 'bg-white text-[#44403C] border-[#D6CEBE] hover:bg-[#F2EDE4]'
                  }`}
                >
                  {t(cat.labelEn, cat.labelHi)} ({cat.count})
                </button>
              ))}
            </div>
          )}

          {/* List Body */}
          <div className="max-h-[min(58vh,22rem)] overflow-y-auto divide-y divide-[#E5E0D8] bg-white">
            {visibleItems.length === 0 ? (
              <div className="px-5 py-8 text-center space-y-2">
                <div className="w-11 h-11 rounded-full bg-[#F0FDF4] border border-[#BBF7D0] text-[#15803D] flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <p className="text-xs font-bold text-[#1C1917]">
                  {t('No Pending Approvals', 'कोई लंबित स्वीकृति नहीं है')}
                </p>
                <p className="text-[11px] text-[#57534E] leading-relaxed">
                  {t(
                    'Any new I-Card, Appreciation Certificate, Admission Form, or Marksheet submitted for approval will appear right here.',
                    'वेबसाइट पर कोई भी नया आई-कार्ड, प्रशंसा प्रमाण-पत्र, नामांकन फॉर्म या अंकपत्र आवेदन आने पर वह यहाँ दिखेगा।'
                  )}
                </p>
              </div>
            ) : (
              visibleItems.map((item) => {
                const Icon = getCategoryIcon(item.category);
                const badgeClass = getCategoryColors(item.category);
                const isApproving = approvingKey === item.key;

                return (
                  <div
                    key={item.key}
                    onClick={() => {
                      setIsOpen(false);
                      if (isAdmin) {
                        onOpenApprovalCenter(item.category);
                      } else {
                        onNavigateSection(item.sectionTarget);
                      }
                    }}
                    className="w-full text-left px-4 py-3 hover:bg-[#FBF9F5] transition-colors cursor-pointer flex items-start justify-between gap-2.5"
                  >
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <div
                        className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${badgeClass}`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                          <span
                            className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${badgeClass}`}
                          >
                            {t(item.categoryLabelEn, item.categoryLabelHi)}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A] text-[10px] font-bold">
                            {t('Pending', 'लंबित')}
                          </span>
                        </div>
                        <p className="text-xs font-bold text-[#1C1917] truncate">
                          {item.title}
                        </p>
                        <p className="text-[11px] text-[#57534E] line-clamp-2">
                          {item.subtitle}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 self-center">
                      {isAdmin && item.onQuickApprove ? (
                        <button
                          type="button"
                          disabled={isApproving}
                          onClick={(e) => handleQuickApprove(e, item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#15803D] hover:bg-[#166534] text-white text-[11px] font-semibold shadow-xs disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          <span>{isApproving ? '...' : t('Approve', 'स्वीकृत')}</span>
                        </button>
                      ) : (
                        <ChevronRight className="w-4 h-4 text-[#78716C]" />
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer Action */}
          <div className="bg-[#FBF9F5] border-t border-[#E5E0D8] px-4 py-2.5 flex items-center justify-between gap-2">
            {isAdmin ? (
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onOpenApprovalCenter(effectiveCategory);
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#1E3A8A] hover:bg-[#172554] text-white text-xs font-semibold transition-colors"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>
                  {t(
                    'Open Approval Panel (Approve · Reject · Edit)',
                    'एडमिन स्वीकृति पैनल खोलें (Approve · Reject · Edit)'
                  )}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onAdminLogin();
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#1E3A8A] hover:bg-[#172554] text-white text-xs font-semibold transition-colors"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>
                  {t(
                    'Admin Login to Approve Requests',
                    'लंबित आवेदन स्वीकृत करने हेतु एडमिन लॉगिन करें'
                  )}
                </span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
