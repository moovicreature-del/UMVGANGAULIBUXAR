import { OccasionPhoto } from '../types';
import { SCHOOL_IMAGES } from './vidyalayaData2';

export const DEFAULT_OCCASIONS: OccasionPhoto[] = [
  {
    id: 'occ-1',
    title: 'Independence Day & Flag Hoisting Ceremony',
    titleHi: 'स्वतंत्रता दिवस एवं ध्वजारोहण समारोह',
    category: 'National Day',
    eventDate: '2026-08-15',
    caption:
      'Flag hoisting, Prabhat Pheri, and cultural program at Uchch Madhyamik Vidyalaya Gangauli, Simri, Buxar campus.',
    photoDataUrl: SCHOOL_IMAGES.campusHero,
  },
  {
    id: 'occ-2',
    title: 'Bihar Diwas & Merit Prize Distribution',
    titleHi: 'बिहार दिवस एवं मेधा सम्मान समारोह',
    category: 'Academic Award',
    eventDate: '2026-03-22',
    caption:
      'Top performing students of Class 10 & Class 12 felicitated by Principal and faculty members.',
    photoDataUrl: SCHOOL_IMAGES.classroom,
  },
  {
    id: 'occ-3',
    title: 'Annual Science Exhibition & Teachers Day',
    titleHi: 'वार्षिक विज्ञान प्रदर्शनी एवं शिक्षक दिवस',
    category: 'Sports & Science',
    eventDate: '2026-09-05',
    caption:
      'Students presenting science models and celebrating Guru-Shishya tradition in the school courtyard.',
    photoDataUrl: SCHOOL_IMAGES.campusHero,
  },
];
