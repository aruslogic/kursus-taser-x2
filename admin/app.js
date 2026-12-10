"use strict";

const API_URL = "https://script.google.com/macros/s/AKfycbzACIbh-0zk1VUGW4Cw53nEKLR02P4eiT0CR9KQnw2npeYfCjNvfpMrXwNV5YJ8pBdc/exec";
const byId = id => document.getElementById(id);
const fields = ["date", "location", "attendance", "certificate"];
let token = "";
let active;
let selected;

function report(message) {
  byId("status").textContent = message;
}

function resetPanel() {
  token = "";
  active = undefined;
  selected = undefined;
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
    if (result.message?.includes("Sesi tamat.")) resetPanel();
    throw new Error(result.message || "Permintaan tidak dapat diproses.");
  }
  return result;
}

function showSummary(summary) {
  active = summary.active;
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

function showSettings(config) {
  selected = config;
  byId("series").value = config.series;
  byId("selected").textContent = "Tetapan Siri " + config.series;
  for (const field of fields) byId(field).value = config[field];
  byId("activate").hidden = config.series === active;
  byId("settings").hidden = false;
}

async function run(message, work) {
  const controls = document.querySelectorAll("button, input, select");
  controls.forEach(control => { control.disabled = true; });
  report(message);
  try {
    await work();
  } catch (error) {
    report(error.message || "Permintaan tidak dapat diproses.");
  } finally {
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
    expectedActive: active,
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

window.addEventListener("pagehide", resetPanel);
if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(console.error);
