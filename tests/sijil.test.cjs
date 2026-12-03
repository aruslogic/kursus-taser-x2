const {test}=require('node:test');
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const code=fs.readFileSync(__dirname+'/../apps-script/Sijil.gs','utf8');
const id='DUMMY_FILE_1234567890';
const headers=['NO BADAN','LAYAK SIJIL','TARIKH','MASA','LINK SIJIL'];
const row=['099999','YA','03/12/2026','09:00','https://drive.google.com/file/d/'+id+'/view?usp=sharing'];
function setup(rows=[headers,row],status='BUKA',rich=null){
 let reads=0;
 const sheet={getDataRange:()=>({getDisplayValues:()=>rows}),getRange:()=>({getRichTextValue:()=>rich})};
 const c={getSettings:()=>({STATUS_SIJIL:status}),normalizeNoBadan:v=>String(v||'').trim().toUpperCase().replace(/\s+/g,''),getDatabase:()=>{reads++;return {getSheetByName:()=>sheet}}};
 vm.createContext(c);vm.runInContext(code,c);return {c,reads:()=>reads};
}
test('TUTUP denies before private reads',()=>{const x=setup(undefined,'TUTUP');assert.equal(x.c.sijilCertificate_({noBadan:'099999'}).success,false);assert.equal(x.reads(),0)});
test('eligible unique lookup returns only canonical Drive links',()=>{const {c}=setup();const r=c.sijilCertificate_({noBadan:' 099999 ',fileId:'ignored'});assert.equal(r.viewUrl,'https://drive.google.com/file/d/'+id+'/view');assert.equal(r.downloadUrl,'https://drive.google.com/uc?export=download&id='+id);assert.deepEqual(Object.keys(r).sort(),['downloadUrl','participant','success','viewUrl'])});
test('G/ body numbers and leading zeros are preserved',()=>{const r=[...row];r[0]='G/012345';assert.equal(setup([headers,r]).c.sijilCertificate_({noBadan:'g/012345'}).success,true)});
test('missing, duplicate, ineligible, no attendance or no link deny',()=>{for(const rows of [[headers],[headers,row,row],...[1,2,3,4].map(i=>{const r=[...row];r[i]='';return [headers,r]})]) assert.equal(setup(rows).c.sijilCertificate_({noBadan:'099999'}).success,false)});
test('malformed No Badan and headers deny',()=>{for(const d of [null,{}, {noBadan:99999},{noBadan:'<script>'},{noBadan:'1'.repeat(31)}])assert.equal(setup().c.sijilCertificate_(d).success,false);assert.equal(setup([headers.slice(0,4),row]).c.sijilCertificate_({noBadan:'099999'}).success,false)});
test('only exact HTTPS Drive file links accepted',()=>{const c=setup().c;for(const v of ['javascript:alert(1)','https://evil.example/file/d/'+id,'https://drive.google.com.evil.example/file/d/'+id,'http://drive.google.com/file/d/'+id,'https://drive.google.com/drive/folders/'+id])assert.equal(c.sijilDriveId_(v),null);for(const v of ['https://drive.google.com/open?id='+id,'https://drive.google.com/uc?export=download&id='+id])assert.equal(c.sijilDriveId_(v),id)});
test('rich cell hyperlink supported',()=>{const r=[...row];r[4]='Sijil';const rich={getLinkUrl:()=>row[4]};assert.equal(setup([headers,r],'BUKA',rich).c.sijilCertificate_({noBadan:'099999'}).success,true)});

test('G-prefixed numbers match with or without slash in both input and sheet',()=>{for(const stored of ['G/012345','G012345'])for(const input of ['G/012345','G012345']){const r=[...row];r[0]=stored;assert.equal(setup([headers,r]).c.sijilCertificate_({noBadan:input}).success,true)}});

test('only matched participant details are returned; extra columns are excluded',()=>{const h=[...headers,'PKT','NAMA','BAHAGIAN','PRIVATE'];const r=[...row,'KPL','PESERTA DUMMY','BAHAGIAN DUMMY','do not expose'];const result=setup([h,r]).c.sijilCertificate_({noBadan:'099999'});assert.deepEqual(JSON.parse(JSON.stringify(result.participant)),{pkt:'KPL',noBadan:'099999',nama:'PESERTA DUMMY',bahagian:'BAHAGIAN DUMMY'});assert.equal(JSON.stringify(result).includes('do not expose'),false);assert.equal(setup([h,r]).c.sijilCertificate_({noBadan:'000000'}).participant,undefined)});

test('attendance search and register each use one server request without location',async()=>{
 const elements=new Map();
 const element=id=>{if(!elements.has(id))elements.set(id,{value:'999999',textContent:'Button',dataset:{},hidden:true,disabled:false,reset(){},classList:{toggle(){},remove(){}}});return elements.get(id)};
 const calls=[];
 const c={document:{getElementById:element,querySelectorAll:()=>[],addEventListener(){}},window:{scrollTo(){}},CONFIG:{API_URL:'https://example.test/exec'},URL,
 fetch:async(url,options)=>{calls.push(options);return {ok:true,json:async()=>({success:false,message:'Pendaftaran kehadiran ditutup.'})}},console};
 vm.createContext(c);vm.runInContext(fs.readFileSync(__dirname+'/../app.js','utf8'),c);
 await c.searchParticipant({preventDefault(){}});
 assert.equal(calls.length,1);assert.equal(calls[0].method,'POST');assert.deepEqual(Object.keys(JSON.parse(calls[0].body)).sort(),['action','noBadan']);
 assert.equal(element('messageBox').textContent,'Pendaftaran kehadiran ditutup.');
 calls.length=0;
 await vm.runInContext("selectedParticipant={noBadan:'999999'};registerParticipant(false)",c);
 assert.equal(calls.length,1);assert.deepEqual(Object.keys(JSON.parse(calls[0].body)).sort(),['action','noBadan']);
 assert.equal(element('messageBox').textContent,'Pendaftaran kehadiran ditutup.');
});
test('certificate form is immediate, no startup request, and server closed response still denies',async()=>{
 const elements=new Map();const element=id=>{if(!elements.has(id))elements.set(id,{value:'999999',textContent:'',hidden:true,listeners:{},addEventListener(name,fn){this.listeners[name]=fn},removeAttribute(){}});return elements.get(id)};
 let requests=0;
 const c={document:{getElementById:element},window:{addEventListener(){},open(){}},CONFIG:{API_URL:'https://example.test/exec'},AbortController,setTimeout,clearTimeout,
 fetch:async()=>{requests++;return {ok:true,json:async()=>({success:false,message:'Akses sijil digital belum dibuka.'})}}};
 vm.createContext(c);vm.runInContext(fs.readFileSync(__dirname+'/../sijil.js','utf8'),c);
 assert.equal(requests,0);assert.equal(element('sijilForm').hidden,false);
 await element('sijilForm').listeners.submit({preventDefault(){}});
 assert.equal(requests,1);assert.equal(element('sijilResult').hidden,true);assert.equal(element('sijilMessage').textContent,'Akses sijil digital belum dibuka.');
});
