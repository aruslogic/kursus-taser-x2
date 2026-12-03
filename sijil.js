(() => {
  'use strict';
  const el = id => document.getElementById(id);
  let viewUrl = null, busy = false;
  function clear() {
    viewUrl = null;
    el('sijilResult').hidden = true;
    ['sijilPkt', 'sijilBodyNumber', 'sijilName', 'sijilDivision'].forEach(id => el(id).textContent = '');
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
    const noBadan = el('sijilNoBadan').value.trim().replace(/\s+/g, '');
    if (!/^(G\/?)?\d{4,8}$/i.test(noBadan)) {
      el('sijilMessage').textContent = 'Sila masukkan No Badan yang sah.'; return;
    }
    busy = true; el('sijilRetry').disabled = true;
    el('sijilMessage').textContent = 'Sedang menyemak sijil...';
    try {
      const result = await request({ action: 'sijil-certificate', noBadan });
      if (!/^https:\/\/drive\.google\.com\/file\/d\/[A-Za-z0-9_-]{10,200}\/view$/.test(result.viewUrl) ||
          !/^https:\/\/drive\.google\.com\/uc\?export=download&id=[A-Za-z0-9_-]{10,200}$/.test(result.downloadUrl)) throw new Error();
      const participant = result.participant;
      if (!participant || ['pkt', 'noBadan', 'nama', 'bahagian'].some(key => typeof participant[key] !== 'string')) throw new Error();
      el('sijilPkt').textContent = participant.pkt || '-';
      el('sijilBodyNumber').textContent = participant.noBadan;
      el('sijilName').textContent = participant.nama;
      el('sijilDivision').textContent = participant.bahagian || '-';
      viewUrl = result.viewUrl;
      el('sijilView').href = viewUrl; el('sijilDownload').href = result.downloadUrl;
      el('sijilResult').hidden = false;
      el('sijilMessage').textContent = 'Sijil tersedia.';
    } catch {
      viewUrl = null;
      el('sijilResult').hidden = true;
      el('sijilMessage').textContent = 'Sijil anda belum tersedia. Sila hubungi urus setia.';
    } finally { busy = false; el('sijilRetry').disabled = false; }
  }
  el('sijilPrint').addEventListener('click', () => {
    if (viewUrl) window.open(viewUrl, '_blank', 'noopener,noreferrer');
  });
  el('sijilClear').addEventListener('click', () => { clear(); location.reload(); });
  el('sijilForm').addEventListener('submit', obtain);
  window.addEventListener('pagehide', clear);
  async function init() {
    try {
      const status = await request({ action: 'sijil-status' });
      if (status.statusSijil !== 'BUKA') return;
      el('sijilForm').hidden = false;
      el('sijilMessage').textContent = 'Masukkan No Badan untuk menyemak sijil anda.';
    } catch { /* Fail closed; no lookup or participant data. */ }
  }
  init();
})();
