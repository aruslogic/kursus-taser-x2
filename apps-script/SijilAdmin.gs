/** One-time preparation after explicit approval. Does not issue PDFs or open access. */
function sijilPrepareApproved() {
  const actor = Session.getActiveUser().getEmail();
  const p = PropertiesService.getScriptProperties();
  const configuredAdmin = p.getProperty('SIJIL_ADMIN_EMAIL');
  if (!actor || (configuredAdmin && configuredAdmin !== actor)) return sijilDeny_();
  const s = getSettings();
  if (s.STATUS_SIJIL !== 'TUTUP' || s.SIJIL_AKSES_DILULUSKAN !== 'YA' ||
      s.SIJIL_PENGELUARAN_DILULUSKAN !== 'YA' || !s.SIJIL_KELULUSAN_RUJUKAN) return sijilDeny_();
  const schemas = {
    Sijil_Akses: ['GOOGLE_SUB', 'NO BADAN', 'AKTIF'],
    Sijil_Pengeluaran: ['NO BADAN', 'KELULUSAN'],
    Sijil_Rekod: ['NO BADAN', 'FILE_ID', 'VERSI', 'IDENTITI', 'STATUS', 'DIJANA_PADA']
  };
  const ss = getDatabase();
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    for (const name of Object.keys(schemas)) {
      let sheet = ss.getSheetByName(name);
      if (!sheet) sheet = ss.insertSheet(name);
      const headers = schemas[name];
      if (sheet.getLastRow() === 0) {
        sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
        sheet.setFrozenRows(1);
        sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
        // Text prevents Google subject IDs and leading-zero body numbers losing precision.
        sheet.getRange(2, 1, sheet.getMaxRows() - 1, headers.length).setNumberFormat('@');
      } else {
        const actual = sheet.getRange(1, 1, 1, headers.length).getDisplayValues()[0];
        if (JSON.stringify(actual) !== JSON.stringify(headers)) throw new Error('Skema sijil tidak sepadan; tiada data ditulis semula.');
      }
    }
    p.setProperty('SIJIL_ADMIN_EMAIL', actor);
    p.setProperty('SIJIL_ISSUANCE_APPROVAL_REF', s.SIJIL_KELULUSAN_RUJUKAN);
    if (s.SIJIL_GOOGLE_CLIENT_ID) p.setProperty('SIJIL_GOOGLE_CLIENT_ID', s.SIJIL_GOOGLE_CLIENT_ID);
    // SIJIL_RELEASE_APPROVED remains absent. Do not create mappings or issuance rows here.
    SpreadsheetApp.flush();
    console.log('Persediaan sijil selesai. Akses kekal TUTUP.');
  } finally { lock.releaseLock(); }
}

/** Actual V8 async smoke test: creates no Drive file and reads no participant data. */
async function sijilRuntimeSmokeTest() {
  if (typeof PDFLib === 'undefined' || typeof fontkit === 'undefined') throw new Error('Runtime tidak tersedia.');
  const pdf = await PDFLib.PDFDocument.create();
  const page = pdf.addPage([595.276, 841.89]);
  const font = await pdf.embedFont(PDFLib.StandardFonts.Helvetica);
  page.drawText('DUMMY RUNTIME TEST', { x: 100, y: 563, size: 15, font });
  const bytes = await pdf.save({ useObjectStreams: false, objectsPerTick: Infinity });
  const reopened = await PDFLib.PDFDocument.load(bytes);
  if (reopened.getPageCount() !== 1 || bytes.length < 100) throw new Error('Ujian runtime gagal.');
  console.log('LULUS: runtime PDF async. Tiada fail Drive atau sijil sebenar dijana.');
}

