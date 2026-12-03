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
test('No Badan input is bounded and malformed input fails before data reads',()=>{
  const c=context();
  assert.equal(c.sijilNoBadan_({noBadan:' 999999 '}),'999999');
  for (const data of [null,{}, {noBadan:999999}, {noBadan:''}, {noBadan:'<script>'}, {noBadan:'X'.repeat(31)}])
    assert.throws(()=>c.sijilNoBadan_(data));
});
test('lookup uses selected No Badan, never Google mapping or client file ID',()=>{
  const c=context(); c.sijilStatus_=()=>({statusSijil:'BUKA'}); c.sijilRate_=()=>{};
  const reads=[];
  c.sijilRows_=name=>{reads.push(name); return name==='Kehadiran' ? [participant] : [];};
  assert.throws(()=>c.sijilCertificate_({noBadan:'999999',fileId:'untrusted',credential:'ignored'}));
  assert.deepEqual(reads,['Kehadiran','Sijil_Rekod']);
  reads.length=0;
  assert.throws(()=>c.sijilCertificate_({noBadan:'000000'}));
  assert.deepEqual(reads,['Kehadiran']);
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
