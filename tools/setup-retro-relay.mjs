#!/usr/bin/env node
// Idempotent optional TURN setup using the existing deployment token only.
// Source: developers.cloudflare.com/api/resources/calls/subresources/turn/
// Credentials are kept in process memory and sent to Wrangler through stdin.
import { spawn } from 'node:child_process';
import { appendFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

export async function setupRetroRelay({ env = process.env, fetcher = fetch, installSecrets = installWithWrangler } = {}) {
  const token = env.CLOUDFLARE_API_TOKEN, account = env.CLOUDFLARE_ACCOUNT_ID;
  if (!token || !/^[a-f0-9]{32}$/i.test(account || '')) return { state: 'unconfigured', reason: 'Existing Cloudflare deployment credentials are unavailable.' };
  const api = `https://api.cloudflare.com/client/v4/accounts/${account}`;
  async function request(path, method = 'GET', data) {
    let response;
    try { response = await fetcher(api + path, { method, headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, ...(data ? { body: JSON.stringify(data) } : {}), signal: AbortSignal.timeout(15000) }); }
    catch { return { ok: false, status: 0, codes: [], reason: 'Cloudflare did not respond.' }; }
    let value; try { value = await response.json(); } catch { return { ok: false, status: response.status, codes: [] }; }
    return { ok: response.ok && value.success === true, status: response.status, codes: (value.errors || []).map(error => Number(error.code)).filter(Number.isFinite), result: value.result };
  }
  const names = await request('/workers/scripts/arcade-chess/secrets');
  if (!names.ok) return { state: 'unconfigured', reason: 'Cannot inspect existing Worker secret names. No TURN key was created.', httpStatus: names.status, codes: names.codes };
  if (!Array.isArray(names.result)) return { state: 'unconfigured', reason: 'Worker secret inventory was not in the expected format. No TURN key was created.' };
  const installed = new Set(names.result.map(value => value.name));
  if (installed.has('RETRO_TURN_KEY_ID') && installed.has('RETRO_TURN_API_TOKEN')) return { state: 'existing', reason: 'Existing TURN secrets were preserved.' };
  if (installed.has('RETRO_TURN_KEY_ID') || installed.has('RETRO_TURN_API_TOKEN')) return { state: 'unconfigured', reason: 'Only one TURN secret exists. Existing account configuration was preserved for review.' };
  const list = await request('/calls/turn_keys');
  if (!list.ok) return { state: 'unconfigured', reason: 'Existing deployment token cannot list TURN keys. Calls Read/Write or corresponding Realtime access is required; permissions were not changed.', httpStatus: list.status, codes: list.codes };
  if (!Array.isArray(list.result)) return { state: 'unconfigured', reason: 'TURN key inventory was not in the expected format. No new key was created.' };
  const keys = list.result;
  if (keys.some(key => key.name === 'arcade-retro')) return { state: 'unconfigured', reason: 'The arcade-retro TURN key already exists, but its creation-only secret is not installed in this Worker. Existing keys were preserved.' };
  const created = await request('/calls/turn_keys', 'POST', { name: 'arcade-retro' });
  if (!created.ok) return { state: 'unconfigured', reason: 'Existing deployment token could not create the TURN key. Calls Write or corresponding Realtime access is required; permissions were not changed.', httpStatus: created.status, codes: created.codes };
  const id = created.result?.uid, secret = created.result?.secret || created.result?.key;
  if (!/^[a-f0-9]{32}$/i.test(id || '') || typeof secret !== 'string' || secret.length < 32 || secret.length > 256) return { state: 'unconfigured', reason: 'Cloudflare created a key but did not return valid key material. No duplicate key was created.' };
  let installedOK = false;
  try { installedOK = await installSecrets({ RETRO_TURN_KEY_ID: id, RETRO_TURN_API_TOKEN: secret }, env); } catch {}
  if (!installedOK) return { state: 'unconfigured', reason: 'TURN key was created, but Worker secret installation failed. No secrets were logged, and the existing key was preserved.' };
  const verify = await request('/workers/scripts/arcade-chess/secrets');
  const verified = new Set((Array.isArray(verify.result) ? verify.result : []).map(value => value.name));
  if (!verify.ok || !verified.has('RETRO_TURN_KEY_ID') || !verified.has('RETRO_TURN_API_TOKEN')) return { state: 'unconfigured', reason: 'TURN secret installation could not be verified. Check the deployed capability endpoint before claiming relay readiness.' };
  return { state: 'installed', reason: 'TURN key created and both Worker secrets verified. Credentials and real relay connectivity still require a runtime test.' };
}

function installWithWrangler(values, env) {
  return new Promise(resolve => {
    const cwd = fileURLToPath(new URL('../cloudflare/chess-worker/', import.meta.url));
    const cli = fileURLToPath(new URL('../cloudflare/chess-worker/node_modules/wrangler/bin/wrangler.js', import.meta.url));
    const child = spawn(process.execPath, [cli, 'secret', 'bulk', '--config', 'wrangler.toml'], { cwd, env: { ...env, WRANGLER_SEND_METRICS: 'false' }, stdio: ['pipe', 'ignore', 'ignore'] });
    const timeout = setTimeout(() => { child.kill('SIGTERM'); resolve(false); }, 45000);
    child.on('error', () => { clearTimeout(timeout); resolve(false); });
    child.on('exit', code => { clearTimeout(timeout); resolve(code === 0); });
    child.stdin.on('error', () => {});
    child.stdin.end(JSON.stringify(values) + '\n');
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const report = await setupRetroRelay();
  console.log(JSON.stringify(report));
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `relay_setup=${report.state}\n`);
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, `### Retro relay setup\n\n${report.reason}${report.httpStatus ? ` HTTP ${report.httpStatus}.` : ''}\n\n`);
}
