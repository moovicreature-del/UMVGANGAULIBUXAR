import React from 'react';
import { StaffMember } from '../types';

export const STANDARD_BLOOD_GROUPS = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'] as const;

export const STANDARD_CADRE_OPTIONS = [
  'BPSC TRE',
  'BPSC TRE 1',
  'BPSC TRE 2',
  'BPSC TRE 3',
  'Niyojit',
  'Principal',
  'Guest',
  'Non-Teaching',
] as const;

interface BloodGroupFieldProps {
  value: string;
  onChange: (next: string) => void;
  className?: string;
  selectAriaLabel?: string;
  inputPlaceholder?: string;
}

export const BloodGroupField: React.FC<BloodGroupFieldProps> = ({
  value,
  onChange,
  className = 'w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg bg-white',
  selectAriaLabel = 'Blood Group',
  inputPlaceholder = 'Enter Blood Group (e.g. B+, AB-)',
}) => {
  const isStandardOrBlank =
    value === '' || (STANDARD_BLOOD_GROUPS as readonly string[]).includes(value);
  const [manualMode, setManualMode] = React.useState(!isStandardOrBlank);

  React.useEffect(() => {
    if (value && !(STANDARD_BLOOD_GROUPS as readonly string[]).includes(value)) {
      setManualMode(true);
    }
  }, [value]);

  if (manualMode) {
    return (
      <div className="flex items-center gap-1.5">
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={inputPlaceholder}
          aria-label={selectAriaLabel}
          maxLength={10}
          className={`${className} flex-1 min-w-0`}
        />
        <button
          type="button"
          onClick={() => {
            setManualMode(false);
            if (!(STANDARD_BLOOD_GROUPS as readonly string[]).includes(value)) {
              onChange('');
            }
          }}
          className="px-2 py-2 text-[11px] font-semibold text-[#1E3A8A] bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg hover:bg-[#DBEAFE] shrink-0 whitespace-nowrap"
        >
          List
        </button>
      </div>
    );
  }

  return (
    <select
      aria-label={selectAriaLabel}
      value={value}
      onChange={(e) => {
        const next = e.target.value;
        if (next === '__MANUAL__') {
          setManualMode(true);
          return;
        }
        onChange(next);
      }}
      className={className}
    >
      <option value="">-- Select Blood Group --</option>
      {STANDARD_BLOOD_GROUPS.map((bg) => (
        <option key={bg} value={bg}>
          {bg}
        </option>
      ))}
      <option value="__MANUAL__">Manual / Other (स्वयं लिखें)</option>
    </select>
  );
};

interface CadreTypeFieldProps {
  value: StaffMember['teacherType'];
  onChange: (next: StaffMember['teacherType']) => void;
  className?: string;
  selectClassName?: string;
  inputAriaLabel?: string;
  selectAriaLabel?: string;
}

export const CadreTypeField: React.FC<CadreTypeFieldProps> = ({
  value,
  onChange,
  className = 'w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg bg-white',
  selectClassName = 'px-2.5 py-2 text-xs border border-[#D6CEBE] rounded-lg bg-[#FBF9F5] shrink-0',
  inputAriaLabel = 'Cadre Type',
  selectAriaLabel = 'Select Cadre Preset',
}) => {
  const isPreset = (STANDARD_CADRE_OPTIONS as readonly string[]).includes(value);

  return (
    <div className="flex items-center gap-1.5">
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value as StaffMember['teacherType'])}
        placeholder="e.g. BPSC TRE 1, BPSC TRE 2, Niyojit"
        aria-label={inputAriaLabel}
        maxLength={60}
        className={`${className} flex-1 min-w-0`}
      />
      <select
        aria-label={selectAriaLabel}
        value={isPreset ? value : '__MANUAL__'}
        onChange={(e) => {
          const next = e.target.value;
          if (next !== '__MANUAL__') {
            onChange(next as StaffMember['teacherType']);
          }
        }}
        className={selectClassName}
      >
        {STANDARD_CADRE_OPTIONS.map((cadre) => (
          <option key={cadre} value={cadre}>
            {cadre === 'Non-Teaching' ? 'Non-Teaching / Clerk' : cadre}
          </option>
        ))}
        <option value="__MANUAL__">Manual</option>
      </select>
    </div>
  );
};
