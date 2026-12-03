(() => {
  'use strict';
  const el = id => document.getElementById(id);
  let pdfUrl = null, busy = false;
  function clear() {
    if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    pdfUrl = null;
    el('sijilResult').hidden = true;
    ['sijilView', 'sijilDownload'].forEach(id => el(id).removeAttribute('href'));

  }
  async function request(data) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 45000);
    try {
      const response = await fetch(CONFIG.API_URL, { method: 'POST', redirect: 'follow',
        cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: controller.signal,
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(data) });
      if (!response.ok) throw new Error();
      const result = await response.json();
      if (!result.success) throw new Error();
      return result;
    } finally { clearTimeout(timer); }
  }
  async function obtain(event) {
    event.preventDefault();
    if (busy) return;
    clear();
    const noBadan = el('sijilNoBadan').value.trim();
    if (!/^[A-Za-z0-9 ]{1,30}$/.test(noBadan)) {
      el('sijilMessage').textContent = 'Sila masukkan No Badan yang sah.'; return;
    }
    busy = true; el('sijilRetry').disabled = true;
    el('sijilMessage').textContent = 'Sedang menyemak sijil...';
    try {
      const result = await request({ action: 'sijil-certificate', noBadan });
      if (typeof result.pdf !== 'string' || result.pdf.length > 21000000) throw new Error();
      const bytes = Uint8Array.from(atob(result.pdf), c => c.charCodeAt(0));
      if (String.fromCharCode(...bytes.slice(0, 5)) !== '%PDF-') throw new Error();
      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
      pdfUrl = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
      el('sijilView').href = pdfUrl; el('sijilDownload').href = pdfUrl;
      el('sijilResult').hidden = false;
      el('sijilMessage').textContent = 'Sijil tersedia.';
    } catch {
      if (pdfUrl) URL.revokeObjectURL(pdfUrl); pdfUrl = null;
      el('sijilResult').hidden = true;
      el('sijilMessage').textContent = 'Sijil tidak tersedia. Sila hubungi urus setia.';
    } finally { busy = false; el('sijilRetry').disabled = false; }
  }
  el('sijilPrint').addEventListener('click', () => {
    if (pdfUrl) window.open(pdfUrl, '_blank', 'noopener,noreferrer');
  });
  el('sijilClear').addEventListener('click', () => { clear(); location.reload(); });
  el('sijilForm').addEventListener('submit', obtain);
  window.addEventListener('pagehide', clear);
  async function init() {
    if (!SIJIL_CONFIG.enabled) return;
    try {
      const status = await request({ action: 'sijil-status' });
      if (status.statusSijil !== 'BUKA') return;
      el('sijilForm').hidden = false;
      el('sijilMessage').textContent = 'Masukkan No Badan untuk menyemak sijil anda.';
    } catch { /* Fail closed; no lookup or participant data. */ }
  }
  init();
})();
