/** Run once in editor. Adds only a blank link column; never opens certificates. */
function sijilPrepareLinks() {
  const ss = getDatabase(), sheet = ss.getSheetByName('Kehadiran');
  if (!sheet || getSettings().STATUS_SIJIL !== 'TUTUP') throw new Error('Pastikan STATUS_SIJIL=TUTUP.');
  const headers = sheet.getRange(1,1,1,sheet.getLastColumn()).getDisplayValues()[0].map(v => String(v).trim().toUpperCase());
  if (!headers.includes('LINK SIJIL')) {
    const c = sheet.getLastColumn() + 1;
    if (c > sheet.getMaxColumns()) sheet.insertColumnAfter(sheet.getMaxColumns());
    sheet.getRange(1,c).setValue('LINK SIJIL').setFontWeight('bold');
    sheet.setColumnWidth(c,350);
  }
  // Keep old empty admin tabs hidden; never delete participant or certificate records.
  for (const name of ['Sijil_Akses','Sijil_Pengeluaran','Sijil_Rekod']) {
    const old = ss.getSheetByName(name);
    if (old && old.getLastRow() <= 1) old.hideSheet();
  }
  const obsolete = ['SIJIL_FONT_SIZE','SIJIL_AKSES_DILULUSKAN','SIJIL_PENGELUARAN_DILULUSKAN','SIJIL_TEMPLATE_ID','SIJIL_FOLDER_ID','SIJIL_TEMPLATE_VERSION','SIJIL_KELULUSAN_RUJUKAN','SIJIL_GOOGLE_CLIENT_ID'];
  const settings = ss.getSheetByName('Tetapan');
  const values = settings.getDataRange().getDisplayValues();
  values.forEach((r,i) => { if (obsolete.includes(String(r[0]).trim())) settings.getRange(i+1,1,1,2).clearContent(); });
  const props = PropertiesService.getScriptProperties();
  for (const key of ['SIJIL_ADMIN_EMAIL','SIJIL_FONT_FILE_ID','SIJIL_GOOGLE_CLIENT_ID','SIJIL_ISSUANCE_APPROVAL_REF','SIJIL_RELEASE_APPROVED']) props.deleteProperty(key);
  SpreadsheetApp.flush();
  console.log('LINK SIJIL tersedia. Modul lama dinyahaktifkan. Status kekal TUTUP.');
}
