import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileCheck2,
  FileSpreadsheet,
  Lock,
  Newspaper,
  Plus,
  Printer,
  ScanBarcode,
  Trash2,
  Unlock,
} from 'lucide-react';
import { SchoolSettings } from '../types';
import {
  LibraryAuditRecord,
  LibraryBook,
  LibraryCirculation,
  LibraryMember,
  LibraryPeriodical,
  PeriodicalFrequency,
  PeriodicalStatus,
  PeriodicalType,
  calcOverdueDays,
  getTodayIsoDate,
  makeLibraryId,
} from '../types/library';
import { useLanguage } from '../contexts/LanguageContext';
import { downloadCsvFile, escapeHtml, printLibraryHtml } from './LibraryBarcodeTag';

const inputCls =
  'w-full px-3 py-2 text-sm bg-white border border-[#D6CEBE] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/30 focus:border-[#1E3A8A]';
const labelCls = 'block text-xs font-semibold text-[#44403C] mb-1';

export function buildSchoolPrintHeader(settings: SchoolSettings, subtitle: string): string {
  return `<div class="hdr">
    <h2 style="color:#1e3a8a;font-size:16px;">${escapeHtml(settings.schoolNameHi)}</h2>
    <div style="font-size:12px;font-weight:700;">${escapeHtml(settings.schoolNameEn)}</div>
    <div class="meta">UDISE: ${escapeHtml(settings.udiseCode)} · ${escapeHtml(settings.address)}</div>
    <h3 style="margin-top:6px;font-size:13px;color:#9a3412;">${escapeHtml(subtitle)}</h3>
  </div>`;
}

// =========================================================================
// MODULE 5: BOOK BANK & REFERENCE SECTION
// =========================================================================
export const BookBankReferencePanel: React.FC<{
  books: LibraryBook[];
  setBooks: React.Dispatch<React.SetStateAction<LibraryBook[]>>;
  members: LibraryMember[];
  circulations: LibraryCirculation[];
  setCirculations: React.Dispatch<React.SetStateAction<LibraryCirculation[]>>;
  issuedByName: string;
  onNotify: (msg: string, kind?: 'ok' | 'err') => void;
}> = ({
  books,
  setBooks,
  members,
  circulations,
  setCirculations,
  issuedByName,
  onNotify,
}) => {
  const { t } = useLanguage();
  const today = getTodayIsoDate();
  const defaultSessionEnd = `${Number(today.slice(0, 4)) + (Number(today.slice(5, 7)) >= 4 ? 1 : 0)}-03-31`;

  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [selectedBookIds, setSelectedBookIds] = useState<string[]>([]);
  const [dueDate, setDueDate] = useState(defaultSessionEnd);

  const availableBookBank = useMemo(
    () => books.filter((b) => b.section === 'Book Bank' && b.status === 'Available'),
    [books]
  );
  const referenceBooks = useMemo(
    () => books.filter((b) => b.section === 'Reference'),
    [books]
  );
  const activeBookBankIssues = useMemo(
    () => circulations.filter((c) => c.issueType === 'Book Bank' && c.status === 'Issued'),
    [circulations]
  );
  const activeStudents = useMemo(
    () => members.filter((m) => m.memberType === 'Student' && m.status === 'Active'),
    [members]
  );

  const toggleBookSelection = (id: string) => {
    setSelectedBookIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleIssueBookBankSet = () => {
    const member = members.find((m) => m.id === selectedMemberId);
    if (!member) {
      onNotify(t('Select a student first.', 'कृपया पहले एक छात्र चुनें।'), 'err');
      return;
    }
    if (selectedBookIds.length === 0) {
      onNotify(
        t('Check at least one Book Bank textbook.', 'कम से कम एक बुक बैंक पुस्तक चुनें।'),
        'err'
      );
      return;
    }

    const picked = books.filter((b) => selectedBookIds.includes(b.id) && b.status === 'Available');
    if (picked.length === 0) {
      onNotify(t('Selected books are not available.', 'चयनित पुस्तकें उपलब्ध नहीं हैं।'), 'err');
      return;
    }

    const newCircs: LibraryCirculation[] = picked.map((b) => ({
      id: makeLibraryId('circ'),
      bookId: b.id,
      accessionNo: b.accessionNo,
      bookTitle: b.title,
      memberId: member.id,
      memberCode: member.memberCode,
      memberName: member.name,
      memberType: member.memberType,
      className: member.className,
      issueType: 'Book Bank',
      issueDate: today,
      dueDate: dueDate || defaultSessionEnd,
      returnDate: '',
      renewCount: 0,
      finePerDay: 2,
      fineAmount: 0,
      lostCharge: 0,
      finePaid: false,
      status: 'Issued',
      issuedBy: issuedByName,
      note: 'Full academic session textbook set',
    }));

    const pickedSet = new Set(picked.map((p) => p.id));
    setCirculations((prev) => [...newCircs, ...prev]);
    setBooks((prev) =>
      prev.map((b) => (pickedSet.has(b.id) ? { ...b, status: 'Issued' } : b))
    );
    setSelectedBookIds([]);
    onNotify(
      t(
        `Issued ${picked.length} Book Bank book(s) to ${member.name} until ${dueDate}.`,
        `${member.name} को सत्र के लिए ${picked.length} बुक बैंक पुस्तकें जारी की गईं।`
      )
    );
  };

  const toggleReferenceRestriction = (book: LibraryBook) => {
    if (book.status === 'Issued') {
      onNotify(
        t('Return this book before changing section.', 'अनुभाग बदलने से पहले पुस्तक वापस जमा करें।'),
        'err'
      );
      return;
    }
    const nextSection = book.section === 'Reference' ? 'General' : 'Reference';
    setBooks((prev) =>
      prev.map((b) => (b.id === book.id ? { ...b, section: nextSection } : b))
    );
    onNotify(
      nextSection === 'Reference'
        ? t(`"${book.title}" locked as Reference Only.`, `"${book.title}" को संदर्भ (Reference Only) लॉक किया गया।`)
        : t(`"${book.title}" moved to General Circulation.`, `"${book.title}" को सामान्य वर्ग में स्थानांतरित किया गया।`)
    );
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Book Bank Full-Session Set Issue */}
        <div className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-[#1E3A8A] flex items-center gap-2">
              <BookOpen className="w-4 h-4" />
              <span>{t('Book Bank — Full Session Set Issue', 'बुक बैंक — पूर्ण सत्र पाठ्यपुस्तक सेट')}</span>
            </h3>
            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-[#EFF6FF] text-[#1E3A8A] border border-[#BFDBFE]">
              {availableBookBank.length} {t('Available', 'उपलब्ध')}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{t('Select Student', 'छात्र चुनें')}</label>
              <select
                value={selectedMemberId}
                onChange={(e) => setSelectedMemberId(e.target.value)}
                className={inputCls}
              >
                <option value="">{t('-- Choose Student --', '-- छात्र चुनें --')}</option>
                {activeStudents.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.memberCode} · {m.name} ({m.className})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{t('Session Return Due Date', 'सत्र वापसी की अंतिम तिथि')}</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>

          <div className="border border-[#E5E0D8] rounded-lg max-h-60 overflow-y-auto divide-y divide-[#EFECE6]">
            {availableBookBank.length === 0 ? (
              <p className="p-4 text-xs text-[#78716C] text-center">
                {t(
                  'No available Book Bank textbooks yet. Set book Section = "Book Bank" in Accession / Cataloging.',
                  'अभी कोई बुक बैंक पुस्तक उपलब्ध नहीं है। स्टॉक एंट्री में अनुभाग "Book Bank" चुनें।'
                )}
              </p>
            ) : (
              availableBookBank.map((b) => (
                <label
                  key={b.id}
                  className="flex items-start gap-2.5 px-3 py-2 text-xs hover:bg-[#FBF9F5] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={selectedBookIds.includes(b.id)}
                    onChange={() => toggleBookSelection(b.id)}
                    className="mt-0.5 rounded border-[#D6CEBE]"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-[#1C1917]">{b.title}</div>
                    <div className="text-[#57534E]">
                      {b.accessionNo} · {b.subject} · {b.author || '-'}
                    </div>
                  </div>
                </label>
              ))
            )}
          </div>

          <button
            type="button"
            onClick={handleIssueBookBankSet}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>
              {t(
                `Issue Selected Set (${selectedBookIds.length})`,
                `चयनित सेट जारी करें (${selectedBookIds.length})`
              )}
            </span>
          </button>
        </div>

        {/* Reference Section Restriction */}
        <div className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-[#9A3412] flex items-center gap-2">
              <Lock className="w-4 h-4" />
              <span>{t('Reference Section (Issue Restricted)', 'संदर्भ अनुभाग (घर ले जाना वर्जित)')}</span>
            </h3>
            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-[#FFF7ED] text-[#9A3412] border border-[#FED7AA]">
              {referenceBooks.length} {t('Locked', 'प्रतिबंधित')}
            </span>
          </div>
          <p className="text-xs text-[#57534E]">
            {t(
              'Books marked as "Reference" cannot be issued outside the library in the Circulation module.',
              '"Reference" चिह्नित पुस्तकों को लेन-देन (Issue) मॉड्यूल से बाहर जारी नहीं किया जा सकता।'
            )}
          </p>

          <div className="border border-[#E5E0D8] rounded-lg max-h-72 overflow-y-auto divide-y divide-[#EFECE6]">
            {books.filter((b) => b.status !== 'Weeded Out' && b.status !== 'Lost').length === 0 ? (
              <p className="p-4 text-xs text-[#78716C] text-center">
                {t('No books in stock yet.', 'स्टॉक में अभी कोई पुस्तक दर्ज नहीं है।')}
              </p>
            ) : (
              books
                .filter((b) => b.status !== 'Weeded Out' && b.status !== 'Lost')
                .map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-[#1C1917] truncate">{b.title}</div>
                      <div className="text-[#57534E]">
                        {b.accessionNo} · {b.subject} · {b.section}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleReferenceRestriction(b)}
                      className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold border ${
                        b.section === 'Reference'
                          ? 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
                          : 'bg-[#FBF9F5] text-[#44403C] border-[#D6CEBE] hover:bg-[#F2EDE4]'
                      }`}
                    >
                      {b.section === 'Reference' ? (
                        <>
                          <Unlock className="w-3 h-3" />
                          <span>{t('Unlock', 'अनलॉक')}</span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-3 h-3" />
                          <span>{t('Restrict', 'लॉक करें')}</span>
                        </>
                      )}
                    </button>
                  </div>
                ))
            )}
          </div>
        </div>
      </div>

      {/* Active Book Bank Sets Table */}
      <div className="bg-white border border-[#E5E0D8] rounded-xl p-5">
        <h3 className="text-sm font-bold text-[#1C1917] mb-3">
          {t('Active Book Bank Issues (Current Session)', 'सक्रिय बुक बैंक वितरण')} (
          {activeBookBankIssues.length})
        </h3>
        {activeBookBankIssues.length === 0 ? (
          <p className="text-xs text-[#78716C]">
            {t('No active Book Bank issues yet.', 'अभी कोई बुक बैंक पुस्तक जारी नहीं है।')}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#F5F0E6] text-[#1C1917]">
                  <th className="p-2 border border-[#E5E0D8] text-left">Acc No.</th>
                  <th className="p-2 border border-[#E5E0D8] text-left">{t('Book Title', 'पुस्तक')}</th>
                  <th className="p-2 border border-[#E5E0D8] text-left">{t('Student', 'छात्र')}</th>
                  <th className="p-2 border border-[#E5E0D8] text-left">{t('Class', 'कक्षा')}</th>
                  <th className="p-2 border border-[#E5E0D8] text-left">{t('Issue Date', 'जारी तिथि')}</th>
                  <th className="p-2 border border-[#E5E0D8] text-left">{t('Due Date', 'वापसी तिथि')}</th>
                </tr>
              </thead>
              <tbody>
                {activeBookBankIssues.map((c) => (
                  <tr key={c.id} className="hover:bg-[#FBF9F5]">
                    <td className="p-2 border border-[#E5E0D8] font-mono">{c.accessionNo}</td>
                    <td className="p-2 border border-[#E5E0D8] font-medium">{c.bookTitle}</td>
                    <td className="p-2 border border-[#E5E0D8]">{c.memberName} ({c.memberCode})</td>
                    <td className="p-2 border border-[#E5E0D8]">{c.className}</td>
                    <td className="p-2 border border-[#E5E0D8]">{c.issueDate}</td>
                    <td className="p-2 border border-[#E5E0D8]">{c.dueDate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

// =========================================================================
// MODULE 6: PERIODICALS / MAGAZINES
// =========================================================================
export const PeriodicalsPanel: React.FC<{
  periodicals: LibraryPeriodical[];
  setPeriodicals: React.Dispatch<React.SetStateAction<LibraryPeriodical[]>>;
  onNotify: (msg: string, kind?: 'ok' | 'err') => void;
}> = ({ periodicals, setPeriodicals, onNotify }) => {
  const { t } = useLanguage();
  const today = getTodayIsoDate();
  const [form, setForm] = useState({
    type: 'Newspaper' as PeriodicalType,
    name: '',
    publisher: '',
    frequency: 'Daily' as PeriodicalFrequency,
    issueNumber: '',
    issueDate: today,
    receivedDate: today,
    copies: '1',
    cost: '0',
    vendor: '',
    status: 'Received' as PeriodicalStatus,
    note: '',
  });

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      onNotify(
        t('Enter newspaper / magazine name.', 'कृपया समाचार-पत्र या पत्रिका का नाम लिखें।'),
        'err'
      );
      return;
    }
    const entry: LibraryPeriodical = {
      id: makeLibraryId('per'),
      type: form.type,
      name: form.name.trim(),
      publisher: form.publisher.trim(),
      frequency: form.frequency,
      issueNumber: form.issueNumber.trim(),
      issueDate: form.issueDate || today,
      receivedDate: form.receivedDate || today,
      copies: Math.max(1, Number(form.copies) || 1),
      cost: Math.max(0, Number(form.cost) || 0),
      vendor: form.vendor.trim(),
      status: form.status,
      note: form.note.trim(),
    };
    setPeriodicals((prev) => [entry, ...prev]);
    setForm((f) => ({ ...f, name: '', issueNumber: '', note: '' }));
    onNotify(t(`Saved periodical entry: ${entry.name}`, `पत्रिका/अखबार दर्ज हुआ: ${entry.name}`));
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleAdd}
        className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4"
      >
        <h3 className="text-base font-bold text-[#1E3A8A] flex items-center gap-2">
          <Newspaper className="w-4 h-4" />
          <span>
            {t(
              'Newspapers & Magazines Daily / Monthly Entry',
              'समाचार-पत्र एवं मासिक पत्रिकाएँ (दैनिक/मासिक प्रविष्टि)'
            )}
          </span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className={labelCls}>{t('Type', 'प्रकार')}</label>
            <select
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value as PeriodicalType })}
              className={inputCls}
            >
              <option value="Newspaper">Newspaper (समाचार-पत्र)</option>
              <option value="Magazine">Magazine (पत्रिका)</option>
              <option value="Journal">Journal (जर्नल)</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>{t('Name *', 'नाम *')}</label>
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder={t('e.g. Champak, Hindustan, Competition Success', 'उदा. चंपक, हिंदुस्तान, प्रतियोगिता दर्पण')}
              className={inputCls}
              required
            />
          </div>
          <div>
            <label className={labelCls}>{t('Frequency', 'आवृत्ति')}</label>
            <select
              value={form.frequency}
              onChange={(e) =>
                setForm({ ...form, frequency: e.target.value as PeriodicalFrequency })
              }
              className={inputCls}
            >
              <option value="Daily">Daily (दैनिक)</option>
              <option value="Weekly">Weekly (साप्ताहिक)</option>
              <option value="Monthly">Monthly (मासिक)</option>
              <option value="Quarterly">Quarterly (त्रैमासिक)</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>{t('Issue / Vol No.', 'अंक संख्या')}</label>
            <input
              value={form.issueNumber}
              onChange={(e) => setForm({ ...form, issueNumber: e.target.value })}
              placeholder="Vol / Issue"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>{t('Issue Date', 'अंक तिथि')}</label>
            <input
              type="date"
              value={form.issueDate}
              onChange={(e) => setForm({ ...form, issueDate: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>{t('Received Date', 'प्राप्ति तिथि')}</label>
            <input
              type="date"
              value={form.receivedDate}
              onChange={(e) => setForm({ ...form, receivedDate: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>{t('Copies', 'प्रतियाँ')}</label>
            <input
              type="number"
              min={1}
              value={form.copies}
              onChange={(e) => setForm({ ...form, copies: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>{t('Cost (₹)', 'मूल्य (₹)')}</label>
            <input
              type="number"
              min={0}
              step="0.5"
              value={form.cost}
              onChange={(e) => setForm({ ...form, cost: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>{t('Publisher', 'प्रकाशक')}</label>
            <input
              value={form.publisher}
              onChange={(e) => setForm({ ...form, publisher: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>{t('Vendor / Hawker', 'विक्रेता / हॉकर')}</label>
            <input
              value={form.vendor}
              onChange={(e) => setForm({ ...form, vendor: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>{t('Status', 'स्थिति')}</label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as PeriodicalStatus })}
              className={inputCls}
            >
              <option value="Received">Received (प्राप्त)</option>
              <option value="Pending">Pending (लंबित)</option>
              <option value="Bound">Bound (बाइंडिंग)</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>{t('Note', 'टिप्पणी')}</label>
            <input
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
              className={inputCls}
            />
          </div>
        </div>
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534]"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{t('Save Periodical Entry', 'प्रविष्टि सहेजें')}</span>
        </button>
      </form>

      <div className="bg-white border border-[#E5E0D8] rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3 className="text-sm font-bold text-[#1C1917]">
            {t('Periodical Register', 'समाचार-पत्र एवं पत्रिका रजिस्टर')} ({periodicals.length})
          </h3>
          {periodicals.length > 0 && (
            <button
              type="button"
              onClick={() =>
                downloadCsvFile(
                  `library-periodicals-${today}.csv`,
                  ['Type', 'Name', 'Frequency', 'IssueNo', 'IssueDate', 'ReceivedDate', 'Copies', 'Cost', 'Vendor', 'Status'],
                  periodicals.map((p) => [
                    p.type,
                    p.name,
                    p.frequency,
                    p.issueNumber,
                    p.issueDate,
                    p.receivedDate,
                    p.copies,
                    p.cost,
                    p.vendor,
                    p.status,
                  ])
                )
              }
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border border-[#D6CEBE] rounded-lg bg-[#FBF9F5] hover:bg-[#F2EDE4]"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>
          )}
        </div>
        {periodicals.length === 0 ? (
          <p className="text-xs text-[#78716C]">
            {t('No periodical entries yet.', 'अभी कोई समाचार-पत्र या पत्रिका दर्ज नहीं है।')}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#F5F0E6]">
                  <th className="p-2 border border-[#E5E0D8] text-left">{t('Type', 'प्रकार')}</th>
                  <th className="p-2 border border-[#E5E0D8] text-left">{t('Name', 'नाम')}</th>
                  <th className="p-2 border border-[#E5E0D8] text-left">{t('Frequency', 'आवृत्ति')}</th>
                  <th className="p-2 border border-[#E5E0D8] text-left">{t('Issue', 'अंक')}</th>
                  <th className="p-2 border border-[#E5E0D8] text-left">{t('Received', 'प्राप्त तिथि')}</th>
                  <th className="p-2 border border-[#E5E0D8] text-right">{t('Cost (₹)', 'मूल्य')}</th>
                  <th className="p-2 border border-[#E5E0D8] text-left">{t('Status', 'स्थिति')}</th>
                  <th className="p-2 border border-[#E5E0D8] text-center">{t('Action', 'हटाएँ')}</th>
                </tr>
              </thead>
              <tbody>
                {periodicals.map((p) => (
                  <tr key={p.id} className="hover:bg-[#FBF9F5]">
                    <td className="p-2 border border-[#E5E0D8]">{p.type}</td>
                    <td className="p-2 border border-[#E5E0D8] font-semibold">{p.name}</td>
                    <td className="p-2 border border-[#E5E0D8]">{p.frequency}</td>
                    <td className="p-2 border border-[#E5E0D8]">{p.issueNumber || '-'} ({p.issueDate})</td>
                    <td className="p-2 border border-[#E5E0D8]">{p.receivedDate}</td>
                    <td className="p-2 border border-[#E5E0D8] text-right">₹{(p.cost * p.copies).toFixed(2)}</td>
                    <td className="p-2 border border-[#E5E0D8]">{p.status}</td>
                    <td className="p-2 border border-[#E5E0D8] text-center">
                      <button
                        type="button"
                        onClick={() => setPeriodicals((prev) => prev.filter((x) => x.id !== p.id))}
                        className="text-[#B91C1C] hover:underline inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

// =========================================================================
// MODULE 7: STOCK VERIFICATION / AUDIT & WEEDING OUT
// =========================================================================
export const StockAuditPanel: React.FC<{
  books: LibraryBook[];
  setBooks: React.Dispatch<React.SetStateAction<LibraryBook[]>>;
  audits: LibraryAuditRecord[];
  setAudits: React.Dispatch<React.SetStateAction<LibraryAuditRecord[]>>;
  auditorName: string;
  onNotify: (msg: string, kind?: 'ok' | 'err') => void;
}> = ({ books, setBooks, audits, setAudits, auditorName, onNotify }) => {
  const { t } = useLanguage();
  const today = getTodayIsoDate();
  const [sessionYear, setSessionYear] = useState(`${today.slice(0, 4)}-${Number(today.slice(2, 4)) + 1}`);
  const [scanCode, setScanCode] = useState('');
  const [matched, setMatched] = useState<string[]>([]);
  const [damaged, setDamaged] = useState<string[]>([]);
  const [auditNotes, setAuditNotes] = useState('');

  const expectedBooks = useMemo(
    () => books.filter((b) => b.status !== 'Weeded Out' && b.status !== 'Lost'),
    [books]
  );

  const missingBooks = useMemo(
    () =>
      expectedBooks.filter(
        (b) => !matched.includes(b.accessionNo) && !damaged.includes(b.accessionNo)
      ),
    [expectedBooks, matched, damaged]
  );

  const handleScanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = scanCode.trim().toUpperCase();
    if (!code) return;
    const found = expectedBooks.find(
      (b) => b.accessionNo.toUpperCase() === code || b.barcodeValue.toUpperCase() === code
    );
    if (!found) {
      onNotify(
        t(`Accession / Barcode "${code}" not found in active stock.`, `बारकोड "${code}" सक्रिय स्टॉक में नहीं मिला।`),
        'err'
      );
      setScanCode('');
      return;
    }
    setDamaged((prev) => prev.filter((x) => x !== found.accessionNo));
    setMatched((prev) =>
      prev.includes(found.accessionNo) ? prev : [...prev, found.accessionNo]
    );
    onNotify(t(`Matched: ${found.accessionNo} — ${found.title}`, `मिलान हुआ: ${found.accessionNo} — ${found.title}`));
    setScanCode('');
  };

  const markDamaged = (accNo: string) => {
    setMatched((prev) => prev.filter((x) => x !== accNo));
    setDamaged((prev) => (prev.includes(accNo) ? prev : [...prev, accNo]));
  };

  const markMatched = (accNo: string) => {
    setDamaged((prev) => prev.filter((x) => x !== accNo));
    setMatched((prev) => (prev.includes(accNo) ? prev : [...prev, accNo]));
  };

  const weedOutBook = (book: LibraryBook) => {
    setBooks((prev) =>
      prev.map((b) =>
        b.id === book.id ? { ...b, status: 'Weeded Out', condition: 'Poor' } : b
      )
    );
    onNotify(
      t(
        `"${book.accessionNo}" marked Weeded Out (रद्दी) and removed from active stock.`,
        `"${book.accessionNo}" को रद्दी (Weeded Out) घोषित करके सक्रिय स्टॉक से हटाया गया।`
      )
    );
  };

  const saveAuditSnapshot = () => {
    const rec: LibraryAuditRecord = {
      id: makeLibraryId('audit'),
      sessionYear: sessionYear.trim() || today.slice(0, 4),
      auditDate: today,
      auditorName,
      totalExpected: expectedBooks.length,
      matchedAccessionNos: matched,
      missingAccessionNos: missingBooks.map((b) => b.accessionNo),
      damagedAccessionNos: damaged,
      notes: auditNotes.trim(),
    };
    setAudits((prev) => [rec, ...prev]);
    setAuditNotes('');
    onNotify(t('Stock Verification Audit snapshot saved.', 'स्टॉक वेरिफिकेशन रिपोर्ट सहेजी गई।'));
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold text-[#1E3A8A] flex items-center gap-2">
            <ClipboardCheck className="w-4 h-4" />
            <span>
              {t('Stock Verification / Audit & Weeding Out', 'स्टॉक वेरिफिकेशन (भौतिक सत्यापन) एवं रद्दीकरण')}
            </span>
          </h3>
          <input
            value={sessionYear}
            onChange={(e) => setSessionYear(e.target.value)}
            placeholder="Session (2026-27)"
            className="w-36 px-2.5 py-1 text-xs border border-[#D6CEBE] rounded-lg"
          />
        </div>

        {/* Live Counters */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE]">
            <div className="text-[11px] font-semibold text-[#1E3A8A]">{t('Expected Active', 'कुल सक्रिय पुस्तकें')}</div>
            <div className="text-xl font-bold text-[#172554]">{expectedBooks.length}</div>
          </div>
          <div className="p-3 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0]">
            <div className="text-[11px] font-semibold text-[#15803D]">{t('Matched', 'सत्यापित (Matched)')}</div>
            <div className="text-xl font-bold text-[#166534]">{matched.length}</div>
          </div>
          <div className="p-3 rounded-lg bg-[#FFFBEB] border border-[#FDE68A]">
            <div className="text-[11px] font-semibold text-[#B45309]">{t('Unverified / Missing', 'असत्यापित / लापता')}</div>
            <div className="text-xl font-bold text-[#92400E]">{missingBooks.length}</div>
          </div>
          <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA]">
            <div className="text-[11px] font-semibold text-[#B91C1C]">{t('Damaged', 'क्षतिग्रस्त (Damaged)')}</div>
            <div className="text-xl font-bold text-[#991B1B]">{damaged.length}</div>
          </div>
        </div>

        {/* Scanner Form */}
        <form onSubmit={handleScanSubmit} className="flex flex-wrap gap-2 items-center">
          <div className="relative flex-1 min-w-[220px]">
            <ScanBarcode className="w-4 h-4 text-[#78716C] absolute left-3 top-2.5" />
            <input
              value={scanCode}
              onChange={(e) => setScanCode(e.target.value)}
              placeholder={t(
                'Scan barcode or type Accession No. & press Enter...',
                'बारकोड स्कैन करें या परिग्रहण संख्या लिखकर Enter दबाएँ...'
              )}
              className="w-full pl-9 pr-3 py-2 text-sm border border-[#D6CEBE] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/30"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554]"
          >
            {t('Verify Book', 'पुस्तक मिलान करें')}
          </button>
          <button
            type="button"
            onClick={saveAuditSnapshot}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534]"
          >
            {t('Save Audit Report', 'ऑडिट रिपोर्ट सहेजें')}
          </button>
        </form>

        <input
          value={auditNotes}
          onChange={(e) => setAuditNotes(e.target.value)}
          placeholder={t('Audit remarks / committee note (optional)...', 'सत्यापन टिप्पणी / समिति नोट (वैकल्पिक)...')}
          className={inputCls}
        />

        {/* Books checklist */}
        <div className="overflow-x-auto max-h-96 overflow-y-auto border border-[#E5E0D8] rounded-lg">
          <table className="w-full text-xs border-collapse">
            <thead className="sticky top-0 bg-[#F5F0E6]">
              <tr>
                <th className="p-2 border-b border-[#E5E0D8] text-left">Acc No.</th>
                <th className="p-2 border-b border-[#E5E0D8] text-left">{t('Title', 'पुस्तक का नाम')}</th>
                <th className="p-2 border-b border-[#E5E0D8] text-left">{t('Stock Status', 'स्थिति')}</th>
                <th className="p-2 border-b border-[#E5E0D8] text-left">{t('Audit Result', 'सत्यापन')}</th>
                <th className="p-2 border-b border-[#E5E0D8] text-center">{t('Actions', 'कार्य')}</th>
              </tr>
            </thead>
            <tbody>
              {expectedBooks.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-4 text-center text-[#78716C]">
                    {t('No active books to audit.', 'ऑडिट के लिए कोई सक्रिय पुस्तक नहीं है।')}
                  </td>
                </tr>
              ) : (
                expectedBooks.map((b) => {
                  const isMatch = matched.includes(b.accessionNo);
                  const isDmg = damaged.includes(b.accessionNo);
                  return (
                    <tr key={b.id} className="border-b border-[#EFECE6] hover:bg-[#FBF9F5]">
                      <td className="p-2 font-mono">{b.accessionNo}</td>
                      <td className="p-2 font-medium">{b.title}</td>
                      <td className="p-2">{b.status}</td>
                      <td className="p-2">
                        {isMatch ? (
                          <span className="text-[#15803D] font-bold">Matched</span>
                        ) : isDmg ? (
                          <span className="text-[#B91C1C] font-bold">Damaged</span>
                        ) : (
                          <span className="text-[#B45309] font-semibold">Pending</span>
                        )}
                      </td>
                      <td className="p-2 text-center">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => markMatched(b.accessionNo)}
                            className="px-2 py-0.5 rounded bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0] text-[11px] font-semibold"
                          >
                            Match
                          </button>
                          <button
                            type="button"
                            onClick={() => markDamaged(b.accessionNo)}
                            className="px-2 py-0.5 rounded bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A] text-[11px] font-semibold"
                          >
                            Damaged
                          </button>
                          <button
                            type="button"
                            onClick={() => weedOutBook(b)}
                            className="px-2 py-0.5 rounded bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA] text-[11px] font-semibold inline-flex items-center gap-0.5"
                          >
                            <Ban className="w-3 h-3" />
                            <span>{t('Weed Out', 'रद्दी')}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Audit History */}
      <div className="bg-white border border-[#E5E0D8] rounded-xl p-5">
        <h4 className="text-sm font-bold text-[#1C1917] mb-3">
          {t('Saved Audit Snapshots', 'सहेजी गई सत्यापन रिपोर्ट्स')} ({audits.length})
        </h4>
        {audits.length === 0 ? (
          <p className="text-xs text-[#78716C]">{t('No saved audits yet.', 'अभी कोई ऑडिट रिपोर्ट सहेजी नहीं गई है।')}</p>
        ) : (
          <div className="space-y-2">
            {audits.map((a) => (
              <div
                key={a.id}
                className="p-3 rounded-lg border border-[#E5E0D8] bg-[#FBF9F5] flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <div className="font-bold text-[#1C1917]">
                    Session {a.sessionYear} · {a.auditDate} · {t('By', 'द्वारा')} {a.auditorName}
                  </div>
                  <div className="text-[#57534E]">
                    Expected: {a.totalExpected} | Matched: {a.matchedAccessionNos.length} | Missing:{' '}
                    {a.missingAccessionNos.length} | Damaged: {a.damagedAccessionNos.length}
                    {a.notes ? ` · ${a.notes}` : ''}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// =========================================================================
// MODULE 8: NO-DUES / CLEARANCE CERTIFICATE
// =========================================================================
export const NoDuesCertificatePanel: React.FC<{
  settings: SchoolSettings;
  members: LibraryMember[];
  circulations: LibraryCirculation[];
  setCirculations: React.Dispatch<React.SetStateAction<LibraryCirculation[]>>;
  librarianName: string;
  onNotify: (msg: string, kind?: 'ok' | 'err') => void;
}> = ({ settings, members, circulations, setCirculations, librarianName, onNotify }) => {
  const { t } = useLanguage();
  const today = getTodayIsoDate();
  const [selectedId, setSelectedId] = useState('');
  const [purpose, setPurpose] = useState<'Board Exam (Class 10th / 12th)' | 'Transfer Certificate (TC)' | 'Annual Clearance'>(
    'Board Exam (Class 10th / 12th)'
  );
  const [classFilter, setClassFilter] = useState('ALL');

  const filteredMembers = useMemo(
    () =>
      classFilter === 'ALL'
        ? members
        : members.filter((m) => m.className === classFilter),
    [members, classFilter]
  );

  const member = members.find((m) => m.id === selectedId) || null;
  const memberHistory = member ? circulations.filter((c) => c.memberId === member.id) : [];
  const pendingBooks = memberHistory.filter((c) => c.status === 'Issued');
  const unpaidDues = memberHistory.filter(
    (c) => !c.finePaid && (c.fineAmount > 0 || c.lostCharge > 0)
  );
  const totalUnpaidAmount = unpaidDues.reduce(
    (sum, c) => sum + c.fineAmount + c.lostCharge,
    0
  );
  const isCleared = Boolean(member) && pendingBooks.length === 0 && totalUnpaidAmount === 0;

  const markAllFinesPaid = () => {
    if (!member) return;
    setCirculations((prev) =>
      prev.map((c) =>
        c.memberId === member.id && !c.finePaid && (c.fineAmount > 0 || c.lostCharge > 0)
          ? { ...c, finePaid: true }
          : c
      )
    );
    onNotify(t(`All pending fines marked paid for ${member.name}.`, `${member.name} का बकाया जुर्माना भुगतान हो गया।`));
  };

  const handlePrintSlip = () => {
    if (!member || !isCleared) return;
    const html = `
      <div style="border:2px double #1e3a8a;padding:22px;max-width:720px;margin:0 auto;">
        ${buildSchoolPrintHeader(settings, 'LIBRARY NO-DUES / CLEARANCE CERTIFICATE · पुस्तकालय अदेय प्रमाण-पत्र')}
        <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:14px;">
          <div><strong>Certificate Ref:</strong> ND-${escapeHtml(member.memberCode)}-${escapeHtml(today.replace(/-/g, ''))}</div>
          <div><strong>Date / दिनांक:</strong> ${escapeHtml(today.split('-').reverse().join('/'))}</div>
        </div>
        <p style="font-size:13px;line-height:1.75;text-align:justify;">
          This is to certify that <strong>${escapeHtml(member.name)}</strong>
          ${member.fatherName ? `(S/o / D/o <strong>${escapeHtml(member.fatherName)}</strong>)` : ''},
          Library Member ID <strong>${escapeHtml(member.memberCode)}</strong>,
          ${member.memberType === 'Student' ? `Class <strong>${escapeHtml(member.className)}</strong>${member.rollNo ? `, Roll No. <strong>${escapeHtml(member.rollNo)}</strong>` : ''}` : `Staff (${escapeHtml(member.className || 'Faculty')})`},
          Session <strong>${escapeHtml(member.session)}</strong>, has <strong>NO pending library books, NO overdue fine, and NO lost-book dues</strong> against their name.
        </p>
        <p style="font-size:12.5px;line-height:1.7;margin-top:8px;">
          प्रमाणित किया जाता है कि उपर्युक्त सदस्य के पास विद्यालय पुस्तकालय की कोई पुस्तक या किसी प्रकार का बकाया शुल्क लंबित नहीं है। यह प्रमाण-पत्र <strong>${escapeHtml(purpose)}</strong> हेतु जारी किया गया है।
        </p>
        <table style="margin-top:16px;">
          <tr><th>Purpose / उद्देश्य</th><td>${escapeHtml(purpose)}</td></tr>
          <tr><th>Pending Books / लंबित पुस्तकें</th><td>0 (Nil / शून्य)</td></tr>
          <tr><th>Pending Fine / बकाया शुल्क</th><td>₹ 0.00 (Nil / शून्य)</td></tr>
          <tr><th>Total Past Borrowings</th><td>${memberHistory.length}</td></tr>
        </table>
        <div style="display:flex;justify-content:space-between;margin-top:52px;font-size:12px;">
          <div style="text-align:center;">
            <div style="border-top:1px solid #111827;padding-top:4px;min-width:170px;"><strong>${escapeHtml(librarianName)}</strong><br/>Librarian / पुस्तकालयाध्यक्ष</div>
          </div>
          <div style="text-align:center;">
            <div style="border-top:1px solid #111827;padding-top:4px;min-width:170px;"><strong>Principal / प्रधानाध्यापक</strong><br/>Stamp &amp; Signature</div>
          </div>
        </div>
      </div>`;
    printLibraryHtml(`No-Dues Certificate - ${member.name}`, html);
  };

  return (
    <div className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-5">
      <h3 className="text-base font-bold text-[#1E3A8A] flex items-center gap-2">
        <FileCheck2 className="w-4 h-4" />
        <span>
          {t(
            'No-Dues / Clearance Certificate (Board Exam / TC)',
            'अदेय / नो-ड्यूज प्रमाण-पत्र (बोर्ड परीक्षा 10वीं/12वीं व TC)'
          )}
        </span>
      </h3>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className={labelCls}>{t('Filter by Class / Type', 'कक्षा / वर्ग फ़िल्टर')}</label>
          <select
            value={classFilter}
            onChange={(e) => {
              setClassFilter(e.target.value);
              setSelectedId('');
            }}
            className={inputCls}
          >
            <option value="ALL">All Members</option>
            <option value="Class 10">Class 10 (Board)</option>
            <option value="Class 12">Class 12 (Board)</option>
            <option value="Class 9">Class 9</option>
            <option value="Class 11">Class 11</option>
            <option value="Class 8">Class 8</option>
            <option value="Class 7">Class 7</option>
            <option value="Class 6">Class 6</option>
          </select>
        </div>
        <div>
          <label className={labelCls}>{t('Select Student / Staff', 'छात्र या शिक्षक चुनें')}</label>
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className={inputCls}
          >
            <option value="">{t('-- Choose Member --', '-- सदस्य चुनें --')}</option>
            {filteredMembers.map((m) => (
              <option key={m.id} value={m.id}>
                {m.memberCode} · {m.name} ({m.className || m.memberType})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls}>{t('Purpose', 'उद्देश्य')}</label>
          <select
            value={purpose}
            onChange={(e) =>
              setPurpose(
                e.target.value as
                  | 'Board Exam (Class 10th / 12th)'
                  | 'Transfer Certificate (TC)'
                  | 'Annual Clearance'
              )
            }
            className={inputCls}
          >
            <option value="Board Exam (Class 10th / 12th)">Board Exam (Class 10th / 12th)</option>
            <option value="Transfer Certificate (TC)">Transfer Certificate (TC)</option>
            <option value="Annual Clearance">Annual Clearance</option>
          </select>
        </div>
      </div>

      {member && (
        <div className="border border-[#E5E0D8] rounded-xl p-4 space-y-4 bg-[#FBF9F5]">
          {isCleared ? (
            <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0]">
              <div className="flex items-center gap-2 text-[#15803D] font-bold text-sm">
                <CheckCircle2 className="w-5 h-5" />
                <span>
                  {t(
                    `${member.name} has NO pending books or dues — Ready to Print No-Dues Slip!`,
                    `${member.name} पर कोई पुस्तक या शुल्क बकाया नहीं है — नो-ड्यूज प्रिंट के लिए तैयार!`
                  )}
                </span>
              </div>
              <button
                type="button"
                onClick={handlePrintSlip}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534]"
              >
                <Printer className="w-4 h-4" />
                <span>{t('Print No-Dues Certificate', 'नो-ड्यूज प्रमाण-पत्र प्रिंट करें')}</span>
              </button>
            </div>
          ) : (
            <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] space-y-2">
              <div className="flex items-center gap-2 text-[#B91C1C] font-bold text-sm">
                <AlertTriangle className="w-5 h-5" />
                <span>
                  {t(
                    `Clearance Blocked: ${pendingBooks.length} pending book(s), ₹${totalUnpaidAmount.toFixed(2)} unpaid dues.`,
                    `क्लीयरेंस अवरुद्ध: ${pendingBooks.length} पुस्तक लंबित, ₹${totalUnpaidAmount.toFixed(2)} शुल्क बकाया।`
                  )}
                </span>
              </div>
              {pendingBooks.length > 0 && (
                <ul className="text-xs text-[#7F1D1D] list-disc ml-5">
                  {pendingBooks.map((c) => (
                    <li key={c.id}>
                      {c.accessionNo} — {c.bookTitle} (Due: {c.dueDate})
                    </li>
                  ))}
                </ul>
              )}
              {totalUnpaidAmount > 0 && (
                <button
                  type="button"
                  onClick={markAllFinesPaid}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-[#B91C1C] rounded-lg hover:bg-[#991B1B]"
                >
                  {t(`Mark ₹${totalUnpaidAmount.toFixed(2)} Fine Paid`, `₹${totalUnpaidAmount.toFixed(2)} बकाया जमा करें`)}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// =========================================================================
// MODULE 9: REPORTS & REGISTERS
// =========================================================================
export const ReportsRegistersPanel: React.FC<{
  settings: SchoolSettings;
  books: LibraryBook[];
  circulations: LibraryCirculation[];
}> = ({ settings, books, circulations }) => {
  const { t } = useLanguage();
  const today = getTodayIsoDate();
  const [reportType, setReportType] = useState<'accession' | 'daily' | 'defaulters' | 'subject'>('accession');
  const [dailyDate, setDailyDate] = useState(today);

  const dailyRows = useMemo(
    () =>
      circulations.filter((c) => c.issueDate === dailyDate || c.returnDate === dailyDate),
    [circulations, dailyDate]
  );

  const defaulterRows = useMemo(
    () =>
      circulations
        .filter((c) => {
          if (c.status === 'Issued' && calcOverdueDays(c.dueDate) > 0) return true;
          if (!c.finePaid && (c.fineAmount > 0 || c.lostCharge > 0)) return true;
          return false;
        })
        .sort((a, b) => a.className.localeCompare(b.className)),
    [circulations]
  );

  const subjectSummary = useMemo(() => {
    const map = new Map<
      string,
      { subject: string; total: number; available: number; issued: number; bookBank: number; reference: number; damaged: number; value: number }
    >();
    books.forEach((b) => {
      const key = (b.subject || 'General').trim();
      const row = map.get(key) || {
        subject: key,
        total: 0,
        available: 0,
        issued: 0,
        bookBank: 0,
        reference: 0,
        damaged: 0,
        value: 0,
      };
      row.total += 1;
      if (b.status === 'Available') row.available += 1;
      if (b.status === 'Issued') row.issued += 1;
      if (b.section === 'Book Bank') row.bookBank += 1;
      if (b.section === 'Reference') row.reference += 1;
      if (b.status === 'Damaged' || b.status === 'Weeded Out' || b.status === 'Lost') row.damaged += 1;
      row.value += b.price || 0;
      map.set(key, row);
    });
    return Array.from(map.values()).sort((a, b) => a.subject.localeCompare(b.subject));
  }, [books]);

  const handlePrint = () => {
    if (reportType === 'accession') {
      const rows = books
        .map(
          (b, i) => `<tr>
            <td>${i + 1}</td><td>${escapeHtml(b.accessionNo)}</td><td>${escapeHtml(b.title)}</td>
            <td>${escapeHtml(b.author)}</td><td>${escapeHtml(b.publisher)}</td><td>${escapeHtml(b.subject)}</td>
            <td>${escapeHtml(b.source)}</td><td>${escapeHtml(b.billNo)}</td><td>₹${b.price.toFixed(2)}</td>
            <td>${escapeHtml(b.status)}</td>
          </tr>`
        )
        .join('');
      printLibraryHtml(
        'Accession Register',
        `${buildSchoolPrintHeader(settings, 'AUTOMATED ACCESSION REGISTER · परिग्रहण रजिस्टर')}
         <table><thead><tr><th>#</th><th>Acc No.</th><th>Title</th><th>Author</th><th>Publisher</th><th>Subject</th><th>Source</th><th>Bill</th><th>Price</th><th>Status</th></tr></thead>
         <tbody>${rows || '<tr><td colspan="10">No records</td></tr>'}</tbody></table>`
      );
    } else if (reportType === 'daily') {
      const rows = dailyRows
        .map(
          (c, i) => `<tr>
            <td>${i + 1}</td><td>${escapeHtml(c.accessionNo)}</td><td>${escapeHtml(c.bookTitle)}</td>
            <td>${escapeHtml(c.memberName)} (${escapeHtml(c.className)})</td><td>${escapeHtml(c.issueDate)}</td>
            <td>${escapeHtml(c.dueDate)}</td><td>${escapeHtml(c.returnDate || '-')}</td><td>${escapeHtml(c.status)}</td>
          </tr>`
        )
        .join('');
      printLibraryHtml(
        `Daily Issue-Return Register ${dailyDate}`,
        `${buildSchoolPrintHeader(settings, `DAILY ISSUE-RETURN REGISTER · ${dailyDate}`)}
         <table><thead><tr><th>#</th><th>Acc No.</th><th>Book</th><th>Member</th><th>Issued</th><th>Due</th><th>Returned</th><th>Status</th></tr></thead>
         <tbody>${rows || '<tr><td colspan="8">No transactions on this date</td></tr>'}</tbody></table>`
      );
    } else if (reportType === 'defaulters') {
      const rows = defaulterRows
        .map((c, i) => {
          const over = c.status === 'Issued' ? calcOverdueDays(c.dueDate) : 0;
          const due = c.finePaid ? 0 : c.fineAmount + c.lostCharge + over * c.finePerDay;
          return `<tr>
            <td>${i + 1}</td><td>${escapeHtml(c.className)}</td><td>${escapeHtml(c.memberName)} (${escapeHtml(c.memberCode)})</td>
            <td>${escapeHtml(c.accessionNo)} - ${escapeHtml(c.bookTitle)}</td><td>${escapeHtml(c.dueDate)}</td>
            <td>${over} days</td><td>₹${due.toFixed(2)}</td>
          </tr>`;
        })
        .join('');
      printLibraryHtml(
        'Class-wise Defaulter List',
        `${buildSchoolPrintHeader(settings, `CLASS-WISE DEFAULTER LIST · बकायादार सूची (${today})`)}
         <table><thead><tr><th>#</th><th>Class</th><th>Member</th><th>Book</th><th>Due Date</th><th>Overdue</th><th>Est. Due</th></tr></thead>
         <tbody>${rows || '<tr><td colspan="7">No defaulters</td></tr>'}</tbody></table>`
      );
    } else {
      const rows = subjectSummary
        .map(
          (r) => `<tr>
            <td>${escapeHtml(r.subject)}</td><td>${r.total}</td><td>${r.available}</td>
            <td>${r.issued}</td><td>${r.bookBank}</td><td>${r.reference}</td>
            <td>${r.damaged}</td><td>₹${r.value.toFixed(2)}</td>
          </tr>`
        )
        .join('');
      printLibraryHtml(
        'Subject-wise Book Summary',
        `${buildSchoolPrintHeader(settings, `SUBJECT-WISE BOOK SUMMARY · विषय-वार पुस्तक सारांश (${today})`)}
         <table><thead><tr><th>Subject</th><th>Total</th><th>Available</th><th>Issued</th><th>Book Bank</th><th>Reference</th><th>Damaged/Weeded</th><th>Value</th></tr></thead>
         <tbody>${rows || '<tr><td colspan="8">No records</td></tr>'}</tbody></table>`
      );
    }
  };

  const handleCsv = () => {
    if (reportType === 'accession') {
      downloadCsvFile(
        `accession-register-${today}.csv`,
        ['AccNo', 'Title', 'Author', 'Publisher', 'Subject', 'DDC', 'Source', 'BillNo', 'BillDate', 'Price', 'Section', 'Status'],
        books.map((b) => [b.accessionNo, b.title, b.author, b.publisher, b.subject, b.ddcCallNo, b.source, b.billNo, b.billDate, b.price, b.section, b.status])
      );
    } else if (reportType === 'daily') {
      downloadCsvFile(
        `daily-circulation-${dailyDate}.csv`,
        ['AccNo', 'BookTitle', 'Member', 'Class', 'IssueDate', 'DueDate', 'ReturnDate', 'Fine', 'Status'],
        dailyRows.map((c) => [c.accessionNo, c.bookTitle, c.memberName, c.className, c.issueDate, c.dueDate, c.returnDate, c.fineAmount, c.status])
      );
    } else if (reportType === 'defaulters') {
      downloadCsvFile(
        `defaulter-list-${today}.csv`,
        ['Class', 'Member', 'Code', 'AccNo', 'BookTitle', 'DueDate', 'OverdueDays', 'UnpaidAmount'],
        defaulterRows.map((c) => [
          c.className,
          c.memberName,
          c.memberCode,
          c.accessionNo,
          c.bookTitle,
          c.dueDate,
          c.status === 'Issued' ? calcOverdueDays(c.dueDate) : 0,
          c.finePaid ? 0 : c.fineAmount + c.lostCharge,
        ])
      );
    } else {
      downloadCsvFile(
        `subject-summary-${today}.csv`,
        ['Subject', 'Total', 'Available', 'Issued', 'BookBank', 'Reference', 'DamagedOrWeeded', 'Value'],
        subjectSummary.map((r) => [r.subject, r.total, r.available, r.issued, r.bookBank, r.reference, r.damaged, r.value])
      );
    }
  };

  return (
    <div className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-base font-bold text-[#1E3A8A] flex items-center gap-2">
          <FileSpreadsheet className="w-4 h-4" />
          <span>{t('Reports & Automated Registers', 'रिपोर्ट्स एवं स्वचालित रजिस्टर')}</span>
        </h3>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554]"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{t('Print Register', 'प्रिंट करें')}</span>
          </button>
          <button
            type="button"
            onClick={handleCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[#D6CEBE] bg-[#FBF9F5] rounded-lg hover:bg-[#F2EDE4]"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV / Excel</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'accession', label: t('Accession Register', 'परिग्रहण रजिस्टर') },
          { id: 'daily', label: t('Daily Issue-Return', 'दैनिक लेन-देन रजिस्टर') },
          { id: 'defaulters', label: t('Class-wise Defaulters', 'बकायादार सूची (कक्षा-वार)') },
          { id: 'subject', label: t('Subject-wise Summary', 'विषय-वार सारांश') },
        ].map((btn) => (
          <button
            key={btn.id}
            type="button"
            onClick={() => setReportType(btn.id as 'accession' | 'daily' | 'defaulters' | 'subject')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${
              reportType === btn.id
                ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                : 'bg-[#FBF9F5] text-[#44403C] border-[#D6CEBE]'
            }`}
          >
            {btn.label}
          </button>
        ))}
      </div>

      {reportType === 'daily' && (
        <div className="flex items-center gap-2">
          <label className="text-xs font-semibold text-[#44403C]">{t('Select Date:', 'तिथि चुनें:')}</label>
          <input
            type="date"
            value={dailyDate}
            onChange={(e) => setDailyDate(e.target.value)}
            className="px-2.5 py-1.5 text-xs border border-[#D6CEBE] rounded-lg"
          />
        </div>
      )}

      <div className="overflow-x-auto border border-[#E5E0D8] rounded-lg">
        {reportType === 'accession' && (
          <table className="w-full text-xs border-collapse">
            <thead className="bg-[#F5F0E6]">
              <tr>
                <th className="p-2 border-b text-left">Acc No.</th>
                <th className="p-2 border-b text-left">{t('Title', 'पुस्तक')}</th>
                <th className="p-2 border-b text-left">{t('Author', 'लेखक')}</th>
                <th className="p-2 border-b text-left">{t('Subject', 'विषय')}</th>
                <th className="p-2 border-b text-left">{t('Source', 'स्रोत')}</th>
                <th className="p-2 border-b text-right">{t('Price', 'मूल्य')}</th>
                <th className="p-2 border-b text-left">{t('Status', 'स्थिति')}</th>
              </tr>
            </thead>
            <tbody>
              {books.length === 0 ? (
                <tr><td colSpan={7} className="p-4 text-center text-[#78716C]">{t('No books in stock.', 'स्टॉक खाली है।')}</td></tr>
              ) : (
                books.map((b) => (
                  <tr key={b.id} className="border-b border-[#EFECE6]">
                    <td className="p-2 font-mono">{b.accessionNo}</td>
                    <td className="p-2 font-medium">{b.title}</td>
                    <td className="p-2">{b.author || '-'}</td>
                    <td className="p-2">{b.subject}</td>
                    <td className="p-2">{b.source}</td>
                    <td className="p-2 text-right">₹{b.price.toFixed(2)}</td>
                    <td className="p-2">{b.status}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}

        {reportType === 'daily' && (
          <table className="w-full text-xs border-collapse">
            <thead className="bg-[#F5F0E6]">
              <tr>
                <th className="p-2 border-b text-left">Acc No.</th>
                <th className="p-2 border-b text-left">{t('Book', 'पुस्तक')}</th>
                <th className="p-2 border-b text-left">{t('Member', 'सदस्य')}</th>
                <th className="p-2 border-b text-left">{t('Issue Date', 'जारी तिथि')}</th>
                <th className="p-2 border-b text-left">{t('Return Date', 'वापसी तिथि')}</th>
                <th className="p-2 border-b text-left">{t('Status', 'स्थिति')}</th>
              </tr>
            </thead>
            <tbody>
              {dailyRows.length === 0 ? (
                <tr><td colSpan={6} className="p-4 text-center text-[#78716C]">{t('No transactions for selected date.', 'इस तिथि पर कोई लेन-देन नहीं है।')}</td></tr>
              ) : (
                dailyRows.map((c) => (
                  <tr key={c.id} className="border-b border-[#EFECE6]">
                    <td className="p-2 font-mono">{c.accessionNo}</td>
                    <td className="p-2">{c.bookTitle}</td>
                    <td className="p-2">{c.memberName} ({c.className})</td>
                    <td className="p-2">{c.issueDate}</td>
                    <td className="p-2">{c.returnDate || '-'}</td>
                    <td className="p-2">{c.status}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}

        {reportType === 'defaulters' && (
          <table className="w-full text-xs border-collapse">
            <thead className="bg-[#F5F0E6]">
              <tr>
                <th className="p-2 border-b text-left">{t('Class', 'कक्षा')}</th>
                <th className="p-2 border-b text-left">{t('Member', 'सदस्य')}</th>
                <th className="p-2 border-b text-left">{t('Book', 'पुस्तक')}</th>
                <th className="p-2 border-b text-left">{t('Due Date', 'देय तिथि')}</th>
                <th className="p-2 border-b text-left">{t('Overdue', 'विलंब')}</th>
                <th className="p-2 border-b text-right">{t('Amount', 'राशि')}</th>
              </tr>
            </thead>
            <tbody>
              {defaulterRows.length === 0 ? (
                <tr><td colSpan={6} className="p-4 text-center text-[#78716C]">{t('No defaulters found.', 'कोई बकायादार नहीं है।')}</td></tr>
              ) : (
                defaulterRows.map((c) => {
                  const over = c.status === 'Issued' ? calcOverdueDays(c.dueDate) : 0;
                  const est = c.finePaid ? 0 : c.fineAmount + c.lostCharge + over * c.finePerDay;
                  return (
                    <tr key={c.id} className="border-b border-[#EFECE6]">
                      <td className="p-2">{c.className}</td>
                      <td className="p-2 font-medium">{c.memberName} ({c.memberCode})</td>
                      <td className="p-2">{c.accessionNo} — {c.bookTitle}</td>
                      <td className="p-2">{c.dueDate}</td>
                      <td className="p-2 text-[#B91C1C] font-semibold">{over}d</td>
                      <td className="p-2 text-right font-bold">₹{est.toFixed(2)}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        )}

        {reportType === 'subject' && (
          <table className="w-full text-xs border-collapse">
            <thead className="bg-[#F5F0E6]">
              <tr>
                <th className="p-2 border-b text-left">{t('Subject', 'विषय')}</th>
                <th className="p-2 border-b text-right">Total</th>
                <th className="p-2 border-b text-right">Available</th>
                <th className="p-2 border-b text-right">Issued</th>
                <th className="p-2 border-b text-right">Book Bank</th>
                <th className="p-2 border-b text-right">Reference</th>
                <th className="p-2 border-b text-right">Damaged/Weeded</th>
                <th className="p-2 border-b text-right">Value (₹)</th>
              </tr>
            </thead>
            <tbody>
              {subjectSummary.length === 0 ? (
                <tr><td colSpan={8} className="p-4 text-center text-[#78716C]">{t('No books in stock.', 'स्टॉक खाली है।')}</td></tr>
              ) : (
                subjectSummary.map((r) => (
                  <tr key={r.subject} className="border-b border-[#EFECE6]">
                    <td className="p-2 font-semibold">{r.subject}</td>
                    <td className="p-2 text-right">{r.total}</td>
                    <td className="p-2 text-right text-[#15803D]">{r.available}</td>
                    <td className="p-2 text-right text-[#1E3A8A]">{r.issued}</td>
                    <td className="p-2 text-right">{r.bookBank}</td>
                    <td className="p-2 text-right">{r.reference}</td>
                    <td className="p-2 text-right text-[#B91C1C]">{r.damaged}</td>
                    <td className="p-2 text-right font-semibold">₹{r.value.toFixed(2)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
