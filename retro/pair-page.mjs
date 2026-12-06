import {FAMILY_PORTAL} from './storage-pairing.mjs';
// Legacy QR URLs contained a challenge for the old master-key flow. Do not
// convert them into a new-protocol approval or request a storage password.
document.getElementById('status').textContent='This connection code is from an older version. Refresh Arcade online, select Connect library, and scan the new code. Use only your normal /all login.';
document.getElementById('portal').href=FAMILY_PORTAL+'/devices';
