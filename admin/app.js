const byId = id => document.getElementById(id);
const form = byId("settings");
const fields = [...form.querySelectorAll("[name]")];
const scope = "https://www.googleapis.com/auth/spreadsheets";
const day = 86400000;
const epoch = Date.UTC(1899, 11, 30);
let token = "";
let sheetId = "";
let baseline;
let initial = {};

const report = message => { byId("status").textContent = message; };
for (const id of ["client", "sheet"]) {
  byId(id).value = localStorage.getItem("course-admin-" + id) || "";
}
byId("setup").open = !byId("client").value || !byId("sheet").value;

function setBusy(busy) {
  for (const id of ["login", "logout", "save", "refresh", "client", "sheet"]) {
    byId(id).disabled = busy;
  }
  for (const field of fields) field.disabled = busy || (field.name === "SIRI_AKTIF" && !baseline?.SIRI_AKTIF);
}

async function sheets(path, body) {
  const response = await fetch("https://sheets.googleapis.com/v4/spreadsheets/" + sheetId + path, {
    headers: { Authorization: "Bearer " + token, ...(body && { "Content-Type": "application/json" }) },
    ...(body && { method: "POST", body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(20000)
  });
  if (response.status === 401) {
    disconnect();
    throw new Error("Sesi Google tamat. Sambung semula untuk teruskan.");
  }
  if (response.status === 403) throw new Error("Semak kebenaran akaun Google dan pastikan Google Sheets API telah diaktifkan.");
  if (!response.ok) throw new Error("Google Sheets gagal diakses. Semak sambungan dan ID spreadsheet.");
  return response.json();
}

async function readSettings() {
  const range = encodeURIComponent("'Tetapan'!A:B");
  const { values = [] } = await sheets("/values/" + range + "?valueRenderOption=UNFORMATTED_VALUE");
  const result = {};
  for (const { name } of fields) {
    const matches = values.flatMap(([key, value], index) => key === name ? [{ row: index + 1, value: value ?? "" }] : []);
    if (name === "SIRI_AKTIF" && matches.length === 0) continue;
    if (matches.length !== 1) throw new Error("Tab Tetapan mesti ada satu baris untuk " + name + ".");
    result[name] = matches[0];
  }
  return result;
}

function dateForInput(value) {
  if (typeof value === "number") return new Date(epoch + Math.floor(value) * day).toISOString().slice(0, 10);
  const parts = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value);
  return parts ? [parts[3], parts[2].padStart(2, "0"), parts[1].padStart(2, "0")].join("-") : value;
}

function countAttendance(values) {
  const [headers = [], ...rows] = values;
  const numberColumn = headers.indexOf("NO BADAN");
  const linkColumn = headers.indexOf("LINK SIJIL");
  const seriesColumn = headers.indexOf("SIRI");
  if (numberColumn < 0 || linkColumn < 0) {
    throw new Error("Lajur NO BADAN atau LINK SIJIL tiada dalam tab Kehadiran.");
  }
  const groups = new Map();
  for (const row of rows) {
    const number = String(row[numberColumn] ?? "").trim().toUpperCase().replace(/^G\/?\s*(?=\d)/, "G/");
    if (!number) continue;
    const series = seriesColumn < 0 ? "1" : String(row[seriesColumn] ?? "").trim();
    if (!groups.has(series)) groups.set(series, new Map());
    const participants = groups.get(series);
    participants.set(number, Boolean(participants.get(number) || String(row[linkColumn] ?? "").trim()));
  }
  return [...groups].map(([series, participants]) => ({
    name: series ? "Siri " + series : "Siri belum ditetapkan",
    attendance: participants.size,
    certificates: [...participants.values()].filter(Boolean).length
  }));
}

async function refreshAttendance() {
  const table = byId("attendance-table");
  const message = byId("attendance-message");
  table.hidden = true;
  byId("attendance").hidden = false;
  byId("attendance-rows").replaceChildren();
  message.textContent = "Memuatkan kehadiran…";
  try {
    const range = encodeURIComponent("'Kehadiran'!A:AZ");
    const { values = [] } = await sheets("/values/" + range + "?valueRenderOption=FORMATTED_VALUE");
    const series = countAttendance(values);
    for (const item of series) {
      const row = document.createElement("tr");
      const label = document.createElement("th");
      label.scope = "row";
      label.textContent = item.name;
      row.append(label);
      for (const count of [item.attendance, item.certificates]) {
        const cell = document.createElement("td");
        cell.textContent = count;
        row.append(cell);
      }
      byId("attendance-rows").append(row);
    }
    table.hidden = !series.length;
    message.textContent = series.length ? "" : "Belum ada rekod kehadiran.";
  } catch (error) {
    message.textContent = error.message;
  }
}

async function refresh(message = "Tetapan dimuatkan.") {
  const current = await readSettings();
  for (const field of fields) {
    const value = current[field.name]?.value ?? "";
    if (field.tagName === "SELECT") {
      field.querySelector("[data-legacy]")?.remove();
      if (![...field.options].some(option => option.value === String(value))) {
        const option = new Option("Nilai semasa: " + value, value);
        option.dataset.legacy = "";
        field.add(option);
      }
    }
    field.value = field.name === "TARIKH_KURSUS" ? dateForInput(value) : value;
    initial[field.name] = field.value;
  }
  baseline = current;
  byId("series-help").textContent = current.SIRI_AKTIF
    ? "Pendaftaran baharu direkodkan mengikut siri aktif."
    : "Siri 1 ialah siri sedia ada. Penukaran siri tersedia selepas sambungan Apps Script disediakan.";
  form.hidden = false;
  report(message);
  await refreshAttendance();
}

function disconnect() {
  token = "";
  baseline = undefined;
  initial = {};
  form.reset();
  form.hidden = true;
  byId("attendance").hidden = true;
  byId("attendance-rows").replaceChildren();
  byId("logout").hidden = true;
  byId("login").hidden = false;
  byId("setup").hidden = false;
  report("Sambungan Google diputuskan.");
}

byId("login").onclick = () => {
  const client = byId("client").value.trim();
  const target = byId("sheet").value.trim();
  const id = /^https:\/\/docs\.google\.com\/spreadsheets\/d\/([\w-]+)/.exec(target)?.[1] || target;
  if (!/^[\w.-]+\.apps\.googleusercontent\.com$/.test(client) || !/^[\w-]{20,}$/.test(id)) {
    byId("setup").open = true;
    report("Masukkan OAuth Client ID dan pautan spreadsheet yang sah.");
    return;
  }
  if (!globalThis.google?.accounts?.oauth2) {
    report("Google belum dapat dimuatkan. Semak internet dan cuba lagi.");
    return;
  }
  setBusy(true);
  const fail = () => { report("Sambungan Google gagal atau dibatalkan."); setBusy(false); };
  try {
    google.accounts.oauth2.initTokenClient({
      client_id: client,
      scope,
      include_granted_scopes: false,
      error_callback: fail,
      callback: async response => {
        if (!response.access_token || !google.accounts.oauth2.hasGrantedAllScopes(response, scope)) return fail();
        token = response.access_token;
        sheetId = id;
        try {
          await refresh();
          localStorage.setItem("course-admin-client", client);
          localStorage.setItem("course-admin-sheet", id);
          byId("setup").hidden = true;
          byId("login").hidden = true;
          byId("logout").hidden = false;
        } catch (error) {
          disconnect();
          report(error.message);
        } finally {
          setBusy(false);
        }
      }
    }).requestAccessToken();
  } catch {
    fail();
  }
};

byId("logout").onclick = disconnect;
byId("refresh").onclick = async () => {
  if (fields.some(field => baseline?.[field.name] && field.value !== initial[field.name]) && !confirm("Buang perubahan yang belum disimpan?")) return;
  setBusy(true);
  try { await refresh(); } catch (error) { report(error.message); } finally { setBusy(false); }
};

form.onsubmit = async event => {
  event.preventDefault();
  const changed = fields.filter(field => baseline?.[field.name] && field.value !== initial[field.name]);
  if (!changed.length) return report("Tiada perubahan untuk disimpan.");
  setBusy(true);
  report("Menyimpan tetapan…");
  try {
    const current = await readSettings();
    if (changed.some(({ name }) => !current[name] || current[name].value !== baseline[name].value)) {
      throw new Error("Tetapan ini telah diubah dalam Google Sheets. Muat semula sebelum menyimpan.");
    }
    const seriesField = changed.find(field => field.name === "SIRI_AKTIF");
    if (seriesField && (!Number.isInteger(Number(seriesField.value)) || Number(seriesField.value) < 1 || Number(seriesField.value) > 9999)) {
      throw new Error("Masukkan nombor siri antara 1 hingga 9999.");
    }
    const data = changed.map(({ name, value }) => ({
      range: "'Tetapan'!B" + current[name].row,
      values: [[name === "TARIKH_KURSUS" ? (Date.parse(value) - epoch) / day : name === "SIRI_AKTIF" ? Number(value) : value.trim()]]
    }));
    await sheets("/values:batchUpdate", { valueInputOption: "RAW", data });
    report("Tetapan berjaya disimpan.");
    try {
      await refresh("Tetapan berjaya disimpan.");
    } catch {
      report("Tetapan sudah disimpan. Muat semula untuk semak nilai terkini.");
    }
  } catch (error) {
    report(error.message);
  } finally {
    setBusy(false);
  }
};

if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(console.error);
