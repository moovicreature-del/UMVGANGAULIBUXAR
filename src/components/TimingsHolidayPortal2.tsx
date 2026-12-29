import React, { useState } from 'react';
import { Plus, Save, Printer, Clock, Calendar, Edit3, Trash2, Image as ImageIcon } from 'lucide-react';
import { HolidayEntry, SchoolSettings, TimingPeriod } from '../types';
import { DAY_SHIFT_PERIODS, MORNING_SHIFT_PERIODS } from '../data/vidyalayaData2';
import { useLanguage } from '../contexts/LanguageContext';
import { SchoolLogoEmblem } from './SchoolLogoEmblem';
import { SubmitFingerTap } from './SubmitFingerTap';
import {
  formatDateInputDdMmYyyy,
  formatDdMmYyyyToIsoIfValid,
  formatIsoToDdMmYyyyIfPresent,
} from '../utils/formValidation';

interface TimingsAndHolidaySectionProps {
  settings: SchoolSettings;
  logoUrl: string;
  holidays: HolidayEntry[];
  isAdmin: boolean;
  onUpdateTimings: (next: SchoolSettings) => Promise<unknown>;
  onAddHoliday: (holiday: Omit<HolidayEntry, 'id'>) => Promise<unknown>;
  onUpdateHoliday: (holiday: HolidayEntry) => Promise<unknown>;
  onDeleteHoliday: (id: string) => Promise<unknown>;
}

type SubTab = 'timings' | 'holidays';

export const TimingsAndHolidaySection: React.FC<TimingsAndHolidaySectionProps> = ({
  settings,
  logoUrl,
  holidays,
  isAdmin,
  onUpdateTimings,
  onAddHoliday,
  onUpdateHoliday,
  onDeleteHoliday,
}) => {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<SubTab>('timings');

  // Timings Editor State
  const [editingTimings, setEditingTimings] = useState(false);
  const [draftShift, setDraftShift] = useState<'Day' | 'Morning'>(settings.currentShift);
  const [draftEffectiveDate, setDraftEffectiveDate] = useState(settings.effectiveDate);
  const [draftNote, setDraftNote] = useState(settings.timingsNote);
  const [draftPeriods, setDraftPeriods] = useState<TimingPeriod[]>(settings.periods);
  const [savingTimings, setSavingTimings] = useState(false);

  // Holiday Filter & Add/Edit State
  const [holidayYearFilter, setHolidayYearFilter] = useState<'2027' | 'All'>('2027');
  const [holidayFilter, setHolidayFilter] = useState('All');
  const [showOfficialChart, setShowOfficialChart] = useState(false);
  const [showAddHoliday, setShowAddHoliday] = useState(false);
  const [editingHolidayId, setEditingHolidayId] = useState<string | null>(null);
  const [holidayForm, setHolidayForm] = useState({
    title: '',
    titleHi: '',
    startDate: '',
    endDate: '',
    daysCount: 1,
    category: 'Festival' as HolidayEntry['category'],
    orderSource: 'Bihar Education Dept. Calendar 2027',
  });

  const handleSwitchShiftPreset = (shift: 'Day' | 'Morning') => {
    setDraftShift(shift);
    setDraftPeriods(shift === 'Day' ? DAY_SHIFT_PERIODS : MORNING_SHIFT_PERIODS);
    setDraftNote(
      shift === 'Day'
        ? 'Bihar Government Education Department standard Day Shift (09:30 AM to 04:00 PM) with Mission Daksh remedial support.'
        : 'Bihar Government Summer / Heatwave Morning Shift (06:30 AM to 11:30 AM) as per Education Department directive.'
    );
  };

  const handleSaveTimings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTimings(true);
    try {
      await onUpdateTimings({
        ...settings,
        currentShift: draftShift,
        effectiveDate: draftEffectiveDate,
        timingsNote: draftNote,
        periods: draftPeriods,
      });
      setEditingTimings(false);
    } finally {
      setSavingTimings(false);
    }
  };

  const handleSaveHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!holidayForm.title.trim() || !holidayForm.startDate) return;
    const normalizedStart = formatDdMmYyyyToIsoIfValid(holidayForm.startDate);
    const normalizedEnd = formatDdMmYyyyToIsoIfValid(holidayForm.endDate) || normalizedStart;
    try {
      if (editingHolidayId) {
        await onUpdateHoliday({
          id: editingHolidayId,
          ...holidayForm,
          startDate: normalizedStart,
          endDate: normalizedEnd,
          daysCount: Number(holidayForm.daysCount) || 1,
        });
      } else {
        await onAddHoliday({
          ...holidayForm,
          startDate: normalizedStart,
          endDate: normalizedEnd,
          daysCount: Number(holidayForm.daysCount) || 1,
        });
      }
    } finally {
      setEditingHolidayId(null);
      setShowAddHoliday(false);
      setHolidayForm({
        title: '',
        titleHi: '',
        startDate: '',
        endDate: '',
        daysCount: 1,
        category: 'Festival',
        orderSource: 'Bihar Education Dept. Calendar',
      });
    }
  };

  const handleEditHolidayClick = (h: HolidayEntry) => {
    setEditingHolidayId(h.id);
    setHolidayForm({
      title: h.title,
      titleHi: h.titleHi || '',
      startDate: formatIsoToDdMmYyyyIfPresent(h.startDate),
      endDate: formatIsoToDdMmYyyyIfPresent(h.endDate),
      daysCount: h.daysCount,
      category: h.category,
      orderSource: h.orderSource || 'Bihar Education Dept. Calendar',
    });
    setShowAddHoliday(true);
  };

  const has2027Entries = holidays.some((h) => h.startDate.startsWith('2027'));
  const filteredHolidays = holidays.filter((h) => {
    if (holidayYearFilter === '2027' && has2027Entries && !h.startDate.startsWith('2027')) {
      return false;
    }
    return holidayFilter === 'All' || h.category === holidayFilter;
  });

  const totalHolidayDays = filteredHolidays.reduce((sum, h) => sum + h.daysCount, 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="no-print flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#E5E0D8] pb-5">
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-widest text-[#9A3412] font-semibold">
            {t(
              'Daily Bell Schedule & State Calendar · समय-सारणी व अवकाश तालिका',
              'दैनिक घंटी समय-सारणी एवं राज्य अवकाश कैलेंडर'
            )}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1917]">
            {t('School Timings & Bihar School Holidays', 'विद्यालय समय एवं बिहार अवकाश तालिका')}
          </h1>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#F2EDE4] rounded-lg border border-[#E5E0D8]">
          <button
            onClick={() => setActiveTab('timings')}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 ${
              activeTab === 'timings'
                ? 'bg-white text-[#1E3A8A] shadow-xs'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>{t('School Timings', 'विद्यालय समय')}</span>
          </button>
          <button
            onClick={() => setActiveTab('holidays')}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 ${
              activeTab === 'holidays'
                ? 'bg-white text-[#1E3A8A] shadow-xs'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>{t('Bihar Holidays', 'बिहार अवकाश')}</span>
          </button>
        </div>
      </div>

      {/* TAB 1: SCHOOL TIMINGS */}
      {activeTab === 'timings' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5E0D8] pb-4">
              <div className="flex items-start gap-3.5">
                <SchoolLogoEmblem
                  src={logoUrl}
                  alt={`${settings.schoolNameEn} Logo`}
                  variant="compact"
                />
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-[#9A3412] uppercase tracking-wider">
                    {settings.schoolNameEn} · {settings.currentShift} Shift · Effective{' '}
                    <span className="font-mono-tabular">{settings.effectiveDate}</span>
                  </p>
                  <h2 className="font-display text-xl font-bold text-[#1C1917]">
                    {settings.currentShift === 'Morning'
                      ? t(
                          'Morning Shift Schedule (06:30 AM – 11:30 AM)',
                          'प्रातःकालीन पाली समय-सारणी (06:30 AM – 11:30 AM)'
                        )
                      : t(
                          'Day Shift Schedule (09:30 AM – 04:00 PM)',
                          'दिवा पाली समय-सारणी (09:30 AM – 04:00 PM)'
                        )}
                  </h2>
                  <p className="text-sm text-[#44403C] max-w-2xl">{settings.timingsNote}</p>
                </div>
              </div>

              <div className="no-print flex items-center gap-3">
                <button
                  onClick={() => {
                    setDraftShift(settings.currentShift);
                    setDraftEffectiveDate(settings.effectiveDate);
                    setDraftNote(settings.timingsNote);
                    setDraftPeriods(settings.periods);
                    setEditingTimings(!editingTimings);
                  }}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554]"
                >
                  {editingTimings
                    ? t('Cancel Update', 'अपडेट रद्द करें')
                    : t('Update School Timings', 'विद्यालय समय अपडेट करें')}
                </button>
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#1C1917] border border-[#D6CEBE] rounded-lg hover:bg-[#F5F0E6]"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{t('Print', 'प्रिंट करें')}</span>
                </button>
              </div>
            </div>

            {editingTimings ? (
              <form autoComplete="off" onSubmit={handleSaveTimings} className="space-y-5">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-xs font-semibold text-[#44403C]">
                    Quick Bihar Govt Shift Preset:
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSwitchShiftPreset('Day')}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border ${
                      draftShift === 'Day'
                        ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                        : 'bg-[#FBF9F5] text-[#1C1917] border-[#D6CEBE]'
                    }`}
                  >
                    Day Shift (09:30 AM to 04:00 PM)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchShiftPreset('Morning')}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border ${
                      draftShift === 'Morning'
                        ? 'bg-[#9A3412] text-white border-[#9A3412]'
                        : 'bg-[#FBF9F5] text-[#1C1917] border-[#D6CEBE]'
                    }`}
                  >
                    Morning Shift (06:30 AM - 11:30 AM)
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#44403C] mb-1">
                      Effective Date
                    </label>
                    <input
                      type="text"
                      value={draftEffectiveDate}
                      onChange={(e) => setDraftEffectiveDate(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#44403C] mb-1">
                      Circular / Timings Note
                    </label>
                    <input
                      type="text"
                      value={draftNote}
                      onChange={(e) => setDraftNote(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                    />
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-[#E5E0D8] text-xs uppercase text-[#78716C]">
                        <th className="py-2 pr-3">Period Label</th>
                        <th className="py-2 pr-3">Hindi Label</th>
                        <th className="py-2 pr-3">Time Slot</th>
                        <th className="py-2">Activity / Notes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E0D8]">
                      {draftPeriods.map((p, idx) => (
                        <tr key={idx}>
                          <td className="py-2 pr-3">
                            <input
                              type="text"
                              value={p.label}
                              onChange={(e) =>
                                setDraftPeriods((prev) =>
                                  prev.map((item, i) =>
                                    i === idx ? { ...item, label: e.target.value } : item
                                  )
                                )
                              }
                              className="w-full px-2 py-1 text-xs border border-[#D6CEBE] rounded"
                            />
                          </td>
                          <td className="py-2 pr-3">
                            <input
                              type="text"
                              value={p.labelHi}
                              onChange={(e) =>
                                setDraftPeriods((prev) =>
                                  prev.map((item, i) =>
                                    i === idx ? { ...item, labelHi: e.target.value } : item
                                  )
                                )
                              }
                              className="w-full px-2 py-1 text-xs border border-[#D6CEBE] rounded"
                            />
                          </td>
                          <td className="py-2 pr-3">
                            <input
                              type="text"
                              value={p.time}
                              onChange={(e) =>
                                setDraftPeriods((prev) =>
                                  prev.map((item, i) =>
                                    i === idx ? { ...item, time: e.target.value } : item
                                  )
                                )
                              }
                              className="w-full px-2 py-1 text-xs border border-[#D6CEBE] rounded font-mono-tabular"
                            />
                          </td>
                          <td className="py-2">
                            <input
                              type="text"
                              value={p.activity}
                              onChange={(e) =>
                                setDraftPeriods((prev) =>
                                  prev.map((item, i) =>
                                    i === idx ? { ...item, activity: e.target.value } : item
                                  )
                                )
                              }
                              className="w-full px-2 py-1 text-xs border border-[#D6CEBE] rounded"
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-end pt-3 border-t border-[#E5E0D8]">
                  <button
                    type="submit"
                    disabled={savingTimings}
                    className="submit-finger-btn inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] disabled:opacity-60"
                  >
                    <Save className="w-4 h-4" />
                    <span>{savingTimings ? 'Updating...' : 'Save & Publish New Timings'}</span>
                    <SubmitFingerTap disabled={savingTimings} />
                  </button>
                </div>
              </form>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#E5E0D8] text-xs uppercase text-[#78716C]">
                      <th className="py-2.5 pr-4">Period</th>
                      <th className="py-2.5 pr-4">घंटी (Hindi)</th>
                      <th className="py-2.5 pr-4">Timing</th>
                      <th className="py-2.5">Schedule Activity</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E0D8]">
                    {settings.periods.map((p, idx) => (
                      <tr key={idx}>
                        <td className="py-3 pr-4 font-semibold text-[#1C1917]">{p.label}</td>
                        <td className="py-3 pr-4 text-[#1E3A8A] font-medium">{p.labelHi}</td>
                        <td className="py-3 pr-4 font-mono-tabular font-semibold text-[#9A3412] whitespace-nowrap">
                          {p.time}
                        </td>
                        <td className="py-3 text-[#44403C]">{p.activity}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: BIHAR SCHOOL HOLIDAYS */}
      {activeTab === 'holidays' && (
        <div className="space-y-6">
          <div className="no-print flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-1 bg-[#F2EDE4] rounded-lg border border-[#E5E0D8]">
                {(['2027', 'All'] as const).map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => setHolidayYearFilter(yr)}
                    className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors cursor-pointer ${
                      holidayYearFilter === yr
                        ? 'bg-[#1E3A8A] text-white shadow-xs'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    {yr === '2027' ? '2027' : t('All Years', 'सभी वर्ष')}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F2EDE4] rounded-lg border border-[#E5E0D8]">
                {['All', 'Festival', 'Gazetted', 'National', 'Vacation'].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setHolidayFilter(cat)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      holidayFilter === cat
                        ? 'bg-white text-[#1C1917] shadow-xs'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-xs font-mono-tabular text-[#57534E]">
                Showing {filteredHolidays.length} entries · {totalHolidayDays} Total Days
              </span>
              <button
                type="button"
                onClick={() => setShowOfficialChart((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#1E3A8A] bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg hover:bg-[#DBEAFE] cursor-pointer"
              >
                <ImageIcon className="w-4 h-4" />
                <span>
                  {showOfficialChart
                    ? t('Hide 2027 Chart', '2027 चार्ट छिपाएँ')
                    : t('View 2027 Chart', 'आधिकारिक 2027 चार्ट')}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingHolidayId(null);
                  setShowAddHoliday(!showAddHoliday);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554]"
              >
                <Plus className="w-4 h-4" />
                <span>{showAddHoliday ? 'Cancel' : 'Add Holiday'}</span>
              </button>
            </div>
          </div>

          {showOfficialChart && (
            <div className="bg-white border border-[#E5E0D8] rounded-xl p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-base font-bold text-[#1C1917]">
                  {t(
                    'Official Bihar Education Dept. Holiday Chart 2027',
                    'शिक्षा विभाग, बिहार | आधिकारिक अवकाश तालिका 2027 चार्ट'
                  )}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowOfficialChart(false)}
                  className="text-xs font-semibold text-[#9A3412] underline cursor-pointer"
                >
                  {t('Close', 'बंद करें')}
                </button>
              </div>
              <img
                src="/assets/aistudio/IMG-20261229-WA0005_1__92f4701e.jpg"
                alt="शिक्षा विभाग बिहार अवकाश तालिका 2027"
                className="block w-full max-w-3xl h-auto mx-auto rounded-lg border border-[#E5E0D8]"
              />
            </div>
          )}

          {showAddHoliday && (
            <form
              autoComplete="off"
              onSubmit={handleSaveHoliday}
              className="bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-4"
            >
              <h2 className="font-display text-lg font-bold text-[#1C1917]">
                {editingHolidayId
                  ? 'Edit Bihar School Holiday Entry'
                  : 'Add Bihar School Holiday Entry'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Holiday Title (English) *
                  </label>
                  <input
                    type="text"
                    required
                    value={holidayForm.title}
                    onChange={(e) => setHolidayForm({ ...holidayForm, title: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Holiday Name (Hindi)
                  </label>
                  <input
                    type="text"
                    value={holidayForm.titleHi}
                    onChange={(e) => setHolidayForm({ ...holidayForm, titleHi: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">Category</label>
                  <select
                    value={holidayForm.category}
                    onChange={(e) =>
                      setHolidayForm({
                        ...holidayForm,
                        category: e.target.value as HolidayEntry['category'],
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg bg-white"
                  >
                    <option value="Festival">Festival</option>
                    <option value="Gazetted">Gazetted</option>
                    <option value="National">National</option>
                    <option value="Vacation">Vacation</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Start Date (DD/MM/YYYY) *
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={10}
                    required
                    placeholder="DD/MM/YYYY"
                    value={holidayForm.startDate}
                    onChange={(e) =>
                      setHolidayForm({
                        ...holidayForm,
                        startDate: formatDateInputDdMmYyyy(e.target.value, holidayForm.startDate),
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    End Date (DD/MM/YYYY)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="DD/MM/YYYY"
                    value={holidayForm.endDate}
                    onChange={(e) =>
                      setHolidayForm({
                        ...holidayForm,
                        endDate: formatDateInputDdMmYyyy(e.target.value, holidayForm.endDate),
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Total Days *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={holidayForm.daysCount}
                    onChange={(e) =>
                      setHolidayForm({ ...holidayForm, daysCount: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="submit-finger-btn inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554]"
                >
                  <span>{editingHolidayId ? 'Update Holiday' : 'Save Holiday'}</span>
                  <SubmitFingerTap />
                </button>
              </div>
            </form>
          )}

          <div className="bg-white border border-[#E5E0D8] rounded-xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E0D8] pb-3 mb-4">
              <div className="flex items-center gap-3">
                <SchoolLogoEmblem
                  src={logoUrl}
                  alt={`${settings.schoolNameEn} Logo`}
                  variant="compact"
                />
                <div>
                  <p className="text-xs font-semibold text-[#9A3412]">{settings.schoolNameEn}</p>
                  <h2 className="font-display text-xl font-bold text-[#1C1917]">
                    {t(
                      'Bihar Education Dept. Holiday Calendar 2027 (अवकाश तालिका)',
                      'शिक्षा विभाग, बिहार | अवकाश तालिका 2027'
                    )}
                  </h2>
                  <p className="text-xs font-semibold text-[#1E3A8A] mt-0.5">
                    {t(
                      'Total Holidays: 69 Days (Sundays: 9 Days, Working-Day Holidays: 60 Days)',
                      'कुल अवकाश: 69 दिन (रविवार: 9 दिन, कार्यदिवस अवकाश: 60 दिन)'
                    )}
                  </p>
                </div>
              </div>
              <button
                onClick={() => window.print()}
                className="no-print inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#1C1917] border border-[#D6CEBE] rounded-lg hover:bg-[#F5F0E6]"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Calendar</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#E5E0D8] text-xs uppercase text-[#78716C]">
                    <th className="py-2.5 pr-4">Date(s)</th>
                    <th className="py-2.5 pr-4">Holiday Name</th>
                    <th className="py-2.5 pr-4">अवकाश (Hindi)</th>
                    <th className="py-2.5 pr-4">Category</th>
                    <th className="py-2.5 pr-4 text-right">Days</th>
                    <th className="py-2.5">Authority / Source</th>
                    {isAdmin && <th className="no-print py-2.5 text-right">Admin</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E0D8]">
                  {filteredHolidays.map((h) => (
                    <tr key={h.id}>
                      <td className="py-3 pr-4 font-mono-tabular font-semibold text-[#1C1917] whitespace-nowrap">
                        {h.startDate === h.endDate
                          ? h.startDate
                          : `${h.startDate} to ${h.endDate}`}
                      </td>
                      <td className="py-3 pr-4 font-semibold text-[#1C1917]">{h.title}</td>
                      <td className="py-3 pr-4 text-[#1E3A8A]">{h.titleHi || '—'}</td>
                      <td className="py-3 pr-4 text-xs font-semibold text-[#9A3412]">
                        {h.category}
                      </td>
                      <td className="py-3 pr-4 text-right font-mono-tabular font-bold">
                        {h.daysCount}
                      </td>
                      <td className="py-3 text-xs text-[#57534E]">
                        {h.orderSource || 'Govt. of Bihar'}
                      </td>
                      {isAdmin && (
                        <td className="no-print py-3 text-right space-x-2 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleEditHolidayClick(h)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E3A8A] hover:underline"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteHoliday(h.id)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#B91C1C] hover:underline"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
