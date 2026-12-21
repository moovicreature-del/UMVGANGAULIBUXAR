import React from 'react';
import {
  AssetOwnerValues,
  AssetsDeclarationData,
  LiabilityEntry,
  getCurrentDateDdMmYyyy,
} from '../types/assetsDeclaration';
import { getCurrentFinancialYearInfo } from '../types/tdsForm';

interface SheetProps {
  data: AssetsDeclarationData;
}

const SHEET_FONT: React.CSSProperties = {
  fontFamily:
    '"Noto Sans Devanagari", "Mangal", "Liberation Sans", Arial, sans-serif',
  color: '#000000',
  backgroundColor: '#FFFFFF',
};

function getOwnerHeaders(data: AssetsDeclarationData): [string, string, string, string, string] {
  return [
    'Self',
    data.relationName.trim() || 'Spouse',
    data.dependant1Name.trim() || 'Dependant-1',
    data.dependant2Name.trim() || 'Dependant-2',
    data.dependant3Name.trim() || 'Dependant-3\nEtc. Name',
  ];
}

function SignatureBlock({
  data,
  align = 'center',
  widthClass = 'w-[180px]',
}: {
  data: AssetsDeclarationData;
  align?: 'center' | 'left';
  widthClass?: string;
}) {
  if (!data.signatureDataUrl) {
    return <span className={`inline-block ${widthClass} min-h-[28px]`} />;
  }
  return (
    <img
      src={data.signatureDataUrl}
      alt="Employee Signature"
      className={`max-h-[48px] max-w-[190px] object-contain ${
        align === 'center' ? 'mx-auto' : ''
      }`}
    />
  );
}

/* ============================================================================
 * PAGE 1 — Landscape A4 (1123 x 794): Employee Information for Assets & Liabilities
 * ============================================================================ */
export const AssetsPage1EmployeeInfo = React.forwardRef<HTMLDivElement, SheetProps>(
  ({ data }, ref) => {
    const fy = getCurrentFinancialYearInfo();
    const blockUpper = (data.block || '').trim().toUpperCase();
    const distUpper = (data.district || '').trim().toUpperCase();
    const fyLabel = data.financialYearShort || fy.fyShort;

    const autoHeaderTitle = `OFFICE OF THE BLOCK EDUCATION OFFICER ${
      blockUpper ? `${blockUpper} ` : '________ '
    }${distUpper ? `(${distUpper}) ` : ''}EMPLOYEE INFORMATION FOR ASSETS AND LIABILITIES ${fyLabel}`;

    const headerTitle = data.officeHeaderTitle.trim() || autoHeaderTitle;

    const headers = [
      'District',
      'Treasury',
      'DDO\nCode',
      'DDO\nDesignation',
      'Pan No.',
      'Name of the\nemployee',
      "Employee's\nDesignation",
      "Employee's\nDepartment",
      'Name of the office',
      'GPF/CPF/\nPRAN No.',
      'Gender',
      'Cadre',
      'Class',
      'Home\nDistrict',
    ];

    const values = [
      data.district,
      data.treasury,
      data.ddoCode,
      data.ddoDesignation,
      data.pan.toUpperCase(),
      data.employeeName,
      data.designation,
      data.department,
      data.officeName,
      data.gpfCpfPran,
      data.gender,
      data.cadre,
      data.employeeClass,
      data.homeDistrict,
    ];

    return (
      <div
        ref={ref}
        style={SHEET_FONT}
        className="w-[1123px] min-h-[794px] bg-white text-black px-10 py-14 box-border flex flex-col justify-between text-[12px] leading-[1.35]"
      >
        <div>
          {/* Top Underlined Title */}
          <div className="text-center mb-10">
            <span className="inline-block border-b-[1.5px] border-black pb-0.5 px-6 text-[13.5px] font-bold tracking-wide uppercase">
              {headerTitle}
            </span>
          </div>

          {/* Left Block / District / DDO Code */}
          <div className="space-y-4 text-[14px] font-semibold mb-10 pl-4">
            <div>
              BLOCK :- <span className="uppercase">{data.block || '__________________'}</span>
            </div>
            <div>
              DISTRICT :-{' '}
              <span className="uppercase">{data.district || '__________________'}</span>
            </div>
            <div>
              D.D.O. CODE :-{' '}
              <span className="uppercase">{data.ddoCode || '__________________'}</span>
            </div>
          </div>

          {/* 14-Column Crisp Auto-Adjusted Table */}
          <table className="w-full border-collapse border-[1.5px] border-black text-[10.5px] table-fixed">
            <colgroup>
              <col style={{ width: '5.5%' }} />
              <col style={{ width: '5.8%' }} />
              <col style={{ width: '6.0%' }} />
              <col style={{ width: '8.5%' }} />
              <col style={{ width: '8.0%' }} />
              <col style={{ width: '9.0%' }} />
              <col style={{ width: '8.2%' }} />
              <col style={{ width: '7.5%' }} />
              <col style={{ width: '11.5%' }} />
              <col style={{ width: '9.5%' }} />
              <col style={{ width: '5.5%' }} />
              <col style={{ width: '5.5%' }} />
              <col style={{ width: '4.0%' }} />
              <col style={{ width: '5.5%' }} />
            </colgroup>
            <thead>
              <tr className="border-b border-black font-semibold text-center leading-tight">
                {headers.map((h) => (
                  <th
                    key={h}
                    className="border-r border-black last:border-r-0 px-1 py-2.5 align-middle whitespace-pre-line break-words"
                  >
                    {h}
                  </th>
                ))}
              </tr>
              <tr className="border-b border-black font-semibold text-center text-[11px]">
                {headers.map((_, idx) => (
                  <th
                    key={idx}
                    className="border-r border-black last:border-r-0 py-1.5"
                  >
                    {idx + 1}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr className="min-h-[82px]">
                {values.map((val, idx) => (
                  <td
                    key={idx}
                    className="border-r border-black last:border-r-0 px-1.5 py-4 text-center align-middle break-words whitespace-pre-line text-[11px] font-medium leading-snug min-h-[76px]"
                    style={{ overflowWrap: 'anywhere' }}
                  >
                    {val || '\u00A0'}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>

          {/* Bottom Signature Row */}
          <div className="flex items-end justify-between mt-36 px-12">
            <div className="flex flex-col items-center min-w-[220px]">
              <SignatureBlock data={data} />
              <div className="w-[210px] border-t border-dotted border-black mt-2 pt-1.5 text-center text-[12px] font-semibold">
                Employee&apos;s Signature
              </div>
            </div>
            <div className="text-center min-w-[260px] pt-8">
              <div className="text-[14px] font-bold">
                प्रधानाध्यापक / प्रधान शिक्षक का हस्ताक्षर
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }
);
AssetsPage1EmployeeInfo.displayName = 'AssetsPage1EmployeeInfo';

/* ============================================================================
 * PAGE 2 — Portrait A4 (794 x 1123): Declaration + Details of Movable Assets
 * ============================================================================ */
export const AssetsPage2Movable = React.forwardRef<HTMLDivElement, SheetProps>(
  ({ data }, ref) => {
    const fy = getCurrentFinancialYearInfo();
    const ownerHeaders = getOwnerHeaders(data);

    const rows: Array<{ sr: string; desc: string; values: AssetOwnerValues }> = [
      { sr: '(i)', desc: 'Cash', values: data.movableCash },
      {
        sr: '(ii)',
        desc: 'Deposits in Banks, Financial Institutions And Non-Banking Financial Companies',
        values: data.movableBankDeposits,
      },
      {
        sr: '(iii)',
        desc: 'Bonds, Debentures and Shares in companies',
        values: data.movableBondsShares,
      },
      {
        sr: '(iv)',
        desc: 'Other financial institutions, NSS, Postal Savings, LIC Policies, etc',
        values: data.movableOtherFinancial,
      },
      {
        sr: '(v)',
        desc: 'Motor Vehicles (details of make, etc.)',
        values: data.movableVehicles,
      },
      {
        sr: '(vi)',
        desc: 'Jewellery (give details of weight and value)',
        values: data.movableJewellery,
      },
      {
        sr: '(vii)',
        desc: 'Other assets, such as values of claims / interests',
        values: data.movableOtherAssets,
      },
    ];

    return (
      <div
        ref={ref}
        style={SHEET_FONT}
        className="w-[794px] min-h-[1123px] bg-white text-black px-12 py-12 box-border flex flex-col justify-between text-[12px] leading-[1.45]"
      >
        <div>
          {/* Title */}
          <div className="text-center mb-6">
            <div className="inline-block text-[20px] font-extrabold border-b-[2px] border-black pb-0.5 px-2">
              Declaration of Assets and Liabilities
            </div>
            <div className="text-[14px] font-bold mt-2">
              Year {data.financialYearSpaced || `${fy.startYear} - ${fy.endYear}`}
            </div>
          </div>

          {/* Intro Paragraph */}
          <div className="text-[13.5px] leading-[1.95] text-justify mb-5">
            I,{' '}
            <span className="font-bold underline decoration-dotted underline-offset-4 px-1">
              {data.employeeName || '____________________'}
            </span>{' '}
            {data.relationType || 'wife of'}{' '}
            <span className="font-bold underline decoration-dotted underline-offset-4 px-1">
              {data.relationName || '____________________'}
            </span>{' '}
            aged{' '}
            <span className="font-bold underline decoration-dotted underline-offset-4 px-1">
              {data.age || '____'}
            </span>{' '}
            years, belonging to{' '}
            <span className="font-bold underline decoration-dotted underline-offset-4 px-1">
              {data.department || '______________'}
            </span>{' '}
            service and presently working as{' '}
            <span className="font-bold underline decoration-dotted underline-offset-4 px-1">
              {data.designation || '____________________'}
            </span>
            ,{' '}
            <span className="font-bold underline decoration-dotted underline-offset-4 px-1">
              {data.officeName || '____________________________'}
            </span>
            {data.block ? `, ${data.block} block` : ''}
            {data.district ? `, ${data.district} district` : ''} give herein below the details
            of the assets (immovable, movable, bank balance, etc.) of myself, my spouse and
            dependants*:
          </div>

          {/* Section Heading */}
          <div className="mb-3">
            <div className="inline-block text-[13.5px] font-bold border-b-[1.5px] border-black pb-0.5">
              Details of movable assets
            </div>
            <div className="text-[12.5px] font-bold mt-1">
              (Assets in joint name indicating the extent of joint ownership will also have to
              be given)
            </div>
          </div>

          {/* Movable Assets Table */}
          <table className="w-full border-collapse border-[1.2px] border-black text-[11.2px] table-fixed">
            <colgroup>
              <col style={{ width: '7.5%' }} />
              <col style={{ width: '25.5%' }} />
              <col style={{ width: '13.4%' }} />
              <col style={{ width: '13.4%' }} />
              <col style={{ width: '13.4%' }} />
              <col style={{ width: '13.4%' }} />
              <col style={{ width: '13.4%' }} />
            </colgroup>
            <thead>
              <tr className="border-b border-black font-bold text-center leading-snug">
                <th className="border-r border-black px-1 py-2 align-top">
                  Sr.
                  <br />
                  No.
                </th>
                <th className="border-r border-black px-2 py-2 align-top">Description</th>
                {ownerHeaders.map((h, i) => (
                  <th
                    key={i}
                    className="border-r border-black last:border-r-0 px-1.5 py-2 align-top whitespace-pre-line break-words"
                    style={{ overflowWrap: 'anywhere' }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.sr} className="border-b border-black">
                  <td className="border-r border-black px-1 py-3 text-center align-top font-medium">
                    {row.sr}
                  </td>
                  <td className="border-r border-black px-2 py-3 align-top leading-snug break-words">
                    {row.desc}
                  </td>
                  {(
                    [
                      row.values.self,
                      row.values.spouse,
                      row.values.dependant1,
                      row.values.dependant2,
                      row.values.dependant3,
                    ] as string[]
                  ).map((val, cIdx) => (
                    <td
                      key={cIdx}
                      className="border-r border-black last:border-r-0 px-1.5 py-3 text-center align-middle break-words whitespace-pre-line text-[10.8px] leading-snug min-h-[60px]"
                      style={{ overflowWrap: 'anywhere' }}
                    >
                      {val || '\u00A0'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>

          {/* Notes */}
          <div className="mt-4 space-y-1.5 text-[11.5px] leading-snug">
            <div>
              Note: Value of Bonds / shares / Debentures as per the latest market value in Stock
              Exchange in respect of listed companies and as per books in the case of non listed
              companies should be given.
            </div>
            <div>
              * Dependant here means a person substantially dependent on the income of the
              employee.
            </div>
          </div>
        </div>

        {/* Bottom Signature */}
        <div className="flex justify-center pt-6">
          <div className="flex flex-col items-center">
            <SignatureBlock data={data} />
          </div>
        </div>
      </div>
    );
  }
);
AssetsPage2Movable.displayName = 'AssetsPage2Movable';

/* ============================================================================
 * PAGE 3 — Portrait A4 (794 x 1123): Immovable Assets + Liabilities Part 1
 * ============================================================================ */
export const AssetsPage3ImmovableAndLiabilities1 = React.forwardRef<HTMLDivElement, SheetProps>(
  ({ data }, ref) => {
    const ownerHeaders = getOwnerHeaders(data);

    const immRows: Array<{ sr: string; desc: string; values: AssetOwnerValues }> = [
      {
        sr: '(i)',
        desc: 'Agricultural Land\n- Location(s)\n- Survey number(s)\n- Extent (Total measurement)\n- Current market value',
        values: data.immovableAgriLand,
      },
      {
        sr: '(ii)',
        desc: 'Non-Agricultural Land\n- Location(s)\n- Survey number(s)\n- Extent (Total measurement)\n- Current market value',
        values: data.immovableNonAgriLand,
      },
      {
        sr: '(iii)',
        desc: 'Buildings (Commercial and residential)\n- Location(s)\n- Survey /door number(s)\n- Extent (Total measurement)\n- Current market value',
        values: data.immovableBuildings,
      },
      {
        sr: '(iv)',
        desc: 'Houses / Apartments, etc.\n- Location(s)\n- Survey /door number(s)\n- Extent (Total measurement)\n- Current market value',
        values: data.immovableHouses,
      },
      {
        sr: '(v)',
        desc: 'Others (such as interest in property)',
        values: data.immovableOthers,
      },
    ];

    const liabRows1: Array<{ desc: string; entry: LiabilityEntry }> = [
      { desc: '(i) Loans from Banks', entry: data.liabBankLoans },
      { desc: '(ii) Loans from financial institutions', entry: data.liabFinancialLoans },
      {
        desc: '(iii) Government Dues:\n(a) dues to departments dealing with government accommodation',
        entry: data.liabGovtAccommodation,
      },
      {
        desc: '(b) dues to departments dealing with supply of water',
        entry: data.liabWater,
      },
      {
        desc: '(c) dues to departments dealing with electricity',
        entry: data.liabElectricity,
      },
    ];

    return (
      <div
        ref={ref}
        style={SHEET_FONT}
        className="w-[794px] min-h-[1123px] bg-white text-black px-12 py-12 box-border flex flex-col justify-between text-[11.5px] leading-[1.38]"
      >
        <div>
          {/* Immovable Heading */}
          <div className="mb-2.5">
            <div className="inline-block text-[14px] font-bold border-b-[1.5px] border-black pb-0.5">
              Details of Immovable assets
            </div>
            <div className="text-[12px] font-medium mt-1">
              [Note: Properties in joint ownership indicating the extent of joint ownership will
              also have to be indicated]
            </div>
          </div>

          {/* Immovable Assets Table */}
          <table className="w-full border-collapse border-[1.2px] border-black text-[10.8px] table-fixed mb-6">
            <colgroup>
              <col style={{ width: '7.5%' }} />
              <col style={{ width: '25.5%' }} />
              <col style={{ width: '13.4%' }} />
              <col style={{ width: '13.4%' }} />
              <col style={{ width: '13.4%' }} />
              <col style={{ width: '13.4%' }} />
              <col style={{ width: '13.4%' }} />
            </colgroup>
            <thead>
              <tr className="border-b border-black font-bold text-center leading-snug">
                <th className="border-r border-black px-1 py-2 align-top">
                  Sr.
                  <br />
                  No.
                </th>
                <th className="border-r border-black px-2 py-2 align-top">Description</th>
                {ownerHeaders.map((h, i) => (
                  <th
                    key={i}
                    className="border-r border-black last:border-r-0 px-1.5 py-2 align-top whitespace-pre-line break-words"
                    style={{ overflowWrap: 'anywhere' }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {immRows.map((row) => (
                <tr key={row.sr} className="border-b border-black">
                  <td className="border-r border-black px-1 py-2.5 text-center align-top font-medium">
                    {row.sr}
                  </td>
                  <td className="border-r border-black px-2 py-2.5 align-top whitespace-pre-line leading-snug break-words">
                    {row.desc}
                  </td>
                  {(
                    [
                      row.values.self,
                      row.values.spouse,
                      row.values.dependant1,
                      row.values.dependant2,
                      row.values.dependant3,
                    ] as string[]
                  ).map((val, cIdx) => (
                    <td
                      key={cIdx}
                      className="border-r border-black last:border-r-0 px-1.5 py-2.5 text-center align-middle break-words whitespace-pre-line text-[10.5px] leading-snug"
                      style={{ overflowWrap: 'anywhere' }}
                    >
                      {val || '\u00A0'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>

          {/* Section (2) Liabilities Intro */}
          <div className="mb-3 space-y-1">
            <div className="text-[13px] font-medium">
              (2)&nbsp;&nbsp;&nbsp;I give herein below the details of my liabilities / over dues
              to public financial institutions and government dues:-
            </div>
            <div className="text-[11.5px] font-medium">
              [Note : Please give separate details for each item]
            </div>
          </div>

          {/* Liabilities Part 1 Table */}
          <table className="w-full border-collapse border-[1.2px] border-black text-[11px] table-fixed">
            <colgroup>
              <col style={{ width: '9%' }} />
              <col style={{ width: '37%' }} />
              <col style={{ width: '28%' }} />
              <col style={{ width: '26%' }} />
            </colgroup>
            <thead>
              <tr className="border-b border-black font-bold text-center leading-tight">
                <th className="border-r border-black px-1 py-2 align-middle">
                  Sr.
                  <br />
                  No.
                </th>
                <th className="border-r border-black px-2 py-2 align-middle">Description</th>
                <th className="border-r border-black px-2 py-2 align-middle">
                  Name &amp; address of Bank / Financial Institutions(s) / Department (s)
                </th>
                <th className="px-2 py-2 align-middle">
                  Amount outstanding as on{' '}
                  {data.liabilitiesAsOnDate.trim() || getCurrentDateDdMmYyyy()}
                </th>
              </tr>
            </thead>
            <tbody>
              {liabRows1.map((row, idx) => (
                <tr key={row.desc} className="border-b border-black">
                  {idx === 0 && (
                    <td
                      rowSpan={liabRows1.length}
                      className="border-r border-black px-1 py-2 text-center align-top font-semibold"
                    >
                      (a)
                    </td>
                  )}
                  <td className="border-r border-black px-2 py-2.5 align-top whitespace-pre-line leading-snug break-words">
                    {row.desc}
                  </td>
                  <td
                    className="border-r border-black px-2 py-2.5 text-center align-middle break-words whitespace-pre-line"
                    style={{ overflowWrap: 'anywhere' }}
                  >
                    {row.entry.institution || '\u00A0'}
                  </td>
                  <td
                    className="px-2 py-2.5 text-center align-middle font-semibold break-words whitespace-pre-line"
                    style={{ overflowWrap: 'anywhere' }}
                  >
                    {row.entry.amount || '\u00A0'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Bottom Signature */}
        <div className="flex justify-center pt-6">
          <div className="flex flex-col items-center">
            <SignatureBlock data={data} />
          </div>
        </div>
      </div>
    );
  }
);
AssetsPage3ImmovableAndLiabilities1.displayName = 'AssetsPage3ImmovableAndLiabilities1';

/* ============================================================================
 * PAGE 4 — Portrait A4 (794 x 1123): Liabilities Part 2 + Personal Details + Declaration
 * ============================================================================ */
export const AssetsPage4Liabilities2AndPersonal = React.forwardRef<HTMLDivElement, SheetProps>(
  ({ data }, ref) => {
    const groupARows: Array<{ desc: string; entry: LiabilityEntry }> = [
      {
        desc: '(d) dues to departments dealing with telephones',
        entry: data.liabTelephone,
      },
      {
        desc: '(e) dues to departments dealing with government transport (including aircraft and helicopters)',
        entry: data.liabGovtTransport,
      },
      { desc: '(f) Other dues, if any', entry: data.liabOtherDues },
    ];

    const autoIncomeTaxInst =
      data.liabIncomeTax.institution.trim() ||
      (data.pan.trim()
        ? `Assessment Year ${data.assessmentYear || getCurrentFinancialYearInfo().assessmentYear}\n${data.pan.toUpperCase()}`
        : '');

    const groupBRows: Array<{ desc: string; institution: string; amount: string }> = [
      {
        desc: '(i) Income Tax including surcharge [Also indicate the assessment year up to which Income Tax Return filed. Give also Permanent Account Number (PAN)]',
        institution: autoIncomeTaxInst,
        amount: data.liabIncomeTax.amount,
      },
      {
        desc: '(ii) Wealth Tax [Also indicate the assessment year up to which Wealth Tax return filed.]',
        institution: data.liabWealthTax.institution,
        amount: data.liabWealthTax.amount,
      },
      {
        desc: '(iii) Sales Tax [Only in case of proprietary business]',
        institution: data.liabSalesTax.institution,
        amount: data.liabSalesTax.amount,
      },
      {
        desc: '(iv) Property Tax',
        institution: data.liabPropertyTax.institution,
        amount: data.liabPropertyTax.amount,
      },
    ];

    return (
      <div
        ref={ref}
        style={SHEET_FONT}
        className="w-[794px] min-h-[1123px] bg-white text-black px-12 py-12 box-border flex flex-col justify-between text-[12px] leading-[1.45]"
      >
        <div>
          {/* Liabilities Part 2 Table */}
          <table className="w-full border-collapse border-[1.2px] border-black text-[11px] table-fixed mb-9">
            <colgroup>
              <col style={{ width: '9%' }} />
              <col style={{ width: '37%' }} />
              <col style={{ width: '28%' }} />
              <col style={{ width: '26%' }} />
            </colgroup>
            <tbody>
              {groupARows.map((row, idx) => (
                <tr key={row.desc} className="border-b border-black">
                  {idx === 0 && (
                    <td rowSpan={groupARows.length} className="border-r border-black px-1 py-2" />
                  )}
                  <td className="border-r border-black px-2 py-2.5 align-top leading-snug break-words">
                    {row.desc}
                  </td>
                  <td
                    className="border-r border-black px-2 py-2.5 text-center align-middle break-words whitespace-pre-line"
                    style={{ overflowWrap: 'anywhere' }}
                  >
                    {row.entry.institution || '\u00A0'}
                  </td>
                  <td
                    className="px-2 py-2.5 text-center align-middle font-semibold break-words whitespace-pre-line"
                    style={{ overflowWrap: 'anywhere' }}
                  >
                    {row.entry.amount || '\u00A0'}
                  </td>
                </tr>
              ))}
              {groupBRows.map((row, idx) => (
                <tr key={row.desc} className="border-b border-black">
                  {idx === 0 && (
                    <td
                      rowSpan={groupBRows.length}
                      className="border-r border-black px-1 py-2 text-center align-top font-semibold"
                    >
                      (b)
                    </td>
                  )}
                  <td className="border-r border-black px-2 py-2.5 align-top leading-snug break-words">
                    {row.desc}
                  </td>
                  <td
                    className="border-r border-black px-2 py-2.5 text-center align-middle font-semibold break-words whitespace-pre-line"
                    style={{ overflowWrap: 'anywhere' }}
                  >
                    {row.institution || '\u00A0'}
                  </td>
                  <td
                    className="px-2 py-2.5 text-center align-middle font-semibold break-words whitespace-pre-line"
                    style={{ overflowWrap: 'anywhere' }}
                  >
                    {row.amount || '\u00A0'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* A. Personal Detail */}
          <div className="mb-10">
            <div className="flex items-baseline gap-4 mb-5">
              <span className="font-bold text-[13.5px]">A.</span>
              <span className="font-bold text-[13.5px] border-b-[1.5px] border-black pb-0.5">
                Personal Detail
              </span>
            </div>

            <div className="grid grid-cols-[190px_28px_1fr] gap-y-3 text-[13px] max-w-[620px] pl-1 leading-snug">
              <div className="font-medium">GPF/CPF/PRAN No.</div>
              <div className="font-semibold">:-</div>
              <div className="font-semibold break-words min-h-[18px]">
                {data.gpfCpfPran.trim() || '\u00A0'}
              </div>

              <div className="font-medium">Gender</div>
              <div className="font-semibold">:-</div>
              <div className="font-semibold min-h-[18px]">
                {data.gender.trim() || '\u00A0'}
              </div>

              <div className="font-medium">Date of birth</div>
              <div className="font-semibold">:-</div>
              <div className="font-semibold min-h-[18px]">
                {data.dob.trim() || '\u00A0'}
              </div>

              <div className="font-medium">Class/Group</div>
              <div className="font-semibold">:-</div>
              <div className="font-semibold min-h-[18px]">
                {data.employeeClass.trim() || '\u00A0'}
              </div>

              <div className="font-medium">Cadre</div>
              <div className="font-semibold">:-</div>
              <div className="font-semibold min-h-[18px]">
                {data.cadre.trim() || '\u00A0'}
              </div>

              <div className="font-medium">Home District</div>
              <div className="font-semibold">:-</div>
              <div className="font-semibold min-h-[18px]">
                {data.homeDistrict.trim() || '\u00A0'}
              </div>
            </div>
          </div>

          {/* Declaration Sentence */}
          <div className="text-[13px] font-bold leading-[1.7] mb-12">
            I hereby declare that the above details are true to the best of my knowledge and
            belief.
          </div>

          {/* Bottom Signature / Place / Date Grid */}
          <div className="grid grid-cols-[1fr_335px] gap-8 items-end text-[12.5px]">
            <div className="space-y-4 pb-2">
              <div className="flex items-baseline gap-1.5">
                <span className="font-medium shrink-0">Place:</span>
                <span className="font-bold border-b border-dotted border-black min-w-[150px] px-1">
                  {data.place.trim() || data.district.trim() || '\u00A0'}
                </span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="font-medium shrink-0">Date:</span>
                <span className="font-semibold px-1 tabular-nums">
                  {data.declarationDate.trim() || getCurrentDateDdMmYyyy()}
                </span>
              </div>
            </div>

            <div className="space-y-3.5">
              <div className="flex items-end gap-2">
                <span className="font-medium shrink-0">Signature</span>
                <div className="flex-1 border-b border-dotted border-black min-h-[38px] flex items-end justify-center pb-0.5">
                  <SignatureBlock data={data} widthClass="w-full" />
                </div>
              </div>
              <div className="leading-snug flex flex-wrap items-baseline gap-x-1.5">
                <span className="font-medium shrink-0">Name of Employee:</span>
                <span className="font-bold italic break-words">
                  {data.employeeName.trim() || '\u00A0'}
                </span>
              </div>
              <div className="leading-snug flex flex-wrap items-baseline gap-x-1.5">
                <span className="font-medium shrink-0">Designation:</span>
                <span className="font-bold italic break-words">
                  {data.designation.trim() || '\u00A0'}
                </span>
              </div>
              <div className="leading-snug flex flex-wrap items-baseline gap-x-1.5">
                <span className="font-medium shrink-0">Department:</span>
                <span className="font-bold italic break-words">
                  {data.department.trim() || '\u00A0'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }
);
AssetsPage4Liabilities2AndPersonal.displayName = 'AssetsPage4Liabilities2AndPersonal';
