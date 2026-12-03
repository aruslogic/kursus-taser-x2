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
/** Read-only audit; test settings affect only this editor execution. */
function sijilAuditLinks(){
 const settings=getSettings();if(settings.STATUS_SIJIL!=='TUTUP')throw new Error('Audit memerlukan TUTUP.');
 const originalSettings=getSettings;
 const sheet=getDatabase().getSheetByName('Kehadiran'),rows=sheet.getDataRange().getDisplayValues();
 const headers=rows.shift().map(v=>String(v).trim().toUpperCase());
 const noCol=headers.indexOf('NO BADAN'),linkCol=headers.indexOf('LINK SIJIL');
 if([noCol,linkCol].some(v=>v<0))throw new Error('Tajuk lajur tidak lengkap.');
 let filled=0,passed=0;const problems=[],seen=new Set();
 try{
 getSettings=()=>Object.assign({},settings,{STATUS_SIJIL:'BUKA'});
 rows.forEach((row,i)=>{
 if(!String(row[linkCol]||'').trim())return;filled++;
 try{
 const no=normalizeNoBadan(row[noCol]),result=sijilCertificate_({noBadan:no});
 if(!result.success)throw new Error('Padanan/kelayakan/pautan tidak sah');
 const id=sijilDriveId_(result.viewUrl);if(seen.has(id))throw new Error('Pautan berulang');seen.add(id);
 const file=DriveApp.getFileById(id);
 if(file.isTrashed()||file.getMimeType()!=='application/pdf')throw new Error('Bukan PDF aktif');
 if(!file.getName().toUpperCase().includes(no.replace('/','')))throw new Error('No Badan tidak sepadan dengan nama fail');
 if(![DriveApp.Access.ANYONE_WITH_LINK,DriveApp.Access.ANYONE].includes(file.getSharingAccess()))throw new Error('Perkongsian belum dibuka');
 passed++;
 }catch(e){problems.push('Baris '+(i+2)+': '+e.message);}
 });
 console.log('AUDIT: '+filled+' pautan diisi; '+passed+' lulus; '+problems.length+' perlu semakan. STATUS_SIJIL kekal TUTUP.');
 problems.forEach(v=>console.log(v));
 }finally{getSettings=originalSettings;}
}
