const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'), vm=require('node:vm');
test('approved preparation creates empty certificate tabs once and never releases access',()=>{
  const tabs={},props={},writes=[];
  const ss={getSheetByName:n=>tabs[n]||null,insertSheet:n=>tabs[n]={
    headers:null,getLastRow(){return this.headers?1:0;},getMaxRows:()=>1000,setFrozenRows:()=>{},
    getRange(){const self=this;return {setValues(v){self.headers=v[0];writes.push(n);},getDisplayValues:()=>[self.headers],setFontWeight:()=>{},setNumberFormat:()=>{}};}
  }};
  const c={console,Session:{getActiveUser:()=>({getEmail:()=> 'admin@example.invalid'})},
    PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null,setProperty:(k,v)=>props[k]=v})},
    getSettings:()=>({STATUS_SIJIL:'TUTUP',SIJIL_AKSES_DILULUSKAN:'YA',SIJIL_PENGELUARAN_DILULUSKAN:'YA',SIJIL_KELULUSAN_RUJUKAN:'dummy approval'}),
    getDatabase:()=>ss,LockService:{getScriptLock:()=>({waitLock:()=>{},releaseLock:()=>{}})},SpreadsheetApp:{flush:()=>{}},
    sijilDeny_:()=>{throw new Error('denied');}};
  vm.createContext(c);vm.runInContext(fs.readFileSync(__dirname+'/../apps-script/SijilAdmin.gs','utf8'),c);
  c.sijilPrepareApproved();c.sijilPrepareApproved();
  assert.equal(writes.length,3);assert.equal(Object.keys(tabs).length,3);
  assert.equal(props.SIJIL_RELEASE_APPROVED,undefined);
  assert.equal(props.SIJIL_ISSUANCE_APPROVAL_REF,'dummy approval');
  c.getSettings=()=>({STATUS_SIJIL:'BUKA'});assert.throws(()=>c.sijilPrepareApproved(),/denied/);
});

