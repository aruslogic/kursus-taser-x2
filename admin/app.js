"use strict";

const API_URL = "https://script.google.com/macros/s/AKfycbzACIbh-0zk1VUGW4Cw53nEKLR02P4eiT0CR9KQnw2npeYfCjNvfpMrXwNV5YJ8pBdc/exec";
const byId = id => document.getElementById(id);
const REFRESH_INTERVAL_MS = 15000;
const fields = ["date", "location", "attendance", "certificate"];
let token = "";
let active;
let selected;
let settingsActive;
let foregroundBusy = false;
let refreshing = false;
let foregroundRevision = 0;
let attendanceUpdatedAt;

const updateTimeFormat = new Intl.DateTimeFormat("ms-MY", {
  hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
});

function report(message) {
  byId("status").textContent = message;
}

function resetPanel() {
  token = "";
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
  byId("rows").replaceChildren();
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
  byId("rows").replaceChildren(...summary.series.map(item => {
    const row = document.createElement("tr");
    const label = document.createElement("th");
    label.scope = "row";
    label.textContent = "Siri " + item.series;
    row.append(label);
    for (const count of [item.attendance, item.certificates]) row.insertCell().textContent = count;
    return row;
  }));
}

async function refreshAttendance() {
  if (!token || document.hidden || foregroundBusy || refreshing) return;
  refreshing = true;
  const session = token;
  const revision = foregroundRevision;
  const isCurrent = () => session === token && revision === foregroundRevision;
  try {
    const { summary } = await request("admin-summary", {}, session);
    if (isCurrent()) showSummary(summary);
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

byId("login-form").addEventListener("submit", event => {
  event.preventDefault();
  const username = byId("username").value.trim();
  const password = byId("password").value;
  byId("password").value = "";
  run("Sedang masuk…", async () => {
    ({ token } = await request("admin-login", { username, password }));
    try {
      const { summary } = await request("admin-summary");
      const { config } = await request("admin-series-read", { series: summary.active });
      showSummary(summary);
      showSettings(config);
      byId("login").hidden = true;
      byId("panel").hidden = false;
      report("");
    } catch (error) {
      resetPanel();
      throw error;
    }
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
    showSettings(result.selected);
    report("Tetapan Siri " + result.selected.series + " disimpan.");
  });
});

byId("logout").addEventListener("click", () => {
  const session = token;
  resetPanel();
  report("Anda sudah keluar.");
  request("admin-logout", {}, session).catch(() => {});
});

window.setInterval(refreshAttendance, REFRESH_INTERVAL_MS);
document.addEventListener("visibilitychange", refreshAttendance);
window.addEventListener("pagehide", resetPanel);
if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(console.error);
