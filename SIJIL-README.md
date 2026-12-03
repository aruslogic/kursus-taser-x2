# Modul Sijil Digital — TUTUP

Adds only a menu card and isolated certificate files. Existing attendance, notes, app.js, config.js and style.css remain unchanged. No template, font, certificate, participant data, storage ID or credential belongs in this repository.

## Implementation

- Original one-page A4 PDF loaded and preserved by pdf-lib 1.17.1, with @pdf-lib/fontkit 1.1.1. Embed a privately stored licensed Times New Roman Bold TTF; never substitute Times Roman. Center the full PKT + NO BADAN + NAMA line at baseline y=563 pt; maximum width 470 pt, initial 15 pt, shrink to 9 pt minimum, otherwise manual review. Position is calibrated to the supplied blank template and must be revalidated for any new version.
- Admin generation is separated from HTTP delivery. It checks attendance, LAYAK SIJIL=YA, category BERJADUAL/TAMBAHAN, named per-participant approval and global issuance approval. Generated documents remain DRAF until visual review. Existing version records are not regenerated automatically. Generation does not grant access.
- Retrieval requires approved release, open status, verified Google ID token, admin-provisioned Google subject mapping, current eligible attendance and approved matching certificate version/identity. It ignores client No. Badan and file IDs. Missing/duplicate records deny access. All denials are generic; never log tokens, identities or PDF bytes.
- Private files are returned as bytes to the authenticated owner. No Drive sharing changes or public certificate/template links. Frontend creates a temporary Blob URL for view/download; print opens the browser PDF viewer, where the user selects Print. No browser storage of tokens or PDFs.

## Proposed access design — approval required

Google Identity Services sign-in on the GitHub Pages origin. Urus setia verifies the person and binds their immutable GOOGLE_SUB to one NO BADAN in a private admin-only sheet. A Google account alone is insufficient; matching email text supplied by a client is never accepted. A separate signatory approval reference authorizes issuance. No OTP messages or invitations are sent by this module.

Before opening, obtain explicit user approval of this design and issuance authorization; register a Google OAuth web client for the exact Pages origin, provision verified mappings, audit folder ancestors and permissions, test deployment/CORS/Google login with two dummy accounts, test cross-account denial and revocation, then test actual Apps Script runtime generation. Google tokeninfo is a bounded initial implementation and must pass quota/load checks; do not treat local tests as production authentication validation.

## Private configuration

Tetapan keys: STATUS_SIJIL=TUTUP; SIJIL_FONT_SIZE=15; SIJIL_AKSES_DILULUSKAN=TIDAK; SIJIL_PENGELUARAN_DILULUSKAN=TIDAK; SIJIL_TEMPLATE_ID and SIJIL_FOLDER_ID private; SIJIL_TEMPLATE_VERSION is a nonempty immutable revision label (change on template changes).

Script Properties (never in public config): SIJIL_ADMIN_EMAIL, SIJIL_FONT_FILE_ID, SIJIL_GOOGLE_CLIENT_ID, SIJIL_ISSUANCE_APPROVAL_REF (recorded approval), SIJIL_RELEASE_APPROVED (absent until all approvals/tests pass). Also keep the existing SPREADSHEET_ID.

Create private tabs only after reviewing the schema:

| Tab | Exact headers |
| --- | --- |
| Sijil_Akses | GOOGLE_SUB, NO BADAN, AKTIF |
| Sijil_Pengeluaran | NO BADAN, KELULUSAN |
| Sijil_Rekod | NO BADAN, FILE_ID, VERSI, IDENTITI, STATUS, DIJANA_PADA |

Kehadiran headers read by name: PKT, NO BADAN, NAMA, TARIKH, MASA, KATEGORI PESERTA, LAYAK SIJIL. Duplicate attendance fails closed. Do not alter existing headers/data.

## Installation and verification

1. `npm ci --ignore-scripts`, then `node tools/build-runtime.cjs`. Install generated PdfRuntime.gs and Sijil.gs in the existing Apps Script project. No runtime eval/download or third-party PDF upload.
2. Apply only API-integration.patch routes. Save source separately from deploying. Keep the existing deployment unchanged until regression and dummy tests pass.
3. Font file remains in restricted Drive; set its ID privately. Do not add the Windows font to GitHub. The template is a flattened design with visible signatures, no PDF form fields; do not reconstruct it in Docs/Slides.
4. Set private environment paths SIJIL_TEST_TEMPLATE and SIJIL_TEST_FONT. `node --test tests/sijil.test.cjs` runs dummy-only checks. SIJIL_TEST_OUTPUT optionally writes private dummy PDFs. Render with Poppler and compare all pixels outside the name area with the original. Never publish signed dummy PDFs.
5. Run admin generation with dummy-only copies of Sheets/folders first; check async completion, private file creation, duplicate/concurrent attempts, stale identity/version and DRAF review. Real issuance is prohibited before authorization.
6. Before opening, audit every permission including ancestor folders; test two-account isolation and expiry/revocation. Approve access and issuance separately. Only then set release property, STATUS_SIJIL=BUKA and frontend enabled=true with the public OAuth client ID. No single BUKA switch is sufficient.

## Current verification limits

Local dummy tests and rendered PDF review establish rendering and fail-closed logic only. They do not prove Apps Script async/runtime support, deployment routing, authentication, quotas, Drive ACLs or browser printing on all devices. STATUS stays TUTUP until these are completed. Do not claim end-to-end completion from these tests.

References: https://pdf-lib.js.org/docs/api/classes/pdfdocument and https://pdf-lib.js.org/docs/api/classes/pdfpage
