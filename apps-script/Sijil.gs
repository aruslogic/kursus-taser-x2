/** Owner-approved No Badan lookup for manually prepared Drive certificates. */
function sijilStatus_() {
  return { success: true, statusSijil: getSettings().STATUS_SIJIL === 'BUKA' ? 'BUKA' : 'TUTUP' };
}
function sijilUnavailable_() {
  return { success: false, message: 'Sijil anda belum tersedia. Sila hubungi urus setia.' };
}
function sijilDriveId_(value) {
  const text = String(value || '').trim();
  const match = text.match(/^https:\/\/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]{10,200})(?:\/[^?#]*)?(?:[?#].*)?$/) ||
    text.match(/^https:\/\/drive\.google\.com\/(?:open|uc)\?(?:[^#]*&)?id=([A-Za-z0-9_-]{10,200})(?:&[^#]*)?(?:#.*)?$/);
  return match ? match[1] : null;
}
function sijilCertificate_(data) {
  if (sijilStatus_().statusSijil !== 'BUKA') return { success: false, message: 'Akses sijil digital belum dibuka.' };
  if (!data || typeof data.noBadan !== 'string' || data.noBadan.length > 30) return sijilUnavailable_();
  const no = normalizeNoBadan(data.noBadan).replace('/', '');
  if (!/^G?\d{4,8}$/.test(no)) return sijilUnavailable_();
  const sheet = getDatabase().getSheetByName('Kehadiran');
  if (!sheet) return sijilUnavailable_();
  const range = sheet.getDataRange();
  const rows = range.getDisplayValues();
  if (!rows.length) return sijilUnavailable_();
  const headers = rows[0].map(h => String(h).trim().toUpperCase());
  const required = ['NO BADAN', 'LAYAK SIJIL', 'TARIKH', 'MASA', 'LINK SIJIL'];
  if (required.some(h => headers.filter(v => v === h).length !== 1)) return sijilUnavailable_();
  const col = h => headers.indexOf(h);
  const matches = rows.slice(1).map((r,i) => ({r, row:i+2})).filter(v => normalizeNoBadan(v.r[col('NO BADAN')]).replace('/', '') === no);
  if (matches.length !== 1) return sijilUnavailable_();
  const found = matches[0], r = found.r;
  if (String(r[col('LAYAK SIJIL')]).trim().toUpperCase() !== 'YA' || !r[col('TARIKH')] || !r[col('MASA')]) return sijilUnavailable_();
  const cell = sheet.getRange(found.row, col('LINK SIJIL') + 1);
  const rich = cell.getRichTextValue();
  let link = rich && rich.getLinkUrl();
  if (!link && rich) {
    const links = [...new Set(rich.getRuns().map(run => run.getLinkUrl()).filter(Boolean))];
    if (links.length === 1) link = links[0];
  }
  const id = sijilDriveId_(link || r[col('LINK SIJIL')]);
  // Return only the matched participant fields; never expose the participant list or template.
  if (!id || id === getSettings().SIJIL_TEMPLATE_ID) return sijilUnavailable_();
  if (sijilStatus_().statusSijil !== 'BUKA') return sijilUnavailable_();
  return { success: true, participant: {pkt: String(r[col('PKT')] || '').trim(), noBadan: String(r[col('NO BADAN')] || '').trim(), nama: String(r[col('NAMA')] || '').trim(), bahagian: String(r[col('BAHAGIAN')] || '').trim()}, viewUrl: 'https://drive.google.com/file/d/' + id + '/view',
    downloadUrl: 'https://drive.google.com/uc?export=download&id=' + id };
}
