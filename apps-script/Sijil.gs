/** Isolated certificate module. No public template/file IDs or participant search. */
function sijilStatus_() {
  const s = getSettings();
  const approved = PropertiesService.getScriptProperties().getProperty('SIJIL_RELEASE_APPROVED') === 'YA';
  const open = approved && s.STATUS_SIJIL === 'BUKA' &&
    s.SIJIL_AKSES_DILULUSKAN === 'YA' && s.SIJIL_PENGELUARAN_DILULUSKAN === 'YA';
  return { success: true, statusSijil: open ? 'BUKA' : 'TUTUP' };
}

function sijilDeny_() { throw new Error('Sijil tidak tersedia. Sila hubungi urus setia.'); }

function sijilRows_(name) {
  const sheet = getDatabase().getSheetByName(name);
  if (!sheet) return sijilDeny_();
  const rows = sheet.getDataRange().getDisplayValues();
  const headers = rows.shift().map(h => String(h).trim().toUpperCase());
  if (new Set(headers).size !== headers.length) return sijilDeny_();
  return rows.filter(r => r.some(Boolean)).map(r => Object.fromEntries(headers.map((h, i) => [h, String(r[i] || '').trim()])));
}

function sijilEligible_(rows, no) {
  const found = rows.filter(r => normalizeNoBadan(r['NO BADAN']) === no);
  if (found.length !== 1) return sijilDeny_();
  const r = found[0];
  if (r['LAYAK SIJIL'] !== 'YA' || !r.TARIKH || !r.MASA || !r.PKT || !r.NAMA ||
      !['BERJADUAL', 'TAMBAHAN'].includes(r['KATEGORI PESERTA'])) return sijilDeny_();
  return r;
}

function sijilRate_() {
  // Global budget before identity verification prevents unbounded tokeninfo requests.
  const lock = LockService.getScriptLock(); lock.waitLock(5000);
  try {
    const cache = CacheService.getScriptCache();
    const key = 'SIJIL_REQUEST_' + Math.floor(Date.now() / 60000);
    const count = Number(cache.get(key) || 0);
    if (count >= 30) return sijilDeny_();
    cache.put(key, String(count + 1), 65);
  } finally { lock.releaseLock(); }
}

function sijilIdentity_(token) {
  const client = PropertiesService.getScriptProperties().getProperty('SIJIL_GOOGLE_CLIENT_ID');
  if (!client || typeof token !== 'string' || token.length > 4096 || !/^[\w.-]+$/.test(token)) return sijilDeny_();
  // Google verifies the signature. Never decode a JWT and trust its claims locally.
  const response = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(token),
    { muteHttpExceptions: true, followRedirects: false });
  if (response.getResponseCode() !== 200) return sijilDeny_();
  const claims = JSON.parse(response.getContentText());
  if (claims.aud !== client || !['accounts.google.com', 'https://accounts.google.com'].includes(claims.iss) ||
      Number(claims.exp) <= Date.now() / 1000 || !/^\d+$/.test(String(claims.sub)) ||
      !(claims.email_verified === true || claims.email_verified === 'true')) return sijilDeny_();
  return String(claims.sub);
}

function sijilCertificate_(data) {
  // Closed gate BEFORE reads of identity, attendance, files or bytes.
  if (sijilStatus_().statusSijil !== 'BUKA') return { success: false, message: 'Akses sijil digital belum dibuka.' };
  sijilRate_();
  const sub = sijilIdentity_(data.credential);
  const access = sijilRows_('Sijil_Akses').filter(r => r.GOOGLE_SUB === sub && r.AKTIF === 'YA');
  if (access.length !== 1) return sijilDeny_();
  const no = normalizeNoBadan(access[0]['NO BADAN']);
  // The authenticated subject chooses the record; client-supplied No. Badan is ignored.
  const attendance = sijilEligible_(sijilRows_('Kehadiran'), no);
  const s = getSettings();
  const records = sijilRows_('Sijil_Rekod').filter(r => normalizeNoBadan(r['NO BADAN']) === no &&
    r.VERSI === s.SIJIL_TEMPLATE_VERSION && r.STATUS === 'DILULUSKAN');
  if (!s.SIJIL_TEMPLATE_VERSION || records.length !== 1) return sijilDeny_();
  const record = records[0];
  if (record.IDENTITI !== [attendance.PKT, no, attendance.NAMA].join(' ')) return sijilDeny_();
  if (!record.FILE_ID || record.FILE_ID === s.SIJIL_TEMPLATE_ID) return sijilDeny_();
  const file = DriveApp.getFileById(record.FILE_ID);
  sijilPrivate_(file);
  const folder = DriveApp.getFolderById(s.SIJIL_FOLDER_ID); sijilPrivate_(folder);
  const parents = file.getParents(); let inFolder = false;
  while (parents.hasNext()) if (parents.next().getId() === folder.getId()) inFolder = true;
  if (!inFolder || file.isTrashed() || file.getMimeType() !== 'application/pdf' || file.getSize() > 15000000) return sijilDeny_();
  if (sijilStatus_().statusSijil !== 'BUKA') return sijilDeny_();
  return { success: true, pdf: Utilities.base64Encode(file.getBlob().getBytes()), filename: 'Sijil.pdf' };
}

function sijilPrivate_(item) {
  // Fail closed on public/domain links and on any explicit collaborators.
  // Intended storage owner is the Apps Script deployer; recipients receive bytes only after auth.
  if (item.getSharingAccess() !== DriveApp.Access.PRIVATE || item.getViewers().length || item.getEditors().length) return sijilDeny_();
}

/** Admin-only editor entry. Never route this function through doGet/doPost. */
async function sijilGenerateApprovedBatch() {
  const p = PropertiesService.getScriptProperties();
  const actor = Session.getActiveUser().getEmail();
  if (!actor || actor !== p.getProperty('SIJIL_ADMIN_EMAIL')) return sijilDeny_();
  const s = getSettings();
  if (s.STATUS_SIJIL !== 'TUTUP' || s.SIJIL_PENGELUARAN_DILULUSKAN !== 'YA' ||
      !String(p.getProperty('SIJIL_ISSUANCE_APPROVAL_REF') || '').trim() || !s.SIJIL_TEMPLATE_VERSION) return sijilDeny_();
  if (typeof PDFLib === 'undefined' || typeof fontkit === 'undefined') throw new Error('Pasang runtime PDF yang telah diuji dahulu.');
  const folder = DriveApp.getFolderById(s.SIJIL_FOLDER_ID); sijilPrivate_(folder);
  const template = DriveApp.getFileById(s.SIJIL_TEMPLATE_ID); sijilPrivate_(template);
  const fontFile = DriveApp.getFileById(p.getProperty('SIJIL_FONT_FILE_ID')); sijilPrivate_(fontFile);
  const sheet = getDatabase().getSheetByName('Sijil_Rekod');
  if (!sheet) throw new Error('Sediakan Sijil_Rekod mengikut skema.');
  const requests = sijilRows_('Sijil_Pengeluaran').filter(r => r.KELULUSAN === 'YA');
  for (const request of requests) {
    const no = normalizeNoBadan(request['NO BADAN']);
    const row = sijilEligible_(sijilRows_('Kehadiran'), no);
    const identity = [row.PKT, no, row.NAMA].join(' ');
    const existing = sijilRows_('Sijil_Rekod').filter(r => normalizeNoBadan(r['NO BADAN']) === no && r.VERSI === s.SIJIL_TEMPLATE_VERSION);
    if (existing.length) continue; // Never silently regenerate/reissue or overwrite approved files.
    const bytes = await sijilRender_(new Uint8Array(template.getBlob().getBytes().map(b => b & 255)),
      new Uint8Array(fontFile.getBlob().getBytes().map(b => b & 255)), identity);
    const lock = LockService.getScriptLock(); lock.waitLock(10000);
    try {
      if (sijilRows_('Sijil_Rekod').some(r => normalizeNoBadan(r['NO BADAN']) === no && r.VERSI === s.SIJIL_TEMPLATE_VERSION)) continue;
      const latest = getSettings();
      if (latest.STATUS_SIJIL !== 'TUTUP' || latest.SIJIL_PENGELUARAN_DILULUSKAN !== 'YA') return sijilDeny_();
      const current = sijilEligible_(sijilRows_('Kehadiran'), no);
      if ([current.PKT, no, current.NAMA].join(' ') !== identity) return sijilDeny_();
      sijilPrivate_(folder);
      const file = folder.createFile(Utilities.newBlob(Array.from(bytes, b => b > 127 ? b - 256 : b), 'application/pdf', Utilities.getUuid() + '.pdf'));
      sijilPrivate_(file);
      // DRAF requires admin visual review before DILULUSKAN; no personal data in logs.
      sheet.appendRow([no, file.getId(), s.SIJIL_TEMPLATE_VERSION, identity, 'DRAF', new Date()]);
      SpreadsheetApp.flush();
    } finally { lock.releaseLock(); }
  }
}

/** Shared pure PDF renderer, tested in Node. Runtime dependencies are pinned, never fetched/eval'd live. */
async function sijilRender_(templateBytes, fontBytes, identity) {
  if (typeof identity !== 'string' || !identity.trim() || identity.length > 220 || /[\r\n\x00-\x1f]/.test(identity)) throw new Error('Identiti sijil tidak sah.');
  const pdf = await PDFLib.PDFDocument.load(templateBytes, { updateMetadata: false });
  if (pdf.getPageCount() !== 1) throw new Error('Templat mesti satu halaman A4.');
  const page = pdf.getPage(0), size = page.getSize();
  if (Math.abs(size.width - 595.276) > 1 || Math.abs(size.height - 841.89) > 1 || page.getRotation().angle !== 0) throw new Error('Saiz atau orientasi templat tidak sah.');
  pdf.registerFontkit(fontkit);
  const font = await pdf.embedFont(fontBytes, { subset: true });
  const text = identity.trim().replace(/ +/g, ' ');
  const maxWidth = 470;
  const fontSize = Math.min(15, maxWidth / font.widthOfTextAtSize(text, 1));
  if (fontSize < 9) throw new Error('Nama terlalu panjang; semakan manual diperlukan.');
  const width = font.widthOfTextAtSize(text, fontSize);
  page.drawText(text, { x: (size.width - width) / 2, y: 563, size: fontSize, font, color: PDFLib.rgb(0, 0, 0) });
  return pdf.save({ useObjectStreams: false, objectsPerTick: Infinity });
}
