import { AppreciationCertificate, CertificateRecipientRole } from '../types';

export const CERTIFICATE_ROLE_PRESETS: Record<
  CertificateRecipientRole,
  {
    awardTitle: string;
    awardTitleHi: string;
    defaultDesignationOrClass: string;
    citation: string;
    occasion: string;
    signatoryLeftLabel: string;
    signatoryRightLabel: string;
    recommendedTheme: AppreciationCertificate['themeStyle'];
  }
> = {
  Student: {
    awardTitle: 'Certificate of Academic Excellence & Appreciation',
    awardTitleHi: 'शैक्षणिक उत्कृष्टता एवं प्रशंसा प्रमाण-पत्र',
    defaultDesignationOrClass: 'Class 10 · Roll No. 260101',
    citation:
      'For exemplary academic performance, regular classroom attendance above 90%, disciplined conduct, and active participation in co-curricular activities during the academic session 2026-27.',
    occasion: 'Annual Academic & Pratibha Samman Samaroh 2026',
    signatoryLeftLabel: 'Class Teacher / Exam Controller',
    signatoryRightLabel: 'Pradhanaadhyapak (Principal)',
    recommendedTheme: 'royal-gold',
  },
  Principal: {
    awardTitle: 'Certificate of Exemplary Institutional Leadership',
    awardTitleHi: 'उत्कृष्ट विद्यालय नेतृत्व एवं प्रशासनिक सम्मान-पत्र',
    defaultDesignationOrClass: 'Pradhanaadhyapak (Principal) · UMV Gangauli Simri',
    citation:
      'In deep appreciation of visionary educational leadership, dedicated campus governance, improvement in Bihar Board Matric & Intermediate merit results, and tireless commitment to student welfare in Block Simri, Buxar.',
    occasion: 'District Education Felicitation & Teachers Honour 2026',
    signatoryLeftLabel: 'Senior Faculty & Vidyalaya Samiti',
    signatoryRightLabel: 'District Education Officer (DEO), Buxar',
    recommendedTheme: 'bihar-heritage',
  },
  Teacher: {
    awardTitle: 'Certificate of Honour · Best Teacher Appreciation',
    awardTitleHi: 'आदर्श शिक्षक सम्मान एवं प्रशंसा प्रमाण-पत्र',
    defaultDesignationOrClass: 'BPSC TRE Teacher · Department of Science & Mathematics',
    citation:
      'In recognition of inspiring classroom instruction, Mission Daksh mentoring, 100% subject pass excellence, and wholehearted dedication toward nurturing rural talent at Uchh Madhyamik Vidyalaya Gangauli, Simri, Buxar.',
    occasion: 'Shikshak Samman Samaroh · Teachers Day 2026',
    signatoryLeftLabel: 'Academic Coordinator',
    signatoryRightLabel: 'Pradhanaadhyapak (Principal)',
    recommendedTheme: 'royal-gold',
  },
  Clerk: {
    awardTitle: 'Certificate of Appreciation · Administrative Excellence',
    awardTitleHi: 'उत्कृष्ट कार्यालय एवं प्रशासनिक सेवा प्रशंसा-पत्र',
    defaultDesignationOrClass: 'Upper Division Clerk (कार्यालय लिपिक) · Non-Teaching Staff',
    citation:
      'For extraordinary diligence in maintaining school admission registers, e-Shikshakosh & Medhasoft scholarship DBT verification, error-free exam documentation, and courteous assistance to parents and faculty.',
    occasion: 'Annual Institutional Foundation & Staff Honour 2026',
    signatoryLeftLabel: 'Accounts & Nodal Officer',
    signatoryRightLabel: 'Pradhanaadhyapak (Principal)',
    recommendedTheme: 'emerald-crest',
  },
};

export const DEFAULT_CERTIFICATES: AppreciationCertificate[] = [
  {
    id: 'cert-student-sample',
    certificateNo: 'UMVG/CERT/2026/001',
    recipientRole: 'Student',
    recipientName: 'Aarav Kumar Singh',
    recipientNameHi: 'आरव कुमार सिंह',
    designationOrClass: 'Class 10 · Roll No. 260101',
    awardTitle: 'Certificate of Academic Excellence & Appreciation',
    awardTitleHi: 'शैक्षणिक उत्कृष्टता एवं प्रशंसा प्रमाण-पत्र',
    citation:
      'For securing First Rank in Class 10 Sent-Up Examination, maintaining 94% classroom attendance, and showcasing exemplary discipline and science model innovation during Academic Session 2026-27.',
    occasion: 'Pratibha Samman Samaroh 2026',
    issueDate: '15 Aug 2026',
    session: '2026-27',
    themeStyle: 'royal-gold',
    signatoryLeftLabel: 'Class Teacher / Exam Controller',
    signatoryRightLabel: 'Pradhanaadhyapak (Principal)',
  },
  {
    id: 'cert-principal-sample',
    certificateNo: 'UMVG/CERT/2026/002',
    recipientRole: 'Principal',
    recipientName: 'Smt. Sunita Kumari',
    recipientNameHi: 'श्रीमती सुनीता कुमारी',
    designationOrClass: 'Pradhanaadhyapak (Principal) · UMV Gangauli Simri',
    awardTitle: 'Certificate of Exemplary Institutional Leadership',
    awardTitleHi: 'उत्कृष्ट विद्यालय नेतृत्व एवं प्रशासनिक सम्मान-पत्र',
    citation:
      'For visionary school leadership, strengthening smart-class & laboratory facilities, and guiding Uchh Madhyamik Vidyalaya Gangauli, Simri, Buxar to outstanding Bihar Board academic performance.',
    occasion: 'District Education Quality Felicitation 2026',
    issueDate: '05 Sep 2026',
    session: '2026-27',
    themeStyle: 'bihar-heritage',
    signatoryLeftLabel: 'Vidyalaya Shiksha Samiti',
    signatoryRightLabel: 'District Education Officer (DEO), Buxar',
  },
  {
    id: 'cert-teacher-sample',
    certificateNo: 'UMVG/CERT/2026/003',
    recipientRole: 'Teacher',
    recipientName: 'Sri Rajeshwar Prasad',
    recipientNameHi: 'श्री राजेश्वर प्रसाद',
    designationOrClass: 'BPSC TRE Senior Teacher · Mathematics & Science',
    awardTitle: 'Certificate of Honour · Best Teacher Appreciation',
    awardTitleHi: 'आदर्श शिक्षक सम्मान एवं प्रशंसा प्रमाण-पत्र',
    citation:
      'In sincere gratitude for innovative STEM teaching methods, dedicated Mission Daksh remedial classes, and guiding Matriculation students toward top distinction grades.',
    occasion: 'Shikshak Samman Samaroh 2026',
    issueDate: '05 Sep 2026',
    session: '2026-27',
    themeStyle: 'royal-gold',
    signatoryLeftLabel: 'Academic Coordinator',
    signatoryRightLabel: 'Pradhanaadhyapak (Principal)',
  },
  {
    id: 'cert-clerk-sample',
    certificateNo: 'UMVG/CERT/2026/004',
    recipientRole: 'Clerk',
    recipientName: 'Sri Manoj Kumar Mishra',
    recipientNameHi: 'श्री मनोज कुमार मिश्र',
    designationOrClass: 'Office Clerk (कार्यालय लिपिक) · Administration Cell',
    awardTitle: 'Certificate of Appreciation · Administrative Excellence',
    awardTitleHi: 'उत्कृष्ट कार्यालय एवं प्रशासनिक सेवा प्रशंसा-पत्र',
    citation:
      'For remarkable accuracy in maintaining Bihar Govt admission records, timely Medhasoft & e-Shikshakosh portal compliance, and devoted administrative support to students and faculty.',
    occasion: 'Vidyalaya Foundation Day Honour 2026',
    issueDate: '26 Jan 2026',
    session: '2026-27',
    themeStyle: 'emerald-crest',
    signatoryLeftLabel: 'Nodal Officer (Admin)',
    signatoryRightLabel: 'Pradhanaadhyapak (Principal)',
  },
];
