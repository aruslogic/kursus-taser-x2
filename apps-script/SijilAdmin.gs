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
  const obsolete = ['SIJIL_FONT_SIZE','SIJIL_AKSES_DILULUSKAN','SIJIL_PENGELUARAN_DILULUSKAN','SIJIL_FOLDER_ID','SIJIL_TEMPLATE_VERSION','SIJIL_KELULUSAN_RUJUKAN','SIJIL_GOOGLE_CLIENT_ID'];
  const settings = ss.getSheetByName('Tetapan');
  const values = settings.getDataRange().getDisplayValues();
  values.forEach((r,i) => { if (obsolete.includes(String(r[0]).trim())) settings.getRange(i+1,1,1,2).clearContent(); });
  const props = PropertiesService.getScriptProperties();
  for (const key of ['SIJIL_ADMIN_EMAIL','SIJIL_FONT_FILE_ID','SIJIL_GOOGLE_CLIENT_ID','SIJIL_ISSUANCE_APPROVAL_REF','SIJIL_RELEASE_APPROVED']) props.deleteProperty(key);
  SpreadsheetApp.flush();
  console.log('LINK SIJIL tersedia. Modul lama dinyahaktifkan. Status kekal TUTUP.');
}
/** Dummy-only verification; does not edit Sheets or share Drive files. */
function sijilTestDummy(){
 const originalSettings=getSettings, originalDatabase=getDatabase;
 let reads=0, state='BUKA';
 const headers=['NO BADAN','LAYAK SIJIL','TARIKH','MASA','LINK SIJIL'];
 const row=['099999','YA','03/12/2026','09:00','https://drive.google.com/file/d/DUMMY_FILE_1234567890/view'];
 let rows=[headers,row];
 const check=(ok)=>{if(!ok)throw new Error('Ujian dummy gagal.');};
 try{
 getSettings=()=>({STATUS_SIJIL:state});
 getDatabase=()=>{reads++;return {getSheetByName:()=>({getDataRange:()=>({getDisplayValues:()=>rows}),getRange:()=>({getRichTextValue:()=>null})})};};
 check(sijilCertificate_({noBadan:'099999'}).viewUrl===row[4]);
 check(!sijilCertificate_({noBadan:'000000'}).success);
 rows=[headers,row,row];check(!sijilCertificate_({noBadan:'099999'}).success);
 rows=[headers,[...row]];rows[1][1]='TIDAK';check(!sijilCertificate_({noBadan:'099999'}).success);
 rows=[headers,[...row]];rows[1][4]='';check(!sijilCertificate_({noBadan:'099999'}).success);
 state='TUTUP';reads=0;check(!sijilCertificate_({noBadan:'099999'}).success && reads===0);
 console.log('LULUS: padanan, tiada rekod, rekod berganda, tidak layak, pautan kosong dan TUTUP. Tiada data sebenar diubah.');
 }finally{getSettings=originalSettings;getDatabase=originalDatabase;}
}
