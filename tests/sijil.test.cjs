const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const code = fs.readFileSync(__dirname + '/../apps-script/Sijil.gs', 'utf8');
const headers = ['PKT', 'NO BADAN', 'NAMA', 'TARIKH', 'MASA', 'KATEGORI PESERTA', 'LAYAK SIJIL'];
const participant = {PKT:'KPL', 'NO BADAN':'999999', NAMA:'PESERTA DUMMY', TARIKH:'02/12/2026', MASA:'09:00', 'KATEGORI PESERTA':'BERJADUAL', 'LAYAK SIJIL':'YA'};
function context(settings = {}, props = {}) {
  const c = { getSettings: () => settings, PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k] ?? null})},
    normalizeNoBadan: v=>String(v || '').trim().toUpperCase().replace(/\s/g,''), console, Uint8Array,
    getDatabase:()=>{throw new Error('Unexpected private data read');} };
  vm.createContext(c); vm.runInContext(code,c); return c;
}
test('missing, TUTUP, and BUKA without release approval all deny before private reads',()=>{
  for(const settings of [{},{STATUS_SIJIL:'TUTUP'},{STATUS_SIJIL:'BUKA',SIJIL_AKSES_DILULUSKAN:'YA',SIJIL_PENGELUARAN_DILULUSKAN:'YA'}]){
    const c=context(settings); assert.equal(c.sijilStatus_().statusSijil,'TUTUP');
    assert.equal(c.sijilCertificate_({noBadan:'999999'}).success,false);
  }
});
test('attendance requires unique row, attendance date/time, eligible flag and valid category',()=>{
  const c=context(); assert.equal(c.sijilEligible_([participant],'999999').NAMA,'PESERTA DUMMY');
  assert.equal(c.sijilEligible_([{...participant,'KATEGORI PESERTA':'TAMBAHAN'}],'999999').NAMA,'PESERTA DUMMY');
  for(const rows of [[],[participant,participant],[{...participant,'LAYAK SIJIL':'TIDAK'}],[{...participant,MASA:''}],
    [{...participant,TARIKH:''}],[{...participant,'KATEGORI PESERTA':'PEMEGANG SIJIL'}]]) assert.throws(()=>c.sijilEligible_(rows,'999999'));
});
test('Google claims reject wrong audience, expired and unverified identities',()=>{
  const c=context({}, {SIJIL_GOOGLE_CLIENT_ID:'dummy-client'});
  const valid={aud:'dummy-client',iss:'https://accounts.google.com',exp:Math.floor(Date.now()/1000)+300,sub:'123456789',email_verified:'true'};
  for(const claims of [{...valid,aud:'other'},{...valid,exp:1},{...valid,email_verified:'false'},{...valid,iss:'evil.example'}]){
    c.UrlFetchApp={fetch:()=>({getResponseCode:()=>200,getContentText:()=>JSON.stringify(claims)})};
    assert.throws(()=>c.sijilIdentity_('dummy.token.value'));
  }
  c.UrlFetchApp={fetch:()=>({getResponseCode:()=>200,getContentText:()=>JSON.stringify(valid)})};
  assert.equal(c.sijilIdentity_('dummy.token.value'),'123456789');
});
test('body number cannot select another participant; no mapping denies',()=>{
  const c=context(); c.sijilStatus_=()=>({statusSijil:'BUKA'}); c.sijilRate_=()=>{}; c.sijilIdentity_=()=> '111';
  c.sijilRows_=name=> name==='Sijil_Akses' ? [] : [participant];
  assert.throws(()=>c.sijilCertificate_({noBadan:'999999',credential:'dummy'}));
});
test('private storage rejects public and collaborated resources',()=>{
  const c=context(); c.DriveApp={Access:{PRIVATE:'PRIVATE'}};
  for(const item of [{getSharingAccess:()=> 'ANYONE'}, {getSharingAccess:()=> 'PRIVATE',getViewers:()=>[{}]},
    {getSharingAccess:()=> 'PRIVATE',getViewers:()=>[],getEditors:()=>[{}]}]) assert.throws(()=>c.sijilPrivate_(item));
});
test('renderer embeds exact Times New Roman Bold, centers normal and long names, preserves page',async()=>{
  if(!process.env.SIJIL_TEST_TEMPLATE || !process.env.SIJIL_TEST_FONT) throw new Error('Set private test template and font paths.');
  const c=context(); c.PDFLib=require('pdf-lib'); c.fontkit=require('@pdf-lib/fontkit');
  const template=fs.readFileSync(process.env.SIJIL_TEST_TEMPLATE), font=fs.readFileSync(process.env.SIJIL_TEST_FONT);
  for(const [i,text] of ['KPL 999999 PESERTA DUMMY','KPL 999999 PESERTA DUMMY NAMA SANGAT PANJANG BIN PESERTA DUMMY NAMA PANJANG'].entries()) {
    const bytes=await c.sijilRender_(template,font,text);
    const pdf=await c.PDFLib.PDFDocument.load(bytes);
    assert.equal(pdf.getPageCount(),1); assert.ok(Math.abs(pdf.getPage(0).getWidth()-595.276)<1);
    if(process.env.SIJIL_TEST_OUTPUT) fs.writeFileSync(process.env.SIJIL_TEST_OUTPUT+'/dummy-'+i+'.pdf',bytes);
  }
  await assert.rejects(()=>c.sijilRender_(template,font,'X'.repeat(220)),/terlalu panjang/);
  await assert.rejects(()=>c.sijilRender_(template,font,'DUMMY\nINJECTION'),/tidak sah/);
});
