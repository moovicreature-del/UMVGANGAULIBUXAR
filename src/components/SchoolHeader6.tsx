import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { Check, Download, ExternalLink, Globe, Home, Languages, LogIn, Menu, Share2, X } from 'lucide-react';
import { PortalSection, StaffMember } from '../types';
import { useLanguage } from '../contexts/LanguageContext';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { OFFICIAL_SCHOOL_SHARE_URL } from '../utils/pdfPosterBuilder';
import {
  PendingApprovalBell,
  PendingApprovalCategory,
  PendingApprovalNotificationItem,
} from './PendingApprovalBell';

const UDISE_PLUS_LOGIN_URL = 'https://udiseplus.gov.in/#/en/page/statelogin';
const HRMS_BIHAR_URL = 'https://hrms.bihar.gov.in';

interface SchoolHeaderProps {
  activeSection: PortalSection;
  onNavigate: (section: PortalSection) => void;
  user: User | null;
  adminSessionId: string | null;
  isAdmin: boolean;
  loggedInStaff: StaffMember | null;
  pendingApprovalItems: PendingApprovalNotificationItem[];
  onOpenApprovalsFromBell: (category?: PendingApprovalCategory | 'all') => void;
  onLogin: () => void;
  onLogout: () => void;
  onOpenDownloadWebsite: () => void;
  onOpenShareWebsite: () => void;
}

export const SchoolHeader: React.FC<SchoolHeaderProps> = ({
  activeSection,
  onNavigate,
  user,
  adminSessionId,
  isAdmin,
  loggedInStaff,
  pendingApprovalItems,
  onOpenApprovalsFromBell,
  onLogin,
  onLogout,
  onOpenDownloadWebsite,
  onOpenShareWebsite,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const { lang, setLang, toggleLang, t } = useLanguage();
  const { isInstallable, isInstalled } = usePWAInstall();
  const isSignedIn = isAdmin || Boolean(user);

  const handleQuickShare = async () => {
    const title = 'UMV Gangauli Simri Buxar - Official Website & App';
    const text =
      'उच्च माध्यमिक विद्यालय गंगौली सिमरी बक्सर — वेबसाइट खोलें या Direct App डाउनलोड करें (Admission, I-Card, Marksheet, Certificate):';
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({
          title,
          text,
          url: OFFICIAL_SCHOOL_SHARE_URL,
        });
        return;
      }
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return;
    }

    try {
      await navigator.clipboard.writeText(OFFICIAL_SCHOOL_SHARE_URL);
      setShareCopied(true);
      window.setTimeout(() => setShareCopied(false), 2500);
    } catch {
      try {
        const area = document.createElement('textarea');
        area.value = OFFICIAL_SCHOOL_SHARE_URL;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.left = '-9999px';
        document.body.appendChild(area);
        area.select();
        document.execCommand('copy');
        document.body.removeChild(area);
        setShareCopied(true);
        window.setTimeout(() => setShareCopied(false), 2500);
      } catch {
        // ignore clipboard denial
      }
    }
  };

  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileOpen]);

  const navItems: Array<{ id: PortalSection; label: string }> = [
    { id: 'home', label: t('Home & Staff', 'होम व शिक्षक') },
    {
      id: 'staff-portal',
      label: loggedInStaff
        ? t('Staff Portal', 'शिक्षक पोर्टल')
        : t('Staff Login', 'शिक्षक लॉगिन'),
    },
    { id: 'admission-id', label: t('Admission & ID', 'नामांकन व आई-कार्ड') },
    { id: 'exam-marksheet', label: t('Exam & Result', 'परीक्षा व अंकपत्र') },
    { id: 'motivational-quotes', label: t('Quotes (200)', 'सुविचार (200)') },
    { id: 'download-print', label: t('Download & Print', 'डाउनलोड व प्रिंट') },
    { id: 'tds-form', label: t('TDS Form', 'TDS फॉर्म') },
    { id: 'assets-declaration', label: t('Assets Declaration', 'संपत्ति घोषणा') },
    { id: 'e-shikshakosh', label: t('e-Shikshakosh', 'ई-शिक्षाकोष') },
    { id: 'school-library', label: t('School Library', 'स्कूल लाइब्रेरी') },
    { id: 'gs-gk', label: 'GS/GK' },
    { id: 'syllabus-notice', label: t('Syllabus & Notice', 'पाठ्यक्रम व सूचना') },
    { id: 'timings-holiday', label: t('Timings & Holiday', 'समय व अवकाश') },
  ];

  const handleSelect = (id: PortalSection) => {
    onNavigate(id);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header className="no-print sticky top-0 z-40 bg-[#FBF9F5]/95 backdrop-blur-md border-b border-[#E5E0D8]">
      {/* Top Utility Bar: Language Toggle + Download Website + Share Website */}
      <div className="bg-[#172554] text-white border-b border-[#1E3A8A]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <Globe className="w-3.5 h-3.5 text-[#FDE68A] shrink-0" />
            <span className="font-semibold truncate">
              {t(
                'UCHCH MADHYAMIK VIDYALAYA GANGAULI SIMRI BUXAR',
                'उच्च माध्यमिक विद्यालय गंगौली सिमरी बक्सर'
              )}
            </span>
            <span className="hidden md:inline text-[#BFDBFE] font-mono-tabular shrink-0">
              · UDISE 10301901805
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0 ml-auto">
            {/* Language Switcher HI (Default) / EN */}
            <div
              className="inline-flex items-center bg-[#0F172A]/60 border border-[#3B82F6]/40 rounded-md p-0.5"
              role="group"
              aria-label={t('Website Language Toggle', 'वेबसाइट भाषा बदलें')}
            >
              <button
                type="button"
                onClick={toggleLang}
                title={t('Switch Language (Hindi / English)', 'भाषा बदलें (हिन्दी / English)')}
                className="hidden sm:inline-flex items-center gap-1 px-1.5 text-[10px] font-semibold text-[#BFDBFE] hover:text-white"
              >
                <Languages className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => setLang('hi')}
                aria-pressed={lang === 'hi'}
                className={`px-2 py-0.5 text-[11px] font-bold rounded transition-colors ${
                  lang === 'hi'
                    ? 'bg-[#FDE68A] text-[#172554]'
                    : 'text-[#DBEAFE] hover:text-white'
                }`}
              >
                हिन्दी
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                aria-pressed={lang === 'en'}
                className={`px-2 py-0.5 text-[11px] font-bold rounded transition-colors ${
                  lang === 'en'
                    ? 'bg-white text-[#172554]'
                    : 'text-[#DBEAFE] hover:text-white'
                }`}
              >
                English
              </button>
            </div>

            {/* Download / Install Website Tab */}
            <button
              type="button"
              onClick={onOpenDownloadWebsite}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold bg-[#15803D] hover:bg-[#166534] text-white rounded-md border border-[#22C55E]/40 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>
                {isInstalled
                  ? t('App Installed', 'ऐप इंस्टॉल है')
                  : isInstallable
                  ? t('Download / Install App', 'वेबसाइट / ऐप डाउनलोड')
                  : t('Download Website', 'वेबसाइट डाउनलोड')}
              </span>
            </button>

            {/* Direct Share Karein Button (/share URL via navigator.share + clipboard fallback) */}
            <button
              type="button"
              onClick={handleQuickShare}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold bg-[#0E7490] hover:bg-[#155E75] text-white rounded-md border border-[#22D3EE]/40 transition-colors whitespace-nowrap"
            >
              {shareCopied ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
              <span>{shareCopied ? 'Link Copy Ho Gaya' : t('Share Karein', 'शेयर करें')}</span>
            </button>

            {/* Share Website Poster / QR Modal */}
            <button
              type="button"
              onClick={onOpenShareWebsite}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold bg-[#B45309] hover:bg-[#92400E] text-white rounded-md border border-[#F59E0B]/40 transition-colors whitespace-nowrap"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{t('Share Website', 'वेबसाइट शेयर')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Navigation Row */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2 xl:gap-4 relative">
        <button
          type="button"
          onClick={() => handleSelect('home')}
          aria-label={t('Go to Home — UMV Gangauli Simri', 'होम पेज पर जाएँ — उ० मा० वि० गंगौली सिमरी')}
          title={t('Home Page', 'होम पेज')}
          className="inline-flex items-center gap-2 font-display text-sm xl:text-base font-bold tracking-tight text-[#1C1917] hover:text-[#1E3A8A] whitespace-nowrap shrink-0 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1E3A8A] cursor-pointer"
        >
          <span
            className={`inline-flex items-center justify-center w-7 h-7 rounded-lg shrink-0 transition-colors ${
              activeSection === 'home'
                ? 'bg-[#1E3A8A] text-white'
                : 'bg-[#EFF6FF] text-[#1E3A8A] border border-[#BFDBFE]'
            }`}
          >
            <Home className="w-4 h-4" />
          </span>
          <span>{t('UMV Gangauli Simri', 'उ० मा० वि० गंगौली सिमरी')}</span>
        </button>

        <nav
          className="hidden lg:flex items-center gap-2 xl:gap-3 overflow-x-auto max-w-full"
          aria-label="Primary Navigation"
        >
          {navItems.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <React.Fragment key={item.id}>
                <button
                  onClick={() => handleSelect(item.id)}
                  className={`text-[11.5px] xl:text-[12.5px] font-medium whitespace-nowrap shrink-0 pb-1 transition-colors border-b-2 ${
                    isActive
                      ? 'text-[#1E3A8A] border-[#1E3A8A] font-semibold'
                      : item.id === 'staff-portal'
                      ? 'text-[#15803D] border-transparent hover:text-[#166534] hover:border-[#BBF7D0]'
                      : item.id === 'motivational-quotes'
                      ? 'text-[#9A3412] border-transparent hover:text-[#7C2D12] hover:border-[#FED7AA]'
                      : item.id === 'e-shikshakosh'
                      ? 'text-[#1D4ED8] border-transparent hover:text-[#1E3A8A] hover:border-[#BFDBFE]'
                      : item.id === 'school-library'
                      ? 'text-[#6D28D9] border-transparent hover:text-[#5B21B6] hover:border-[#DDD6FE]'
                      : item.id === 'gs-gk'
                      ? 'px-2.5 py-0.5 rounded-md bg-[#15803D] text-white border-transparent hover:bg-[#166534]'
                      : 'text-[#44403C] border-transparent hover:text-[#1C1917] hover:border-[#D6CEBE]'
                  }`}
                >
                  {item.label}
                </button>
                {item.id === 'e-shikshakosh' && (
                  <>
                    <a
                      href={HRMS_BIHAR_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11.5px] xl:text-[12.5px] font-medium whitespace-nowrap shrink-0 pb-1 transition-colors border-b-2 border-transparent text-[#0F766E] hover:text-[#115E59] hover:border-[#99F6E4]"
                    >
                      <span>HRMS BIHAR</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                    <a
                      href={UDISE_PLUS_LOGIN_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11.5px] xl:text-[12.5px] font-medium whitespace-nowrap shrink-0 pb-1 transition-colors border-b-2 border-transparent text-[#0E7490] hover:text-[#155E75] hover:border-[#A5F3FC]"
                    >
                      <span>{t('UDISE+ Login', 'UDISE+ लॉगिन')}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  </>
                )}
              </React.Fragment>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <PendingApprovalBell
            items={pendingApprovalItems}
            isAdmin={isAdmin}
            onOpenApprovalCenter={onOpenApprovalsFromBell}
            onAdminLogin={onLogin}
            onNavigateSection={handleSelect}
          />

          {isSignedIn ? (
            <button
              onClick={onLogout}
              title={adminSessionId ? `Admin ID: ${adminSessionId}` : user?.email || 'Signed In'}
              className="hidden sm:inline-flex items-center px-3 py-2 text-xs font-semibold text-[#1C1917] bg-white border border-[#D6CEBE] rounded-lg hover:bg-[#F5F0E6] transition-colors whitespace-nowrap shrink-0"
            >
              {isAdmin ? t('Admin · Sign Out', 'एडमिन · लॉग आउट') : t('Sign Out', 'लॉग आउट')}
            </button>
          ) : (
            <button
              onClick={onLogin}
              className="hidden sm:inline-flex items-center px-3 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554] transition-colors whitespace-nowrap shrink-0"
            >
              {t('Admin Login', 'एडमिन लॉगिन')}
            </button>
          )}

          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label={t('Toggle Menu', 'मेनू खोलें/बंद करें')}
            className="lg:hidden p-2 text-[#1C1917] border border-[#E5E0D8] rounded-lg bg-white"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <>
          <div
            aria-hidden="true"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden absolute inset-x-0 top-full z-40 h-[100dvh] bg-black/35"
          />
          <div className="lg:hidden absolute inset-x-0 top-full z-50 bg-[#FBF9F5] border-t border-[#E5E0D8] shadow-xl flex flex-col max-h-[calc(100dvh-7rem)]">
            {/* Pinned Admin Login / Sign Out Action (Always visible without scrolling) */}
            <div className="shrink-0 px-4 py-2.5 bg-white border-b border-[#E5E0D8]">
              {isSignedIn ? (
                <button
                  type="button"
                  onClick={() => {
                    onLogout();
                    setMobileOpen(false);
                  }}
                  className="w-full py-2.5 px-3 text-xs font-bold text-[#1C1917] bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg hover:bg-[#F2EDE4]"
                >
                  {isAdmin
                    ? t(
                        `Admin (${adminSessionId || user?.email}) · Sign Out`,
                        `एडमिन (${adminSessionId || user?.email}) · लॉग आउट`
                      )
                    : t('Sign Out', 'लॉग आउट')}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onLogin();
                    setMobileOpen(false);
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-bold text-white bg-[#1E3A8A] hover:bg-[#172554] rounded-lg shadow-xs"
                >
                  <LogIn className="w-4 h-4 shrink-0" />
                  <span>{t('Admin Login', 'एडमिन लॉगिन')}</span>
                </button>
              )}
            </div>

            {/* Smooth Scrollable Navigation List */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y px-4 py-2.5 space-y-1">
              {navItems.map((item) => (
                <React.Fragment key={item.id}>
                  <button
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    className={`w-full text-left px-3 py-2 rounded-lg text-sm font-medium ${
                      item.id === 'gs-gk'
                        ? 'bg-[#15803D] text-white font-bold'
                        : activeSection === item.id
                        ? 'bg-[#1E3A8A] text-white'
                        : 'text-[#1C1917] hover:bg-[#F2EDE4]'
                    }`}
                  >
                    {item.label}
                  </button>
                  {item.id === 'e-shikshakosh' && (
                    <>
                      <a
                        href={HRMS_BIHAR_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setMobileOpen(false)}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-semibold text-[#0F766E] bg-[#F0FDFA] border border-[#99F6E4]"
                      >
                        <span>HRMS BIHAR</span>
                        <ExternalLink className="w-4 h-4 shrink-0" />
                      </a>
                      <a
                        href={UDISE_PLUS_LOGIN_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setMobileOpen(false)}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-semibold text-[#0E7490] bg-[#ECFEFF] border border-[#A5F3FC]"
                      >
                        <span>{t('UDISE+ Login', 'UDISE+ लॉगिन')}</span>
                        <ExternalLink className="w-4 h-4 shrink-0" />
                      </a>
                    </>
                  )}
                </React.Fragment>
              ))}
            </div>

            {/* Pinned Bottom Utility Actions */}
            <div className="shrink-0 px-4 py-2.5 border-t border-[#E5E0D8] bg-[#FBF9F5] space-y-2">
              <button
                type="button"
                onClick={handleQuickShare}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-bold text-white bg-[#0E7490] hover:bg-[#155E75] rounded-lg"
              >
                {shareCopied ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
                <span>{shareCopied ? 'Link Copy Ho Gaya' : t('Share Karein', 'शेयर करें')}</span>
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onOpenDownloadWebsite();
                    setMobileOpen(false);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold text-white bg-[#15803D] rounded-lg"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{t('Download Website', 'वेबसाइट डाउनलोड')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onOpenShareWebsite();
                    setMobileOpen(false);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold text-white bg-[#B45309] rounded-lg"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>{t('Share Website', 'वेबसाइट शेयर')}</span>
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </header>
  );
};
