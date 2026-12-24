import React, { useState } from 'react';
import {
  Award,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Globe,
  GraduationCap,
  MoreVertical,
  PlusSquare,
  Share,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { SchoolSettings } from '../types';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  OFFICIAL_SCHOOL_SHARE_URL,
  OFFICIAL_SCHOOL_WEBSITE_URL,
} from '../utils/pdfPosterBuilder';

interface ShareLandingPageProps {
  settings: SchoolSettings;
  logoUrl: string;
  onOpenWebsite: () => void;
}

const SHARE_TITLE = 'UMV Gangauli Simri Buxar - Official Website & App';
const SHARE_TEXT_HI =
  'उच्च माध्यमिक विद्यालय गंगौली सिमरी बक्सर — वेबसाइट खोलें या Direct App डाउनलोड करें (Online Admission, Digital I-Card, Marksheet, Certificate, 200 Suvichar):';

const SERVICES = [
  {
    icon: GraduationCap,
    en: 'Online Admission',
    hi: 'ऑनलाइन नामांकन',
  },
  {
    icon: CreditCard,
    en: 'Digital I-Card',
    hi: 'डिजिटल आई-कार्ड',
  },
  {
    icon: FileSpreadsheet,
    en: 'Marksheet',
    hi: 'अंकपत्र (Marksheet)',
  },
  {
    icon: Award,
    en: 'Certificates',
    hi: 'प्रमाण-पत्र',
  },
  {
    icon: Sparkles,
    en: '200 Suvichar',
    hi: '200 प्रेरक सुविचार',
  },
];

async function copyTextSafe(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.left = '-9999px';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

export const ShareLandingPage: React.FC<ShareLandingPageProps> = ({
  settings,
  logoUrl,
  onOpenWebsite,
}) => {
  const { isInstallable, isInstalled, isIOS, isInAppBrowser, install } = usePWAInstall();
  const [installNotice, setInstallNotice] = useState<string>('');
  const [showHelpModal, setShowHelpModal] = useState<'none' | 'ios' | 'guide'>('none');
  const [shareFeedback, setShareFeedback] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState(false);

  const handleInstallClick = async () => {
    if (isInstalled) {
      onOpenWebsite();
      return;
    }

    if (isInstallable) {
      setInstallNotice('App Install ho raha hai...');
      const accepted = await install();
      if (accepted) {
        setInstallNotice('App Install ho raha hai... कुछ सेकंड में होम स्क्रीन पर ऐप आ जाएगा।');
      } else {
        setInstallNotice('App Install अभी पूरा नहीं हुआ — आप कभी भी दोबारा बटन दबा सकते हैं।');
      }
      return;
    }

    if (isIOS) {
      setShowHelpModal('ios');
      return;
    }

    setShowHelpModal('guide');
  };

  const handleShare = async () => {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({
          title: SHARE_TITLE,
          text: SHARE_TEXT_HI,
          url: OFFICIAL_SCHOOL_SHARE_URL,
        });
        setShareFeedback('Share हो गया!');
        window.setTimeout(() => setShareFeedback(''), 2500);
        return;
      }
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return;
    }

    const copied = await copyTextSafe(OFFICIAL_SCHOOL_SHARE_URL);
    if (copied) {
      setCopiedLink(true);
      setShareFeedback('Link Copy Ho Gaya');
      window.setTimeout(() => {
        setCopiedLink(false);
        setShareFeedback('');
      }, 2800);
    } else {
      setShareFeedback(OFFICIAL_SCHOOL_SHARE_URL);
    }
  };

  const handleCopyLinkOnly = async () => {
    const copied = await copyTextSafe(OFFICIAL_SCHOOL_SHARE_URL);
    if (copied) {
      setCopiedLink(true);
      setShareFeedback('Link Copy Ho Gaya');
      window.setTimeout(() => {
        setCopiedLink(false);
        setShareFeedback('');
      }, 2800);
    }
  };

  const udiseCode = settings.udiseCode || '10301901805';
  const bsebCode = settings.bsebCode || '32070';

  return (
    <div className="min-h-screen bg-[#071631] text-white flex flex-col justify-between">
      {/* Decorative top gold stripe */}
      <div className="h-1.5 w-full bg-gradient-to-r from-[#B45309] via-[#FDE047] to-[#B45309]" />

      <main className="flex-1 flex flex-col items-center px-3 sm:px-6 py-5 sm:py-8">
        <div className="w-full max-w-xl rounded-2xl overflow-hidden border-2 border-[#D4A017] shadow-2xl bg-[#0a1f44]">
          {/* Official Dark Blue Poster Header */}
          <header className="relative bg-gradient-to-b from-[#06142e] via-[#0a1f44] to-[#0f2c5c] px-4 sm:px-7 pt-6 pb-5 text-center border-b-2 border-[#D4A017]">
            <div className="inline-flex items-center justify-center w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-white p-2 border-4 border-[#F59E0B] shadow-lg mb-3">
              <img
                src={logoUrl}
                alt="School Logo"
                className="w-full h-full object-contain rounded-full"
              />
            </div>

            <p className="text-[11px] sm:text-xs font-bold tracking-[0.14em] text-[#FDE047] uppercase">
              GOVERNMENT OF BIHAR • DEPARTMENT OF EDUCATION
            </p>
            <p className="text-[11px] text-[#E2E8F0] mt-0.5 font-medium">
              बिहार सरकार • शिक्षा विभाग
            </p>

            <h1 className="mt-2.5 text-lg sm:text-2xl font-extrabold tracking-tight text-white leading-snug">
              UCHCH MADHYAMIK VIDYALAYA GANGAULI SIMRI BUXAR
            </h1>
            <p className="mt-1 text-base sm:text-lg font-bold text-[#FDE68A]">
              उच्च माध्यमिक विद्यालय गंगौली सिमरी बक्सर
            </p>

            <div className="mt-3 inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-1 px-3 py-1 rounded-full bg-[#06142e]/80 border border-[#D4A017]/60 text-[11px] font-mono-tabular text-[#DBEAFE]">
              <span>UDISE: {udiseCode}</span>
              <span className="text-[#F59E0B]">•</span>
              <span>BSEB: {bsebCode}</span>
              <span className="text-[#F59E0B]">•</span>
              <span>Simri, Buxar</span>
            </div>
          </header>

          {/* 2 Big Vertical Action Buttons */}
          <section className="px-4 sm:px-7 py-6 bg-[#FBF9F5] text-[#1C1917] space-y-4">
            <div className="text-center">
              <p className="text-xs sm:text-sm font-bold text-[#0a1f44]">
                अपना विकल्प चुनें · Choose an Option
              </p>
            </div>

            {/* OPTION 1: Blue — Open Website */}
            <button
              type="button"
              onClick={onOpenWebsite}
              className="w-full text-left group rounded-2xl p-4 sm:p-5 bg-gradient-to-r from-[#1D4ED8] via-[#1E40AF] to-[#0a1f44] text-white border-2 border-[#60A5FA]/50 shadow-lg hover:shadow-xl hover:brightness-110 active:scale-[0.99] transition-all cursor-pointer"
            >
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                  <Globe className="w-8 h-8 text-[#FDE047]" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-lg sm:text-xl font-extrabold leading-tight">
                      🌐 Website Kholein
                    </span>
                  </div>
                  <p className="text-sm font-bold text-[#DBEAFE] mt-0.5">
                    Website Search Karein / Open Official Website
                  </p>
                  <p className="text-xs text-[#BFDBFE] mt-1">
                    Admission, I-Card, Marksheet, Certificate ke liye
                  </p>
                </div>
                <ExternalLink className="w-5 h-5 text-[#FDE047] shrink-0 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </button>

            {/* OPTION 2: Green/Orange — Direct App Download / Already Installed */}
            <button
              type="button"
              onClick={handleInstallClick}
              className={`w-full text-left group rounded-2xl p-4 sm:p-5 text-white border-2 shadow-lg hover:shadow-xl hover:brightness-110 active:scale-[0.99] transition-all cursor-pointer ${
                isInstalled
                  ? 'bg-gradient-to-r from-[#15803D] via-[#166534] to-[#14532D] border-[#86EFAC]/60'
                  : 'bg-gradient-to-r from-[#15803D] via-[#16A34A] to-[#D97706] border-[#FDE047]/60'
              }`}
            >
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                  {isInstalled ? (
                    <CheckCircle2 className="w-8 h-8 text-[#BBF7D0]" />
                  ) : (
                    <Smartphone className="w-8 h-8 text-[#FEF08A]" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  {isInstalled ? (
                    <>
                      <div className="text-base sm:text-lg font-extrabold leading-tight">
                        ✅ App Pehle Se Install Hai - App Kholein
                      </div>
                      <p className="text-xs sm:text-sm text-[#DCFCE7] mt-1">
                        सीधे ऐप मोड में विद्यालय पोर्टल खोलने के लिए यहाँ क्लिक करें
                      </p>
                    </>
                  ) : (
                    <>
                      <div className="text-lg sm:text-xl font-extrabold leading-tight">
                        📱 App Download Karein
                      </div>
                      <p className="text-sm font-bold text-[#FEF9C3] mt-0.5">
                        Direct App Download Karein
                      </p>
                      <p className="text-xs text-[#F0FDF4] mt-1">
                        Mobile me App ki tarah install karein, bina Play Store ke
                      </p>
                    </>
                  )}
                </div>
                {!isInstalled && (
                  <Download className="w-5 h-5 text-[#FEF08A] shrink-0 group-hover:translate-y-0.5 transition-transform" />
                )}
              </div>
            </button>

            {installNotice && (
              <div
                role="status"
                className="rounded-xl bg-[#DCFCE7] border border-[#86EFAC] text-[#14532D] px-4 py-2.5 text-xs sm:text-sm font-semibold flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 text-[#15803D]" />
                <span>{installNotice}</span>
              </div>
            )}

            {/* Share Karein Button */}
            <div className="pt-1 flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={handleShare}
                className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#B45309] hover:bg-[#92400E] text-white font-bold text-sm shadow-sm transition-colors cursor-pointer"
              >
                {copiedLink ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
                <span>{copiedLink ? 'Link Copy Ho Gaya' : 'Share Karein (शेयर करें)'}</span>
              </button>
              <button
                type="button"
                onClick={handleCopyLinkOnly}
                className="inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-white border border-[#D6CEBE] hover:bg-[#F5F0E6] text-[#0a1f44] font-bold text-sm transition-colors cursor-pointer"
              >
                <Copy className="w-4 h-4" />
                <span>लिंक कॉपी करें</span>
              </button>
            </div>

            {shareFeedback && !copiedLink && (
              <div
                role="status"
                className="text-center text-xs font-semibold text-[#15803D]"
              >
                {shareFeedback}
              </div>
            )}

            {/* Official Services List */}
            <div className="pt-3 border-t border-[#E5E0D8]">
              <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-[#0a1f44] mb-3 uppercase tracking-wide">
                <ShieldCheck className="w-4 h-4 text-[#B45309]" />
                <span>उपलब्ध सेवाएं · Official School Services</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {SERVICES.map(({ icon: Icon, en, hi }, index) => (
                  <button
                    key={en}
                    type="button"
                    onClick={onOpenWebsite}
                    className={`flex items-center gap-2 p-2.5 rounded-xl bg-white border border-[#E5E0D8] hover:border-[#1E3A8A] text-left transition-colors cursor-pointer ${
                      index === SERVICES.length - 1 ? 'col-span-2 sm:col-span-1' : ''
                    }`}
                  >
                    <span className="w-8 h-8 rounded-lg bg-[#EFF6FF] text-[#1E3A8A] flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[11px] font-bold text-[#0a1f44] truncate">
                        {en}
                      </span>
                      <span className="block text-[10px] text-[#57534E] truncate">{hi}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Official Footer with Website Link */}
          <footer className="bg-[#0a1f44] border-t-2 border-[#D4A017] px-4 py-4 text-center">
            <p className="text-[11px] text-[#CBD5E1] font-medium">
              Official Website Link · आधिकारिक वेबसाइट लिंक
            </p>
            <a
              href={OFFICIAL_SCHOOL_WEBSITE_URL}
              onClick={(e) => {
                e.preventDefault();
                onOpenWebsite();
              }}
              className="mt-1 inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#FDE047] hover:underline break-all"
            >
              <Globe className="w-3.5 h-3.5 shrink-0" />
              <span>{OFFICIAL_SCHOOL_WEBSITE_URL}</span>
            </a>
            <p className="mt-1.5 text-[10px] text-[#94A3B8]">
              {settings.addressEn || 'Village & Post Gangauli, Block Simri, District Buxar, Bihar - 802120'}
            </p>
          </footer>
        </div>
      </main>

      {/* Bottom gold stripe */}
      <div className="h-1.5 w-full bg-gradient-to-r from-[#B45309] via-[#FDE047] to-[#B45309]" />

      {/* iOS Safari Hindi Installation Popup */}
      {showHelpModal === 'ios' && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-title"
          onClick={() => setShowHelpModal('none')}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white text-[#1C1917] border-2 border-[#D4A017] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#0a1f44] text-white px-5 py-4 flex items-center justify-between border-b border-[#D4A017]">
              <h2 id="ios-install-title" className="text-base font-bold">
                iPhone / iPad पर App इंस्टॉल करें
              </h2>
              <button
                type="button"
                onClick={() => setShowHelpModal('none')}
                aria-label="Close"
                className="p-1 rounded-lg hover:bg-white/10 text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <p className="text-sm font-semibold text-[#0a1f44] bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl p-3 text-center">
                Share button dabayein &gt; Add to Home Screen &gt; Add karein
              </p>
              <ol className="space-y-3 text-sm">
                <li className="flex items-start gap-3">
                  <span className="w-8 h-8 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center shrink-0">
                    <Share className="w-4 h-4" />
                  </span>
                  <span>
                    <strong>Step 1:</strong> Safari के नीचे या ऊपर दिख रहे{' '}
                    <strong>Share</strong> बटन को दबाएं।
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-8 h-8 rounded-lg bg-[#DCFCE7] text-[#15803D] flex items-center justify-center shrink-0">
                    <PlusSquare className="w-4 h-4" />
                  </span>
                  <span>
                    <strong>Step 2:</strong> नीचे स्क्रॉल करके{' '}
                    <strong>Add to Home Screen</strong> चुनें।
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-8 h-8 rounded-lg bg-[#FEF3C7] text-[#B45309] flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-4 h-4" />
                  </span>
                  <span>
                    <strong>Step 3:</strong> ऊपर दाईं ओर <strong>Add</strong> दबाएं — स्कूल ऐप होम स्क्रीन पर आ जाएगा।
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowHelpModal('none')}
                className="w-full py-2.5 rounded-xl bg-[#0a1f44] hover:bg-[#172554] text-white font-bold text-sm"
              >
                ठीक है, समझ गया
              </button>
            </div>
          </div>
        </div>
      )}

      {/* General / Desktop / In-App Browser Hindi Instruction Popup */}
      {showHelpModal === 'guide' && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="guide-install-title"
          onClick={() => setShowHelpModal('none')}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white text-[#1C1917] border-2 border-[#D4A017] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#0a1f44] text-white px-5 py-4 flex items-center justify-between border-b border-[#D4A017]">
              <h2 id="guide-install-title" className="text-base font-bold">
                मोबाइल या कंप्यूटर में App कैसे इंस्टॉल करें
              </h2>
              <button
                type="button"
                onClick={() => setShowHelpModal('none')}
                aria-label="Close"
                className="p-1 rounded-lg hover:bg-white/10 text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-sm">
              {isInAppBrowser && (
                <div className="rounded-xl bg-[#FEF3C7] border border-[#FCD34D] p-3 text-[#92400E] text-xs font-semibold">
                  आप यह लिंक WhatsApp / Facebook के अंदर से देख रहे हैं। Direct Install के लिए पहले नीचे से लिंक कॉपी करें या ऊपर तीन बिंदु (⋮) से <strong>Open in Chrome</strong> चुनें।
                </div>
              )}
              <ol className="space-y-3">
                <li className="flex items-start gap-3">
                  <span className="w-8 h-8 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center shrink-0">
                    <MoreVertical className="w-4 h-4" />
                  </span>
                  <span>
                    <strong>Step 1:</strong> Chrome / Edge ब्राउज़र के ऊपर दाईं ओर{' '}
                    <strong>तीन बिंदु (⋮)</strong> या पता बार (Address bar) में{' '}
                    <strong>Install</strong> आइकन दबाएं।
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-8 h-8 rounded-lg bg-[#DCFCE7] text-[#15803D] flex items-center justify-center shrink-0">
                    <Download className="w-4 h-4" />
                  </span>
                  <span>
                    <strong>Step 2:</strong> <strong>Install app</strong> या{' '}
                    <strong>Add to Home screen</strong> पर क्लिक करें।
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-8 h-8 rounded-lg bg-[#FEF3C7] text-[#B45309] flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-4 h-4" />
                  </span>
                  <span>
                    <strong>Step 3:</strong> <strong>Install</strong> की पुष्टि करें — बिना Play Store के स्कूल ऐप तैयार हो जाएगा।
                  </span>
                </li>
              </ol>

              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={handleCopyLinkOnly}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white font-bold text-xs"
                >
                  {copiedLink ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedLink ? 'Link Copy Ho Gaya' : 'लिंक कॉपी करें'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowHelpModal('none');
                    onOpenWebsite();
                  }}
                  className="flex-1 py-2.5 px-3 rounded-xl bg-[#0a1f44] hover:bg-[#172554] text-white font-bold text-xs"
                >
                  सीधे Website खोलें
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
