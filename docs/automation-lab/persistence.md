# Project saving and transfer

Automation Lab stores its library in IndexedDB, in the database named
`arcade.automation-lab.v1`, version 1. Only project definitions are saved.
Run, Step, and challenge checks use independent runtime state.

The library store holds small records with a project ID, name, state, revision,
last edit time, and exercise metadata. The definitions store holds project
JSON by the same ID. A single read/write transaction compares the editor's
revision, then writes the definition and its library record. Confirmation
waits for the transaction to commit. A second editing window must load the
latest version or save its draft as a new project after a conflict.

Moving a project to Trash increases its revision and keeps the definition so
it can be restored. Permanent deletion removes the definition and its name,
leaving an ID and revision marker to reject delayed writes from old windows.
Preferences merge inside transactions. Each completed exercise has its own
progress key. Restarting an exercise can reuse its playground independently
of that completion record.

Ordinary browser exports are UTF-8 project JSON files with the suffix
`.automation-lab.json`. The export dialog also provides selectable JSON for
manual transfer and for saving a draft when device storage fails. Imports
validate the file or pasted text against the versioned project schema and
size limits. A successful import creates a fresh project ID. IDs within the
project stay together, preserving block, workflow and playground references.

The locked Windows package includes the text transfer dialog and validator.
The native WebView blocks file pickers, downloads and clipboard API access.
Use the ordinary keyboard or touch text controls to copy and paste project
JSON. Android's Arcade WebView supports file selection for imports and
selectable text for exports.

Run `node tools/test-automation-lab-storage-browser.mjs` with the repository's
Playwright installation. The suite uses real Chromium IndexedDB, two tabs,
an aborted transaction, an enforced origin quota, malformed saved records,
denied-storage fault injection, file downloads and imports, and the locked
text interface. Normal editor journeys also cover restoring storage while moving
a draft to Trash and exporting a temporary draft from the Lab home screen.
The Windows policy and WebView2 suites exercise the packaged
asset boundaries and text transfer in the Windows build.
