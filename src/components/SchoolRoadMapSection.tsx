import React, { useEffect, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
} from '@vis.gl/react-google-maps';
import {
  Building2,
  Clock,
  ExternalLink,
  GraduationCap,
  Info,
  Landmark,
  Layers,
  Map as MapIcon,
  MapPin,
  Navigation,
  Phone,
  Send,
  Sparkles,
  Star,
  TrainFront,
} from 'lucide-react';
import { SchoolSettings } from '../types';
import { useLanguage } from '../contexts/LanguageContext';

type RoadMapTab = 'interactive' | 'google-map' | 'details';

interface RoutePin {
  id: 'gangauli' | 'simri' | 'dumraon' | 'buxar';
  nameEn: string;
  nameHi: string;
  shortEn: string;
  shortHi: string;
  badgeText: string;
  distanceEn: string;
  distanceHi: string;
  routeHintEn: string;
  routeHintHi: string;
  lat: number;
  lng: number;
  xPercent: number;
  yPercent: number;
  pinBgClass: string;
  dotColor: string;
  pinBgHex: string;
  pinBorderHex: string;
  isSchoolHq?: boolean;
}

const ROUTE_PINS: RoutePin[] = [
  {
    id: 'gangauli',
    nameEn: 'Uchch Madhyamik Vidyalaya Gangauli (School Campus)',
    nameHi: 'उच्च माध्यमिक विद्यालय गंगौली (मुख्य परिसर)',
    shortEn: 'Gangauli (HQ)',
    shortHi: 'गंगौली (विद्यालय)',
    badgeText: 'HQ',
    distanceEn: 'School Campus · 0 km',
    distanceHi: 'मुख्य विद्यालय परिसर · 0 किमी',
    routeHintEn: 'Gangauli Panchayat, Simri Block · Near Ganga Basin',
    routeHintHi: 'गंगौली पंचायत, प्रखंड सिमरी · गंगा दियारा संपर्क मार्ग',
    lat: 25.6766,
    lng: 84.1907,
    xPercent: 74,
    yPercent: 45,
    pinBgClass: 'from-[#F97316] to-[#EA580C]',
    dotColor: '#FBBF24',
    pinBgHex: '#EA580C',
    pinBorderHex: '#9A3412',
    isSchoolHq: true,
  },
  {
    id: 'simri',
    nameEn: 'Simri Block Headquarters (Prakhand Karyalaya)',
    nameHi: 'सिमरी प्रखंड मुख्यालय',
    shortEn: 'Simri Block',
    shortHi: 'सिमरी प्रखंड',
    badgeText: '10 km',
    distanceEn: '~10 km from School (15–20 min via Simri–Gangauli Rd)',
    distanceHi: 'विद्यालय से ~10 किमी (सिमरी–गंगौली रोड से 15–20 मिनट)',
    routeHintEn: 'Block Education Office & Primary Link Route to Gangauli',
    routeHintHi: 'प्रखंड कार्यालय से सीधे गंगौली संपर्क मार्ग द्वारा जुड़ाव',
    lat: 25.6405,
    lng: 84.1195,
    xPercent: 52,
    yPercent: 31,
    pinBgClass: 'from-[#F43F5E] to-[#E11D48]',
    dotColor: '#34D399',
    pinBgHex: '#E11D48',
    pinBorderHex: '#9F1239',
  },
  {
    id: 'buxar',
    nameEn: 'Buxar District HQ & Railway Station (BXR)',
    nameHi: 'बक्सर जिला मुख्यालय व रेलवे स्टेशन (BXR)',
    shortEn: 'Buxar HQ',
    shortHi: 'बक्सर सदर',
    badgeText: '23 km',
    distanceEn: '~23 km from School (via NH-922 & Simri Road)',
    distanceHi: 'विद्यालय से ~23 किमी (NH-922 व सिमरी रोड द्वारा)',
    routeHintEn: 'District Collectorate, DEO Office & Mainline Rail Junction',
    routeHintHi: 'जिला समाहरणालय, डीईओ कार्यालय व बक्सर मुख्य रेलवे जंक्शन',
    lat: 25.5612,
    lng: 83.981,
    xPercent: 25,
    yPercent: 51,
    pinBgClass: 'from-[#38BDF8] to-[#2563EB]',
    dotColor: '#60A5FA',
    pinBgHex: '#2563EB',
    pinBorderHex: '#1E40AF',
  },
  {
    id: 'dumraon',
    nameEn: 'Dumraon Town & Railway Station (DURE)',
    nameHi: 'डुमराँव नगर व रेलवे स्टेशन (DURE)',
    shortEn: 'Dumraon',
    shortHi: 'डुमराँव',
    badgeText: '15 km',
    distanceEn: '~15 km from School (via NH-922 & Simri–Dumraon Rd)',
    distanceHi: 'विद्यालय से ~15 किमी (NH-922 व सिमरी–डुमराँव रोड से)',
    routeHintEn: 'Nearest Subdivision Market & Rail Connectivity on NH-922',
    routeHintHi: 'निकटतम अनुमंडल बाजार व NH-922 से प्रमुख रेल संपर्क',
    lat: 25.5527,
    lng: 84.1515,
    xPercent: 40,
    yPercent: 78,
    pinBgClass: 'from-[#FBBF24] to-[#D97706]',
    dotColor: '#FBBF24',
    pinBgHex: '#D97706',
    pinBorderHex: '#92400E',
  },
];

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
const SCHOOL_HQ = ROUTE_PINS[0];

const MapCameraSync: React.FC<{ activePin: RoutePin }> = ({ activePin }) => {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    map.panTo({ lat: activePin.lat, lng: activePin.lng });
    map.setZoom(activePin.id === 'gangauli' ? 13 : 12);
  }, [map, activePin.id, activePin.lat, activePin.lng]);

  return null;
};

interface PinMarkerWithInfoProps {
  pin: RoutePin;
  isSelected: boolean;
  isHi: boolean;
  onSelect: () => void;
}

const PinMarkerWithInfo: React.FC<PinMarkerWithInfoProps> = ({
  pin,
  isSelected,
  isHi,
  onSelect,
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [infoOpen, setInfoOpen] = useState(pin.id === 'gangauli');

  useEffect(() => {
    if (isSelected) {
      setInfoOpen(true);
    }
  }, [isSelected]);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: pin.lat, lng: pin.lng }}
        title={isHi ? pin.nameHi : pin.nameEn}
        onClick={() => {
          onSelect();
          setInfoOpen(true);
        }}
      >
        <Pin
          background={pin.pinBgHex}
          borderColor={pin.pinBorderHex}
          glyphColor="#FFFFFF"
          scale={isSelected ? 1.25 : 1.0}
        />
      </AdvancedMarker>
      {infoOpen && marker && (
        <InfoWindow
          anchor={marker}
          maxWidth={260}
          onCloseClick={() => setInfoOpen(false)}
        >
          <div className="p-1 space-y-1 text-[#1C1917]">
            <p className="text-xs font-bold leading-snug">
              {isHi ? pin.nameHi : pin.nameEn}
            </p>
            <p className="text-[11px] text-[#9A3412] font-semibold">
              {isHi ? pin.distanceHi : pin.distanceEn}
            </p>
            <p className="text-[11px] text-[#57534E]">
              {isHi ? pin.routeHintHi : pin.routeHintEn}
            </p>
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${pin.lat},${pin.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1E3A8A] underline pt-0.5"
            >
              <span>{isHi ? 'दिशा-निर्देश देखें →' : 'Get Directions →'}</span>
            </a>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

interface SchoolRoadMapSectionProps {
  settings: SchoolSettings;
}

export const SchoolRoadMapSection: React.FC<SchoolRoadMapSectionProps> = ({ settings }) => {
  const { isHi, t } = useLanguage();
  const [activeTab, setActiveTab] = useState<RoadMapTab>('interactive');
  const [selectedPinId, setSelectedPinId] = useState<RoutePin['id']>('gangauli');

  const activePin = ROUTE_PINS.find((p) => p.id === selectedPinId) || SCHOOL_HQ;

  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${activePin.lat},${activePin.lng}`;
  const openMapUrl = `https://www.google.com/maps/search/?api=1&query=${activePin.lat},${activePin.lng}`;

  const renderPinIcon = (id: RoutePin['id']) => {
    if (id === 'gangauli') return <GraduationCap className="w-5 h-5 text-white" />;
    if (id === 'simri') return <Landmark className="w-4 h-4 text-white" />;
    if (id === 'dumraon') return <TrainFront className="w-4 h-4 text-white" />;
    return <Building2 className="w-4 h-4 text-white" />;
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-5">
      <div className="space-y-1">
        <p className="text-xs uppercase tracking-widest text-[#9A3412] font-semibold">
          {t('Campus Route & Location Guide · विद्यालय मार्ग मानचित्र', 'विद्यालय मार्ग व स्थान मानचित्र')}
        </p>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1917]">
          {t(
            'Uchch Madhyamik Vidyalaya Gangauli — Road Map & Directions',
            'उच्च माध्यमिक विद्यालय गंगौली, सिमरी, बक्सर — रोड मैप'
          )}
        </h2>
      </div>

      {/* Main Dark Navy Interactive Card + Light Footer Strip (Matching Reference Design) */}
      <div className="rounded-3xl overflow-hidden border border-[#1E3A8A]/35 shadow-xl bg-white">
        <div className="bg-gradient-to-b from-[#0A162B] via-[#0E1E3A] to-[#081326] text-white p-4 sm:p-6 space-y-4">
          {/* Top Header Row */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-[#EA580C]/20 border border-[#F97316]/50 flex items-center justify-center shrink-0">
                <MapPin className="w-5 h-5 text-[#F97316]" />
              </div>
              <div className="min-w-0">
                <h3 className="font-display text-base sm:text-xl font-bold text-white leading-snug">
                  {t(
                    'Uchch Madhyamik Vidyalaya Gangauli, Simri, Buxar',
                    'उच्च माध्यमिक विद्यालय गंगौली, सिमरी, बक्सर'
                  )}
                </h3>
                <p className="text-xs sm:text-sm font-mono-tabular text-[#FBBF24] mt-0.5">
                  GPS: {activePin.lat.toFixed(4)}° N, {activePin.lng.toFixed(4)}° E
                </p>
              </div>
            </div>

            {/* 3-Tab Switcher Pill Strip */}
            <div className="bg-[#122343] border border-white/10 rounded-xl p-1 inline-flex flex-wrap items-center gap-1 self-start lg:self-auto">
              <button
                type="button"
                onClick={() => setActiveTab('interactive')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeTab === 'interactive'
                    ? 'bg-[#EA580C] text-white shadow-sm'
                    : 'text-[#CBD5E1] hover:text-white hover:bg-white/5'
                }`}
              >
                <MapIcon className="w-3.5 h-3.5" />
                <span>{t('Interactive Pin Map', 'इंटरैक्टिव पिन मैप')}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('google-map')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeTab === 'google-map'
                    ? 'bg-[#EA580C] text-white shadow-sm'
                    : 'text-[#CBD5E1] hover:text-white hover:bg-white/5'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>{t('Live Google Map', 'लाइव गूगल मैप')}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('details')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeTab === 'details'
                    ? 'bg-[#EA580C] text-white shadow-sm'
                    : 'text-[#CBD5E1] hover:text-white hover:bg-white/5'
                }`}
              >
                <Info className="w-3.5 h-3.5" />
                <span>{t('School Details', 'विद्यालय विवरण')}</span>
              </button>
            </div>
          </div>

          {/* TAB 1: INTERACTIVE PIN ROAD MAP */}
          {activeTab === 'interactive' && (
            <div className="space-y-4">
              {/* Instruction Bar */}
              <div className="rounded-xl border border-white/10 bg-[#10203D]/90 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#E2E8F0]">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#FBBF24] shrink-0" />
                  <span>
                    {t(
                      'Hover or click any pin for distance, route info & Google Maps directions',
                      'पिन पर होवर या क्लिक करें (Hover/Click Pin for Details & Directions)'
                    )}
                  </span>
                </div>
                <span className="font-mono-tabular text-[11px] text-[#93C5FD]">
                  {isHi ? activePin.distanceHi : activePin.distanceEn}
                </span>
              </div>

              {/* Interactive SVG Road Map Canvas */}
              <div className="relative h-[400px] sm:h-[440px] w-full rounded-2xl overflow-hidden border border-white/10 bg-[#081427]">
                <svg
                  viewBox="0 0 800 440"
                  preserveAspectRatio="none"
                  className="absolute inset-0 w-full h-full pointer-events-none"
                  aria-hidden="true"
                >
                  <defs>
                    <pattern id="umvgRoadGrid" width="40" height="40" patternUnits="userSpaceOnUse">
                      <path
                        d="M 40 0 L 0 0 0 40"
                        fill="none"
                        stroke="rgba(148,163,184,0.06)"
                        strokeWidth="1"
                      />
                    </pattern>
                    <linearGradient id="gangaWaterGlow" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#0284C7" stopOpacity="0.85" />
                      <stop offset="50%" stopColor="#0EA5E9" stopOpacity="0.95" />
                      <stop offset="100%" stopColor="#0284C7" stopOpacity="0.85" />
                    </linearGradient>
                  </defs>

                  <rect width="800" height="440" fill="url(#umvgRoadGrid)" />

                  {/* Northern Ganga River Basin */}
                  <path
                    d="M -20 96 C 140 52, 265 135, 430 88 C 560 50, 675 95, 820 68"
                    fill="none"
                    stroke="rgba(56,189,248,0.18)"
                    strokeWidth="34"
                    strokeLinecap="round"
                  />
                  <path
                    d="M -20 96 C 140 52, 265 135, 430 88 C 560 50, 675 95, 820 68"
                    fill="none"
                    stroke="url(#gangaWaterGlow)"
                    strokeWidth="22"
                    strokeLinecap="round"
                  />
                  <path
                    d="M -20 96 C 140 52, 265 135, 430 88 C 560 50, 675 95, 820 68"
                    fill="none"
                    stroke="#E0F2FE"
                    strokeWidth="2"
                    strokeDasharray="10 10"
                    opacity="0.7"
                  />

                  {/* Subtle Background Regional Roads */}
                  <path
                    d="M 0 190 Q 380 165 800 185"
                    fill="none"
                    stroke="rgba(148,163,184,0.18)"
                    strokeWidth="2"
                    strokeDasharray="5 6"
                  />

                  {/* Ganga Bridge / Janeshwar Mishra Setu Marker Line */}
                  <line
                    x1="155"
                    y1="42"
                    x2="178"
                    y2="132"
                    stroke="rgba(226,232,240,0.45)"
                    strokeWidth="3"
                    strokeDasharray="4 3"
                  />

                  {/* Simri–Gangauli Link Road (Simri Block -> Gangauli Vidyalaya) */}
                  <path
                    d="M 416 136 Q 505 150 592 198"
                    fill="none"
                    stroke="#38BDF8"
                    strokeWidth="4"
                    strokeLinecap="round"
                    opacity="0.85"
                  />
                  <path
                    d="M 416 136 Q 505 150 592 198"
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                    strokeDasharray="6 6"
                    opacity="0.7"
                  />

                  {/* Buxar -> Simri Road */}
                  <path
                    d="M 200 224 Q 315 170 416 136"
                    fill="none"
                    stroke="#64748B"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />

                  {/* Simri -> Dumraon Road */}
                  <path
                    d="M 416 136 Q 380 235 320 343"
                    fill="none"
                    stroke="#64748B"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />

                  {/* NH-922 Highway (Buxar -> Dumraon -> Ara/Patna Corridor) */}
                  <path
                    d="M -10 238 C 120 222, 165 224, 200 224 C 265 275, 290 328, 320 343 C 445 340, 585 288, 815 276"
                    fill="none"
                    stroke="rgba(245,158,11,0.22)"
                    strokeWidth="12"
                    strokeLinecap="round"
                  />
                  <path
                    d="M -10 238 C 120 222, 165 224, 200 224 C 265 275, 290 328, 320 343 C 445 340, 585 288, 815 276"
                    fill="none"
                    stroke="#F59E0B"
                    strokeWidth="4"
                    strokeDasharray="10 8"
                    strokeLinecap="round"
                  />

                  {/* Direct Connector: Dumraon / NH-922 East -> Gangauli Campus */}
                  <path
                    d="M 555 304 Q 585 245 592 198"
                    fill="none"
                    stroke="#F97316"
                    strokeWidth="3"
                    strokeDasharray="6 5"
                    opacity="0.75"
                  />

                  {/* Road & River Labels */}
                  <text
                    x="130"
                    y="120"
                    fill="#94A3B8"
                    fontSize="11"
                    transform="rotate(-14 130 120)"
                  >
                    गंगा सेतु (Ganga Bridge)
                  </text>
                  <text
                    x="475"
                    y="108"
                    fill="#7DD3FC"
                    fontSize="13"
                    fontWeight="600"
                  >
                    ~ पवित्र गंगा नदी (Holy Ganga River)
                  </text>
                  <text
                    x="462"
                    y="148"
                    fill="#BAE6FD"
                    fontSize="11"
                    fontWeight="600"
                  >
                    सिमरी–गंगौली संपर्क मार्ग
                  </text>
                  <text
                    x="430"
                    y="328"
                    fill="#FCD34D"
                    fontSize="12"
                    fontWeight="600"
                  >
                    NH-922 बक्सर–आरा–पटना राजमार्ग (NH-922 Highway)
                  </text>
                </svg>

                {/* Interactive Route Pins */}
                {ROUTE_PINS.map((pin) => {
                  const selected = pin.id === selectedPinId;
                  return (
                    <button
                      key={pin.id}
                      type="button"
                      onMouseEnter={() => setSelectedPinId(pin.id)}
                      onFocus={() => setSelectedPinId(pin.id)}
                      onClick={() => setSelectedPinId(pin.id)}
                      style={{
                        left: `${pin.xPercent}%`,
                        top: `${pin.yPercent}%`,
                      }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1.5 group focus:outline-none z-10"
                    >
                      <div className="relative">
                        {selected && (
                          <span
                            className="absolute -inset-2 rounded-full bg-white/20 animate-ping pointer-events-none"
                            aria-hidden="true"
                          />
                        )}
                        <div
                          className={`relative rounded-full bg-gradient-to-br ${pin.pinBgClass} flex items-center justify-center border-2 shadow-lg transition-transform ${
                            pin.isSchoolHq ? 'w-14 h-14' : 'w-11 h-11'
                          } ${
                            selected
                              ? 'scale-110 border-white ring-4 ring-white/25'
                              : 'border-white/80 group-hover:scale-105'
                          }`}
                        >
                          {renderPinIcon(pin.id)}
                          {pin.isSchoolHq && (
                            <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-[#FBBF24] text-[#1C1917] flex items-center justify-center border border-[#0A162B] shadow">
                              <Star className="w-3 h-3 fill-current" />
                            </span>
                          )}
                        </div>
                      </div>

                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap border shadow-md transition-colors ${
                          selected
                            ? 'bg-[#0B1528] text-white border-[#F97316]'
                            : 'bg-[#0B1528]/90 text-[#E2E8F0] border-white/15 group-hover:border-white/40'
                        }`}
                      >
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: pin.dotColor }}
                        />
                        <span>{isHi ? pin.shortHi : pin.shortEn}</span>
                      </span>
                    </button>
                  );
                })}

                {/* Active Pin Mini Floating Details Pill (Bottom-Left above bar, never blocks center map) */}
                <div className="hidden sm:flex absolute bottom-3 left-3 max-w-sm bg-[#091326]/92 backdrop-blur-xs border border-white/15 rounded-xl px-3.5 py-2.5 items-center justify-between gap-3 z-20">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">
                      {isHi ? activePin.nameHi : activePin.nameEn}
                    </p>
                    <p className="text-[11px] text-[#CBD5E1] truncate">
                      {isHi ? activePin.routeHintHi : activePin.routeHintEn}
                    </p>
                  </div>
                  <a
                    href={directionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-[11px] font-semibold"
                  >
                    <Navigation className="w-3 h-3" />
                    <span>{t('Route', 'रास्ता')}</span>
                  </a>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: LIVE GOOGLE MAP */}
          {activeTab === 'google-map' && (
            <div className="space-y-3">
              <div className="rounded-2xl overflow-hidden border border-white/15 bg-[#081427]">
                {GOOGLE_MAPS_API_KEY ? (
                  <div className="w-full h-[380px] sm:h-[430px]">
                    <APIProvider
                      apiKey={GOOGLE_MAPS_API_KEY}
                      libraries={['marker']}
                      language={isHi ? 'hi' : 'en'}
                      region="IN"
                    >
                      <GoogleMap
                        mapId="DEMO_MAP_ID"
                        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                        defaultCenter={{ lat: SCHOOL_HQ.lat, lng: SCHOOL_HQ.lng }}
                        defaultZoom={13}
                        gestureHandling="greedy"
                        className="w-full h-full"
                      >
                        <MapCameraSync activePin={activePin} />
                        {ROUTE_PINS.map((pin) => (
                          <PinMarkerWithInfo
                            key={pin.id}
                            pin={pin}
                            isSelected={pin.id === selectedPinId}
                            isHi={isHi}
                            onSelect={() => setSelectedPinId(pin.id)}
                          />
                        ))}
                      </GoogleMap>
                    </APIProvider>
                  </div>
                ) : (
                  <div className="h-[360px] flex flex-col items-center justify-center text-center p-6 space-y-3">
                    <MapPin className="w-8 h-8 text-[#F97316]" />
                    <p className="text-sm font-semibold text-white">
                      {t(
                        'Live Google Map requires a Google Maps API key.',
                        'लाइव गूगल मैप के लिए Google Maps API कुंजी आवश्यक है।'
                      )}
                    </p>
                    <a
                      href={openMapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#EA580C] rounded-lg hover:bg-[#C2410C]"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>{t('Open in Google Maps', 'गूगल मैप में खोलें')}</span>
                    </a>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: SCHOOL DETAILS & ROUTE BREAKDOWN */}
          {activeTab === 'details' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 py-1">
              <div className="bg-[#11203D] border border-white/10 rounded-2xl p-5 space-y-3">
                <p className="text-xs uppercase tracking-wider text-[#FBBF24] font-bold">
                  {t('Campus Identity · विद्यालय पहचान', 'विद्यालय पहचान व समय')}
                </p>
                <h4 className="font-display text-lg font-bold text-white">
                  {isHi ? settings.schoolNameHi : settings.schoolNameEn}
                </h4>
                <dl className="space-y-2 text-xs text-[#E2E8F0]">
                  <div className="flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-[#F97316] shrink-0 mt-0.5" />
                    <span>
                      {t(
                        'Village Gangauli, Post Gangauli, Block Simri, District Buxar, Bihar - 802135',
                        'ग्राम गंगौली, पोस्ट गंगौली, प्रखंड सिमरी, जिला बक्सर, बिहार - 802135'
                      )}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 font-mono-tabular">
                    <Clock className="w-4 h-4 text-[#38BDF8] shrink-0" />
                    <span>
                      {t('School Timing: 09:30 AM to 04:00 PM', 'विद्यालय समय: 09:30 AM से 04:00 PM')}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 font-mono-tabular">
                    <Phone className="w-4 h-4 text-[#34D399] shrink-0" />
                    <span>{settings.phone}</span>
                  </div>
                  <div className="pt-2 border-t border-white/10 flex flex-wrap gap-4 font-mono-tabular text-[11px] text-[#93C5FD]">
                    <span>UDISE: {settings.udiseCode}</span>
                    <span>BSEB Code: {settings.bsebCode}</span>
                  </div>
                </dl>
              </div>

              <div className="bg-[#11203D] border border-white/10 rounded-2xl p-5 space-y-3">
                <p className="text-xs uppercase tracking-wider text-[#FBBF24] font-bold">
                  {t('Road & Rail Connectivity · प्रमुख मार्ग दूरी', 'सड़क एवं रेल संपर्क दूरी')}
                </p>
                <div className="space-y-2.5">
                  {ROUTE_PINS.map((pin) => (
                    <button
                      key={pin.id}
                      type="button"
                      onClick={() => {
                        setSelectedPinId(pin.id);
                        setActiveTab('interactive');
                      }}
                      className="w-full text-left p-2.5 rounded-xl bg-[#0A162B]/80 border border-white/10 hover:border-[#F97316] flex items-center justify-between gap-2 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white truncate">
                          {isHi ? pin.shortHi : pin.shortEn}
                        </p>
                        <p className="text-[11px] text-[#CBD5E1] truncate">
                          {isHi ? pin.distanceHi : pin.distanceEn}
                        </p>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-white/10 text-[11px] font-mono-tabular text-[#FBBF24] shrink-0">
                        {pin.badgeText}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Bottom Quick-Pin Selector Bar inside Dark Card */}
          <div className="rounded-xl bg-[#10203D] border border-white/10 px-3 py-2 flex items-center gap-2 overflow-x-auto">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#94A3B8] whitespace-nowrap shrink-0 pr-1">
              <MapPin className="w-3.5 h-3.5 text-[#F97316]" />
              <span>{t('Route Pins:', 'मुख्य पिन:')}</span>
            </span>
            {ROUTE_PINS.map((pin) => {
              const active = pin.id === selectedPinId;
              return (
                <button
                  key={pin.id}
                  type="button"
                  onClick={() => setSelectedPinId(pin.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-[#EA580C] text-white shadow-sm'
                      : 'bg-[#091428] text-[#CBD5E1] border border-white/10 hover:border-white/30 hover:text-white'
                  }`}
                >
                  {pin.isSchoolHq && <Star className="w-3 h-3 fill-current text-[#FDE68A]" />}
                  <span>
                    {isHi ? pin.shortHi : pin.shortEn} ({pin.badgeText})
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom Light Strip: Address & Google Maps Directions CTA */}
        <div className="bg-white px-5 py-4 border-t border-[#E5E0D8] flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-[#1C1917]">
              {t(
                'Village Gangauli, Post Gangauli, Block Simri, District Buxar, Bihar - 802135',
                'ग्राम गंगौली, पोस्ट गंगौली, प्रखंड सिमरी, जिला बक्सर, बिहार - 802135'
              )}
            </p>
            <p className="text-xs text-[#57534E]">
              {isHi
                ? `चयनित पिन: ${activePin.nameHi} · ${activePin.distanceHi}`
                : `Selected Pin: ${activePin.nameEn} · ${activePin.distanceEn}`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <a
              href={directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-xl transition-colors shadow-xs"
            >
              <Send className="w-4 h-4" />
              <span>{t('Directions', 'दिशा-निर्देश (Directions)')}</span>
            </a>
            <a
              href={openMapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] rounded-xl transition-colors shadow-xs"
            >
              <ExternalLink className="w-4 h-4" />
              <span>{t('Open Google Map', 'गूगल मैप खोलें')}</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
};
