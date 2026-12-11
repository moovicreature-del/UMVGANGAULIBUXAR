import { LeadershipProfile } from '../types';
import ministerImg from '../assets/images/leadership_education_minister_1796962812348.jpg';
import deoImg from '../assets/images/leadership_deo_buxar_1796962810064.jpg';
import principalImg from '../assets/images/staff_principal_portrait_1796961208532.jpg';

export const DEFAULT_LEADERSHIP: LeadershipProfile[] = [
  {
    id: 'leader-minister',
    seniorityRank: 1,
    authorityLevel: 'Education Minister of Bihar',
    name: 'Shri Sunil Kumar',
    nameHi: 'श्री सुनील कुमार',
    designation: "Hon'ble Education Minister of Bihar",
    designationHi: 'माननीय शिक्षा मंत्री, बिहार सरकार',
    photoDataUrl: ministerImg,
  },
  {
    id: 'leader-deo',
    seniorityRank: 2,
    authorityLevel: 'District Education Officer (DEO)',
    name: 'District Education Officer, Buxar',
    nameHi: 'जिला शिक्षा पदाधिकारी, बक्सर',
    designation: 'District Education Officer (DEO), Buxar',
    designationHi: 'जिला शिक्षा पदाधिकारी (DEO), बक्सर',
    photoDataUrl: deoImg,
  },
  {
    id: 'leader-principal',
    seniorityRank: 3,
    authorityLevel: 'Principal',
    name: 'Smt. Sunita Kumari',
    nameHi: 'श्रीमती सुनीता कुमारी',
    designation: 'Pradhanaadhyapak (Principal), UMV Gangauli',
    designationHi: 'प्रधानाध्यापक, उच्च माध्यमिक विद्यालय गंगौली',
    photoDataUrl: principalImg,
  },
];
