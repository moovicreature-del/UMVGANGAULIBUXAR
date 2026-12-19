import React, { useState } from 'react';
import {
  CheckCircle2,
  Copy,
  FileDown,
  MonitorSmartphone,
  RefreshCw,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { SchoolSettings } from '../types';
import { useLanguage } from '../contexts/LanguageContext';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { OFFICIAL_SCHOOL_WEBSITE_URL } from '../utils/pdfPosterBuilder';

interface WebsiteDownloadModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: SchoolSettings;
}

export const WebsiteDownloadModal: React.FC<WebsiteDownloadModalProps> = ({
  isOpen,
  onClose,
  settings,
}) => {
  const { t } = useLanguage();
  const { isInstallable, isInstalled, isIOS, isInAppBrowser, install } = usePWAInstall();
  const [installFeedback, setInstallFeedback] = useState('');

  if (!isOpen) return null;

  const portalUrl =
    typeof window !== 'undefined' && /^https?:/i.test(window.location.origin)
      ? window.location.origin
      : OFFICIAL_SCHOOL_WEBSITE_URL;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(OFFICIAL_SCHOOL_WEBSITE_URL);
      setInstallFeedback(
        t(
          'Portal link copied! Paste & open it in Google Chrome to tap "Install App".',
          'पोर्टल लिंक कॉपी हो गया! इसे Google Chrome में खोलकर "Install App" पर टैप करें।'
        )
      );
    } catch {
      setInstallFeedback(OFFICIAL_SCHOOL_WEBSITE_URL);
    }
  };

  const handleInstallApp = async () => {
    setInstallFeedback('');
    const accepted = await install();
    if (accepted) {
      setInstallFeedback(
        t(
          'School Web App installed successfully! You can now launch it from your Home Screen.',
          'स्कूल वेब ऐप सफलतापूर्वक इंस्टॉल हो गया है! अब आप इसे होम स्क्रीन से खोल सकते हैं।'
        )
      );
    } else {
      setInstallFeedback(
        t(
          'Installation was cancelled. You can use the browser menu or download the shortcut below.',
          'इंस्टॉलेशन रद्द हो गया। आप ब्राउज़र मेनू या नीचे दिए गए शॉर्टकट डाउनलोड का उपयोग कर सकते हैं।'
        )
      );
    }
  };

  const handleDownloadShortcut = () => {
    const safeUrl = portalUrl;
    const iconUrl = `${window.location.origin}/pwa-192x192.png`;
    const htmlContent = `<!doctype html>
<html lang="hi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link rel="icon" type="image/png" href="${iconUrl}" />
  <title>${settings.schoolNameEn} — Portal Shortcut</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #FBF9F5; color: #1C1917; margin: 0; padding: 32px 16px; display: flex; justify-content: center; }
    .card { max-width: 560px; width: 100%; background: #fff; border: 1px solid #D6CEBE; border-radius: 14px; padding: 28px; box-shadow: 0 6px 24px rgba(0,0,0,0.06); }
    .header { display: flex; align-items: center; gap: 14px; margin-bottom: 14px; }
    .app-icon { width: 56px; height: 56px; object-fit: contain; flex-shrink: 0; }
    .badge { display: inline-block; font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #9A3412; margin-bottom: 4px; }
    h1 { font-size: 19px; margin: 0 0 4px; color: #1C1917; }
    h2 { font-size: 15px; margin: 0; color: #1E3A8A; font-weight: 600; }
    .meta { font-size: 13px; color: #44403C; line-height: 1.7; background: #FBF9F5; border: 1px solid #E5E0D8; border-radius: 10px; padding: 14px; margin-bottom: 18px; }
    .btn { display: inline-block; background: #1E3A8A; color: #fff; text-decoration: none; font-weight: 700; font-size: 14px; padding: 12px 20px; border-radius: 8px; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <img class="app-icon" src="${iconUrl}" alt="${settings.schoolNameEn} App Icon" />
      <div>
        <div class="badge">Government of Bihar · Department of Education · Buxar</div>
        <h1>${settings.schoolNameEn}</h1>
        <h2>${settings.schoolNameHi}</h2>
      </div>
    </div>
    <div class="meta">
      <div><strong>UDISE Code:</strong> ${settings.udiseCode}</div>
      <div><strong>BSEB Code:</strong> ${settings.bsebCode}</div>
      <div><strong>Principal:</strong> ${settings.principalName}</div>
      <div><strong>Phone:</strong> ${settings.phone}</div>
      <div><strong>Email:</strong> ${settings.email}</div>
      <div><strong>Address:</strong> ${settings.address}</div>
    </div>
    <a class="btn" href="${safeUrl}">Open Official School Portal →</a>
  </div>
</body>
</html>`;

    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = 'UMV-Gangauli-Simri-Portal-Shortcut.html';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(objectUrl);

    setInstallFeedback(
      t(
        'Website launcher file (UMV-Gangauli-Simri-Portal-Shortcut.html) downloaded.',
        'वेबसाइट शॉर्टकट फ़ाइल (UMV-Gangauli-Simri-Portal-Shortcut.html) डाउनलोड हो गई है।'
      )
    );
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="website-download-title"
    >
      <div className="bg-white border border-[#E5E0D8] rounded-xl max-w-lg w-full p-6 space-y-5 shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between border-b border-[#E5E0D8] pb-3.5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-white border border-[#D6CEBE] p-0.5 flex items-center justify-center shrink-0 shadow-xs">
              <img
                src="/pwa-192x192.png"
                alt="UMV Gangauli App Icon"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-widest text-[#9A3412] font-semibold">
                {t('Install App & Offline Shortcut', 'ऐप इंस्टॉल और ऑफलाइन शॉर्टकट')}
              </p>
              <h2 id="website-download-title" className="font-display text-lg font-bold text-[#1C1917]">
                {t('Download School Website', 'विद्यालय वेबसाइट डाउनलोड करें')}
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

        <div className="p-3.5 rounded-lg bg-[#FBF9F5] border border-[#E5E0D8] space-y-1">
          <p className="text-xs font-bold text-[#1C1917]">{settings.schoolNameEn}</p>
          <p className="text-xs font-semibold text-[#1E3A8A]">{settings.schoolNameHi}</p>
          <p className="text-[11px] text-[#57534E]">
            {t(
              'Install this school portal as an app on your phone or computer for fast one-tap access & offline support.',
              'त्वरित एक्सेस और ऑफलाइन सहायता के लिए इस विद्यालय पोर्टल को अपने फोन या कंप्यूटर पर ऐप के रूप में इंस्टॉल करें।'
            )}
          </p>
        </div>

        {isInstalled && (
          <div className="p-3.5 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] flex items-center gap-2.5 text-xs font-semibold text-[#15803D]">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              {t(
                'School App is already installed on this device.',
                'स्कूल ऐप आपके डिवाइस पर पहले से इंस्टॉल है।'
              )}
            </span>
          </div>
        )}

        {isInstallable && !isInstalled && (
          <button
            type="button"
            onClick={handleInstallApp}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-bold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] transition-colors"
          >
            <MonitorSmartphone className="w-4 h-4" />
            <span>
              {t(
                'Install Official School App Now (One-Tap)',
                'आधिकारिक स्कूल ऐप अभी इंस्टॉल करें (एक क्लिक)'
              )}
            </span>
          </button>
        )}

        {isInAppBrowser && !isInstalled && (
          <div className="p-3.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] space-y-2 text-xs text-[#78350F]">
            <p className="font-bold">
              {t(
                'You are inside an in-app browser (WhatsApp / Facebook).',
                'आप अभी इन-ऐप ब्राउज़र (WhatsApp / Facebook) में हैं।'
              )}
            </p>
            <p className="leading-relaxed">
              {t(
                'In-app browsers only offer "Add shortcut". Tap ⋮ → "Open in Chrome", then tap "Install App" for the real standalone app.',
                'इन-ऐप ब्राउज़र में सिर्फ़ "Add shortcut" दिखता है। ऊपर ⋮ → "Open in Chrome" चुनें, फिर असली ऐप के लिए "Install App" पर टैप करें।'
              )}
            </p>
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#9A3412] text-white font-semibold hover:bg-[#7C2D12]"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{t('Copy Official Link for Chrome', 'Chrome के लिए लिंक कॉपी करें')}</span>
            </button>
          </div>
        )}

        <div className="p-3 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] flex items-start gap-2.5 text-[11px] text-[#1E3A8A]">
          <RefreshCw className="w-4 h-4 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            {t(
              'Auto-Update Enabled: Whenever the school portal is updated, your installed mobile app and website URL update automatically — no reinstall needed.',
              'ऑटो-अपडेट चालू है: वेबसाइट में कोई भी बदलाव होने पर आपके मोबाइल में इंस्टॉल ऐप और URL दोनों अपने आप अपडेट हो जाएँगे — दोबारा इंस्टॉल करने की ज़रूरत नहीं।'
            )}
          </p>
        </div>

        <div className="space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-[#44403C]">
            {t('Device Installation Guide', 'डिवाइस पर इंस्टॉल करने की विधि')}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-lg border border-[#E5E0D8] bg-white space-y-1.5">
              <div className="flex items-center gap-1.5 font-bold text-[#1E3A8A]">
                <Smartphone className="w-4 h-4" />
                <span>{t('Android / Desktop Chrome', 'एंड्रॉइड / डेस्कटॉप क्रोम')}</span>
              </div>
              <p className="text-[#57534E] leading-relaxed">
                {t(
                  'Open directly in Google Chrome, wait 2–3 seconds, then tap the green "Install Official School App Now" button above or menu (⋮) → "Install app" (choose Install, not Create shortcut).',
                  'Google Chrome में सीधे खोलें, 2–3 सेकंड रुकें और ऊपर हरा "Install Official School App Now" बटन दबाएँ या मेनू (⋮) → "Install app" चुनें ("Create shortcut" नहीं)।'
                )}
              </p>
            </div>

            <div className={`p-3 rounded-lg border bg-white space-y-1.5 ${isIOS ? 'border-[#1E3A8A] ring-1 ring-[#1E3A8A]/20' : 'border-[#E5E0D8]'}`}>
              <div className="flex items-center gap-1.5 font-bold text-[#9A3412]">
                <Share className="w-4 h-4" />
                <span>{t('iPhone / iPad (Safari)', 'आईफोन / आईपैड (सफारी)')}</span>
              </div>
              <p className="text-[#57534E] leading-relaxed">
                {t(
                  'Tap the Share icon (↑) in Safari toolbar, scroll down, and tap "Add to Home Screen".',
                  'सफारी टूलबार में Share (↑) बटन दबाएँ, नीचे स्क्रॉल करें और "Add to Home Screen" पर टैप करें।'
                )}
              </p>
            </div>
          </div>
        </div>

        <div className="pt-2 border-t border-[#E5E0D8] space-y-2">
          <p className="text-[11px] font-medium text-[#57534E]">
            {t(
              'Optional for PC / Desktop only (offline link file):',
              'केवल कंप्यूटर / डेस्कटॉप के लिए वैकल्पिक (ऑफ़लाइन लिंक फ़ाइल):'
            )}
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              onClick={handleCopyLink}
              className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-[#1E3A8A] bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg hover:bg-[#DBEAFE] transition-colors"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{t('Copy Portal URL', 'पोर्टल लिंक कॉपी करें')}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadShortcut}
              className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554] transition-colors"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>
                {t('Desktop Launcher (.html)', 'डेस्कटॉप फ़ाइल (.html)')}
              </span>
            </button>
          </div>

          {installFeedback && (
            <p className="text-xs font-medium text-[#15803D] bg-[#F0FDF4] border border-[#BBF7D0] rounded-lg px-3 py-2">
              {installFeedback}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
