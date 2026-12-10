(() => {
  'use strict';
  const el = id => document.getElementById(id);
  let viewUrl = null, busy = false;
  let certificates = [];
  function clear() {
    certificates = [];
    el('sijilSeriesChoice').hidden = true;
    el('sijilSeriesLabel').hidden = true;
    el('sijilSeries').replaceChildren();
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
      if (!result.success) throw new Error(result.message === 'Akses sijil digital belum dibuka.' ? 'closed' : 'unavailable');
      return result;
    } finally { clearTimeout(timer); }
  }
  function validCertificate(certificate) {
    const participant = certificate?.participant;
    return /^https:\/\/drive\.google\.com\/file\/d\/[A-Za-z0-9_-]{10,200}\/view$/.test(certificate?.viewUrl) &&
      /^https:\/\/drive\.google\.com\/uc\?export=download&id=[A-Za-z0-9_-]{10,200}$/.test(certificate?.downloadUrl) &&
      participant && ['pkt', 'noBadan', 'nama', 'bahagian'].every(key => typeof participant[key] === 'string');
  }
  function showCertificate(certificate) {
    const { participant, series } = certificate;
    el('sijilPkt').textContent = participant.pkt || '-';
    el('sijilBodyNumber').textContent = participant.noBadan;
    el('sijilName').textContent = participant.nama;
    el('sijilDivision').textContent = participant.bahagian || '-';
    el('sijilSeriesLabel').textContent = series ? 'Siri ' + series : '';
    el('sijilSeriesLabel').hidden = !series || certificates.length > 1;
    viewUrl = certificate.viewUrl;
    el('sijilView').href = viewUrl;
    el('sijilDownload').href = certificate.downloadUrl;
  }
  async function obtain(event) {
    event.preventDefault();
    if (busy) return;
    clear();
    const noBadan = el('sijilNoBadan').value.trim().replace(/\s+/g, '');
    if (!/^([GS]\/?)?\d{4,8}$/i.test(noBadan)) {
      el('sijilMessage').textContent = 'Sila masukkan No Badan yang sah.'; return;
    }
    busy = true; el('sijilRetry').disabled = true;
    el('sijilMessage').textContent = 'Sedang menyemak sijil...';
    try {
      const result = await request({ action: 'sijil-certificate', noBadan });
      if (Array.isArray(result.certificates)) {
        certificates = result.certificates.filter(certificate =>
          validCertificate(certificate) && /^[1-9]\d{0,3}$/.test(certificate.series));
      } else {
        certificates = validCertificate(result) ? [result] : [];
      }
      if (!certificates.length) throw new Error();
      if (certificates.length > 1) {
        certificates.forEach(({ series }, index) => el('sijilSeries').add(new Option('Siri ' + series, index)));
        el('sijilSeriesChoice').hidden = false;
      }
      showCertificate(certificates[0]);
      el('sijilResult').hidden = false;
      el('sijilMessage').textContent = certificates.length > 1 ? 'Pilih sijil yang ingin dibuka.' : 'Sijil tersedia.';
    } catch (error) {
      viewUrl = null;
      el('sijilResult').hidden = true;
      el('sijilMessage').textContent = error.message === 'closed' ? 'Akses sijil digital belum dibuka.' : 'Sijil anda belum tersedia. Sila hubungi urus setia.';
    } finally { busy = false; el('sijilRetry').disabled = false; }
  }
  el('sijilSeries').addEventListener('change', event => {
    showCertificate(certificates[event.target.selectedIndex]);
  });
  el('sijilPrint').addEventListener('click', () => {
    if (viewUrl) window.open(viewUrl, '_blank', 'noopener,noreferrer');
  });
  el('sijilClear').addEventListener('click', () => { clear(); location.reload(); });
  el('sijilForm').addEventListener('submit', obtain);
  window.addEventListener('pagehide', clear);
  // The certificate request itself enforces the current server release status.
  el('sijilForm').hidden = false;
  el('sijilMessage').textContent = 'Masukkan No Badan untuk menyemak sijil anda.';
})();
