# Modul Sijil Digital — TUTUP

Adds only a menu card and isolated certificate files. Existing attendance, notes, app.js, config.js and style.css remain unchanged. No template, font, certificate, participant data, storage ID or credential belongs in this repository.

## Implementation

- Original one-page A4 PDF loaded and preserved by pdf-lib 1.17.1, with @pdf-lib/fontkit 1.1.1. Embed a privately stored licensed Times New Roman Bold TTF; never substitute Times Roman. Center the full PKT + NO BADAN + NAMA line at baseline y=563 pt; maximum width 470 pt, initial 15 pt, shrink to 9 pt minimum, otherwise manual review. Position is calibrated to the supplied blank template and must be revalidated for any new version.
- Admin generation is separated from HTTP delivery. It checks attendance, LAYAK SIJIL=YA, category BERJADUAL/TAMBAHAN, named per-participant approval and global issuance approval. Generated documents remain DRAF until visual review. Existing version records are not regenerated automatically. Generation does not grant access.
- Retrieval uses the entered No Badan, approved release, current eligible attendance and an approved matching certificate version/identity. Client file IDs are ignored. Missing/duplicate records deny access. All denials are generic; never log participant details or PDF bytes.
- Private files are returned as bytes after those checks. No Drive sharing changes or public certificate/template links. Frontend creates a temporary Blob URL for view/download; print opens the browser PDF viewer. No browser storage of PDFs or No Badan.

## Owner-approved access design

The owner explicitly replaced Google sign-in with No Badan-only lookup in this chat. They acknowledged and accepted that anyone who knows or guesses a participant's No Badan can download that participant's certificate, including the name and No Badan. No Badan is a lookup key, not authentication. Google sign-in, account mappings and two-account isolation testing are no longer requirements. This does not authorize public template sharing or participant-list endpoints. The shared request budget limits load but cannot prevent guessing or scraping.

Before opening, audit storage permissions, test valid/invalid/ineligible/duplicate dummy lookups and actual Apps Script rendering and delivery. Keep STATUS_SIJIL=TUTUP and frontend disabled until these pass. Issuance approval remains required.

## Private configuration

Tetapan keys: STATUS_SIJIL=TUTUP; SIJIL_FONT_SIZE=15; SIJIL_AKSES_DILULUSKAN=TIDAK; SIJIL_PENGELUARAN_DILULUSKAN=TIDAK; SIJIL_TEMPLATE_ID and SIJIL_FOLDER_ID private; SIJIL_TEMPLATE_VERSION is a nonempty immutable revision label (change on template changes).

Script Properties (never in public config): SIJIL_ADMIN_EMAIL, SIJIL_FONT_FILE_ID, SIJIL_ISSUANCE_APPROVAL_REF (recorded approval), SIJIL_RELEASE_APPROVED (absent until all approvals/tests pass). Also keep the existing SPREADSHEET_ID.

Create private tabs only after reviewing the schema:

| Tab | Exact headers |
| --- | --- |
| Sijil_Akses (legacy, unused) | GOOGLE_SUB, NO BADAN, AKTIF |
| Sijil_Pengeluaran | NO BADAN, KELULUSAN |
| Sijil_Rekod | NO BADAN, FILE_ID, VERSI, IDENTITI, STATUS, DIJANA_PADA |

Kehadiran headers read by name: PKT, NO BADAN, NAMA, TARIKH, MASA, KATEGORI PESERTA, LAYAK SIJIL. Duplicate attendance fails closed. Do not alter existing headers/data.

## Installation and verification

1. `npm ci --ignore-scripts`, then `node tools/build-runtime.cjs`. Install generated PdfRuntime.gs and Sijil.gs in the existing Apps Script project. No runtime eval/download or third-party PDF upload.
2. Apply only API-integration.patch routes. Save source separately from deploying. Keep the existing deployment unchanged until regression and dummy tests pass.
3. Font file remains in restricted Drive; set its ID privately. Do not add the Windows font to GitHub. The template is a flattened design with visible signatures, no PDF form fields; do not reconstruct it in Docs/Slides.
4. Set private environment paths SIJIL_TEST_TEMPLATE and SIJIL_TEST_FONT. `node --test tests/sijil.test.cjs` runs dummy-only checks. SIJIL_TEST_OUTPUT optionally writes private dummy PDFs. Render with Poppler and compare all pixels outside the name area with the original. Never publish signed dummy PDFs.
5. Run admin generation with dummy-only copies of Sheets/folders first; check async completion, private file creation, duplicate/concurrent attempts, stale identity/version and DRAF review. Real issuance is prohibited before authorization.
6. Before opening, audit every permission including ancestor folders; test No Badan lookup and denial cases. Only then set release property, STATUS_SIJIL=BUKA and frontend enabled=true. No single BUKA switch is sufficient.

## Current verification limits

Local dummy tests and rendered PDF review establish rendering and fail-closed logic only. They do not prove Apps Script async/runtime support, deployment routing, quotas, Drive ACLs or browser printing on all devices. STATUS stays TUTUP until these are completed. Do not claim end-to-end completion from these tests.

References: https://pdf-lib.js.org/docs/api/classes/pdfdocument and https://pdf-lib.js.org/docs/api/classes/pdfpage
