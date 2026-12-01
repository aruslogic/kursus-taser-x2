
"use strict";

/* =================================
   KURSUS TASER X2 - IPD KLIA
   FRONTEND APPLICATION V1
================================= */

const $ = id => document.getElementById(id);

let courseSettings = null;
let selectedParticipant = null;
let busy = false;


/* =================================
   SAMBUNGAN API
================================= */

async function apiGet(action) {

    const url = new URL(CONFIG.API_URL);

    url.searchParams.set("action", action);

    const response = await fetch(url.toString(), {
        method: "GET",
        redirect: "follow"
    });

    return readResponse(response);
}


async function apiPost(data) {

    const response = await fetch(CONFIG.API_URL, {
        method: "POST",
        headers: {
            "Content-Type": "text/plain;charset=UTF-8"
        },
        body: JSON.stringify(data),
        redirect: "follow"
    });

    return readResponse(response);
}


async function readResponse(response) {

    if (!response.ok) {
        throw new Error("Sambungan ke sistem gagal.");
    }

    let result;

    try {
        result = await response.json();
    } catch {
        throw new Error(
            "API tidak dapat diakses. Sila semak sambungan dan kebenaran akses."
        );
    }

    if (!result.success) {
        throw new Error(
            result.message || "Permintaan tidak berjaya."
        );
    }

    return result;
}


/* =================================
   MAKLUMAT KURSUS
================================= */

async function loadCourseStatus() {

    courseSettings = await apiGet("status");

    if ($("courseDate")) {
        $("courseDate").textContent =
            courseSettings.tarikh || "Belum ditetapkan";
    }

    if ($("courseLocation")) {
        $("courseLocation").textContent =
            courseSettings.lokasi || "Belum ditetapkan";
    }

    const isOpen =
        courseSettings.statusKehadiran === "BUKA";

    if ($("courseStatus")) {

        $("courseStatus").textContent = isOpen
            ? "Pendaftaran dibuka"
            : "Pendaftaran ditutup";

        $("statusDot").classList.toggle("open", isOpen);
    }

    return courseSettings;
}


/* =================================
   MESEJ SISTEM
================================= */

function showMessage(message, type = "info") {

    const box = $("messageBox");

    if (!box) return;

    box.textContent = message;

    box.className = type === "error"
        ? "message-box error"
        : "message-box";

    box.hidden = false;
}


function hideMessage() {

    const box = $("messageBox");

    if (!box) return;

    box.hidden = true;
    box.textContent = "";
}


/* =================================
   KAWALAN BUTANG
================================= */

function setBusy(button, state, loadingText) {

    busy = state;

    if (!button) return;

    if (state) {

        button.dataset.originalText =
            button.textContent.trim();

        button.disabled = true;

        button.textContent =
            loadingText || "Sila tunggu...";

    } else {

        button.disabled = false;

        button.textContent =
            button.dataset.originalText || "Teruskan";
    }

    document.querySelectorAll("[data-reset]")
        .forEach(element => {
            element.disabled = state;
        });
}


/* =================================
   PENGESAHAN GPS
================================= */

async function getGPS() {

    if (!courseSettings) {
        await loadCourseStatus();
    }

    if (!courseSettings.gpsAktif) {
        return {};
    }

    if (!navigator.geolocation) {
        throw new Error(
            "Peranti anda tidak menyokong GPS."
        );
    }

    showMessage("Sedang mendapatkan lokasi anda...");

    return new Promise((resolve, reject) => {

        navigator.geolocation.getCurrentPosition(

            position => {

                resolve({
                    latitude: position.coords.latitude,
                    longitude: position.coords.longitude,
                    accuracy: position.coords.accuracy
                });

            },

            error => {

                let message =
                    "Lokasi tidak dapat diperoleh.";

                if (error.code === 1) {

                    message =
                        "Sila benarkan akses lokasi pada browser anda.";

                } else if (error.code === 2) {

                    message =
                        "Lokasi tidak tersedia. Sila aktifkan GPS.";

                } else if (error.code === 3) {

                    message =
                        "Semakan lokasi mengambil masa terlalu lama. Sila cuba lagi.";
                }

                reject(new Error(message));

            },

            {
                enableHighAccuracy: true,
                timeout: 20000,
                maximumAge: 0
            }

        );

    });
}


/* =================================
   KAWALAN PAPARAN KEHADIRAN
================================= */

function showSection(sectionId) {

    const sections = [
        "searchSection",
        "confirmSection",
        "manualSection",
        "successSection"
    ];

    sections.forEach(id => {

        const section = $(id);

        if (section) {
            section.hidden = id !== sectionId;
        }

    });

    window.scrollTo(0, 0);
}


function resetAttendance() {

    if (busy) return;

    selectedParticipant = null;

    hideMessage();

    $("searchForm").reset();
    $("manualForm").reset();

    $("confirmIdentity").textContent = "";
    $("confirmName").textContent = "";
    $("confirmDepartment").textContent = "";

    showSection("searchSection");

    $("noBadan").focus();
}


/* =================================
   CARIAN NO. BADAN
================================= */

async function searchParticipant(event) {

    event.preventDefault();

    if (busy) return;

    hideMessage();

    const noBadan = $("noBadan").value
        .trim()
        .toUpperCase()
        .replace(/\s+/g, "");

    if (!/^(G\/)?\d{4,8}$/.test(noBadan)) {

        showMessage(
            "Sila masukkan No. Badan yang sah.",
            "error"
        );

        return;
    }

    const button = $("searchButton");

    setBusy(button, true, "Sedang menyemak...");

    try {

        await loadCourseStatus();

        if (
            courseSettings.statusKehadiran !== "BUKA"
        ) {
            throw new Error(
                "Pendaftaran kehadiran ditutup."
            );
        }

        const gps = await getGPS();

        showMessage("Sedang menyemak maklumat...");

        const result = await apiPost({
            action: "search",
            noBadan: noBadan,
            ...gps
        });

        selectedParticipant = result;

        hideMessage();

        if (result.found) {

            $("confirmIdentity").textContent =
                `${result.pkt} ${result.noBadan}`;

            $("confirmName").textContent =
                result.nama;

            $("confirmDepartment").textContent =
                result.bahagian;

            showSection("confirmSection");

        } else {

            $("manualForm").reset();

            $("manualNoBadan").value =
                result.noBadan;

            showSection("manualSection");
        }

    } catch (error) {

        showMessage(error.message, "error");

    } finally {

        setBusy(button, false);
    }
}


/* =================================
   PENGESAHAN KEHADIRAN
================================= */

async function registerParticipant(manual = false) {

    if (busy || !selectedParticipant) return;

    hideMessage();

    const button = manual
        ? $("manualButton")
        : $("confirmButton");

    const data = {
        action: "register",
        noBadan: selectedParticipant.noBadan
    };

    if (manual) {

        data.pkt = $("manualRank").value
            .trim().toUpperCase();

        data.nama = $("manualName").value
            .trim().toUpperCase();

        data.bahagian = $("manualDepartment").value
            .trim().toUpperCase();

        if (!data.pkt || !data.nama || !data.bahagian) {

            showMessage(
                "Sila lengkapkan semua maklumat.",
                "error"
            );

            return;
        }
    }

    setBusy(button, true, "Sedang mengesahkan...");

    try {

        await loadCourseStatus();

        if (
            courseSettings.statusKehadiran !== "BUKA"
        ) {
            throw new Error(
                "Pendaftaran kehadiran ditutup."
            );
        }

        const gps = await getGPS();

        showMessage("Sedang merekodkan kehadiran...");

        const result = await apiPost({
            ...data,
            ...gps
        });

        hideMessage();

        $("successName").textContent =
            result.nama || data.nama || "";

        $("successNoBadan").textContent =
            result.noBadan || data.noBadan;

        selectedParticipant = null;

        $("searchForm").reset();
        $("manualForm").reset();

        $("confirmIdentity").textContent = "";
        $("confirmName").textContent = "";
        $("confirmDepartment").textContent = "";

        showSection("successSection");

    } catch (error) {

        showMessage(error.message, "error");

    } finally {

        setBusy(button, false);
    }
}


/* =================================
   GOOGLE DRIVE PDF
================================= */

function getDriveLinks(link) {

    const url = new URL(link);

    if (
        url.protocol !== "https:" ||
        url.hostname !== "drive.google.com"
    ) {
        throw new Error("Pautan Google Drive tidak sah.");
    }

    const match = url.pathname.match(
        /\/file\/d\/([a-zA-Z0-9_-]+)/
    );

    const fileId = match
        ? match[1]
        : url.searchParams.get("id");

    if (!fileId || !/^[a-zA-Z0-9_-]+$/.test(fileId)) {
        throw new Error("ID dokumen tidak sah.");
    }

    const view = new URL(
        `https://drive.google.com/file/d/${fileId}/view`
    );

    const download = new URL(
        "https://drive.google.com/uc"
    );

    download.searchParams.set("export", "download");
    download.searchParams.set("id", fileId);

    const resourceKey =
        url.searchParams.get("resourcekey");

    if (resourceKey) {
        view.searchParams.set("resourcekey", resourceKey);
        download.searchParams.set("resourcekey", resourceKey);
    }

    return {
        view: view.toString(),
        download: download.toString()
    };
}


/* =================================
   PAPARAN NOTA KURSUS
================================= */

function createNoteCard(note) {

    const links = getDriveLinks(note.link);

    const card = document.createElement("article");

    card.className = "note-card";

    card.innerHTML = `
        <div class="note-header">

            <div class="note-icon">
                <svg viewBox="0 0 24 24"
                     fill="none"
                     stroke="currentColor"
                     stroke-width="1.5">
                    <path d="M14 2H6A2 2 0 0 0 4 4V20A2 2 0 0 0 6 22H18A2 2 0 0 0 20 20V8Z"/>
                    <path d="M14 2V8H20"/>
                    <path d="M8 13H16M8 17H14"/>
                </svg>
            </div>

            <div class="note-info">
                <h3></h3>
                <p>Dokumen PDF</p>
            </div>

        </div>

        <div class="note-actions">

            <a class="note-action primary"
               data-action="view"
               target="_blank"
               rel="noopener noreferrer">
                Lihat
            </a>

            <a class="note-action"
               data-action="download"
               target="_blank"
               rel="noopener noreferrer">
                Muat turun
            </a>

            <a class="note-action"
               data-action="print"
               target="_blank"
               rel="noopener noreferrer">
                Cetak
            </a>

        </div>
    `;

    card.querySelector("h3").textContent =
        note.tajuk;

    card.querySelector('[data-action="view"]')
        .href = links.view;

    card.querySelector('[data-action="download"]')
        .href = links.download;

    const printLink =
        card.querySelector('[data-action="print"]');

    printLink.href = links.view;

    printLink.addEventListener("click", () => {

        alert(
            "Gunakan ikon Cetak dalam paparan PDF Google Drive."
        );

    });

    return card;
}


async function loadNotes() {

    $("notesLoading").hidden = false;
    $("notesEmpty").hidden = true;
    $("notesError").hidden = true;

    $("notesList").replaceChildren();

    try {

        const result = await apiGet("notes");

        const notes = Array.isArray(result.notes)
            ? result.notes
            : [];

        let displayed = 0;
        let invalid = 0;

        notes.forEach(note => {

            try {

                $("notesList").appendChild(
                    createNoteCard(note)
                );

                displayed++;

            } catch {

                invalid++;
            }

        });

        $("notesCount").textContent =
            `${displayed} dokumen`;

        if (displayed === 0 && invalid === 0) {
            $("notesEmpty").hidden = false;
        }

        if (invalid > 0) {

            $("notesError").textContent =
                `${invalid} pautan nota tidak sah.`;

            $("notesError").hidden = false;
        }

    } catch (error) {

        $("notesError").textContent =
            error.message;

        $("notesError").hidden = false;

    } finally {

        $("notesLoading").hidden = true;
    }
}


/* =================================
   PERMULAAN APLIKASI
================================= */

document.addEventListener(
    "DOMContentLoaded",
    async () => {

        // HALAMAN UTAMA

        if ($("courseStatus")) {

            try {

                await loadCourseStatus();

            } catch {

                $("courseStatus").textContent =
                    "Sambungan sistem tidak tersedia";

                $("statusDot").classList.remove("open");
            }
        }


        // HALAMAN KEHADIRAN

        if ($("searchForm")) {

            $("searchForm").addEventListener(
                "submit",
                searchParticipant
            );

            $("confirmButton").addEventListener(
                "click",
                () => registerParticipant(false)
            );

            $("manualForm").addEventListener(
                "submit",
                event => {

                    event.preventDefault();

                    registerParticipant(true);
                }
            );

            document.querySelectorAll("[data-reset]")
                .forEach(button => {

                    button.addEventListener(
                        "click",
                        resetAttendance
                    );

                });

            try {

                await loadCourseStatus();

                if (
                    courseSettings.statusKehadiran !== "BUKA"
                ) {

                    showMessage(
                        "Pendaftaran kehadiran belum dibuka."
                    );
                }

            } catch (error) {

                showMessage(error.message, "error");
            }
        }


        // HALAMAN NOTA KURSUS

        if ($("notesList")) {

            await loadNotes();
        }

    }
);

/* =================================
   AUTO UPPERCASE - ISIAN MANUAL
================================= */

document.addEventListener("DOMContentLoaded", () => {

    const fields = [
        "manualRank",
        "manualName",
        "manualDepartment"
    ];

    fields.forEach(id => {

        const field = document.getElementById(id);

        if (!field) return;

        field.setAttribute("autocapitalize", "characters");
        field.setAttribute("spellcheck", "false");

        field.addEventListener("input", () => {

            const start = field.selectionStart;
            const end = field.selectionEnd;

            field.value = field.value.toUpperCase();

            field.setSelectionRange(start, end);

        });

    });

});
