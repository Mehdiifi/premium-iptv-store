// Dependency-free invoice PDF (A4, Helvetica/WinAnsi so French accents render).
const PAGE_W = 595;
const PAGE_H = 842;

function esc(text) {
  return String(text).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function textLine(x, y, text, size = 11, bold = false) {
  const font = bold ? '/F2' : '/F1';
  return `BT ${font} ${size} Tf 1 0 0 1 ${x} ${y} Tm (${esc(text)}) Tj ET\n`;
}

function rule(x1, y, x2) {
  return `0.85 w 0.75 0.75 0.8 RG ${x1} ${y} m ${x2} ${y} l S\n`;
}

/**
 * Build an invoice PDF.
 * @param {object} invoice {number, date, customer:{name,email,whatsapp}, items:[{label,detail,amount}],
 *                          subtotal, discount, total, status, paymentMethod, siteName, siteEmail, sitePhone}
 * @returns {Buffer}
 */
function buildInvoicePdf(invoice) {
  const M = 56;
  let content = '';
  // Header band
  content += '0.08 0.05 0.16 rg 0 762 595 80 re f\n';
  content += textLine(M, 802, invoice.siteName || 'Premium IPTV', 20, true);
  content += textLine(M, 782, 'Facture / Invoice', 11, false);
  content += textLine(PAGE_W - M - 120, 802, `N° ${invoice.number}`, 11, true);
  content += textLine(PAGE_W - M - 120, 782, invoice.date, 10, false);

  let y = 720;
  content += textLine(M, y, 'CLIENT', 9, true);
  y -= 16;
  content += textLine(M, y, invoice.customer.name, 11, false);
  y -= 14;
  content += textLine(M, y, invoice.customer.email, 10, false);
  y -= 14;
  content += textLine(M, y, invoice.customer.whatsapp || '', 10, false);

  content += textLine(340, 720, 'STATUT', 9, true);
  content += textLine(340, 704, invoice.status, 11, false);
  content += textLine(340, 688, `Paiement : ${invoice.paymentMethod}`, 10, false);

  y = 630;
  content += rule(M, y + 18, PAGE_W - M);
  content += textLine(M, y, 'DÉSIGNATION', 9, true);
  content += textLine(430, y, 'MONTANT', 9, true);
  y -= 22;
  for (const item of invoice.items) {
    content += textLine(M, y, item.label, 11, false);
    content += textLine(430, y, item.amount, 11, false);
    y -= 14;
    if (item.detail) {
      content += textLine(M, y, item.detail, 9, false);
      y -= 16;
    }
    y -= 4;
  }
  content += rule(M, y + 10, PAGE_W - M);
  y -= 8;
  content += textLine(340, y, 'Sous-total', 10, false);
  content += textLine(430, y, invoice.subtotal, 10, false);
  if (invoice.discount && invoice.discount !== '0,00 MAD') {
    y -= 16;
    content += textLine(340, y, 'Remise', 10, false);
    content += textLine(430, y, invoice.discount, 10, false);
  }
  y -= 22;
  content += textLine(340, y, 'TOTAL', 13, true);
  content += textLine(430, y, invoice.total, 13, true);

  content += rule(M, 150, PAGE_W - M);
  content += textLine(M, 132, invoice.siteName || 'Premium IPTV', 9, true);
  content += textLine(M, 118, [invoice.siteEmail, invoice.sitePhone].filter(Boolean).join('  ·  '), 9, false);
  content += textLine(M, 100, 'Merci pour votre confiance. Conservez cette facture.', 9, false);
  content += textLine(M, 86, invoice.footerNote || 'Document généré automatiquement.', 8, false);

  const stream = Buffer.from(content, 'latin1');
  const objects = [];
  objects.push('<< /Type /Catalog /Pages 2 0 R >>');
  objects.push('<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> /Contents 4 0 R >>`);
  objects.push(Buffer.concat([
    Buffer.from(`<< /Length ${stream.length} >>\nstream\n`, 'latin1'),
    stream,
    Buffer.from('\nendstream', 'latin1'),
  ]));
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');

  const chunks = [Buffer.from('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n', 'latin1')];
  let offset = chunks[0].length;
  const offsets = [];
  objects.forEach((body, i) => {
    offsets.push(offset);
    const head = Buffer.from(`${i + 1} 0 obj\n`, 'latin1');
    const bodyBuf = Buffer.isBuffer(body) ? body : Buffer.from(body, 'latin1');
    const tail = Buffer.from('\nendobj\n', 'latin1');
    chunks.push(head, bodyBuf, tail);
    offset += head.length + bodyBuf.length + tail.length;
  });
  const xrefStart = offset;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) xref += `${String(off).padStart(10, '0')} 00000 n \n`;
  xref += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  chunks.push(Buffer.from(xref, 'latin1'));
  return Buffer.concat(chunks);
}

module.exports = { buildInvoicePdf };
