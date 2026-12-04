import crypto from 'crypto';

export interface ThaliPdfLineItem {
  label: string;
  amountLabel: string;
  emphasis?: boolean;
}

export interface ThaliTaxInvoiceRow {
  particulars: string;
  grossInr: number;
  discountInr: number;
  netInr: number;
  taxOrFeeInr: number;
  totalInr: number;
}

export interface ThaliPdfDocumentInput {
  kind: 'subscription_invoice' | 'partner_registration';
  documentNumber: string;
  orderReference: string;
  issuedAtIso: string;
  statusLabel: string;
  title: string;
  subtitle: string;
  partyLeftLabel: string;
  partyLeftLines: string[];
  partyRightLabel: string;
  partyRightLines: string[];
  detailsRows: Array<{ label: string; value: string }>;
  lineItems?: ThaliPdfLineItem[];
  taxRows?: ThaliTaxInvoiceRow[];
  placeOfSupply?: string;
  hsnCode?: string;
  serviceDescription?: string;
  fssaiNumber?: string;
  paymentSettlementNote?: string;
  totalAmountInr?: number;
  totalLabel?: string;
  totalAmountLabel?: string;
  footerLines?: string[];
}

function toPdfAscii(input: string): string {
  return String(input || '')
    .replace(/₹/g, 'Rs. ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function pdfEscape(input: string): string {
  return toPdfAscii(input)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapAsciiLines(text: string, maxChars: number): string[] {
  const clean = toPdfAscii(text);
  if (!clean) return [''];
  if (clean.length <= maxChars) return [clean];
  const words = clean.split(' ');
  const out: string[] = [];
  let line = '';
  for (const word of words) {
    if (!line) {
      line = word.length > maxChars ? word.slice(0, maxChars) : word;
      continue;
    }
    if ((line + ' ' + word).length <= maxChars) {
      line += ' ' + word;
    } else {
      out.push(line);
      line = word.length > maxChars ? word.slice(0, maxChars) : word;
    }
  }
  if (line) out.push(line);
  return out;
}

export function formatIstDateLabel(iso?: string): string {
  try {
    const dt = iso ? new Date(iso) : new Date();
    return toPdfAscii(
      dt.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        timeZone: 'Asia/Kolkata',
      })
    );
  } catch {
    return (iso || new Date().toISOString()).slice(0, 10);
  }
}

export function generateOrderAndInvoiceCodes(seedId?: string): {
  invoiceNumber: string;
  orderReference: string;
} {
  const raw = String(seedId || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const suffix =
    raw.length >= 8
      ? raw.slice(-8)
      : (raw + crypto.randomBytes(4).toString('hex').toUpperCase()).slice(0, 8);
  const now = new Date();
  const ym = `${String(now.getUTCFullYear()).slice(-2)}${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  return {
    invoiceNumber: `THL-INV-${ym}-${suffix}`,
    orderReference: `THL-ORD-${ym}-${suffix}`,
  };
}

const ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function twoDigitsToWords(n: number): string {
  if (n <= 0) return '';
  if (n < 20) return ONES[n];
  return [TENS[Math.floor(n / 10)], ONES[n % 10]].filter(Boolean).join(' ');
}

function integerToIndianWords(num: number): string {
  const whole = Math.floor(Math.max(0, num));
  if (whole === 0) return 'Zero';
  const parts: string[] = [];
  const crore = Math.floor(whole / 10000000);
  const lakh = Math.floor((whole % 10000000) / 100000);
  const thousand = Math.floor((whole % 100000) / 1000);
  const hundred = Math.floor((whole % 1000) / 100);
  const rest = whole % 100;

  if (crore > 0) parts.push(`${integerToIndianWords(crore)} Crore`);
  if (lakh > 0) parts.push(`${twoDigitsToWords(lakh)} Lakh`);
  if (thousand > 0) parts.push(`${twoDigitsToWords(thousand)} Thousand`);
  if (hundred > 0) parts.push(`${ONES[hundred]} Hundred`);
  if (rest > 0) parts.push(twoDigitsToWords(rest));
  return parts.join(' ').trim();
}

export function amountInWordsInr(amountInr: number): string {
  const safe = Math.max(0, Number.isFinite(amountInr) ? amountInr : 0);
  const totalPaise = Math.round(safe * 100);
  const rupees = Math.floor(totalPaise / 100);
  const paise = totalPaise % 100;
  const rupeePart = `${integerToIndianWords(rupees)} Rupees`;
  if (paise > 0) {
    return `${rupeePart} And ${twoDigitsToWords(paise)} Paise Only`;
  }
  return `${rupeePart} Only`;
}

function parseNumericAmount(label?: string): number {
  if (!label) return 0;
  const match = String(label).match(/-?\d[\d,]*(?:\.\d+)?/);
  if (!match) return 0;
  const num = Number(match[0].replace(/,/g, ''));
  return Number.isFinite(num) ? num : 0;
}

function buildFallbackTaxRows(input: ThaliPdfDocumentInput): ThaliTaxInvoiceRow[] {
  if (input.taxRows && input.taxRows.length > 0) return input.taxRows;
  if (!input.lineItems || input.lineItems.length === 0) return [];

  let gross = 0;
  let discount = 0;
  let fee = 0;
  let mainLabel = input.title;

  for (const item of input.lineItems) {
    const val = parseNumericAmount(item.amountLabel);
    if (val < 0 || /discount/i.test(item.label)) {
      discount += Math.abs(val);
    } else if (/fee|delivery|tax|gst/i.test(item.label)) {
      fee += val;
    } else {
      gross += val;
      if (!mainLabel || mainLabel === input.title) mainLabel = item.label;
    }
  }

  const net = Math.max(0, gross - discount);
  const total =
    input.totalAmountInr != null
      ? input.totalAmountInr
      : input.totalAmountLabel
      ? parseNumericAmount(input.totalAmountLabel)
      : net + fee;

  return [
    {
      particulars: mainLabel,
      grossInr: gross,
      discountInr: discount,
      netInr: net,
      taxOrFeeInr: fee,
      totalInr: total,
    },
  ];
}

export function buildThaliPdfDocument(input: ThaliPdfDocumentInput): Uint8Array {
  const commands: string[] = [];

  const drawRect = (x: number, y: number, w: number, h: number, r: number, g: number, b: number, fill = true, lineW = 0.6) => {
    commands.push(
      fill
        ? `${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg ${x} ${y} ${w} ${h} re f`
        : `${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} RG ${lineW} w ${x} ${y} ${w} ${h} re S`
    );
  };

  const drawLine = (x1: number, y1: number, x2: number, y2: number, r = 0.25, g = 0.25, b = 0.28, w = 0.6) => {
    commands.push(`${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} RG ${w} w ${x1} ${y1} m ${x2} ${y2} l S`);
  };

  const drawText = (
    x: number,
    y: number,
    size: number,
    font: 'F1' | 'F2' | 'F3',
    text: string,
    r = 0.08,
    g = 0.08,
    b = 0.09
  ) => {
    commands.push(
      `BT /${font} ${size} Tf ${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg 1 0 0 1 ${x} ${y} Tm (${pdfEscape(text)}) Tj ET`
    );
  };

  const drawCenterText = (
    centerX: number,
    y: number,
    size: number,
    font: 'F1' | 'F2' | 'F3',
    text: string,
    r = 0.08,
    g = 0.08,
    b = 0.09
  ) => {
    const clean = toPdfAscii(text);
    const approxWidth = clean.length * size * (font === 'F3' ? 0.58 : 0.49);
    const x = Math.max(36, Math.round(centerX - approxWidth / 2));
    drawText(x, y, size, font, clean, r, g, b);
  };

  const drawRightText = (
    rightX: number,
    y: number,
    size: number,
    font: 'F1' | 'F2' | 'F3',
    text: string,
    r = 0.08,
    g = 0.08,
    b = 0.09
  ) => {
    const clean = toPdfAscii(text);
    const approxWidth = clean.length * size * (font === 'F3' ? 0.58 : 0.49);
    const x = Math.max(36, Math.round(rightX - approxWidth));
    drawText(x, y, size, font, clean, r, g, b);
  };

  // A4 = 595 x 842 pt, crisp clean white paper tax invoice layout
  drawRect(0, 0, 595, 842, 1, 1, 1, true);

  // Header brand lockup + centered document classification
  drawText(40, 796, 26, 'F2', 'thali', 0.08, 0.08, 0.09);
  drawText(40, 782, 7.5, 'F1', 'VERIFIED MESS & TIFFIN PLATFORM', 0.45, 0.45, 0.5);

  const docHeading = input.kind === 'partner_registration' ? 'Partner Registration Receipt' : 'Tax Invoice';
  drawCenterText(315, 804, 11.5, 'F2', docHeading, 0.08, 0.08, 0.09);
  drawCenterText(315, 788, 9.5, 'F2', 'ORIGINAL FOR RECIPIENT', 0.12, 0.12, 0.14);

  drawRightText(555, 804, 8, 'F1', 'DOC NO.', 0.45, 0.45, 0.5);
  drawRightText(555, 791, 9, 'F3', input.documentNumber, 0.08, 0.08, 0.09);
  drawRightText(555, 777, 8, 'F1', `Date: ${formatIstDateLabel(input.issuedAtIso)}`, 0.35, 0.35, 0.4);

  drawLine(40, 766, 555, 766, 0.886, 0.216, 0.267, 1.2);

  // Left-aligned clean structured tax party lines (matching Zomato/Eternal Invoice Reference 1)
  let y = 748;
  drawText(40, y, 8.5, 'F2', `${input.kind === 'partner_registration' ? 'Registered Partner Kitchen' : 'Tax Invoice on behalf of'} -`, 0.08, 0.08, 0.09);
  y -= 15;

  const issuerLines = [
    `${input.partyRightLabel}: ${input.partyRightLines[0] || 'Verified Thali Kitchen'}`,
    ...input.partyRightLines.slice(1).map((line) => line),
    input.fssaiNumber ? `FSSAI / Compliance Reg.: ${input.fssaiNumber}` : '',
    `State & Place of Supply: ${input.placeOfSupply || 'India'}`,
    `Invoice No.: ${input.documentNumber}   |   Order Ref: ${input.orderReference}`,
    `Invoice Date: ${formatIstDateLabel(input.issuedAtIso)}   |   Status: ${input.statusLabel}`,
  ].filter(Boolean);

  for (const raw of issuerLines) {
    for (const wline of wrapAsciiLines(raw, 94).slice(0, 2)) {
      drawText(40, y, 8.5, raw.startsWith('Invoice No.:') ? 'F2' : 'F1', wline, 0.16, 0.16, 0.19);
      y -= 12.5;
    }
  }

  y -= 6;
  drawText(40, y, 8.5, 'F2', `${input.partyLeftLabel}: ${input.partyLeftLines[0] || 'Subscriber'}`, 0.08, 0.08, 0.09);
  y -= 12.5;
  for (const raw of input.partyLeftLines.slice(1)) {
    for (const wline of wrapAsciiLines(raw, 94).slice(0, 2)) {
      drawText(40, y, 8.5, 'F1', wline, 0.22, 0.22, 0.26);
      y -= 12.5;
    }
  }

  y -= 6;
  const hsnText = input.hsnCode || '996331';
  const svcDesc = input.serviceDescription || (input.kind === 'partner_registration' ? 'Kitchen Onboarding Service' : 'Daily Tiffin & Mess Service');
  drawText(40, y, 8.5, 'F2', `HSN / SAC Code: ${hsnText}`, 0.12, 0.12, 0.14);
  y -= 12;
  drawText(40, y, 8.5, 'F1', `Service Description: ${svcDesc}`, 0.2, 0.2, 0.24);
  y -= 16;

  // Compact metadata strip (Plan / Validity / Mode / ID)
  for (const row of input.detailsRows.slice(0, 5)) {
    drawText(40, y, 8.3, 'F1', `${row.label}:`, 0.4, 0.4, 0.45);
    drawText(168, y, 8.3, 'F2', row.value, 0.1, 0.1, 0.12);
    y -= 13;
  }

  // Bordered Tax Breakdown Grid (Particulars | Gross | Discount | Net | Fees/Tax | Total)
  const taxRows = buildFallbackTaxRows(input);
  if (taxRows.length > 0) {
    y -= 8;
    const cols = [40, 212, 276, 340, 404, 476, 555]; // total width = 515
    const headerH = 22;
    drawRect(cols[0], y - headerH, 515, headerH, 0.96, 0.96, 0.97, true);
    drawRect(cols[0], y - headerH, 515, headerH, 0.25, 0.25, 0.28, false, 0.7);
    for (let i = 1; i < cols.length - 1; i++) {
      drawLine(cols[i], y, cols[i], y - headerH, 0.25, 0.25, 0.28, 0.6);
    }

    const hy = y - 14;
    drawText(45, hy, 7.6, 'F2', 'Particulars', 0.08, 0.08, 0.09);
    drawRightText(272, hy, 7.6, 'F2', 'Gross value', 0.08, 0.08, 0.09);
    drawRightText(336, hy, 7.6, 'F2', 'Discount', 0.08, 0.08, 0.09);
    drawRightText(400, hy, 7.6, 'F2', 'Net value', 0.08, 0.08, 0.09);
    drawRightText(472, hy, 7.6, 'F2', 'Fees / Tax', 0.08, 0.08, 0.09);
    drawRightText(551, hy, 7.6, 'F2', 'Total', 0.08, 0.08, 0.09);
    y -= headerH;

    let sumGross = 0;
    let sumDisc = 0;
    let sumNet = 0;
    let sumFee = 0;
    let sumTotal = 0;

    for (const row of taxRows.slice(0, 6)) {
      sumGross += row.grossInr;
      sumDisc += row.discountInr;
      sumNet += row.netInr;
      sumFee += row.taxOrFeeInr;
      sumTotal += row.totalInr;

      const rowH = 20;
      drawRect(cols[0], y - rowH, 515, rowH, 0.3, 0.3, 0.33, false, 0.55);
      for (let i = 1; i < cols.length - 1; i++) {
        drawLine(cols[i], y, cols[i], y - rowH, 0.3, 0.3, 0.33, 0.5);
      }
      const ry = y - 13;
      const pText = wrapAsciiLines(row.particulars, 31)[0] || row.particulars;
      drawText(45, ry, 7.8, 'F1', pText, 0.12, 0.12, 0.14);
      drawRightText(272, ry, 7.8, 'F1', row.grossInr.toFixed(2), 0.12, 0.12, 0.14);
      drawRightText(336, ry, 7.8, 'F1', row.discountInr.toFixed(2), 0.12, 0.12, 0.14);
      drawRightText(400, ry, 7.8, 'F1', row.netInr.toFixed(2), 0.12, 0.12, 0.14);
      drawRightText(472, ry, 7.8, 'F1', row.taxOrFeeInr.toFixed(2), 0.12, 0.12, 0.14);
      drawRightText(551, ry, 7.8, 'F2', row.totalInr.toFixed(2), 0.08, 0.08, 0.09);
      y -= rowH;
    }

    // Item(s) Total row
    const totH = 20;
    drawRect(cols[0], y - totH, 515, totH, 0.3, 0.3, 0.33, false, 0.55);
    for (let i = 1; i < cols.length - 1; i++) {
      drawLine(cols[i], y, cols[i], y - totH, 0.3, 0.3, 0.33, 0.5);
    }
    drawText(45, y - 13, 7.8, 'F2', 'Item(s) Total', 0.08, 0.08, 0.09);
    drawRightText(272, y - 13, 7.8, 'F2', sumGross.toFixed(2), 0.08, 0.08, 0.09);
    drawRightText(336, y - 13, 7.8, 'F2', sumDisc.toFixed(2), 0.08, 0.08, 0.09);
    drawRightText(400, y - 13, 7.8, 'F2', sumNet.toFixed(2), 0.08, 0.08, 0.09);
    drawRightText(472, y - 13, 7.8, 'F2', sumFee.toFixed(2), 0.08, 0.08, 0.09);
    drawRightText(551, y - 13, 7.8, 'F2', sumTotal.toFixed(2), 0.08, 0.08, 0.09);
    y -= totH;

    // Total Value row
    drawRect(cols[0], y - totH, 515, totH, 0.985, 0.955, 0.958, true);
    drawRect(cols[0], y - totH, 515, totH, 0.3, 0.3, 0.33, false, 0.65);
    for (let i = 1; i < cols.length - 1; i++) {
      drawLine(cols[i], y, cols[i], y - totH, 0.3, 0.3, 0.33, 0.5);
    }
    drawText(45, y - 13, 8, 'F2', 'Total Value', 0.08, 0.08, 0.09);
    drawRightText(551, y - 13, 8.5, 'F2', `Rs. ${sumTotal.toFixed(2)}`, 0.82, 0.16, 0.22);
    y -= totH + 14;

    // Amount in words + Settlement + Reverse charge statements
    const finalTotal = input.totalAmountInr != null ? input.totalAmountInr : sumTotal;
    drawText(40, y, 8.3, 'F2', `Amount (in words): ${amountInWordsInr(finalTotal)}`, 0.08, 0.08, 0.09);
    y -= 14;
    const settleText =
      input.paymentSettlementNote ||
      `Amount of INR ${finalTotal.toFixed(2)} settled against Order ID ${input.orderReference} dated ${formatIstDateLabel(input.issuedAtIso)}.`;
    for (const sLine of wrapAsciiLines(settleText, 96).slice(0, 2)) {
      drawText(40, y, 8, 'F1', sLine, 0.22, 0.22, 0.26);
      y -= 12;
    }
    drawText(40, y, 8, 'F1', 'Supply attracts reverse charge : No', 0.22, 0.22, 0.26);
    y -= 13;
    drawText(
      40,
      y,
      7.6,
      'F1',
      'Issued digitally via Thali Platform on behalf of the listed Kitchen Partner for verified meal services.',
      0.38,
      0.38,
      0.43
    );
  }

  // Iconic Bottom Brand Strip + Authorised Signatory (Cleanly styled after Reference Image 1)
  drawRect(40, 128, 345, 58, 0.94, 0.945, 0.955, true);
  drawRect(385, 128, 170, 58, 0.886, 0.216, 0.267, true);
  drawRect(40, 114, 515, 14, 0.71, 0.11, 0.16, true);

  drawText(54, 160, 10.5, 'F2', 'Manage passes, skips & PDF receipts in one place', 0.1, 0.1, 0.12);
  drawText(54, 144, 8.5, 'F1', 'Scan daily counter QR in 2 seconds with instant meal logs.', 0.34, 0.34, 0.39);
  drawText(404, 158, 18, 'F2', 'thali', 1, 1, 1);
  drawText(404, 143, 8, 'F1', 'for verified daily kitchens', 1, 0.9, 0.9);
  drawCenterText(297, 118, 7.5, 'F1', 'Support & billing desk: support@thali.store  |  https://www.thali.store', 1, 1, 1);

  // Signatory block bottom-right & Grievance line
  drawText(44, 94, 7.8, 'F2', 'Thali Technologies · Mess & Tiffin Marketplace', 0.1, 0.1, 0.12);
  drawText(44, 82, 7.4, 'F1', `Invoice Ref: ${input.documentNumber}  |  Order ID: ${input.orderReference}`, 0.34, 0.34, 0.39);
  drawLine(430, 86, 550, 86, 0.35, 0.35, 0.4, 0.6);
  drawText(448, 75, 7.6, 'F2', 'Authorised Signatory', 0.12, 0.12, 0.14);

  const footers = input.footerLines && input.footerLines.length > 0
    ? input.footerLines
    : ['This is a computer-generated invoice/receipt requiring no physical signature. Support: support@thali.store'];
  drawText(44, 56, 7.2, 'F1', footers[0], 0.42, 0.42, 0.46);

  const streamContent = commands.join('\n') + '\n';
  const streamBytesLen = Buffer.byteLength(streamContent, 'utf8');

  const objects = [
    `1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`,
    `2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n`,
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 6 0 R >> >> /Contents 7 0 R >>\nendobj\n`,
    `4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`,
    `5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n`,
    `6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold >>\nendobj\n`,
    `7 0 obj\n<< /Length ${streamBytesLen} >>\nstream\n${streamContent}endstream\nendobj\n`,
  ];

  const header = '%PDF-1.4\n%THALI\n';
  const parts: string[] = [header];
  const offsets: number[] = [0];
  let cursor = Buffer.byteLength(header, 'utf8');

  for (const obj of objects) {
    offsets.push(cursor);
    parts.push(obj);
    cursor += Buffer.byteLength(obj, 'utf8');
  }

  const xrefOffset = cursor;
  const xrefLines = [`xref\n0 ${objects.length + 1}\n`, '0000000000 65535 f \n'];
  for (let i = 1; i <= objects.length; i++) {
    xrefLines.push(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  parts.push(xrefLines.join(''));
  parts.push(trailer);

  return new Uint8Array(Buffer.from(parts.join(''), 'utf8'));
}
