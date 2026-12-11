import React, { useState } from 'react';
import { User } from 'firebase/auth';
import { Menu, X } from 'lucide-react';
import { PortalSection } from '../types';

interface SchoolHeaderProps {
  activeSection: PortalSection;
  onNavigate: (section: PortalSection) => void;
  user: User | null;
  adminSessionId: string | null;
  isAdmin: boolean;
  onLogin: () => void;
  onLogout: () => void;
}

const NAV_ITEMS: Array<{ id: PortalSection; label: string }> = [
  { id: 'home', label: 'Home & Staff' },
  { id: 'admission-id', label: 'Admission & ID' },
  { id: 'exam-marksheet', label: 'Exam & Result' },
  { id: 'syllabus-notice', label: 'Syllabus & Notice' },
  { id: 'timings-holiday', label: 'Timings & Holiday' },
];

export const SchoolHeader: React.FC<SchoolHeaderProps> = ({
  activeSection,
  onNavigate,
  user,
  adminSessionId,
  isAdmin,
  onLogin,
  onLogout,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const isSignedIn = isAdmin || Boolean(user);

  const handleSelect = (id: PortalSection) => {
    onNavigate(id);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header className="no-print sticky top-0 z-40 bg-[#FBF9F5]/95 backdrop-blur-md border-b border-[#E5E0D8]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element brand wordmark */}
        <button
          onClick={() => handleSelect('home')}
          className="font-display text-lg font-bold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1E3A8A]"
        >
          UMV Gangauli Simri
        </button>

        {/* Zone 2: 5 concise single-line nav links */}
        <nav className="hidden lg:flex items-center gap-6" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleSelect(item.id)}
                className={`text-sm font-medium whitespace-nowrap shrink-0 pb-1 transition-colors border-b-2 ${
                  isActive
                    ? 'text-[#1E3A8A] border-[#1E3A8A] font-semibold'
                    : 'text-[#44403C] border-transparent hover:text-[#1C1917] hover:border-[#D6CEBE]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          {isSignedIn ? (
            <button
              onClick={onLogout}
              title={adminSessionId ? `Admin ID: ${adminSessionId}` : user?.email || 'Signed In'}
              className="hidden sm:inline-flex items-center px-4 py-2 text-xs font-semibold text-[#1C1917] bg-white border border-[#D6CEBE] rounded-lg hover:bg-[#F5F0E6] transition-colors whitespace-nowrap shrink-0"
            >
              {isAdmin ? 'Admin · Sign Out' : 'Sign Out'}
            </button>
          ) : (
            <button
              onClick={onLogin}
              className="hidden sm:inline-flex items-center px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554] transition-colors whitespace-nowrap shrink-0"
            >
              Admin Login
            </button>
          )}

          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle Menu"
            className="lg:hidden p-2 text-[#1C1917] border border-[#E5E0D8] rounded-lg bg-white"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden bg-[#FBF9F5] border-t border-[#E5E0D8] px-4 py-4 space-y-2">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              onClick={() => handleSelect(item.id)}
              className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                activeSection === item.id
                  ? 'bg-[#1E3A8A] text-white'
                  : 'text-[#1C1917] hover:bg-[#F2EDE4]'
              }`}
            >
              {item.label}
            </button>
          ))}
          <div className="pt-2 border-t border-[#E5E0D8]">
            {isSignedIn ? (
              <button
                onClick={() => {
                  onLogout();
                  setMobileOpen(false);
                }}
                className="w-full py-2.5 px-3 text-xs font-semibold text-[#1C1917] bg-white border border-[#D6CEBE] rounded-lg"
              >
                {isAdmin
                  ? `Admin (${adminSessionId || user?.email}) · Sign Out`
                  : 'Sign Out'}
              </button>
            ) : (
              <button
                onClick={() => {
                  onLogin();
                  setMobileOpen(false);
                }}
                className="w-full py-2.5 px-3 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg"
              >
                Admin Login
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
