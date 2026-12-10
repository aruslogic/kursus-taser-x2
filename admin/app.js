"use strict";

const API_URL = "https://script.google.com/macros/s/AKfycbzACIbh-0zk1VUGW4Cw53nEKLR02P4eiT0CR9KQnw2npeYfCjNvfpMrXwNV5YJ8pBdc/exec";
const byId = id => document.getElementById(id);
const REFRESH_INTERVAL_MS = 15000;
const fields = ["date", "location", "attendance", "certificate"];
const SESSION_KEY = "ipd-klia-course-admin-session";
let token = "";
let active;
let selected;
let settingsActive;
let foregroundBusy = false;
let refreshing = false;
let foregroundRevision = 0;
let attendanceUpdatedAt;
let dashboardConfig;
let currentSummary;

const updateTimeFormat = new Intl.DateTimeFormat("ms-MY", {
  hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
});

function report(message) {
  byId("status").textContent = message;
}

function rememberSession(value) {
  const previous = token;
  token = value;
  try {
    if (value) localStorage.setItem(SESSION_KEY, value);
    else if (localStorage.getItem(SESSION_KEY) === previous) localStorage.removeItem(SESSION_KEY);
  } catch {
    // If persistent storage is blocked, the browser may still allow tab storage.
  }
  try {
    if (value) sessionStorage.setItem(SESSION_KEY, value);
    else sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // The current page can still use an in-memory session.
  }
}

function resetPanel() {
  rememberSession("");
  active = undefined;
  selected = undefined;
  settingsActive = undefined;
  attendanceUpdatedAt = undefined;
  byId("attendance-updated").textContent = "";
  byId("login-form").reset();
  byId("choose").reset();
  byId("settings").reset();
  byId("active").textContent = "";
  byId("selected").textContent = "";
  dashboardConfig = undefined;
  currentSummary = undefined;
  byId("dashboard").hidden = true;
  byId("settings-panel").hidden = true;
  byId("settings").hidden = true;
  byId("panel").hidden = true;
  byId("login").hidden = false;
}

async function request(action, data = {}, session = token) {
  const response = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=UTF-8" },
    credentials: "omit",
    cache: "no-store",
    referrerPolicy: "no-referrer",
    signal: AbortSignal.timeout(35000),
    body: JSON.stringify({ action, ...data, token: session })
  });
  if (!response.ok) throw new Error("Sambungan ke pelayan gagal.");
  const result = await response.json();
  if (!result.success) {
    if (session && session === token && result.message?.includes("Sesi tamat.")) resetPanel();
    throw new Error(result.message || "Permintaan tidak dapat diproses.");
  }
  return result;
}

function showSummary(summary) {
  active = summary.active;
  attendanceUpdatedAt = new Date();
  byId("attendance-updated").textContent = "Dikemas kini " + updateTimeFormat.format(attendanceUpdatedAt);
  byId("active").textContent = "Siri " + active + " sedang aktif";
  currentSummary = summary;
  if (dashboardConfig) renderDashboard();
}

function renderDashboard() {
  const { series, date, location, attendance } = dashboardConfig;
  const counts = currentSummary?.series.find(item => item.series === series);
  const isActive = series === active;
  const isOpen = isActive && attendance === "BUKA";
  byId("dashboard-series").textContent = "Siri " + series + (isActive ? " · Aktif" : "");
  byId("dashboard-date").textContent = date ? date.split("-").reverse().join("/") : "Belum ditetapkan";
  byId("dashboard-location").textContent = location || "Belum ditetapkan";
  byId("registration-dot").classList.toggle("open", isOpen);
  byId("registration-status").textContent = !isActive ? "Siri tidak aktif" :
    isOpen ? "Pendaftaran dibuka" : "Pendaftaran ditutup";
  byId("toggle-registration").textContent = isOpen ? "Tutup pendaftaran" : "Buka pendaftaran";
  byId("toggle-registration").hidden = !isActive;
  byId("registration-note").textContent = isActive ? "" : "Aktifkan siri ini dalam Tetapan siri untuk membuka pendaftaran peserta.";
  byId("attendance-total").textContent = counts?.attendance ?? 0;
  byId("certificate-total").textContent = counts?.certificates ?? 0;
}

function showDashboard(config) {
  dashboardConfig = config;
  byId("settings-panel").hidden = true;
  byId("dashboard").hidden = false;
  renderDashboard();
}

async function refreshAttendance() {
  if (!token || document.hidden || foregroundBusy || refreshing) return;
  refreshing = true;
  const session = token;
  const revision = foregroundRevision;
  const isCurrent = () => session === token && revision === foregroundRevision;
  try {
    const { summary } = await request("admin-summary", {}, session);
    const displayedSeries = byId("dashboard").hidden ? undefined : dashboardConfig?.series;
    const details = displayedSeries ? await request("admin-series-read", { series: displayedSeries }, session) : null;
    if (!isCurrent()) return;
    if (details && dashboardConfig?.series === displayedSeries) dashboardConfig = details.config;
    showSummary(summary);
  } catch (error) {
    if (!token && error.message.includes("Sesi tamat.")) report(error.message);
    if (isCurrent() && attendanceUpdatedAt) {
      byId("attendance-updated").textContent =
        "Kemas kini tertangguh. Data terakhir " + updateTimeFormat.format(attendanceUpdatedAt);
    }
  } finally {
    refreshing = false;
  }
}

function showSettings(config) {
  selected = config;
  settingsActive = active;
  byId("series").value = config.series;
  byId("selected").textContent = "Tetapan Siri " + config.series;
  for (const field of fields) byId(field).value = config[field];
  byId("activate").hidden = config.series === active;
  byId("settings").hidden = false;
}

async function run(message, work) {
  foregroundBusy = true;
  foregroundRevision++;
  const controls = document.querySelectorAll("button, input, select");
  controls.forEach(control => { control.disabled = true; });
  report(message);
  try {
    await work();
  } catch (error) {
    report(error.message || "Permintaan tidak dapat diproses.");
  } finally {
    foregroundBusy = false;
    controls.forEach(control => { control.disabled = false; });
  }
}

async function loadDashboard() {
  const { summary } = await request("admin-summary");
  const { config } = await request("admin-series-read", { series: summary.active });
  showSummary(summary);
  showDashboard(config);
  byId("login").hidden = true;
  byId("panel").hidden = false;
  report("");
}

function restoreSession() {
  try {
    token = localStorage.getItem(SESSION_KEY) || "";
  } catch {
    // Fall back to the original tab-scoped storage.
  }
  if (!token) {
    try {
      token = sessionStorage.getItem(SESSION_KEY) || "";
    } catch {
      return;
    }
  }
  if (!token) return;
  run("Memulihkan sesi pentadbir…", async () => {
    await loadDashboard();
    rememberSession(token);
  });
}

byId("login-form").addEventListener("submit", event => {
  event.preventDefault();
  const username = byId("username").value.trim();
  const password = byId("password").value;
  byId("password").value = "";
  run("Sedang masuk…", async () => {
    const result = await request("admin-login", { username, password });
    rememberSession(result.token);
    await loadDashboard();
  });
});

byId("series").addEventListener("input", () => {
  selected = undefined;
  byId("settings").hidden = true;
});

byId("choose").addEventListener("submit", event => {
  event.preventDefault();
  const series = Number(byId("series").value);
  run("Memuatkan tetapan siri…", async () => {
    const { summary } = await request("admin-summary");
    const { config } = await request("admin-series-read", { series });
    showSummary(summary);
    showSettings(config);
    report("");
  });
});

byId("settings").addEventListener("submit", event => {
  event.preventDefault();
  if (!selected || Number(byId("series").value) !== selected.series) return;
  const settings = {
    series: selected.series,
    revision: selected.revision,
    expectedActive: settingsActive,
    activate: event.submitter?.id === "activate"
  };
  for (const field of fields) settings[field] = byId(field).value;
  run("Menyimpan tetapan…", async () => {
    const { result } = await request("admin-series-save", { settings });
    showSummary(result);
    showDashboard(result.selected);
    report("Tetapan Siri " + result.selected.series + " disimpan.");
  });
});

byId("open-settings").addEventListener("click", () => {
  const series = dashboardConfig.series;
  run("Memuatkan tetapan siri…", async () => {
    const { summary } = await request("admin-summary");
    const { config } = await request("admin-series-read", { series });
    showSummary(summary);
    byId("dashboard").hidden = true;
    byId("settings-panel").hidden = false;
    showSettings(config);
    report("");
  });
});

byId("back-dashboard").addEventListener("click", () => {
  showDashboard(dashboardConfig);
  report("");
  refreshAttendance();
});

byId("toggle-registration").addEventListener("click", () => {
  const { series, attendance } = dashboardConfig;
  const nextStatus = attendance === "BUKA" ? "TUTUP" : "BUKA";
  run("Mengemas kini pendaftaran…", async () => {
    const { summary } = await request("admin-summary");
    const { config } = await request("admin-series-read", { series });
    showSummary(summary);
    showDashboard(config);
    if (summary.active !== series) throw new Error("Siri ini sudah tidak aktif.");
    if (config.attendance === nextStatus) {
      report(nextStatus === "BUKA" ? "Pendaftaran sudah dibuka." : "Pendaftaran sudah ditutup.");
      return;
    }
    const { result } = await request("admin-series-save", {
      settings: { ...config, attendance: nextStatus, expectedActive: series, activate: false }
    });
    showSummary(result);
    showDashboard(result.selected);
    report(nextStatus === "BUKA" ? "Pendaftaran dibuka." : "Pendaftaran ditutup.");
  });
});

byId("logout").addEventListener("click", () => {
  const session = token;
  resetPanel();
  report("Anda sudah keluar.");
  request("admin-logout", {}, session).catch(() => {});
});

window.addEventListener("storage", event => {
  if (event.storageArea === localStorage && event.key === SESSION_KEY && token && event.newValue !== token) {
    resetPanel();
    report("Sesi pada pelayar ini telah berubah. Sila masuk semula.");
  }
});
window.setInterval(refreshAttendance, REFRESH_INTERVAL_MS);
document.addEventListener("visibilitychange", refreshAttendance);
restoreSession();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(console.error);
