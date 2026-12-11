import React from 'react';
import { SchoolSettings, PortalSection } from '../types';

interface SchoolFooterProps {
  settings: SchoolSettings;
  logoUrl: string;
  onNavigate: (section: PortalSection) => void;
}

export const SchoolFooter: React.FC<SchoolFooterProps> = ({ settings, logoUrl, onNavigate }) => {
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
                Department of Education · Government of Bihar
              </p>
              <h3 className="font-display text-xl font-bold text-white leading-snug">
                {settings.schoolNameEn}
              </h3>
              <p className="text-base text-[#FDE68A] font-medium">{settings.schoolNameHi}</p>
            </div>
          </div>
          <p className="text-sm text-[#A8A29E] max-w-xl leading-relaxed">{settings.address}</p>
          <div className="pt-2 flex flex-wrap gap-x-6 gap-y-2 text-xs text-[#D6D3D1] font-mono-tabular">
            <span>UDISE: {settings.udiseCode}</span>
            <span>BSEB Code: {settings.bsebCode}</span>
          </div>
        </div>

        <div className="md:col-span-3 space-y-3">
          <h4 className="text-xs font-semibold uppercase tracking-widest text-[#A8A29E]">
            School Portals
          </h4>
          <ul className="space-y-2 text-sm">
            <li>
              <button
                onClick={() => onNavigate('admission-id')}
                className="hover:text-white transition-colors"
              >
                Admission Form & ID Cards
              </button>
            </li>
            <li>
              <button
                onClick={() => onNavigate('certificates')}
                className="hover:text-white transition-colors"
              >
                Appreciation Certificates
              </button>
            </li>
            <li>
              <button
                onClick={() => onNavigate('exam-marksheet')}
                className="hover:text-white transition-colors"
              >
                Marksheet & Exam Schedule
              </button>
            </li>
            <li>
              <button
                onClick={() => onNavigate('syllabus-notice')}
                className="hover:text-white transition-colors"
              >
                Syllabus & Notice Board
              </button>
            </li>
            <li>
              <button
                onClick={() => onNavigate('timings-holiday')}
                className="hover:text-white transition-colors"
              >
                School Timings & Holidays
              </button>
            </li>
          </ul>
        </div>

        <div className="md:col-span-3 space-y-3">
          <h4 className="text-xs font-semibold uppercase tracking-widest text-[#A8A29E]">
            Office Contact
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
              Principal: {settings.principalName}
            </p>
          </div>
        </div>
      </div>

      <div className="border-t border-[#292524]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#A8A29E]">
          <span>
            © {new Date().getFullYear()} {settings.schoolNameEn}. All rights reserved.
          </span>
          <span>Village Gangauli, Post Gangauli, Block Simri, District Buxar, Bihar</span>
        </div>
      </div>
    </footer>
  );
};
