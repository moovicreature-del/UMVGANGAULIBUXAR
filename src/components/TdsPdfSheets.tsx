import React from 'react';
import {
  TdsComputed,
  TdsFormData,
  formatIndianAmount,
  formatIndianRs,
  getCurrentFinancialYearInfo,
  hasAnyValue,
  parseNum,
} from '../types/tdsForm';

interface SheetProps {
  data: TdsFormData;
  computed: TdsComputed;
}

const SHEET_FONT: React.CSSProperties = {
  fontFamily:
    '"Noto Sans Devanagari", "Mangal", "Liberation Sans", "Times New Roman", Arial, sans-serif',
  color: '#000000',
  backgroundColor: '#FFFFFF',
};

const SERIF_TITLE_FONT: React.CSSProperties = {
  fontFamily: '"Liberation Serif", "Times New Roman", Georgia, serif',
};

function fmtRs(val: number, showNil: boolean): string {
  return formatIndianRs(val, showNil);
}

function fmtAmt(val: number, showNil: boolean): string {
  return formatIndianAmount(val, showNil);
}

function DottedFill({
  value,
  className = '',
  center = false,
}: {
  value?: string;
  className?: string;
  center?: boolean;
}) {
  return (
    <span
      className={`inline-block border-b border-dotted border-black leading-tight px-1 min-h-[15px] align-baseline ${
        center ? 'text-center' : 'text-left'
      } ${className}`}
    >
      {value || '\u00A0'}
    </span>
  );
}

/* ============================================================================
 * PAGE 1 — Portrait A4 (794 x 1123): Schedule of Income-Tax / आयकर की अनुसूची
 * ============================================================================ */
export const TdsPage1Schedule = React.forwardRef<HTMLDivElement, SheetProps>(
  ({ data, computed }, ref) => {
    const showNil = computed.hasAnyIncomeData;
    const p1 = computed.p1;
    const officeFull = [
      data.officeNameHi.trim(),
      data.officeBlock.trim() ? `अंचल: ${data.officeBlock.trim()}` : '',
      data.officeDistrict.trim() ? `जिला: ${data.officeDistrict.trim()}` : '',
    ]
      .filter(Boolean)
      .join(', ');

    const salaryRows: Array<{ no: string; label: string; amount: number }> = [
      {
        no: '1.',
        label: `वेतन :- (दिनांक ${data.payPeriodFrom || '...........'} से ${
          data.payPeriodTo || '...........'
        } तक)`,
        amount: p1.basicSalary,
      },
      { no: '2.', label: 'महँगाई भत्ता :-', amount: p1.da },
      { no: '3.', label: 'मकान किराया भत्ता :-', amount: p1.hra },
      { no: '4.', label: 'चिकित्सा भत्ता :-', amount: p1.medical },
      { no: '5.', label: 'परिवहन भत्ता :-', amount: p1.transport },
      { no: '6.', label: 'परिवहन भत्ता पर महँगाई भत्ता :-', amount: p1.transportDa },
      {
        no: '7.',
        label: 'विशेष वेतन/बोनस/मानदेय/नर्सिंग भत्ता :-',
        amount: p1.specialBonus,
      },
      { no: '8.', label: 'महँगाई भत्ता की बकाया राशि :-', amount: p1.daArrear },
      { no: '9.', label: 'बकाया वेतन एवं भत्ते की राशि :-', amount: p1.payArrear },
    ];

    const slabLabels: Array<{ no: string; text: string; range: string; rate: string }> = [
      {
        no: '(ii)',
        text: 'अगला Rs.',
        range: '(Rs. 4,00,001 से Rs. 8,00,000 तक)',
        rate: '5%',
      },
      {
        no: '(iii)',
        text: 'अगला Rs.',
        range: '(Rs. 8,00,001 से Rs. 12,00,000 तक)',
        rate: '10%',
      },
      {
        no: '(iv)',
        text: 'अगला Rs.',
        range: '(Rs. 12,00,001 से Rs. 16,00,000 तक)',
        rate: '15%',
      },
      {
        no: '(v)',
        text: 'अगला Rs.',
        range: '(Rs. 16,00,001 से Rs. 20,00,000 तक)',
        rate: '20%',
      },
      {
        no: '(vi)',
        text: 'अगला Rs.',
        range: '(Rs. 20,00,001 से Rs. 24,00,000 तक)',
        rate: '25%',
      },
      {
        no: '(vii)',
        text: 'शेष Rs.',
        range: '(Rs. 24,00,001 से अधिक राशि पर)',
        rate: '30%',
      },
    ];

    return (
      <div
        ref={ref}
        style={SHEET_FONT}
        className="w-[794px] min-h-[1123px] bg-white text-black px-9 py-6 box-border flex flex-col justify-between text-[12px] leading-[1.32]"
      >
        <div>
          {/* Header */}
          <div className="text-center mb-2.5">
            <div className="text-[13px] font-semibold tracking-wide">
              {data.regimeHeading || 'नई कर व्यवस्था के तहत'}
            </div>
            <div
              style={{
                ...SERIF_TITLE_FONT,
                letterSpacing: '0.04em',
                transform: 'scaleX(1.06)',
              }}
              className="text-[31px] font-extrabold leading-[1.08] tracking-wide mt-0.5"
            >
              Schedule of Income-Tax
            </div>
            <div className="text-[29px] font-extrabold leading-[1.12] mt-0.5">
              आयकर की अनुसूची
            </div>
            <div className="text-[12.5px] font-semibold mt-0.5">
              ( चार प्रतियों में भर कर दें )
            </div>
            <div className="text-[13px] font-bold mt-0.5">
              वित्तीय वर्ष {data.financialYear || getCurrentFinancialYearInfo().financialYear} ( कर
              निर्धारण वर्ष {data.assessmentYear || getCurrentFinancialYearInfo().assessmentYear} )
            </div>
          </div>

          {/* Personal Metadata Dotted Lines */}
          <div className="space-y-1.5 text-[12.5px] mb-2">
            <div className="flex items-baseline gap-1.5">
              <span className="font-bold whitespace-nowrap">करदाता का नाम</span>
              <DottedFill
                value={data.employeeNameHi || data.employeeNameEn}
                className="flex-1 font-semibold"
              />
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-bold whitespace-nowrap">पदनाम</span>
              <DottedFill
                value={data.designationHi || data.designationEn}
                className="flex-1 font-semibold"
              />
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-bold whitespace-nowrap">कार्यालय/विद्यालय का नाम</span>
              <DottedFill value={officeFull} className="flex-1 font-semibold" />
            </div>
            <div className="flex items-baseline gap-3">
              <div className="flex items-baseline gap-1.5 flex-1">
                <span className="font-bold whitespace-nowrap">
                  स्थायी लेखा संख्या (PAN)
                </span>
                <DottedFill
                  value={data.pan.toUpperCase()}
                  className="flex-1 font-semibold tracking-wider"
                />
              </div>
              <div className="flex items-baseline gap-1.5 w-[270px]">
                <span className="font-bold whitespace-nowrap">कोषागार का नाम</span>
                <DottedFill value={data.treasuryName} className="flex-1 font-semibold" />
              </div>
            </div>
          </div>

          {/* Main Schedule Body with Right Rs. Column */}
          <div className="border-t border-b border-black">
            {/* Section (क) Header */}
            <div className="grid grid-cols-[1fr_118px] border-b border-black">
              <div className="pr-2 py-1 font-bold text-[12.5px] flex items-baseline gap-1.5">
                <span>( क )</span>
                <span>वेतन स्रोत से आय का विवरण : 7वां वेतनमान में वेतन लेवल</span>
                <DottedFill value={data.payLevel} className="min-w-[60px]" center />
              </div>
              <div className="border-l border-black py-1 text-center font-bold text-[13px]">
                Rs.
              </div>
            </div>

            {/* Section (क) Rows 1–9 */}
            {salaryRows.map((r) => (
              <div key={r.no} className="grid grid-cols-[1fr_118px] leading-[1.42]">
                <div className="pr-2 py-[1.5px] flex items-baseline gap-1.5">
                  <span className="w-5 shrink-0 font-semibold">{r.no}</span>
                  <span className="whitespace-nowrap">{r.label}</span>
                  <span className="flex-1 border-b border-dotted border-black mx-1 translate-y-[-2px]" />
                </div>
                <div className="border-l border-black px-2 py-[1.5px] text-right font-semibold tabular-nums">
                  {fmtRs(r.amount, showNil && r.amount === 0 ? false : false)}
                </div>
              </div>
            ))}

            {/* Section (क) Row 10: Gross Total */}
            <div className="grid grid-cols-[1fr_118px] leading-[1.45] border-b border-black">
              <div className="pr-2 py-1 flex items-baseline gap-1.5 font-semibold">
                <span className="w-5 shrink-0">10.</span>
                <span className="whitespace-nowrap">वेतन स्रोत से प्राप्त कुल आय :-</span>
                <span className="flex-1 border-b border-dotted border-black mx-1 translate-y-[-2px]" />
              </div>
              <div className="border-l border-t border-black px-2 py-1 text-right font-bold tabular-nums">
                {fmtRs(p1.grossSalary, false)}
              </div>
            </div>

            {/* Section (ख) Header */}
            <div className="grid grid-cols-[1fr_118px] border-b border-black/40">
              <div className="pr-2 py-1 font-bold text-[12.5px] flex items-baseline gap-2">
                <span>( ख )</span>
                <span>आयकर की संगणना :</span>
              </div>
              <div className="border-l border-black py-1 text-center font-bold text-[13px]">
                Rs.
              </div>
            </div>

            {/* (ख) 1 */}
            <div className="grid grid-cols-[1fr_118px] leading-[1.38]">
              <div className="pr-2 py-[1.5px] flex items-baseline gap-1.5">
                <span className="w-5 shrink-0 font-semibold">1.</span>
                <span className="flex-1">वेतन स्रोत से प्राप्त कुल आय</span>
              </div>
              <div className="border-l border-black px-2 py-[1.5px] text-right font-semibold tabular-nums">
                {fmtRs(p1.grossSalary, false)}
              </div>
            </div>

            {/* (ख) 2 */}
            <div className="grid grid-cols-[1fr_118px] leading-[1.38]">
              <div className="pr-2 py-[1.5px] flex items-baseline gap-1.5">
                <span className="w-5 shrink-0 font-semibold">2.</span>
                <span className="flex-1">
                  घटायें-धारा 16(ia) के अन्तर्गत मानक कटौती की राशि Rs.{' '}
                  {p1.stdDeduction > 0 ? fmtAmt(p1.stdDeduction, false) : '75,000'}/-
                </span>
                <DottedFill
                  value={p1.professionalTax > 0 ? fmtRs(p1.professionalTax, false) : ''}
                  className="w-[72px] text-[11px] font-semibold tabular-nums"
                  center
                />
                <span className="font-bold ml-1">(–)</span>
              </div>
              <div className="border-l border-black border-b border-black px-2 py-[1.5px] text-right font-semibold tabular-nums">
                {fmtRs(p1.totalSec16Deduction, false)}
              </div>
            </div>

            {/* (ख) 3 */}
            <div className="grid grid-cols-[1fr_118px] leading-[1.38]">
              <div className="pr-2 py-[1.5px] flex items-baseline gap-1.5">
                <span className="w-5 shrink-0 font-semibold">3.</span>
                <span className="flex-1">सकल कुल आय</span>
              </div>
              <div className="border-l border-black px-2 py-[1.5px] text-right font-semibold tabular-nums">
                {fmtRs(p1.salaryAfterSec16, false)}
              </div>
            </div>

            {/* (ख) 4 */}
            <div className="grid grid-cols-[1fr_118px] leading-[1.36]">
              <div className="pr-2 py-[1px] flex items-baseline gap-1.5">
                <span className="w-5 shrink-0 font-semibold">4.</span>
                <span className="whitespace-nowrap">जोड़ें- अन्य स्रोतों से आय</span>
                <span className="flex-1 border-b border-dotted border-black mx-1 translate-y-[-2px]" />
                <span className="font-bold">(+)</span>
              </div>
              <div className="border-l border-black px-2 py-[1px] text-right tabular-nums">
                {fmtRs(p1.otherSourcesIncome, false)}
              </div>
            </div>

            {/* (ख) 5 */}
            <div className="grid grid-cols-[1fr_118px] leading-[1.36]">
              <div className="pr-2 py-[1px] flex items-baseline gap-1.5">
                <span className="w-5 shrink-0 font-semibold">5.</span>
                <span className="whitespace-nowrap">जोड़ें- गृह सम्पत्ति से आय</span>
                <span className="flex-1 border-b border-dotted border-black mx-1 translate-y-[-2px]" />
                <span className="font-bold">(+)</span>
              </div>
              <div className="border-l border-black px-2 py-[1px] text-right tabular-nums">
                {fmtRs(p1.housePropertyIncome, false)}
              </div>
            </div>

            {/* (ख) 6 */}
            <div className="grid grid-cols-[1fr_118px] leading-[1.36]">
              <div className="pr-2 py-[1px] flex items-baseline gap-1.5">
                <span className="w-5 shrink-0 font-semibold">6.</span>
                <span className="whitespace-nowrap">
                  जोड़ें- बैंक/डाकघर में बचत खातों पर ब्याज इत्यादि से प्राप्त राशि
                </span>
                <span className="flex-1 border-b border-dotted border-black mx-1 translate-y-[-2px]" />
                <span className="font-bold">(+)</span>
              </div>
              <div className="border-l border-black px-2 py-[1px] text-right tabular-nums">
                {fmtRs(p1.savingsInterest, false)}
              </div>
            </div>

            {/* (ख) 7 */}
            <div className="grid grid-cols-[1fr_118px] leading-[1.36]">
              <div className="pr-2 py-[1px] flex items-baseline gap-1.5">
                <span className="w-5 shrink-0 font-semibold">7.</span>
                <span className="whitespace-nowrap">
                  जोड़ें- बैंक/डाकघर में F.D./R.D. खातों पर ब्याज इत्यादि से प्राप्त राशि
                </span>
                <span className="flex-1 border-b border-dotted border-black mx-1 translate-y-[-2px]" />
                <span className="font-bold">(+)</span>
              </div>
              <div className="border-l border-black px-2 py-[1px] text-right tabular-nums">
                {fmtRs(p1.fdRdInterest, false)}
              </div>
            </div>

            {/* (ख) 8 */}
            <div className="grid grid-cols-[1fr_118px] leading-[1.36]">
              <div className="pr-2 py-[1px] flex items-baseline gap-1.5">
                <span className="w-5 shrink-0 font-semibold">8.</span>
                <span className="whitespace-nowrap">सकल प्राप्त आय (Gross Total Income)</span>
                <span className="flex-1 border-b border-dotted border-black mx-1 translate-y-[-2px]" />
              </div>
              <div className="border-l border-black px-2 py-[1px] text-right font-semibold tabular-nums">
                {showNil ? fmtRs(p1.grossTotalIncome, false) : ''}
              </div>
            </div>

            {/* (ख) 9 */}
            <div className="grid grid-cols-[1fr_118px] leading-[1.36]">
              <div className="pr-2 py-[1px] flex items-baseline gap-1.5">
                <span className="w-5 shrink-0 font-semibold">9.</span>
                <span className="whitespace-nowrap">
                  कर योग्य आय (Rs. 10 के गुणांक में परिवर्तित राशि)
                </span>
                <span className="flex-1 border-b border-dotted border-black mx-1 translate-y-[-2px]" />
              </div>
              <div className="border-l border-black px-2 py-[1px] text-right font-semibold tabular-nums">
                {showNil && p1.taxableIncomeRounded > 0
                  ? fmtRs(p1.taxableIncomeRounded, false)
                  : ''}
              </div>
            </div>

            {/* (ख) 10 Slabs */}
            <div className="grid grid-cols-[1fr_118px]">
              <div className="pr-2 pt-1 pb-1">
                <div className="flex items-baseline gap-1.5 mb-1">
                  <span className="w-5 shrink-0 font-semibold">10.</span>
                  <span>Rs.</span>
                  <DottedFill
                    value={
                      showNil && p1.taxableIncomeRounded > 0
                        ? fmtRs(p1.taxableIncomeRounded, false)
                        : ''
                    }
                    className="min-w-[105px] font-semibold tabular-nums"
                    center
                  />
                  <span>पर देय आयकर*</span>
                </div>

                <div className="pl-7 space-y-[3px] text-[11.5px]">
                  {/* Slab (i) */}
                  <div className="flex items-baseline">
                    <span className="w-7 shrink-0 font-semibold">(i)</span>
                    <span className="w-[185px]">प्रथम Rs. 4,00,000 पर आयकर</span>
                    <span className="font-semibold">शून्य (NIL)</span>
                  </div>

                  {/* Slabs (ii)-(vii) */}
                  {slabLabels.map((sl, idx) => {
                    const slabData = p1.slabs[idx + 1];
                    const hasSlab = showNil && slabData && slabData.taxableBase > 0;
                    return (
                      <div key={sl.no} className="leading-[1.22]">
                        <div className="flex items-baseline">
                          <span className="w-7 shrink-0 font-semibold">{sl.no}</span>
                          <span className="whitespace-nowrap">{sl.text}</span>
                          <DottedFill
                            value={hasSlab ? fmtRs(slabData.taxableBase, false) : ''}
                            className="w-[96px] mx-1 font-semibold tabular-nums"
                            center
                          />
                          <span className="whitespace-nowrap">
                            का @ <span className="inline-block w-8 text-center">{sl.rate}</span> =
                            Rs.
                          </span>
                          <DottedFill
                            value={hasSlab ? fmtRs(slabData.tax, false) : ''}
                            className="w-[90px] ml-1 font-semibold tabular-nums"
                            center
                          />
                        </div>
                        <div className="pl-7 text-[10.5px] text-neutral-800">{sl.range}</div>
                      </div>
                    );
                  })}

                  {/* Slab Total Row */}
                  <div className="flex justify-end pr-6 pt-0.5 font-bold text-[12px]">
                    <span>योग = Rs.</span>
                    <DottedFill
                      value={showNil ? fmtRs(p1.slabTotalTax, true) : ''}
                      className="w-[98px] ml-1 tabular-nums"
                      center
                    />
                  </div>
                </div>

                <div className="pl-5 mt-1 text-[10px] font-semibold">
                  *कर मुक्त आय : 60 वर्ष से कम आयु की पुरुष/महिला करदाता के लिए मौलिक छूट की सीमा Rs.4,00,000 है।
                </div>
              </div>
              <div className="border-l border-black" />
            </div>

            {/* (ख) 11 */}
            <div className="grid grid-cols-[1fr_118px] leading-[1.28] pt-1">
              <div className="pr-2 py-[2px] flex items-end gap-1.5">
                <span className="w-5 shrink-0 font-semibold self-start">11.</span>
                <span className="flex-1 text-[11px]">
                  घटायें-धारा 87A नई कर व्यवस्था के तहत कर में राहत (जिनकी कुल आय 12 लाख रुपये
                  तक हो को आयकर की राशि में अधिकतम Rs. 60,000/- तक की छूट) यदि कुल आय 12 लाख
                  रुपये से अधिक हो तो Marginal Relief स्वीकृत होगा।
                </span>
                <span className="font-bold self-end">(–)</span>
              </div>
              <div className="border-l border-black px-2 py-[2px] flex items-end justify-end font-semibold tabular-nums">
                {showNil ? fmtRs(p1.rebate87A, true) : ''}
              </div>
            </div>

            {/* (ख) 12 */}
            <div className="grid grid-cols-[1fr_118px] leading-[1.38]">
              <div className="pr-2 py-[1.5px] flex items-baseline gap-1.5">
                <span className="w-5 shrink-0 font-semibold">12.</span>
                <span className="whitespace-nowrap">शुद्ध देय आयकर</span>
                <span className="flex-1 border-b border-dotted border-black mx-1 translate-y-[-2px]" />
              </div>
              <div className="border-l border-black border-t border-black px-2 py-[1.5px] text-right font-semibold tabular-nums">
                {showNil ? fmtRs(p1.netTaxBeforeCess, true) : ''}
              </div>
            </div>

            {/* (ख) 13 */}
            <div className="grid grid-cols-[1fr_118px] leading-[1.38]">
              <div className="pr-2 py-[1.5px] flex items-baseline gap-1.5">
                <span className="w-5 shrink-0 font-semibold">13.</span>
                <span className="whitespace-nowrap text-[11.5px]">
                  जोड़ें-4% (स्वास्थ्य एवं शिक्षा उपकर) Rs.
                </span>
                <DottedFill
                  value={
                    showNil && p1.netTaxBeforeCess > 0
                      ? fmtAmt(p1.netTaxBeforeCess, false)
                      : ''
                  }
                  className="w-[64px] text-[11px]"
                  center
                />
                <span className="whitespace-nowrap text-[11.5px]">का 4% = Rs.</span>
                <DottedFill
                  value={showNil && p1.healthCess > 0 ? fmtAmt(p1.healthCess, false) : ''}
                  className="flex-1 text-[11px]"
                  center
                />
                <span className="font-bold">(+)</span>
              </div>
              <div className="border-l border-black px-2 py-[1.5px] text-right font-semibold tabular-nums">
                {showNil ? fmtRs(p1.healthCess, true) : ''}
              </div>
            </div>

            {/* (ख) 14 */}
            <div className="grid grid-cols-[1fr_118px] leading-[1.38]">
              <div className="pr-2 py-[1.5px] flex items-baseline gap-1.5">
                <span className="w-5 shrink-0 font-semibold">14.</span>
                <span className="whitespace-nowrap">
                  कुल देय आयकर और स्वास्थ्य एवं शिक्षा उपकर का योगफल
                </span>
                <span className="flex-1 border-b border-dotted border-black mx-1 translate-y-[-2px]" />
              </div>
              <div className="border-l border-black border-t border-black px-2 py-[1.5px] text-right font-semibold tabular-nums">
                {showNil ? fmtRs(p1.totalTaxAndCess, true) : ''}
              </div>
            </div>

            {/* (ख) 15 */}
            <div className="grid grid-cols-[1fr_118px] leading-[1.38]">
              <div className="pr-2 py-[1.5px] flex items-baseline gap-1.5">
                <span className="w-5 shrink-0 font-semibold">15.</span>
                <span className="whitespace-nowrap">
                  घटायें-प्रतिमाह वेतन से आयकर का भुगतान या अग्रिम कर का भुगतान
                </span>
                <span className="flex-1 border-b border-dotted border-black mx-1 translate-y-[-2px]" />
                <span className="font-bold">(–)</span>
              </div>
              <div className="border-l border-black px-2 py-[1.5px] text-right font-semibold tabular-nums">
                {showNil ? fmtRs(p1.monthlyTaxPaid, true) : ''}
              </div>
            </div>

            {/* (ख) 16 */}
            <div className="grid grid-cols-[1fr_118px] leading-[1.38]">
              <div className="pr-2 py-[1.5px] flex items-baseline gap-1.5">
                <span className="w-5 shrink-0 font-semibold">16.</span>
                <span className="whitespace-nowrap text-[11px]">
                  शेष-चालान द्वारा जमा किया गया आयकर की राशि नगद/चेक नं.
                </span>
                <DottedFill value={data.p1ChallanNo} className="w-[62px] text-[10.5px]" center />
                <span className="whitespace-nowrap text-[11px]">दिनांक</span>
                <DottedFill value={data.p1ChallanDate} className="flex-1 text-[10.5px]" center />
                <span className="font-bold">(–)</span>
              </div>
              <div className="border-l border-black px-2 py-[1.5px] text-right font-semibold tabular-nums">
                {showNil ? fmtRs(p1.challanTaxPaid, true) : ''}
              </div>
            </div>

            {/* (ख) 17 */}
            <div className="grid grid-cols-[1fr_118px] leading-[1.45]">
              <div className="pr-2 py-1 flex items-baseline gap-1.5">
                <span className="w-5 shrink-0 font-semibold">17.</span>
                <span className="whitespace-nowrap font-semibold">
                  वित्तीय वर्ष {data.fyShort || getCurrentFinancialYearInfo().fyShort} में आयकर और
                  स्वास्थ्य एवं शिक्षा उपकर की भुगतेय राशि
                </span>
                <span className="flex-1 border-b border-dotted border-black mx-1 translate-y-[-2px]" />
              </div>
              <div className="border-l border-black border-t border-black px-2 py-1 text-right font-bold tabular-nums">
                {showNil ? fmtRs(p1.finalPayable, true) : ''}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Signature Row */}
        <div className="flex items-end justify-between pt-14 pb-3 px-4 text-[13px] font-bold">
          <div className="text-center">करदाता का हस्ताक्षर</div>
          <div className="text-center leading-snug">
            <div>निकासी एवं व्ययन पदाधिकारी</div>
            <div>का हस्ताक्षर एवं मुहर TAN</div>
          </div>
        </div>
      </div>
    );
  }
);
TdsPage1Schedule.displayName = 'TdsPage1Schedule';

/* ============================================================================
 * PAGE 2 — Portrait A4 (794 x 1123): FORM NO. 16 — T.D.S. PART-A
 * ============================================================================ */
export const TdsPage2Form16PartA = React.forwardRef<HTMLDivElement, SheetProps>(
  ({ data, computed }, ref) => {
    const showNil = computed.hasAnyIncomeData;
    const p2 = computed.p2;
    const empNameDesig = [data.employeeNameEn || data.employeeNameHi, data.designationEn || data.designationHi]
      .filter(Boolean)
      .join('\n');

    return (
      <div
        ref={ref}
        style={SHEET_FONT}
        className="w-[794px] min-h-[1123px] bg-white text-black px-7 py-6 box-border flex flex-col justify-between text-[10.5px] leading-[1.28]"
      >
        <div>
          {/* Top Header */}
          <div className="flex items-center justify-between gap-4 mb-2">
            <div className="text-center shrink-0">
              <div className="border-[2.5px] border-black px-4 py-1 text-[28px] font-black tracking-tight leading-none">
                FORM NO. 16
              </div>
              <div className="text-[12.5px] font-bold mt-0.5">[See Rule 31 (1) (a)]</div>
            </div>
            <div className="flex-1 text-center">
              <div className="text-[28px] font-black tracking-[0.18em] leading-none">
                T.D.S.
              </div>
              <div className="text-[16px] font-extrabold tracking-widest mt-0.5">PART-A</div>
              <div className="text-[11.5px] font-semibold mt-0.5 leading-tight">
                Certificate under Section 203 of the Income-Tax Act, 1961
                <br />
                for tax deducted at source on Salary.
              </div>
            </div>
          </div>

          {/* Main Bordered Table Frame */}
          <div className="border-[1.5px] border-black">
            {/* Row 1: Employer / Employee */}
            <div className="grid grid-cols-2 border-b border-black">
              <div className="border-r border-black">
                <div className="text-center font-bold border-b border-black py-0.5 text-[10px]">
                  Name and address of the Employer
                </div>
                <div className="min-h-[54px] px-2 py-1.5 text-center font-semibold text-[12px] whitespace-pre-line flex items-center justify-center">
                  {data.employerNameAddress || '\u00A0'}
                </div>
              </div>
              <div>
                <div className="text-center font-bold border-b border-black py-0.5 text-[10px]">
                  Name and designation of the Employee
                </div>
                <div className="min-h-[54px] px-2 py-1.5 text-center font-semibold text-[12px] whitespace-pre-line flex items-center justify-center">
                  {empNameDesig || '\u00A0'}
                </div>
              </div>
            </div>

            {/* Row 2: PAN / TAN / Employee PAN / Emp Ref */}
            <div className="grid grid-cols-[1.05fr_1.05fr_1fr_1.1fr] border-b border-black text-center">
              <div className="border-r border-black flex flex-col">
                <div className="font-bold border-b border-black px-1 py-0.5 text-[9.5px] leading-tight min-h-[28px] flex items-center justify-center">
                  PAN or Aadhar Number of the Deductor
                </div>
                <div className="min-h-[30px] flex items-center justify-center font-semibold text-[11.5px] tracking-wide px-1">
                  {data.deductorPanOrAadhaar.toUpperCase() || '\u00A0'}
                </div>
              </div>
              <div className="border-r border-black flex flex-col">
                <div className="font-bold border-b border-black px-1 py-0.5 text-[9.5px] leading-tight min-h-[28px] flex items-center justify-center">
                  TAN of the Deductor
                </div>
                <div className="min-h-[30px] flex items-center justify-center font-semibold text-[11.5px] tracking-wide px-1">
                  {data.deductorTan.toUpperCase() || '\u00A0'}
                </div>
              </div>
              <div className="border-r border-black flex flex-col">
                <div className="font-bold border-b border-black px-1 py-0.5 text-[9.5px] leading-tight min-h-[28px] flex items-center justify-center">
                  PAN of the Employee
                  <br />
                  of the Employee
                </div>
                <div className="min-h-[30px] flex items-center justify-center font-semibold text-[11.5px] tracking-wide px-1">
                  {data.pan.toUpperCase() || '\u00A0'}
                </div>
              </div>
              <div className="flex flex-col">
                <div className="font-bold border-b border-black px-1 py-0.5 text-[9px] leading-tight min-h-[28px] flex items-center justify-center">
                  Employee Reference No. provided by the Employer (if available)
                </div>
                <div className="min-h-[30px] flex items-center justify-center font-semibold text-[11px] px-1">
                  {data.employeeRefNo || '\u00A0'}
                </div>
              </div>
            </div>

            {/* Row 3: CIT (TDS) | Assessment Year | Period with Employer */}
            <div className="grid grid-cols-[2.1fr_0.95fr_1.15fr] border-b border-black">
              <div className="border-r border-black px-2 py-1 space-y-1">
                <div className="text-center font-extrabold text-[11.5px] leading-none">
                  CIT (TDS)
                </div>
                <div className="flex items-baseline gap-1 text-[10px]">
                  <span className="font-bold shrink-0">Address</span>
                  <DottedFill value={data.citAddress} className="flex-1 text-[10.5px]" />
                </div>
                <div className="flex items-baseline gap-2 text-[10px]">
                  <span className="font-bold shrink-0">City</span>
                  <DottedFill value={data.citCity} className="flex-1 text-[10.5px]" />
                  <span className="font-bold shrink-0">Pin Code</span>
                  <DottedFill value={data.citPinCode} className="w-[70px] text-[10.5px]" center />
                </div>
              </div>
              <div className="border-r border-black flex flex-col">
                <div className="text-center font-bold border-b border-black py-0.5 text-[10px]">
                  Assessment Year
                </div>
                <div className="flex-1 flex items-center justify-center font-bold text-[12px]">
                  {data.assessmentYear || getCurrentFinancialYearInfo().assessmentYear}
                </div>
              </div>
              <div className="flex flex-col">
                <div className="text-center font-bold border-b border-black py-0.5 text-[10px]">
                  Period with the Employer
                </div>
                <div className="grid grid-cols-2 border-b border-black text-center font-bold text-[9.5px]">
                  <div className="border-r border-black py-0.5">From</div>
                  <div className="py-0.5">To</div>
                </div>
                <div className="grid grid-cols-2 flex-1 text-center font-semibold text-[11px]">
                  <div className="border-r border-black flex flex-col items-center justify-center py-1">
                    <span>{data.periodFromMonth || '\u00A0'}</span>
                    <span>{data.periodFromYear || '\u00A0'}</span>
                  </div>
                  <div className="flex flex-col items-center justify-center py-1">
                    <span>{data.periodToMonth || '\u00A0'}</span>
                    <span>{data.periodToYear || '\u00A0'}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Summary of amount paid/credited */}
            <div className="text-center font-bold text-[10px] py-0.5 border-b border-black">
              Summary of amount paid/credited and tax deducted at source there on in respect of
              the employee
            </div>
            <table className="w-full border-collapse border-b border-black text-[9.5px]">
              <thead>
                <tr className="border-b border-black font-bold text-center">
                  <th className="border-r border-black py-1 px-1 w-[74px]">Quarter (s)</th>
                  <th className="border-r border-black py-1 px-1">
                    Receipt Numbers of original quarterly statements
                    <br />
                    of TDS under sub-section (3) of section 200
                  </th>
                  <th className="border-r border-black py-1 px-1 w-[88px]">
                    Amount
                    <br />
                    paid/credited
                  </th>
                  <th className="border-r border-black py-1 px-1 w-[94px]">
                    Amount of tax
                    <br />
                    deducted (Rs.)
                  </th>
                  <th className="py-1 px-1 w-[112px]">
                    Amount of tax
                    <br />
                    deposited/remitted (Rs.)
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.quarters.map((q) => (
                  <tr key={q.quarter} className="border-b border-black h-[19px]">
                    <td className="border-r border-black px-1.5 font-semibold">{q.quarter}</td>
                    <td className="border-r border-black px-1.5 text-center">{q.receiptNo}</td>
                    <td className="border-r border-black px-1.5 text-right tabular-nums">
                      {q.amountPaid}
                    </td>
                    <td className="border-r border-black px-1.5 text-right tabular-nums">
                      {q.taxDeducted}
                    </td>
                    <td className="px-1.5 text-right tabular-nums">{q.taxDeposited}</td>
                  </tr>
                ))}
                <tr className="h-[19px] font-bold">
                  <td className="border-r border-black px-1.5">Total (Rs.)</td>
                  <td className="border-r border-black bg-white px-1.5" />
                  <td className="border-r border-black px-1.5 text-right tabular-nums">
                    {fmtAmt(p2.qAmountPaidTotal, false)}
                  </td>
                  <td className="border-r border-black px-1.5 text-right tabular-nums">
                    {fmtAmt(p2.qTaxDeductedTotal, false)}
                  </td>
                  <td className="px-1.5 text-right tabular-nums">
                    {fmtAmt(p2.qTaxDepositedTotal, false)}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Section I: BIN */}
            <div className="text-center py-1 border-b border-black leading-tight">
              <div className="font-bold text-[10px]">
                I. DETAILS OF TAX DEDUCTED AND DEPOSITED IN THE CENTRAL GOVERNMENT ACCOUNT
                THROUGH BOOK ADJUSTMENT
              </div>
              <div className="font-semibold text-[9px]">
                (The deductor to provide payment wise details of tax deducted and deposited with
                respect to the deductee)
              </div>
            </div>
            <table className="w-full border-collapse border-b border-black text-[9.5px]">
              <thead>
                <tr className="border-b border-black font-bold text-center">
                  <th rowSpan={2} className="border-r border-black py-1 px-1 w-[34px]">
                    S.No.
                  </th>
                  <th rowSpan={2} className="border-r border-black py-1 px-1 w-[152px]">
                    Tax Deposited in respect
                    <br />
                    of the deductee (Rs.)
                  </th>
                  <th colSpan={4} className="border-b border-black py-0.5 px-1">
                    Book Identification number (BIN)
                  </th>
                </tr>
                <tr className="border-b border-black font-bold text-center text-[9px]">
                  <th className="border-r border-black py-1 px-1 w-[112px]">
                    Receipt numbers of
                    <br />
                    form No. 24G
                  </th>
                  <th className="border-r border-black py-1 px-1 w-[108px]">
                    DDO Serial Number
                    <br />
                    in Form No. 24G
                  </th>
                  <th className="border-r border-black py-1 px-1 w-[118px]">
                    Date of transfer voucher
                    <br />
                    (dd/mm/yyyy)
                  </th>
                  <th className="py-1 px-1">
                    Status of matching
                    <br />
                    with Form No. 24G
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.binRows.map((row) => (
                  <tr key={row.sno} className="border-b border-black h-[20px]">
                    <td className="border-r border-black text-center font-semibold">
                      {row.sno}.
                    </td>
                    <td className="border-r border-black px-1.5">
                      <div className="flex items-center justify-between gap-1 text-[10px]">
                        <span className="whitespace-nowrap">{row.monthLabel}</span>
                        <span className="tabular-nums font-semibold">
                          {hasAnyValue(row.taxDeposited) ? `: ${row.taxDeposited}` : ':'}
                        </span>
                      </div>
                    </td>
                    <td className="border-r border-black px-1 text-center">{row.receipt24G}</td>
                    <td className="border-r border-black px-1 text-center">{row.ddoSerial}</td>
                    <td className="border-r border-black px-1 text-center">{row.voucherDate}</td>
                    <td className="px-1 text-center">{row.matchingStatus}</td>
                  </tr>
                ))}
                <tr className="h-[20px] font-bold">
                  <td className="border-r border-black text-center">Total</td>
                  <td className="border-r border-black px-1.5">
                    <div className="flex items-center justify-between">
                      <span>(Rs.)</span>
                      <span className="tabular-nums">
                        {p2.binTotal > 0 ? fmtAmt(p2.binTotal, false) : showNil ? '00' : ''}
                      </span>
                    </div>
                  </td>
                  <td className="border-r border-black" />
                  <td className="border-r border-black" />
                  <td className="border-r border-black" />
                  <td />
                </tr>
              </tbody>
            </table>

            {/* Section II: CIN */}
            <div className="text-center py-1 border-b border-black leading-tight">
              <div className="font-bold text-[10px]">
                II. DETAILS OF TAX DEDUCTED AND DEPOSITED IN THE CENTRAL GOVERNMENT ACCOUNT
                THROUGH CHALLAN
              </div>
              <div className="font-semibold text-[9px]">
                (The deductor to provide payment wise details of tax deducted and deposited with
                respect to the deductee)
              </div>
            </div>
            <table className="w-full border-collapse border-b border-black text-[9.5px]">
              <thead>
                <tr className="border-b border-black font-bold text-center">
                  <th rowSpan={2} className="border-r border-black py-1 px-1 w-[34px]">
                    S.No.
                  </th>
                  <th rowSpan={2} className="border-r border-black py-1 px-1 w-[152px]">
                    Tax Deposited in respect
                    <br />
                    of the deductee (Rs.)
                  </th>
                  <th colSpan={4} className="border-b border-black py-0.5 px-1">
                    Challan Identification number (CIN)
                  </th>
                </tr>
                <tr className="border-b border-black font-bold text-center text-[9px]">
                  <th className="border-r border-black py-1 px-1 w-[112px]">
                    BSR Code of the
                    <br />
                    Bank Branch
                  </th>
                  <th className="border-r border-black py-1 px-1 w-[124px]">
                    Date on which tax deposited
                    <br />
                    (dd/mm/yyyy)
                  </th>
                  <th className="border-r border-black py-1 px-1 w-[100px]">
                    Challan Serial
                    <br />
                    Number
                  </th>
                  <th className="py-1 px-1">
                    Status of matching
                    <br />
                    with OLTAS
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.cinRows.map((row) => (
                  <tr key={row.sno} className="border-b border-black h-[20px]">
                    <td className="border-r border-black text-center font-semibold">
                      {row.sno}.
                    </td>
                    <td className="border-r border-black px-1.5 text-right tabular-nums">
                      {row.taxDeposited}
                    </td>
                    <td className="border-r border-black px-1 text-center">{row.bsrCode}</td>
                    <td className="border-r border-black px-1 text-center">{row.depositDate}</td>
                    <td className="border-r border-black px-1 text-center">
                      {row.challanSerial}
                    </td>
                    <td className="px-1 text-center">{row.matchingStatus}</td>
                  </tr>
                ))}
                <tr className="h-[20px] font-bold">
                  <td className="border-r border-black text-center">Total</td>
                  <td className="border-r border-black px-1.5">
                    <div className="flex items-center justify-between">
                      <span>(Rs.)</span>
                      <span className="tabular-nums">
                        {p2.cinTotal > 0 ? fmtAmt(p2.cinTotal, false) : ''}
                      </span>
                    </div>
                  </td>
                  <td className="border-r border-black" />
                  <td className="border-r border-black" />
                  <td className="border-r border-black" />
                  <td />
                </tr>
              </tbody>
            </table>

            {/* Verification */}
            <div className="px-3 pt-2 pb-2 border-b border-black">
              <div className="text-center font-extrabold text-[14px] tracking-wide mb-1.5">
                Verification
              </div>
              <div className="text-[10.5px] leading-[1.7] font-medium">
                I,
                <DottedFill value={data.verifierName} className="w-[215px] mx-1 font-semibold" />
                Son/daughter of
                <DottedFill
                  value={data.verifierParentName}
                  className="flex-1 min-w-[200px] mx-1 font-semibold"
                />
                <br />
                working in the capacity of
                <DottedFill
                  value={data.verifierDesignation}
                  className="w-[250px] mx-1 font-semibold"
                />
                (designation) do hereby certify that a sum of
                <br />
                Rs.
                <DottedFill
                  value={data.verifierTaxAmount}
                  className="w-[90px] mx-1 font-semibold tabular-nums"
                  center
                />
                [Rs.
                <DottedFill
                  value={data.verifierTaxInWords}
                  className="w-[340px] mx-1 font-semibold"
                />
                (in words) ]
                <br />
                has been deducted and deposited to the credit of the Central Government. I further
                certify that the information given above is true, complete and correct and is
                based on the books of account, documents, TDS statement, TDS deposited and other
                available records.
              </div>
            </div>

            {/* Bottom Signature Box */}
            <div className="grid grid-cols-2 text-[11px]">
              <div className="border-r border-black">
                <div className="grid grid-cols-[95px_1fr] border-b border-black h-[26px] items-center">
                  <div className="px-2 font-bold border-r border-black h-full flex items-center">
                    Place
                  </div>
                  <div className="px-2 font-semibold">{data.verifierPlace}</div>
                </div>
                <div className="grid grid-cols-[95px_1fr] border-b border-black h-[26px] items-center">
                  <div className="px-2 font-bold border-r border-black h-full flex items-center">
                    Date
                  </div>
                  <div className="px-2 font-semibold">{data.verifierDate}</div>
                </div>
                <div className="grid grid-cols-[95px_1fr] h-[28px] items-center">
                  <div className="px-2 font-bold border-r border-black h-full flex items-center">
                    Designation
                  </div>
                  <div className="px-2 font-semibold">{data.verifierDesignation}</div>
                </div>
              </div>
              <div className="flex flex-col justify-end px-3 pb-1.5">
                <div className="text-center font-bold border-b border-black pb-0.5 mb-1">
                  (Signature of person responsible for deduction of tax)
                </div>
                <div className="font-bold flex items-baseline gap-1.5">
                  <span>Full Name :</span>
                  <span className="font-semibold">{data.verifierName}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }
);
TdsPage2Form16PartA.displayName = 'TdsPage2Form16PartA';

/* ============================================================================
 * PAGE 3 — Portrait A4 (794 x 1123): PART B (Annexure) Items 1–9
 * ============================================================================ */
export const TdsPage3Form16PartB1 = React.forwardRef<HTMLDivElement, SheetProps>(
  ({ data, computed }, ref) => {
    const showNil = computed.hasAnyIncomeData;
    const p3 = computed.p3;

    return (
      <div
        ref={ref}
        style={SHEET_FONT}
        className="w-[794px] min-h-[1123px] bg-white text-black px-8 py-6 box-border text-[11px] leading-[1.32]"
      >
        <div className="border-[1.5px] border-black">
          <div className="text-center font-extrabold text-[15px] tracking-wide border-b border-black py-1">
            PART B (Annexure)
          </div>
          <div className="text-center font-extrabold text-[12.5px] tracking-tight border-b border-black py-1">
            DETAILS OF SALARY PAID AND ANY OTHER INCOME AND TAX DEDUCTED
          </div>

          <table className="w-full border-collapse text-[11px]">
            <colgroup>
              <col className="w-[38px]" />
              <col />
              <col className="w-[125px]" />
              <col className="w-[125px]" />
            </colgroup>
            <tbody>
              {/* 1. Gross Salary */}
              <tr className="border-b border-black h-[30px] font-bold">
                <td className="border-r border-black px-2 align-middle">1.</td>
                <td className="border-r border-black px-2 align-middle">Gross Salary</td>
                <td className="border-r border-black px-2" />
                <td className="px-2" />
              </tr>
              <tr className="border-b border-black h-[34px]">
                <td className="border-r border-black px-2 align-middle">(a)</td>
                <td className="border-r border-black px-2 align-middle">
                  Salary as per provisions contained in section 17(1)
                </td>
                <td className="border-r border-black px-2 align-middle tabular-nums font-semibold">
                  Rs. {p3.s17_1 > 0 ? fmtRs(p3.s17_1, false) : ''}
                </td>
                <td className="px-2" />
              </tr>
              <tr className="border-b border-black h-[40px]">
                <td className="border-r border-black px-2 align-middle">(b)</td>
                <td className="border-r border-black px-2 align-middle leading-snug">
                  Value of perquisites under section 17(2)
                  <br />
                  (as per Form No. 12BA, wherever applicable)
                </td>
                <td className="border-r border-black px-2 align-middle tabular-nums">
                  Rs. {p3.s17_2 > 0 ? fmtRs(p3.s17_2, false) : '...'}
                </td>
                <td className="px-2" />
              </tr>
              <tr className="border-b border-black h-[40px]">
                <td className="border-r border-black px-2 align-middle">(c)</td>
                <td className="border-r border-black px-2 align-middle leading-snug">
                  Profits in lieu of salary under section 17(3)
                  <br />
                  (as per Form No. 12BA, wherever applicable)
                </td>
                <td className="border-r border-black px-2 align-middle tabular-nums">
                  Rs. {p3.s17_3 > 0 ? fmtRs(p3.s17_3, false) : '...'}
                </td>
                <td className="px-2" />
              </tr>
              <tr className="border-b border-black h-[30px]">
                <td className="border-r border-black px-2 align-middle">(d)</td>
                <td className="border-r border-black px-2 align-middle font-semibold">Total</td>
                <td className="border-r border-black px-2" />
                <td className="px-2 align-middle tabular-nums font-bold">
                  Rs. {p3.grossTotal1d > 0 ? fmtRs(p3.grossTotal1d, false) : ''}
                </td>
              </tr>
              <tr className="border-b border-black h-[40px]">
                <td className="border-r border-black px-2 align-middle">(e)</td>
                <td className="border-r border-black px-2 align-middle leading-snug">
                  Reported total amount of salary received from other
                  <br />
                  employer(s)
                </td>
                <td className="border-r border-black px-2" />
                <td className="px-2 align-middle tabular-nums font-semibold">
                  Rs. {p3.otherEmployer1e > 0 ? fmtRs(p3.otherEmployer1e, false) : showNil ? '-Nil-' : ''}
                </td>
              </tr>

              {/* 2. Less Allowances u/s 10 */}
              <tr className="border-b border-black h-[30px] font-bold">
                <td className="border-r border-black px-2 align-middle">2.</td>
                <td className="border-r border-black px-2 align-middle italic">
                  Less : Allowances to the extent exempt under section 10
                </td>
                <td className="border-r border-black px-2" />
                <td className="px-2" />
              </tr>
              {[
                { c: '(a)', label: 'Travel concession or assistance under section 10(5)', val: parseNum(data.p3Exempt10_5) },
                { c: '(b)', label: 'Death-cum-retirement gratuity under section 10(10A)', val: parseNum(data.p3Exempt10_10Gratuity) },
                { c: '(c)', label: 'Commuted value of pension under section 10(10A)', val: parseNum(data.p3Exempt10_10ACommute) },
                { c: '(d)', label: 'Cash equivalent of leave salary encasements under section 10(10AA)', val: parseNum(data.p3Exempt10_10AALeave) },
                { c: '(e)', label: 'House rent allowance under section 10(13A)', val: parseNum(data.p3Exempt10_13AHra) },
                { c: '(f)', label: 'Other special allowances under section 10(14)', val: parseNum(data.p3Exempt10_14Other) },
              ].map((item) => (
                <tr key={item.c} className="border-b border-black h-[34px]">
                  <td className="border-r border-black px-2 align-middle">{item.c}</td>
                  <td className="border-r border-black px-2 align-middle leading-snug">
                    {item.label}
                  </td>
                  <td className="border-r border-black px-2 align-middle tabular-nums">
                    {item.c === '(f)' && item.val === 0
                      ? ''
                      : `Rs. ${item.val > 0 ? fmtRs(item.val, false) : '...'}`}
                  </td>
                  <td className="px-2" />
                </tr>
              ))}
              <tr className="border-b border-black h-[30px]">
                <td className="border-r border-black px-2 align-middle">(g)</td>
                <td className="border-r border-black px-2 align-middle">
                  Amount of any other exemption under section 10
                </td>
                <td className="border-r border-black px-2" />
                <td className="px-2" />
              </tr>
              {data.p3ExemptOtherClauses.map((cl, idx) => (
                <tr key={idx} className="border-b border-black h-[27px]">
                  <td className="border-r border-black px-2" />
                  <td className="border-r border-black px-2 align-middle">
                    {idx < 5 ? `clause ${cl.label || '...'}` : cl.label || '...'}
                  </td>
                  <td className="border-r border-black px-2 align-middle tabular-nums">
                    Rs. {parseNum(cl.amount) > 0 ? fmtRs(parseNum(cl.amount), false) : '...'}
                  </td>
                  <td className="px-2" />
                </tr>
              ))}
              <tr className="border-b border-black h-[34px]">
                <td className="border-r border-black px-2 align-middle">(h)</td>
                <td className="border-r border-black px-2 align-middle">
                  Total amount of any other exemption under section 10
                </td>
                <td className="border-r border-black px-2 align-middle tabular-nums">
                  Rs. {p3.exemptOtherTotal2h > 0 ? fmtRs(p3.exemptOtherTotal2h, false) : '...'}
                </td>
                <td className="px-2" />
              </tr>
              <tr className="border-b border-black h-[40px]">
                <td className="border-r border-black px-2 align-middle">(i)</td>
                <td className="border-r border-black px-2 align-middle leading-snug">
                  Total amount of exemption claimed under section 10
                  <br />
                  [2(a)+2(b)+2(c)+2(d)+2(e)+2(g)]
                </td>
                <td className="border-r border-black px-2" />
                <td className="px-2 align-middle tabular-nums font-semibold">
                  Rs. {p3.totalExempt2i > 0 ? fmtRs(p3.totalExempt2i, false) : showNil ? '-Nil-' : ''}
                </td>
              </tr>

              {/* 3 */}
              <tr className="border-b border-black h-[42px] font-bold">
                <td className="border-r border-black px-2 align-middle">3.</td>
                <td className="border-r border-black px-2 align-middle leading-snug">
                  Total amount of salary received from current employer
                  <br />
                  [1(d) – 2(i)]
                </td>
                <td className="border-r border-black px-2" />
                <td className="px-2 align-middle tabular-nums font-bold">
                  Rs. {p3.currentEmployerSalary3 > 0 ? fmtRs(p3.currentEmployerSalary3, false) : ''}
                </td>
              </tr>

              {/* 4. Deductions under section 16 */}
              <tr className="border-b border-black h-[28px] font-bold">
                <td className="border-r border-black px-2 align-middle">4.</td>
                <td className="border-r border-black px-2 align-middle italic">
                  Less : Deductions under section 16
                </td>
                <td className="border-r border-black px-2" />
                <td className="px-2" />
              </tr>
              <tr className="border-b border-black h-[40px]">
                <td className="border-r border-black px-2 align-middle">(a)</td>
                <td className="border-r border-black px-2 align-middle leading-snug">
                  Standard deduction under section 16(ia)
                  <br />
                  Old Scheme (Rs. 50,000/-) &amp; New Scheme (Rs. 75,000/-).
                </td>
                <td className="border-r border-black px-2 align-middle tabular-nums font-semibold">
                  Rs. {p3.stdDeduction4a > 0 ? fmtRs(p3.stdDeduction4a, false) : ''}
                </td>
                <td className="px-2" />
              </tr>
              <tr className="border-b border-black h-[30px]">
                <td className="border-r border-black px-2 align-middle">(b)</td>
                <td className="border-r border-black px-2 align-middle">
                  Entertainment allowance under section 16(ii)
                </td>
                <td className="border-r border-black px-2 align-middle tabular-nums">
                  Rs. {p3.entertainment4b > 0 ? fmtRs(p3.entertainment4b, false) : '...'}
                </td>
                <td className="px-2" />
              </tr>
              <tr className="border-b border-black h-[32px]">
                <td className="border-r border-black px-2 align-middle">(c)</td>
                <td className="border-r border-black px-2 align-middle">
                  Tax on employment (Professional tax) under section 16(iii)
                </td>
                <td className="border-r border-black px-2 align-middle tabular-nums font-semibold">
                  Rs. {p3.profTax4c > 0 ? fmtRs(p3.profTax4c, false) : ''}
                </td>
                <td className="px-2" />
              </tr>

              {/* 5 */}
              <tr className="border-b border-black h-[40px] font-bold">
                <td className="border-r border-black px-2 align-middle">5.</td>
                <td className="border-r border-black px-2 align-middle leading-snug">
                  Total amount of deductions under section 16
                  <br />
                  [4(a)+4(b)+4(c)]
                </td>
                <td className="border-r border-black px-2" />
                <td className="px-2 align-middle tabular-nums font-bold">
                  Rs. {p3.totalSec16_5 > 0 ? fmtRs(p3.totalSec16_5, false) : ''}
                </td>
              </tr>

              {/* 6 */}
              <tr className="border-b border-black h-[34px] font-bold">
                <td className="border-r border-black px-2 align-middle">6.</td>
                <td className="border-r border-black px-2 align-middle">
                  Income chargeable under the head &quot;Salaries&quot; [(3+1(e)–5)]
                </td>
                <td className="border-r border-black px-2" />
                <td className="px-2 align-middle tabular-nums font-bold">
                  Rs. {p3.incomeHeadSalaries6 > 0 ? fmtRs(p3.incomeHeadSalaries6, false) : ''}
                </td>
              </tr>

              {/* 7 */}
              <tr className="border-b border-black h-[30px] font-bold">
                <td className="border-r border-black px-2 align-middle">7.</td>
                <td colSpan={3} className="px-2 align-middle italic">
                  Add : Any other income reported by the employee under as per section 192(2B)
                </td>
              </tr>
              <tr className="border-b border-black h-[40px]">
                <td className="border-r border-black px-2 align-middle">(a)</td>
                <td className="border-r border-black px-2 align-middle leading-snug">
                  Income (or admissible loss) from house property reported
                  <br />
                  by employee offered for TDS
                </td>
                <td className="border-r border-black px-2 align-middle tabular-nums">
                  Rs. {p3.otherHouseProp7a > 0 ? fmtRs(p3.otherHouseProp7a, false) : '...'}
                </td>
                <td className="px-2" />
              </tr>
              <tr className="border-b border-black h-[34px]">
                <td className="border-r border-black px-2 align-middle">(b)</td>
                <td className="border-r border-black px-2 align-middle">
                  Income under the head Other Sources offered for TDS
                </td>
                <td className="border-r border-black px-2 align-middle tabular-nums">
                  Rs. {p3.otherSources7b > 0 ? fmtRs(p3.otherSources7b, false) : '...'}
                </td>
                <td className="px-2" />
              </tr>

              {/* 8 */}
              <tr className="border-b border-black h-[40px] font-bold">
                <td className="border-r border-black px-2 align-middle">8.</td>
                <td className="border-r border-black px-2 align-middle leading-snug">
                  Total amount of other income reported by the employee
                  <br />
                  [7(a)+7(b)]
                </td>
                <td className="border-r border-black px-2" />
                <td className="px-2 align-middle tabular-nums">
                  Rs. {p3.totalOtherIncome8 > 0 ? fmtRs(p3.totalOtherIncome8, false) : '...'}
                </td>
              </tr>

              {/* 9 */}
              <tr className="h-[34px] font-bold">
                <td className="border-r border-black px-2 align-middle">9.</td>
                <td className="border-r border-black px-2 align-middle">
                  Gross total income (6+8)
                </td>
                <td className="border-r border-black px-2" />
                <td className="px-2 align-middle tabular-nums font-bold">
                  Rs. {p3.grossTotalIncome9 > 0 ? fmtRs(p3.grossTotalIncome9, false) : ''}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    );
  }
);
TdsPage3Form16PartB1.displayName = 'TdsPage3Form16PartB1';

/* ============================================================================
 * PAGE 4 — Portrait A4 (794 x 1123): PART B (Annexure) Items 10–21 & Verification
 * ============================================================================ */
export const TdsPage4Form16PartB2 = React.forwardRef<HTMLDivElement, SheetProps>(
  ({ data, computed }, ref) => {
    const showNil = computed.hasAnyIncomeData;
    const p4 = computed.p4;

    const viaRows: Array<{ c: string; label: string; gross: string; ded: string }> = [
      {
        c: '(a)',
        label: 'Deduction in respect of life insurance premia, contributions to provident fund etc. under section 80C',
        gross: data.p4Sec80CGross,
        ded: data.p4Sec80CDeductible,
      },
      {
        c: '(b)',
        label: 'Deduction in respect of contribution to certain pension funds under section 80CCC',
        gross: data.p4Sec80CCCGross,
        ded: data.p4Sec80CCCDeductible,
      },
      {
        c: '(c)',
        label: 'Deduction in respect of contribution by taxpayer to pension scheme under section 80CCD(1)',
        gross: data.p4Sec80CCD1Gross,
        ded: data.p4Sec80CCD1Deductible,
      },
      {
        c: '(d)',
        label: 'Total deduction under section 80C, 80CCC and 80CCD(1)',
        gross:
          parseNum(data.p4Sec80CGross) +
          parseNum(data.p4Sec80CCCGross) +
          parseNum(data.p4Sec80CCD1Gross) >
          0
            ? String(
                parseNum(data.p4Sec80CGross) +
                  parseNum(data.p4Sec80CCCGross) +
                  parseNum(data.p4Sec80CCD1Gross)
              )
            : '',
        ded: p4.total80CBlock10d > 0 ? String(p4.total80CBlock10d) : '',
      },
      {
        c: '(e)',
        label: 'Deduction in respect of amount paid/deposited to be notified in pension scheme under section 80CCD(1B)',
        gross: data.p4Sec80CCD1BGross,
        ded: data.p4Sec80CCD1BDeductible,
      },
      {
        c: '(f)',
        label: 'Deduction in respect of contribution by Employer to pension scheme under section 80CCD(2)',
        gross: data.p4Sec80CCD2Gross,
        ded: data.p4Sec80CCD2Deductible,
      },
      {
        c: '(g)',
        label: 'Deduction in respect of health insurance premia under section 80D',
        gross: data.p4Sec80DGross,
        ded: data.p4Sec80DDeductible,
      },
      {
        c: '(h)',
        label: 'Deduction in respect of interest on loan taken for higher education under section 80E',
        gross: data.p4Sec80EGross,
        ded: data.p4Sec80EDeductible,
      },
    ];

    return (
      <div
        ref={ref}
        style={SHEET_FONT}
        className="w-[794px] min-h-[1123px] bg-white text-black px-8 py-6 box-border flex flex-col justify-between text-[10.5px] leading-[1.25]"
      >
        <div>
          <div className="border-[1.5px] border-black">
            <table className="w-full border-collapse text-[10.2px]">
              <colgroup>
                <col className="w-[34px]" />
                <col />
                <col className="w-[100px]" />
                <col className="w-[106px]" />
                <col className="w-[108px]" />
              </colgroup>
              <tbody>
                {/* 10 Header */}
                <tr className="border-b border-black h-[24px] font-bold">
                  <td className="border-r border-black px-1.5">10.</td>
                  <td className="border-r border-black px-1.5">Deductions under Chapter VI-A</td>
                  <td className="border-r border-black px-1.5" />
                  <td className="border-r border-black px-1.5" />
                  <td className="px-1.5" />
                </tr>
                <tr className="border-b border-black h-[22px] font-semibold">
                  <td className="border-r border-black" />
                  <td className="border-r border-black" />
                  <td className="border-r border-black" />
                  <td className="border-r border-black px-1.5 text-[10px]">Gross Amount</td>
                  <td className="px-1.5 text-[10px]">Deductible Amount</td>
                </tr>

                {/* 10 (a)-(h) */}
                {viaRows.map((r) => (
                  <tr key={r.c} className="border-b border-black h-[30px]">
                    <td className="border-r border-black px-1.5 align-middle">{r.c}</td>
                    <td className="border-r border-black px-1.5 align-middle leading-tight">
                      {r.label}
                    </td>
                    <td className="border-r border-black px-1.5" />
                    <td className="border-r border-black px-1.5 align-middle tabular-nums">
                      Rs. {hasAnyValue(r.gross) ? fmtRs(parseNum(r.gross), false) : '.....'}
                    </td>
                    <td className="px-1.5 align-middle tabular-nums">
                      Rs. {hasAnyValue(r.ded) ? fmtRs(parseNum(r.ded), false) : '.....'}
                    </td>
                  </tr>
                ))}

                {/* Sub-header for 10(i)-10(l) */}
                <tr className="border-b border-black h-[22px] font-semibold">
                  <td className="border-r border-black" />
                  <td className="border-r border-black" />
                  <td className="border-r border-black px-1.5 text-[9.5px]">Gross Amount</td>
                  <td className="border-r border-black px-1.5 text-[9.5px]">Qualifying Amount</td>
                  <td className="px-1.5 text-[9.5px]">Deductible Amount</td>
                </tr>

                {/* 10(i) */}
                <tr className="border-b border-black h-[30px]">
                  <td className="border-r border-black px-1.5 align-middle">(i)</td>
                  <td className="border-r border-black px-1.5 align-middle leading-tight">
                    Total Deduction in respect of donation to certain funds, charitable
                    institutions, etc. under section 80G
                  </td>
                  <td className="border-r border-black px-1.5 align-middle tabular-nums">
                    Rs. {hasAnyValue(data.p4Sec80GGross) ? fmtRs(parseNum(data.p4Sec80GGross), false) : '.....'}
                  </td>
                  <td className="border-r border-black px-1.5 align-middle tabular-nums">
                    Rs. {hasAnyValue(data.p4Sec80GQualifying) ? fmtRs(parseNum(data.p4Sec80GQualifying), false) : '.....'}
                  </td>
                  <td className="px-1.5 align-middle tabular-nums">
                    Rs. {hasAnyValue(data.p4Sec80GDeductible) ? fmtRs(parseNum(data.p4Sec80GDeductible), false) : '.....'}
                  </td>
                </tr>

                {/* 10(j) */}
                <tr className="border-b border-black h-[30px]">
                  <td className="border-r border-black px-1.5 align-middle">(j)</td>
                  <td className="border-r border-black px-1.5 align-middle leading-tight">
                    Deduction in respect of interest on deposits in savings account under section
                    80TTA (Rs. 10000/-)
                  </td>
                  <td className="border-r border-black px-1.5 align-middle tabular-nums">
                    Rs. {hasAnyValue(data.p4Sec80TTAGross) ? fmtRs(parseNum(data.p4Sec80TTAGross), false) : '.....'}
                  </td>
                  <td className="border-r border-black px-1.5 align-middle tabular-nums">
                    Rs. {hasAnyValue(data.p4Sec80TTAQualifying) ? fmtRs(parseNum(data.p4Sec80TTAQualifying), false) : '.....'}
                  </td>
                  <td className="px-1.5 align-middle tabular-nums">
                    Rs. {hasAnyValue(data.p4Sec80TTADeductible) ? fmtRs(parseNum(data.p4Sec80TTADeductible), false) : '.....'}
                  </td>
                </tr>

                {/* 10(k) */}
                <tr className="border-b border-black h-[22px] font-semibold">
                  <td className="border-r border-black px-1.5 align-middle">(k)</td>
                  <td colSpan={4} className="px-1.5 align-middle">
                    Amount deductible under any other provision(s) of Chapter VI-A
                  </td>
                </tr>
                {data.p4OtherChapterVia.map((row, idx) => (
                  <tr key={idx} className="border-b border-black h-[24px]">
                    <td className="border-r border-black" />
                    <td className="border-r border-black px-1.5 align-middle">
                      {idx < 6
                        ? row.section
                          ? `Section ${row.section}`
                          : 'Section....'
                        : row.section || '......'}
                    </td>
                    <td className="border-r border-black px-1.5 align-middle tabular-nums">
                      Rs. {hasAnyValue(row.grossAmount) ? fmtRs(parseNum(row.grossAmount), false) : '.....'}
                    </td>
                    <td className="border-r border-black px-1.5 align-middle tabular-nums">
                      Rs. {hasAnyValue(row.qualifyingAmount) ? fmtRs(parseNum(row.qualifyingAmount), false) : '.....'}
                    </td>
                    <td className="px-1.5 align-middle tabular-nums">
                      Rs. {hasAnyValue(row.deductibleAmount) ? fmtRs(parseNum(row.deductibleAmount), false) : '.....'}
                    </td>
                  </tr>
                ))}

                {/* 10(l) */}
                <tr className="border-b border-black h-[28px]">
                  <td className="border-r border-black px-1.5 align-middle">(l)</td>
                  <td className="border-r border-black px-1.5 align-middle leading-tight">
                    Total of amount deductible under any other provision(s) of Chapter VI-A
                  </td>
                  <td className="border-r border-black px-1.5 align-middle tabular-nums">
                    Rs. {p4.totalOtherViaGross10l > 0 ? fmtRs(p4.totalOtherViaGross10l, false) : '.....'}
                  </td>
                  <td className="border-r border-black px-1.5 align-middle tabular-nums">
                    Rs. {p4.totalOtherViaQual10l > 0 ? fmtRs(p4.totalOtherViaQual10l, false) : '.....'}
                  </td>
                  <td className="px-1.5 align-middle tabular-nums">
                    Rs. {p4.totalOtherViaDed10l > 0 ? fmtRs(p4.totalOtherViaDed10l, false) : '.....'}
                  </td>
                </tr>

                {/* 11 */}
                <tr className="border-b border-black h-[38px] font-bold">
                  <td className="border-r border-black px-1.5 align-middle">11.</td>
                  <td colSpan={3} className="border-r border-black px-1.5 align-middle leading-tight">
                    Aggregate of deduction amount under Chapter VI-A
                    <br />
                    [10(a)+10(b)+10(c)+10(d)+10(e)+10(f)+10(g)+10(h)+
                    <br />
                    10(i)+10(j)+10(l)]
                  </td>
                  <td className="px-1.5 align-middle tabular-nums font-semibold">
                    Rs. {p4.aggregateVia11 > 0 ? fmtRs(p4.aggregateVia11, false) : '.....'}
                  </td>
                </tr>

                {/* 12–21 */}
                {[
                  {
                    no: '12.',
                    label: 'Total taxable income (9-11) (R/o to the nearest rupees in ten)',
                    val: p4.taxableIncome12 > 0 ? fmtRs(p4.taxableIncome12, false) : '',
                    bold: true,
                  },
                  {
                    no: '13.',
                    label: 'Tax on total income',
                    val: showNil ? fmtRs(p4.taxOnIncome13, true) : '',
                    bold: true,
                  },
                  {
                    no: '14.',
                    label: 'Rebate under section 87A, if applicable',
                    val: showNil ? fmtRs(p4.rebate87A14, true) : '',
                    bold: true,
                  },
                  {
                    no: '15.',
                    label: 'Surcharge, wherever applicable',
                    val: p4.surcharge15 > 0 ? fmtRs(p4.surcharge15, false) : showNil ? '-Nil-' : '',
                    bold: true,
                  },
                  {
                    no: '16.',
                    label: 'Health and education cess @ 4%',
                    val: showNil ? fmtRs(p4.cess16, true) : '',
                    bold: true,
                  },
                  {
                    no: '17.',
                    label: 'Tax payable (13+15+16 - 14)',
                    val: showNil ? fmtRs(p4.taxPayable17, true) : '',
                    bold: true,
                  },
                  {
                    no: '18.',
                    label: 'Less : Relief under section 89 (attach details)',
                    val: p4.relief89_18 > 0 ? fmtRs(p4.relief89_18, false) : showNil ? '-Nil-' : '',
                    bold: true,
                  },
                  {
                    no: '19.',
                    label:
                      'Less : Tax deducted at source as per form No. 12BAA submitted under provisions of section 192 (2B)',
                    val: p4.tds12BAA_19 > 0 ? fmtRs(p4.tds12BAA_19, false) : showNil ? '-Nil-' : '',
                    bold: true,
                  },
                  {
                    no: '20.',
                    label:
                      'Less : Tax collected at source as per form No. 12BAA submitted under provisions of section 192 (2B)',
                    val: p4.tcs12BAA_20 > 0 ? fmtRs(p4.tcs12BAA_20, false) : showNil ? '-Nil-' : '',
                    bold: true,
                  },
                  {
                    no: '21.',
                    label: 'Net Tax payable (17 - 18 - 19 - 20)',
                    val: showNil ? fmtRs(p4.netTaxPayable21, true) : '',
                    bold: true,
                  },
                ].map((row) => (
                  <tr key={row.no} className="border-b border-black min-h-[26px] h-[27px]">
                    <td className="border-r border-black px-1.5 align-middle font-bold">
                      {row.no}
                    </td>
                    <td
                      colSpan={3}
                      className={`border-r border-black px-1.5 align-middle leading-tight ${
                        row.bold ? 'font-bold' : ''
                      }`}
                    >
                      {row.label}
                    </td>
                    <td className="px-1.5 align-middle tabular-nums font-semibold">
                      Rs. {row.val}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Verification */}
            <div className="px-3 pt-2 pb-2 border-b border-black">
              <div className="text-center font-extrabold text-[15px] tracking-wide mb-1">
                Verification
              </div>
              <div className="text-[10.8px] leading-[1.62] font-medium">
                I,
                <DottedFill value={data.verifierName} className="w-[240px] mx-1 font-semibold" />
                son/daughter of
                <DottedFill
                  value={data.verifierParentName}
                  className="flex-1 min-w-[220px] mx-1 font-semibold"
                />
                <br />
                working in the capacity of
                <DottedFill
                  value={data.verifierDesignation}
                  className="w-[250px] mx-1 font-semibold"
                />
                (designation) do hereby certify that the information given
                <br />
                above is true, complete and correct and is based on the books of account,
                documents, TDS statements and other available records.
              </div>
            </div>

            {/* Bottom Signature Box */}
            <div className="grid grid-cols-2 text-[10.8px]">
              <div className="border-r border-black">
                <div className="border-b border-black px-2 py-1 flex items-baseline gap-1 font-bold">
                  <span>Place :-</span>
                  <span className="font-semibold">{data.verifierPlace}</span>
                </div>
                <div className="border-b border-black px-2 py-1 flex items-baseline gap-1 font-bold">
                  <span>Date :-</span>
                  <span className="font-semibold">{data.verifierDate}</span>
                </div>
                <div className="px-2 py-1 flex items-baseline gap-1 font-bold">
                  <span>Designation :-</span>
                  <span className="font-semibold">{data.verifierDesignation}</span>
                </div>
              </div>
              <div className="flex flex-col justify-end px-2.5 pb-1">
                <div className="text-center font-bold border-b border-black pb-0.5 mb-1 text-[10px]">
                  (Signature of person responsible for deduction of tax)
                </div>
                <div className="font-bold flex items-baseline gap-1.5">
                  <span>Full Name :</span>
                  <span className="font-semibold">{data.verifierName}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="text-[10px] font-bold mt-1.5">
            NOTE : Revised Form 16 under Income Tax Act Notification No. 36/2019 Dt. 12.04.2019
          </div>
        </div>
      </div>
    );
  }
);
TdsPage4Form16PartB2.displayName = 'TdsPage4Form16PartB2';

/* ============================================================================
 * PAGE 5 — Landscape A4 (1123 x 794): वार्षिक वेतन स्रोत से आय और कटौतियों की विवरणी
 * ============================================================================ */
export const TdsPage5MonthlyStatement = React.forwardRef<HTMLDivElement, SheetProps>(
  ({ data, computed }, ref) => {
    const t = computed.monthlyTotals;
    const showNil = computed.hasAnyIncomeData;

    const cellNum = (raw: string) => (hasAnyValue(raw) ? raw : '');

    return (
      <div
        ref={ref}
        style={SHEET_FONT}
        className="w-[1123px] min-h-[794px] bg-white text-black px-7 py-8 box-border flex flex-col justify-between text-[11px] leading-[1.25]"
      >
        <div>
          {/* Title */}
          <div className="text-center font-extrabold text-[27px] leading-tight tracking-tight mb-4">
            वित्तीय वर्ष {data.financialYear || getCurrentFinancialYearInfo().financialYear} में वेतन
            स्रोत से आय और कटौतियों की विवरणी
          </div>

          {/* Metadata Lines */}
          <div className="space-y-2 text-[14px] font-bold mb-3 px-1">
            <div className="flex items-baseline gap-4">
              <div className="flex items-baseline gap-1.5 w-[310px]">
                <span className="shrink-0">नाम</span>
                <DottedFill
                  value={data.employeeNameHi || data.employeeNameEn}
                  className="flex-1 text-[13.5px]"
                />
              </div>
              <div className="flex items-baseline gap-1.5 w-[270px]">
                <span className="shrink-0">पदनाम</span>
                <DottedFill
                  value={data.designationHi || data.designationEn}
                  className="flex-1 text-[13.5px]"
                />
              </div>
              <div className="flex items-baseline gap-1.5 flex-1">
                <span className="shrink-0">विद्यालय/कार्यालय का नाम एवं पता</span>
                <DottedFill value={data.officeNameHi} className="flex-1 text-[13.5px]" />
              </div>
            </div>

            <div className="flex items-baseline gap-6">
              <div className="flex items-baseline gap-1.5 flex-1">
                <span className="shrink-0">7वाँ वेतनमान में वेतन लेवल</span>
                <DottedFill value={data.payLevel} className="flex-1 text-[13.5px]" center />
              </div>
              <div className="flex items-baseline gap-1.5 w-[200px]">
                <span className="shrink-0">अंचल :</span>
                <DottedFill value={data.officeBlock} className="flex-1 text-[13.5px]" />
              </div>
              <div className="flex items-baseline gap-1.5 w-[220px]">
                <span className="shrink-0">जिला :</span>
                <DottedFill value={data.officeDistrict} className="flex-1 text-[13.5px]" />
              </div>
            </div>
          </div>

          {/* 16-Column Monthly Salary & Deductions Table */}
          <table className="w-full border-collapse border-[1.5px] border-black text-[10.5px] tabular-nums">
            <thead>
              <tr className="border-b-[1.5px] border-black font-bold text-center leading-[1.2]">
                <th className="border-r border-black px-1 py-2 w-[90px]">
                  माह एवं
                  <br />
                  वर्ष
                </th>
                <th className="border-r border-black px-1 py-2 w-[68px]">
                  वेतन मैट्रिक्स
                  <br />
                  में पुनरीक्षित
                  <br />
                  मूल वेतन
                </th>
                <th className="border-r border-black px-1 py-2 w-[64px]">
                  महँगाई
                  <br />
                  भत्ता
                </th>
                <th className="border-r border-black px-1 py-2 w-[58px]">
                  मकान
                  <br />
                  किराया
                  <br />
                  भत्ता
                </th>
                <th className="border-r border-black px-1 py-2 w-[56px]">
                  चिकित्सा
                  <br />
                  भत्ता
                </th>
                <th className="border-r border-black px-1 py-2 w-[56px]">
                  शहरी
                  <br />
                  परिवहन
                  <br />
                  भत्ता
                </th>
                <th className="border-r border-black px-1 py-2 w-[58px]">
                  परिवहन
                  <br />
                  भत्ता पर
                  <br />
                  महँगाई भत्ता
                </th>
                <th className="border-r border-black px-1 py-2 w-[52px]">
                  अन्य
                  <br />
                  भत्ता
                </th>
                <th className="border-r border-black px-1 py-2 w-[68px]">
                  आय का
                  <br />
                  कुल योग
                </th>
                <th className="border-r border-black px-1 py-2 w-[68px]">
                  भ०नि०/
                  <br />
                  C. P. F.
                  <br />
                  में अंशदान
                </th>
                <th className="border-r border-black px-1 py-2 w-[54px]">
                  ग्रुप-
                  <br />
                  बीमा में
                  <br />
                  अंशदान
                </th>
                <th className="border-r border-black px-1 py-2 w-[56px]">पेशाकर</th>
                <th className="border-r border-black px-1 py-2 w-[60px]">
                  गृह नि०अ०
                  <br />
                  की किस्तों
                  <br />
                  की वसूली
                </th>
                <th className="border-r border-black px-1 py-2 w-[62px]">
                  कटौतियों
                  <br />
                  का योग
                </th>
                <th className="border-r border-black px-1 py-2 w-[68px]">शुद्ध आय</th>
                <th className="px-1 py-2 w-[60px]">आयकर</th>
              </tr>
            </thead>
            <tbody>
              {data.monthlyRows.map((row, idx) => {
                const rc = computed.monthlyRowCalcs[idx];
                return (
                  <tr key={row.id} className="border-b border-black h-[27px] text-[12px]">
                    <td className="border-r border-black px-1.5 font-semibold whitespace-nowrap text-[11px]">
                      {row.monthLabel}
                    </td>
                    <td className="border-r border-black px-1 text-right">
                      {cellNum(row.basicPay)}
                    </td>
                    <td className="border-r border-black px-1 text-right">{cellNum(row.da)}</td>
                    <td className="border-r border-black px-1 text-right">{cellNum(row.hra)}</td>
                    <td className="border-r border-black px-1 text-right">
                      {cellNum(row.medical)}
                    </td>
                    <td className="border-r border-black px-1 text-right">
                      {cellNum(row.cityTransport)}
                    </td>
                    <td className="border-r border-black px-1 text-right">
                      {cellNum(row.transportDa)}
                    </td>
                    <td className="border-r border-black px-1 text-right">
                      {cellNum(row.otherAllowance)}
                    </td>
                    <td className="border-r border-black px-1 text-right font-semibold">
                      {rc?.hasData && rc.totalIncome > 0
                        ? fmtAmt(rc.totalIncome, false)
                        : ''}
                    </td>
                    <td className="border-r border-black px-1 text-right">
                      {cellNum(row.cpfGpf)}
                    </td>
                    <td className="border-r border-black px-1 text-right">
                      {cellNum(row.groupInsurance)}
                    </td>
                    <td className="border-r border-black px-1 text-right">
                      {cellNum(row.professionalTax)}
                    </td>
                    <td className="border-r border-black px-1 text-right">
                      {cellNum(row.hbaRecovery)}
                    </td>
                    <td className="border-r border-black px-1 text-right font-semibold">
                      {rc?.hasData && rc.totalDeduction > 0
                        ? fmtAmt(rc.totalDeduction, false)
                        : ''}
                    </td>
                    <td className="border-r border-black px-1 text-right font-semibold">
                      {rc?.hasData && rc.netIncome !== 0 ? fmtAmt(rc.netIncome, false) : ''}
                    </td>
                    <td className="px-1 text-right">{cellNum(row.incomeTax)}</td>
                  </tr>
                );
              })}

              {/* Grand Total Row */}
              <tr className="border-t-[1.5px] border-black h-[30px] font-bold text-[12px]">
                <td className="border-r border-black px-1.5 text-center">कुल योग</td>
                <td className="border-r border-black px-1 text-right">
                  {t.basicPay > 0 ? fmtAmt(t.basicPay, false) : ''}
                </td>
                <td className="border-r border-black px-1 text-right">
                  {t.da > 0 ? fmtAmt(t.da, false) : ''}
                </td>
                <td className="border-r border-black px-1 text-right">
                  {t.hra > 0 ? fmtAmt(t.hra, false) : ''}
                </td>
                <td className="border-r border-black px-1 text-right">
                  {t.medical > 0 ? fmtAmt(t.medical, false) : ''}
                </td>
                <td className="border-r border-black px-1 text-right">
                  {t.cityTransport > 0 ? fmtAmt(t.cityTransport, false) : ''}
                </td>
                <td className="border-r border-black px-1 text-right">
                  {t.transportDa > 0 ? fmtAmt(t.transportDa, false) : ''}
                </td>
                <td className="border-r border-black px-1 text-right">
                  {t.otherAllowance > 0 ? fmtAmt(t.otherAllowance, false) : ''}
                </td>
                <td className="border-r border-black px-1 text-right">
                  {t.totalIncome > 0 ? fmtAmt(t.totalIncome, false) : ''}
                </td>
                <td className="border-r border-black px-1 text-right">
                  {t.cpfGpf > 0 ? fmtAmt(t.cpfGpf, false) : ''}
                </td>
                <td className="border-r border-black px-1 text-right">
                  {t.groupInsurance > 0 ? fmtAmt(t.groupInsurance, false) : ''}
                </td>
                <td className="border-r border-black px-1 text-right">
                  {t.professionalTax > 0 ? fmtAmt(t.professionalTax, false) : ''}
                </td>
                <td className="border-r border-black px-1 text-right">
                  {t.hbaRecovery > 0 ? fmtAmt(t.hbaRecovery, false) : ''}
                </td>
                <td className="border-r border-black px-1 text-right">
                  {t.totalDeduction > 0 ? fmtAmt(t.totalDeduction, false) : ''}
                </td>
                <td className="border-r border-black px-1 text-right">
                  {t.netIncome > 0 ? fmtAmt(t.netIncome, false) : ''}
                </td>
                <td className="px-1 text-right">
                  {t.incomeTax > 0 ? fmtAmt(t.incomeTax, false) : showNil ? '-Nil-' : ''}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Signature */}
        <div className="flex justify-end pr-8 pt-10 text-[15px] font-bold">
          <span>हस्ताक्षर</span>
        </div>
      </div>
    );
  }
);
TdsPage5MonthlyStatement.displayName = 'TdsPage5MonthlyStatement';
