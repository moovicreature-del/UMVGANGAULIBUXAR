import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Facebook,
  FileDown,
  Image as ImageIcon,
  Mail,
  MessageCircle,
  QrCode,
  Send,
  Share2,
  X,
} from 'lucide-react';
import { SchoolSettings } from '../types';
import { useLanguage } from '../contexts/LanguageContext';
import {
  OFFICIAL_FACEBOOK_URL,
  OFFICIAL_SCHOOL_WEBSITE_URL,
  OFFICIAL_WHATSAPP_CHAT_URL,
  OFFICIAL_WHATSAPP_DISPLAY,
  OFFICIAL_WHATSAPP_NUMBER,
} from '../utils/pdfPosterBuilder';
import {
  downloadSchoolWebsitePosterJpg,
  downloadSchoolWebsitePosterPdf,
} from '../utils/schoolPosterExport';

interface WebsiteShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: SchoolSettings;
  logoUrl?: string;
}

const POSTER_HIGHLIGHTS = [
  { en: 'Online Admission & Receipt', hi: 'ऑनलाइन नामांकन व रसीद' },
  { en: 'Student & Staff Digital I-Card', hi: 'छात्र व शिक्षक पहचान पत्र' },
  { en: 'Marksheets & Exam Schedule', hi: 'अंकपत्र व परीक्षा कार्यक्रम' },
  { en: 'Certificates & 200 Suvichar', hi: 'प्रमाण-पत्र व 200 सुविचार' },
];

export const WebsiteShareModal: React.FC<WebsiteShareModalProps> = ({
  isOpen,
  onClose,
  settings,
  logoUrl,
}) => {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [shareNote, setShareNote] = useState('');
  const [exportingPoster, setExportingPoster] = useState<'jpg' | 'pdf' | null>(null);

  const shareUrl = OFFICIAL_SCHOOL_WEBSITE_URL;
  const shareTitle = `${settings.schoolNameEn} | ${settings.schoolNameHi}`;
  const shareText = `${settings.schoolNameEn} (${settings.schoolNameHi}) — Official School Portal for Admissions, I-Cards, Marksheets, Certificates & 200 Motivational Quotes:`;

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    QRCode.toDataURL(shareUrl, {
      width: 280,
      margin: 1,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [isOpen, shareUrl]);

  if (!isOpen) return null;

  const handleCopyLink = async () => {
    setShareNote('');
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setShareNote(
        t(
          'Unable to auto-copy. Please copy the link directly from the box above.',
          'स्वतः कॉपी नहीं हो सका। कृपया ऊपर दिए गए बॉक्स से लिंक कॉपी करें।'
        )
      );
    }
  };

  const handleNativeShare = async () => {
    setShareNote('');
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: shareTitle,
          text: shareText,
          url: shareUrl,
        });
        setShareNote(t('Shared successfully.', 'सफलतापूर्वक शेयर किया गया।'));
      } catch (err: unknown) {
        if ((err as { name?: string })?.name !== 'AbortError') {
          setShareNote(
            t(
              'System share sheet is unavailable in this frame. Use WhatsApp, Email, or Copy Link below.',
              'इस विंडो में सिस्टम शेयर उपलब्ध नहीं है। नीचे WhatsApp, Email या Copy Link का उपयोग करें।'
            )
          );
        }
      }
    } else {
      setShareNote(
        t(
          'Use WhatsApp, Telegram, Email, or Copy Link below to share.',
          'शेयर करने के लिए नीचे WhatsApp, Telegram, Email या Copy Link का उपयोग करें।'
        )
      );
    }
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = 'UMV-Gangauli-Website-QR.png';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadPosterJpg = async () => {
    setShareNote('');
    setExportingPoster('jpg');
    try {
      await downloadSchoolWebsitePosterJpg({
        settings,
        logoUrl,
        websiteUrl: shareUrl,
      });
      setShareNote(
        t(
          'Attractive School Website Poster JPG downloaded!',
          'आकर्षक विद्यालय वेबसाइट पोस्टर JPG डाउनलोड हो गया है!'
        )
      );
    } catch {
      setShareNote(
        t(
          'Could not generate School Poster JPG. Please try again.',
          'विद्यालय पोस्टर JPG डाउनलोड नहीं हो सका। कृपया पुनः प्रयास करें।'
        )
      );
    } finally {
      setExportingPoster(null);
    }
  };

  const handleDownloadPosterPdf = async () => {
    setShareNote('');
    setExportingPoster('pdf');
    try {
      await downloadSchoolWebsitePosterPdf({
        settings,
        logoUrl,
        websiteUrl: shareUrl,
      });
      setShareNote(
        t(
          'School Website Poster PDF (with clickable website hyperlink & QR) downloaded!',
          'क्लिक करने योग्य लिंक व QR कोड वाला विद्यालय पोस्टर PDF डाउनलोड हो गया है!'
        )
      );
    } catch {
      setShareNote(
        t(
          'Could not generate School Poster PDF. Please try again.',
          'विद्यालय पोस्टर PDF डाउनलोड नहीं हो सका। कृपया पुनः प्रयास करें।'
        )
      );
    } finally {
      setExportingPoster(null);
    }
  };

  const whatsappHref = `https://wa.me/${OFFICIAL_WHATSAPP_NUMBER}?text=${encodeURIComponent(`${shareText}\n${shareUrl}`)}`;
  const facebookHref = OFFICIAL_FACEBOOK_URL;
  const telegramHref = `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}`;
  const emailHref = `mailto:?subject=${encodeURIComponent(shareTitle)}&body=${encodeURIComponent(`${shareText}\n\n${shareUrl}`)}`;

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="website-share-title"
    >
      <div className="bg-white border border-[#E5E0D8] rounded-xl max-w-4xl w-full p-5 sm:p-6 space-y-5 shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between border-b border-[#E5E0D8] pb-3.5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#FFF7ED] border border-[#FED7AA] flex items-center justify-center text-[#9A3412] shrink-0">
              <Share2 className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-widest text-[#9A3412] font-semibold">
                {t('Invite Students, Parents & Staff', 'छात्र, अभिभावक व शिक्षकों को भेजें')}
              </p>
              <h2 id="website-share-title" className="font-display text-lg sm:text-xl font-bold text-[#1C1917]">
                {t('Share School Website & Poster', 'विद्यालय वेबसाइट व पोस्टर शेयर करें')}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('Close', 'बंद करें')}
            className="p-1.5 rounded-lg hover:bg-[#F5F0E6] text-[#57534E]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT COLUMN: Attractive School Website Share Poster (Interactive QR + Clickable Hyperlink, No Principal/UDISE/BSEB) */}
          <div className="lg:col-span-6">
            <div className="rounded-xl border-2 border-[#1E3A8A] bg-[#FBF8F1] overflow-hidden shadow-md">
              {/* Decorative Gold Inner Line Frame Header */}
              <div className="bg-linear-to-b from-[#0B173D] via-[#172E6E] to-[#1E3A8A] px-4 pt-5 pb-4 text-center border-b-2 border-[#F59E0B]">
                <div className="w-14 h-14 mx-auto rounded-full bg-white p-0.5 border-2 border-[#F59E0B] shadow-sm overflow-hidden flex items-center justify-center mb-2.5">
                  {logoUrl ? (
                    <img
                      src={logoUrl}
                      alt={settings.schoolNameEn}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain rounded-full"
                    />
                  ) : (
                    <span className="font-display font-bold text-sm text-[#1E3A8A]">UMV</span>
                  )}
                </div>
                <p className="text-[10px] tracking-[0.16em] uppercase font-bold text-[#FDE68A]">
                  Government of Bihar · Department of Education
                </p>
                <h3 className="font-display text-base sm:text-lg font-bold text-white leading-snug mt-1">
                  {settings.schoolNameEn}
                </h3>
                <p className="text-sm font-semibold text-[#FEF3C7] mt-0.5">
                  {settings.schoolNameHi}
                </p>
                <p className="text-[11px] text-[#DBEAFE] mt-0.5">
                  Gangauli, Anchal - Simri, District - Buxar (Bihar)
                </p>
                <div className="mt-3 inline-block px-3.5 py-1 rounded-md bg-[#B45309] border border-[#FDE68A]/70 text-[11px] font-bold text-white tracking-wide">
                  {t('OFFICIAL DIGITAL SCHOOL PORTAL', 'आधिकारिक डिजिटल विद्यालय पोर्टल')}
                </div>
              </div>

              {/* Poster Body: Scannable QR Code + Services + Clickable Website Link */}
              <div className="p-4 space-y-3.5">
                <a
                  href={shareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group block rounded-xl bg-white border border-[#D6CEBE] p-3.5 hover:border-[#1E3A8A] transition-colors"
                >
                  <div className="flex flex-col sm:flex-row items-center gap-3.5">
                    <div className="p-2 rounded-lg bg-[#FBF9F5] border-2 border-[#1E3A8A] shrink-0">
                      {qrDataUrl ? (
                        <img
                          src={qrDataUrl}
                          alt={t('School Website QR Code', 'विद्यालय वेबसाइट QR कोड')}
                          className="w-28 h-28 object-contain"
                        />
                      ) : (
                        <div className="w-28 h-28 flex items-center justify-center text-[#1E3A8A]">
                          <QrCode className="w-10 h-10" />
                        </div>
                      )}
                    </div>
                    <div className="text-center sm:text-left space-y-1.5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#9A3412]">
                        {t('Scan QR or Click to Open', 'QR स्कैन करें या क्लिक करें')}
                      </p>
                      <p className="font-display text-base font-bold text-[#1C1917] group-hover:text-[#1E3A8A] transition-colors">
                        {t('Open School Portal', 'विद्यालय पोर्टल खोलें')}
                      </p>
                      <p className="text-[11px] text-[#57534E] leading-relaxed">
                        {t(
                          'Scan with any mobile camera or tap this card to visit our official portal.',
                          'मोबाइल कैमरे से स्कैन करें या सीधे वेबसाइट खोलने हेतु यहाँ क्लिक करें।'
                        )}
                      </p>
                    </div>
                  </div>
                </a>

                {/* Portal Highlights (No Principal Name, No UDISE, No BSEB) */}
                <div className="grid grid-cols-2 gap-2">
                  {POSTER_HIGHLIGHTS.map((item) => (
                    <div
                      key={item.en}
                      className="rounded-lg bg-white border border-[#E5E0D8] px-2.5 py-2 text-left"
                    >
                      <p className="text-[11px] font-bold text-[#1C1917] leading-tight">
                        ✓ {item.en}
                      </p>
                      <p className="text-[10px] text-[#57534E] mt-0.5">{item.hi}</p>
                    </div>
                  ))}
                </div>

                {/* Clickable Website Hyperlink Banner */}
                <a
                  href={shareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block w-full rounded-xl bg-[#172554] hover:bg-[#1E3A8A] border-2 border-[#F59E0B] px-3.5 py-3 text-center transition-colors"
                >
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#FDE68A]">
                    {t(
                      'Click Website Link to Visit Portal',
                      'पोर्टल खोलने हेतु वेबसाइट लिंक पर क्लिक करें'
                    )}
                  </p>
                  <p className="mt-1 inline-flex items-center justify-center gap-1.5 text-xs sm:text-sm font-bold font-mono-tabular text-white underline underline-offset-4 break-all">
                    <span>{shareUrl}</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0 text-[#93C5FD]" />
                  </p>
                </a>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Link Copy, Poster Downloads (PDF with Hyperlink / JPG / QR), and Social Share */}
          <div className="lg:col-span-6 space-y-4">
            {/* Website URL Copy Box */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#44403C]">
                {t('Official Portal Link', 'आधिकारिक पोर्टल लिंक')}
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  onFocus={(e) => e.currentTarget.select()}
                  className="flex-1 px-3 py-2 text-xs font-mono-tabular bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg text-[#1C1917]"
                />
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors shrink-0 ${
                    copied
                      ? 'bg-[#15803D] text-white'
                      : 'bg-[#1E3A8A] text-white hover:bg-[#172554]'
                  }`}
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? t('Copied!', 'कॉपी हो गया!') : t('Copy Link', 'लिंक कॉपी')}</span>
                </button>
              </div>
            </div>

            {/* Download Attractive Poster Options */}
            <div className="p-4 rounded-xl bg-[#FBF9F5] border border-[#E5E0D8] space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#9A3412]">
                {t('Download School Share Poster', 'विद्यालय शेयर पोस्टर डाउनलोड करें')}
              </p>
              <p className="text-[11px] text-[#57534E] leading-relaxed">
                {t(
                  'Download the QR-enabled School Poster as a clickable PDF (clicking the link inside PDF opens the website) or high-resolution JPG image.',
                  'QR कोड और क्लिक करने योग्य लिंक वाला स्कूल पोस्टर PDF या उच्च-गुणवत्ता JPG इमेज के रूप में डाउनलोड करें।'
                )}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={exportingPoster !== null}
                  onClick={handleDownloadPosterPdf}
                  className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-bold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] disabled:opacity-60 transition-colors"
                >
                  <FileDown className="w-4 h-4 shrink-0" />
                  <span>
                    {exportingPoster === 'pdf'
                      ? t('Creating PDF...', 'PDF बन रही है...')
                      : t('Download Poster PDF (Clickable)', 'पोस्टर PDF डाउनलोड (लिंक सहित)')}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={exportingPoster !== null}
                  onClick={handleDownloadPosterJpg}
                  className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-bold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554] disabled:opacity-60 transition-colors"
                >
                  <ImageIcon className="w-4 h-4 shrink-0" />
                  <span>
                    {exportingPoster === 'jpg'
                      ? t('Creating JPG...', 'JPG बन रहा है...')
                      : t('Download Poster JPG', 'पोस्टर JPG डाउनलोड')}
                  </span>
                </button>
              </div>

              {qrDataUrl && (
                <button
                  type="button"
                  onClick={handleDownloadQr}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#1C1917] bg-white border border-[#D6CEBE] rounded-lg hover:bg-[#F2EDE4] transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{t('Save QR Code Only (PNG)', 'केवल QR कोड इमेज सेव करें (PNG)')}</span>
                </button>
              )}
            </div>

            {/* Direct Open Website Link Button */}
            <a
              href={shareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-[#1E3A8A] bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg hover:bg-[#DBEAFE] transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
              <span>{t('Open Live Website in New Tab', 'नई टैब में वेबसाइट खोलें')}</span>
            </a>

            {/* Share Action Buttons & Social Media */}
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#44403C]">
                {t('Share Link & Social Media', 'शेयर लिंक व सोशल मीडिया')}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex flex-col items-center justify-center gap-1 p-2.5 rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D] hover:bg-[#DCFCE7] transition-colors text-xs font-semibold text-center"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>WhatsApp</span>
                  <span className="text-[10px] font-mono-tabular opacity-90">
                    {OFFICIAL_WHATSAPP_DISPLAY}
                  </span>
                </a>

                <a
                  href={facebookHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex flex-col items-center justify-center gap-1 p-2.5 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] text-[#1877F2] hover:bg-[#DBEAFE] transition-colors text-xs font-semibold text-center"
                >
                  <Facebook className="w-4 h-4" />
                  <span>Facebook</span>
                  <span className="text-[10px] opacity-90">
                    {t('Official Page', 'आधिकारिक पेज')}
                  </span>
                </a>

                <a
                  href={telegramHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex flex-col items-center justify-center gap-1 p-2.5 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8] hover:bg-[#DBEAFE] transition-colors text-xs font-semibold text-center"
                >
                  <Send className="w-4 h-4" />
                  <span>Telegram</span>
                </a>

                <a
                  href={emailHref}
                  className="flex flex-col items-center justify-center gap-1 p-2.5 rounded-lg border border-[#FED7AA] bg-[#FFF7ED] text-[#9A3412] hover:bg-[#FFEDD5] transition-colors text-xs font-semibold text-center"
                >
                  <Mail className="w-4 h-4" />
                  <span>{t('Email', 'ईमेल')}</span>
                </a>

                <button
                  type="button"
                  onClick={handleNativeShare}
                  className="sm:col-span-2 flex flex-row items-center justify-center gap-2 p-2.5 rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] text-[#1C1917] hover:bg-[#F2EDE4] transition-colors text-xs font-semibold"
                >
                  <Share2 className="w-4 h-4" />
                  <span>{t('Device Share', 'डिवाइस से शेयर करें')}</span>
                </button>
              </div>

              <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#57534E] bg-[#FBF9F5] border border-[#E5E0D8] rounded-lg px-3 py-2">
                <a
                  href={OFFICIAL_FACEBOOK_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#1877F2] hover:underline"
                >
                  <Facebook className="w-3.5 h-3.5" />
                  <span>{t('Facebook Official Link', 'फेसबुक आधिकारिक लिंक')}</span>
                </a>
                <a
                  href={OFFICIAL_WHATSAPP_CHAT_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold font-mono-tabular text-[#15803D] hover:underline"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>WhatsApp: {OFFICIAL_WHATSAPP_DISPLAY}</span>
                </a>
              </div>
            </div>

            {shareNote && (
              <p className="text-xs font-medium text-[#1E3A8A] bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg px-3 py-2">
                {shareNote}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
