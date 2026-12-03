import crypto from 'crypto';

export interface ThaliPdfLineItem {
  label: string;
  amountLabel: string;
  emphasis?: boolean;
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
        month: 'short',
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

export function buildThaliPdfDocument(input: ThaliPdfDocumentInput): Uint8Array {
  const commands: string[] = [];

  const drawRect = (x: number, y: number, w: number, h: number, r: number, g: number, b: number, fill = true) => {
    commands.push(
      fill
        ? `${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg ${x} ${y} ${w} ${h} re f`
        : `${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} RG 0.8 w ${x} ${y} ${w} ${h} re S`
    );
  };

  const drawText = (
    x: number,
    y: number,
    size: number,
    font: 'F1' | 'F2' | 'F3',
    text: string,
    r = 0.094,
    g = 0.094,
    b = 0.106
  ) => {
    commands.push(
      `BT /${font} ${size} Tf ${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg 1 0 0 1 ${x} ${y} Tm (${pdfEscape(text)}) Tj ET`
    );
  };

  const drawRightText = (
    rightX: number,
    y: number,
    size: number,
    font: 'F1' | 'F2' | 'F3',
    text: string,
    r = 0.094,
    g = 0.094,
    b = 0.106
  ) => {
    const clean = toPdfAscii(text);
    const approxWidth = clean.length * size * (font === 'F3' ? 0.6 : 0.52);
    const x = Math.max(40, Math.round(rightX - approxWidth));
    drawText(x, y, size, font, clean, r, g, b);
  };

  // A4 = 595 x 842 points
  // Page background clean white
  drawRect(0, 0, 595, 842, 1, 1, 1, true);

  // Dark charcoal header band + Crimson Thali accent bar
  drawRect(0, 742, 595, 100, 0.11, 0.11, 0.125, true);
  drawRect(0, 738, 595, 4, 0.886, 0.216, 0.267, true);

  // Brand lockup
  drawText(42, 804, 22, 'F2', 'thali', 1, 1, 1);
  drawText(102, 806, 9, 'F1', 'MESS & TIFFIN PLATFORM', 0.82, 0.82, 0.86);
  drawText(42, 774, 15, 'F2', input.title, 1, 1, 1);
  drawText(42, 756, 9.5, 'F1', input.subtitle, 0.78, 0.78, 0.83);

  // Header metadata on right
  drawRightText(553, 806, 8.5, 'F1', 'DOCUMENT NUMBER', 0.72, 0.72, 0.76);
  drawRightText(553, 791, 11, 'F3', input.documentNumber, 1, 1, 1);
  drawRightText(553, 772, 8.5, 'F1', `ORDER REF: ${input.orderReference}`, 0.82, 0.82, 0.86);
  drawRightText(553, 756, 8.5, 'F1', `ISSUED: ${formatIstDateLabel(input.issuedAtIso)}`, 0.82, 0.82, 0.86);

  // Status banner strip
  drawRect(42, 688, 511, 34, 0.984, 0.945, 0.949, true);
  drawRect(42, 688, 511, 34, 0.94, 0.82, 0.83, false);
  drawText(56, 702, 9.5, 'F2', 'VERIFICATION / PAYMENT STATUS:', 0.55, 0.12, 0.16);
  drawText(235, 702, 10, 'F2', input.statusLabel.toUpperCase(), 0.78, 0.14, 0.21);

  // Party cards (Left = Billing / Customer or Owner, Right = Kitchen / Platform)
  drawRect(42, 578, 246, 96, 0.985, 0.985, 0.99, true);
  drawRect(42, 578, 246, 96, 0.89, 0.89, 0.91, false);
  drawText(54, 656, 8.5, 'F2', input.partyLeftLabel.toUpperCase(), 0.45, 0.45, 0.49);
  let yLeft = 638;
  for (const rawLine of input.partyLeftLines.slice(0, 4)) {
    for (const wrapped of wrapAsciiLines(rawLine, 36).slice(0, 2)) {
      if (yLeft < 586) break;
      drawText(54, yLeft, 9.5, yLeft === 638 ? 'F2' : 'F1', wrapped, 0.12, 0.12, 0.14);
      yLeft -= 13;
    }
  }

  drawRect(307, 578, 246, 96, 0.985, 0.985, 0.99, true);
  drawRect(307, 578, 246, 96, 0.89, 0.89, 0.91, false);
  drawText(319, 656, 8.5, 'F2', input.partyRightLabel.toUpperCase(), 0.45, 0.45, 0.49);
  let yRight = 638;
  for (const rawLine of input.partyRightLines.slice(0, 4)) {
    for (const wrapped of wrapAsciiLines(rawLine, 36).slice(0, 2)) {
      if (yRight < 586) break;
      drawText(319, yRight, 9.5, yRight === 638 ? 'F2' : 'F1', wrapped, 0.12, 0.12, 0.14);
      yRight -= 13;
    }
  }

  // Details table
  let cursorY = 550;
  drawRect(42, cursorY - 6, 511, 22, 0.95, 0.95, 0.97, true);
  drawText(54, cursorY, 9, 'F2', 'RECORD DETAILS', 0.22, 0.22, 0.25);
  drawRightText(541, cursorY, 9, 'F2', 'VALUE', 0.22, 0.22, 0.25);
  cursorY -= 24;

  for (const row of input.detailsRows.slice(0, 9)) {
    drawText(54, cursorY, 9.5, 'F1', row.label, 0.36, 0.36, 0.4);
    drawRightText(541, cursorY, 9.5, 'F2', row.value, 0.1, 0.1, 0.12);
    drawRect(42, cursorY - 7, 511, 0.6, 0.91, 0.91, 0.93, true);
    cursorY -= 21;
  }

  // Financial / Line items summary if provided
  if (input.lineItems && input.lineItems.length > 0) {
    cursorY -= 10;
    drawRect(42, cursorY - 6, 511, 22, 0.11, 0.11, 0.125, true);
    drawText(54, cursorY, 9, 'F2', 'PAYMENT & FEE BREAKDOWN', 1, 1, 1);
    drawRightText(541, cursorY, 9, 'F2', 'AMOUNT (INR)', 1, 1, 1);
    cursorY -= 24;

    for (const item of input.lineItems.slice(0, 6)) {
      drawText(54, cursorY, 9.5, item.emphasis ? 'F2' : 'F1', item.label, 0.2, 0.2, 0.24);
      drawRightText(541, cursorY, 9.5, item.emphasis ? 'F2' : 'F1', item.amountLabel, 0.1, 0.1, 0.12);
      drawRect(42, cursorY - 7, 511, 0.6, 0.91, 0.91, 0.93, true);
      cursorY -= 20;
    }

    if (input.totalLabel && input.totalAmountLabel) {
      cursorY -= 6;
      drawRect(42, cursorY - 10, 511, 30, 0.984, 0.945, 0.949, true);
      drawRect(42, cursorY - 10, 511, 30, 0.886, 0.216, 0.267, false);
      drawText(56, cursorY, 11, 'F2', input.totalLabel, 0.1, 0.1, 0.12);
      drawRightText(541, cursorY, 12.5, 'F2', input.totalAmountLabel, 0.82, 0.16, 0.22);
      cursorY -= 26;
    }
  }

  // Footer band
  drawRect(42, 68, 511, 0.8, 0.87, 0.87, 0.9, true);
  const footers = input.footerLines && input.footerLines.length > 0
    ? input.footerLines
    : [
        'This is a computer-generated official record issued by Thali Mess & Tiffin Platform.',
        'Support: support@thali.store | Keep your Order Ref & Document Number handy for quick verification.',
      ];
  let fy = 52;
  for (const fLine of footers.slice(0, 3)) {
    drawText(42, fy, 8.2, 'F1', fLine, 0.42, 0.42, 0.47);
    fy -= 12;
  }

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
