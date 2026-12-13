import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Download,
  Mail,
  MessageCircle,
  QrCode,
  Send,
  Share2,
  X,
} from 'lucide-react';
import { SchoolSettings } from '../types';
import { useLanguage } from '../contexts/LanguageContext';

interface WebsiteShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: SchoolSettings;
}

export const WebsiteShareModal: React.FC<WebsiteShareModalProps> = ({
  isOpen,
  onClose,
  settings,
}) => {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [shareNote, setShareNote] = useState('');

  const shareUrl =
    typeof window !== 'undefined' ? window.location.href : 'https://localhost:3000/';

  const shareTitle = `${settings.schoolNameEn} | ${settings.schoolNameHi}`;
  const shareText = `${settings.schoolNameEn} (${settings.schoolNameHi}) — UDISE: ${settings.udiseCode}, BSEB: ${settings.bsebCode}. Online Admission, ID Cards, Marksheets & Certificates Portal:`;

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    QRCode.toDataURL(shareUrl, {
      width: 220,
      margin: 1,
      color: { dark: '#1C1917', light: '#FFFFFF' },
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

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(`${shareText}\n${shareUrl}`)}`;
  const telegramHref = `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}`;
  const emailHref = `mailto:?subject=${encodeURIComponent(shareTitle)}&body=${encodeURIComponent(`${shareText}\n\n${shareUrl}`)}`;

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="website-share-title"
    >
      <div className="bg-white border border-[#E5E0D8] rounded-xl max-w-lg w-full p-6 space-y-5 shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between border-b border-[#E5E0D8] pb-3.5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#FFF7ED] border border-[#FED7AA] flex items-center justify-center text-[#9A3412] shrink-0">
              <Share2 className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-widest text-[#9A3412] font-semibold">
                {t('Invite Students, Parents & Staff', 'छात्र, अभिभावक व शिक्षकों को भेजें')}
              </p>
              <h2 id="website-share-title" className="font-display text-lg font-bold text-[#1C1917]">
                {t('Share School Website', 'विद्यालय वेबसाइट शेयर करें')}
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

        {/* Website URL Copy Box */}
        <div className="space-y-2">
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

        {/* Share Action Buttons */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col items-center justify-center gap-1.5 p-3 rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D] hover:bg-[#DCFCE7] transition-colors text-xs font-semibold"
          >
            <MessageCircle className="w-4 h-4" />
            <span>WhatsApp</span>
          </a>

          <a
            href={telegramHref}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col items-center justify-center gap-1.5 p-3 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8] hover:bg-[#DBEAFE] transition-colors text-xs font-semibold"
          >
            <Send className="w-4 h-4" />
            <span>Telegram</span>
          </a>

          <a
            href={emailHref}
            className="flex flex-col items-center justify-center gap-1.5 p-3 rounded-lg border border-[#FED7AA] bg-[#FFF7ED] text-[#9A3412] hover:bg-[#FFEDD5] transition-colors text-xs font-semibold"
          >
            <Mail className="w-4 h-4" />
            <span>{t('Email', 'ईमेल')}</span>
          </a>

          <button
            type="button"
            onClick={handleNativeShare}
            className="flex flex-col items-center justify-center gap-1.5 p-3 rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] text-[#1C1917] hover:bg-[#F2EDE4] transition-colors text-xs font-semibold"
          >
            <Share2 className="w-4 h-4" />
            <span>{t('Device Share', 'डिवाइस शेयर')}</span>
          </button>
        </div>

        {/* Scannable Website QR Code */}
        {qrDataUrl && (
          <div className="p-4 rounded-xl bg-[#FBF9F5] border border-[#E5E0D8] flex flex-col sm:flex-row items-center gap-4">
            <div className="bg-white p-2 rounded-lg border border-[#D6CEBE] shrink-0">
              <img
                src={qrDataUrl}
                alt={t('School Website QR Code', 'विद्यालय वेबसाइट QR कोड')}
                className="w-28 h-28 object-contain"
              />
            </div>
            <div className="space-y-2 text-center sm:text-left">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1E3A8A]">
                <QrCode className="w-4 h-4" />
                <span>{t('Scan QR to Open Portal', 'पोर्टल खोलने हेतु QR स्कैन करें')}</span>
              </div>
              <p className="text-xs text-[#57534E] leading-relaxed">
                {t(
                  'Students and parents can scan this QR code using any phone camera to open the school portal directly.',
                  'छात्र और अभिभावक किसी भी फोन कैमरे से इस QR कोड को स्कैन करके सीधे विद्यालय पोर्टल खोल सकते हैं।'
                )}
              </p>
              <button
                type="button"
                onClick={handleDownloadQr}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#1C1917] bg-white border border-[#D6CEBE] rounded-lg hover:bg-[#F2EDE4]"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t('Save Website QR Image', 'वेबसाइट QR इमेज सेव करें')}</span>
              </button>
            </div>
          </div>
        )}

        {shareNote && (
          <p className="text-xs font-medium text-[#1E3A8A] bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg px-3 py-2">
            {shareNote}
          </p>
        )}
      </div>
    </div>
  );
};
