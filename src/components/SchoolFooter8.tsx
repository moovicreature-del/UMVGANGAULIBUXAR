import React from 'react';
import { Download, Facebook, MessageCircle, Share2 } from 'lucide-react';
import { SchoolSettings, PortalSection } from '../types';
import { resolvePrincipalName } from './PrincipalSignStampBlock';
import { useLanguage } from '../contexts/LanguageContext';
import {
  OFFICIAL_FACEBOOK_URL,
  OFFICIAL_WHATSAPP_CHAT_URL,
  OFFICIAL_WHATSAPP_DISPLAY,
} from '../utils/pdfPosterBuilder';

interface SchoolFooterProps {
  settings: SchoolSettings;
  logoUrl: string;
  onNavigate: (section: PortalSection) => void;
  onOpenDownloadWebsite: () => void;
  onOpenShareWebsite: () => void;
}

export const SchoolFooter: React.FC<SchoolFooterProps> = ({
  settings,
  logoUrl,
  onNavigate,
  onOpenDownloadWebsite,
  onOpenShareWebsite,
}) => {
  const { isHi, t } = useLanguage();
  const principalName = resolvePrincipalName(settings);

  return (
    <footer className="no-print bg-[#1C1917] text-[#E7E5E4] border-t border-[#292524] mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-12 gap-8">
        <div className="md:col-span-6 space-y-3">
          <div className="flex items-start gap-4">
            <img
              src={logoUrl}
              alt={`${settings.schoolNameEn} Logo`}
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-full object-contain bg-white p-0.5 border border-[#44403C] shrink-0"
            />
            <div className="space-y-1">
              <p className="text-xs tracking-widest uppercase text-[#D97706] font-semibold">
                {t(
                  'Department of Education · Government of Bihar',
                  'शिक्षा विभाग · बिहार सरकार'
                )}
              </p>
              <h3 className="font-display text-xl font-bold text-white leading-snug">
                {isHi ? settings.schoolNameHi : settings.schoolNameEn}
              </h3>
              <p className="text-base text-[#FDE68A] font-medium">
                {isHi ? settings.schoolNameEn : settings.schoolNameHi}
              </p>
            </div>
          </div>
          <p className="text-sm text-[#A8A29E] max-w-xl leading-relaxed">
            {t(
              settings.address,
              'ग्राम गंगौली, पोस्ट गंगौली, अंचल सिमरी, जिला बक्सर, बिहार'
            )}
          </p>
          <div className="pt-2 flex flex-wrap gap-x-6 gap-y-2 text-xs text-[#D6D3D1] font-mono-tabular">
            <span>UDISE: {settings.udiseCode}</span>
            <span>BSEB Code: {settings.bsebCode}</span>
          </div>

          <div className="pt-3 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenDownloadWebsite}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#15803D] hover:bg-[#166534] text-white rounded-lg transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t('Download Website / App', 'वेबसाइट / ऐप डाउनलोड करें')}</span>
            </button>
            <button
              type="button"
              onClick={onOpenShareWebsite}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#B45309] hover:bg-[#92400E] text-white rounded-lg transition-colors"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{t('Share Website Link & QR', 'वेबसाइट लिंक व QR शेयर करें')}</span>
            </button>
          </div>
        </div>

        <div className="md:col-span-3 space-y-3">
          <h4 className="text-xs font-semibold uppercase tracking-widest text-[#A8A29E]">
            {t('School Portals', 'विद्यालय पोर्टल')}
          </h4>
          <ul className="space-y-2 text-sm">
            <li>
              <button
                onClick={() => onNavigate('motivational-quotes')}
                className="text-[#FDE68A] hover:text-white font-semibold transition-colors"
              >
                {t(
                  '200 Motivational Quotes (PDF & Status JPG)',
                  '200 प्रेरणादायक सुविचार (PDF व स्टेटस JPG)'
                )}
              </button>
            </li>
            <li>
              <button
                onClick={() => onNavigate('staff-portal')}
                className="text-[#86EFAC] hover:text-white font-semibold transition-colors"
              >
                {t(
                  'Staff Login & Class Teacher Portal',
                  'शिक्षक लॉगिन व वर्ग शिक्षक पोर्टल'
                )}
              </button>
            </li>
            <li>
              <button
                onClick={() => onNavigate('download-print')}
                className="hover:text-white transition-colors"
              >
                {t('Download & Print Center', 'डाउनलोड व प्रिंट केंद्र')}
              </button>
            </li>
            <li>
              <button
                onClick={() => onNavigate('admission-id')}
                className="hover:text-white transition-colors"
              >
                {t('Admission Form & ID Cards', 'नामांकन प्रपत्र व पहचान पत्र')}
              </button>
            </li>
            <li>
              <button
                onClick={() => onNavigate('certificates')}
                className="hover:text-white transition-colors"
              >
                {t('Appreciation Certificates', 'प्रशंसा प्रमाण-पत्र')}
              </button>
            </li>
            <li>
              <button
                onClick={() => onNavigate('exam-marksheet')}
                className="hover:text-white transition-colors"
              >
                {t('Marksheet & Exam Schedule', 'अंकपत्र व परीक्षा कार्यक्रम')}
              </button>
            </li>
            <li>
              <button
                onClick={() => onNavigate('syllabus-notice')}
                className="hover:text-white transition-colors"
              >
                {t('Syllabus & Notice Board', 'पाठ्यक्रम व सूचना पट्ट')}
              </button>
            </li>
            <li>
              <button
                onClick={() => onNavigate('timings-holiday')}
                className="hover:text-white transition-colors"
              >
                {t('School Timings & Holidays', 'विद्यालय समय व अवकाश तालिका')}
              </button>
            </li>
          </ul>
        </div>

        <div className="md:col-span-3 space-y-3">
          <h4 className="text-xs font-semibold uppercase tracking-widest text-[#A8A29E]">
            {t('Office Contact', 'कार्यालय संपर्क')}
          </h4>
          <div className="space-y-2 text-sm">
            <p>
              <a
                href={`tel:${settings.phone.replace(/\s+/g, '')}`}
                className="text-white hover:text-[#FDE68A] transition-colors font-mono-tabular"
              >
                {settings.phone}
              </a>
            </p>
            <p>
              <a
                href={`mailto:${settings.email}`}
                className="text-white hover:text-[#FDE68A] transition-colors break-all"
              >
                {settings.email}
              </a>
            </p>
            <p className="text-xs text-[#A8A29E] pt-1">
              {t('Principal', 'प्रधानाध्यापक')}: {principalName}
            </p>
            <div className="pt-3 border-t border-[#292524] space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-[#A8A29E]">
                {t('Official Social Media', 'आधिकारिक सोशल मीडिया')}
              </p>
              <div className="flex flex-col gap-2">
                <a
                  href={OFFICIAL_FACEBOOK_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-xs font-semibold text-[#93C5FD] hover:text-white transition-colors"
                >
                  <Facebook className="w-4 h-4 shrink-0" />
                  <span>{t('Facebook School Page', 'फेसबुक स्कूल पेज')}</span>
                </a>
                <a
                  href={OFFICIAL_WHATSAPP_CHAT_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-xs font-semibold text-[#86EFAC] hover:text-white transition-colors font-mono-tabular"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span>WhatsApp: {OFFICIAL_WHATSAPP_DISPLAY}</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-[#292524]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#A8A29E]">
          <span>
            © {new Date().getFullYear()} {isHi ? settings.schoolNameHi : settings.schoolNameEn}.{' '}
            {t('All rights reserved.', 'सर्वाधिकार सुरक्षित।')}
          </span>
          <span>
            {t(
              'Village Gangauli, Post Gangauli, Block Simri, District Buxar, Bihar',
              'ग्राम गंगौली, पोस्ट गंगौली, प्रखंड सिमरी, जिला बक्सर, बिहार'
            )}
          </span>
        </div>
      </div>
    </footer>
  );
};
