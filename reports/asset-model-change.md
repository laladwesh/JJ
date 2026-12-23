# Asset model simplified

The Asset collection now holds only: **title, url (unique, the public link), kind (pdf|image|other), group (publications|events|people|site|other), isPublic, note**, plus timestamps.

Fields removed from the model and the admin (their values are kept in `reports/asset-inventory.csv`, one row per asset, generated from `data/assets.json`):
legacy path, file name, extension, visibility (PUBLIC/REVIEW/ARCHIVE/IGNORED), review reason, status (PRESENT/MISSING), ambiguous flag, bytes, SHA-256, duplicate-of, public path, linked-from, and the seed key.

How the old values map to the new ones:
| Old | New |
|---|---|
| `legacyPath` | `url` = `/files/<legacyPath>` |
| `fileName` | `title` (readable, editable) |
| `ext` | `kind` (pdf / image / other) |
| `group` (BROCHURE, PROGRAMME, SLIDES, PARTICIPANT_LIST, FORM, CERTIFICATE, LOGISTICS, TOURISM → events; PUBLICATION_PDF → publications; PORTRAIT → people; CV, LOGO, ICON, PLACEHOLDER → site) | `group` |
| `visibility = PUBLIC` and `status = PRESENT` | `isPublic = true`; every other combination (held back, archived, ignored, file missing) is `false` |
| `reviewReason`, MISSING, ambiguous | `note` (text) |

The held-back lists (`assets-private-review.md`, `assets-archive-candidates.md`, `assets-missing.md`, `held-back-confirm.md`) are unchanged.
