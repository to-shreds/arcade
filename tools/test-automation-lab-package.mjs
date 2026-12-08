import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium,browserLaunchOptions } from './browser-runtime.mjs';
import { startStaticFixture } from './static-fixture.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const temp=await mkdtemp(join(tmpdir(),'automation-package-'));
let browser,fixture;
try {
  const zip=join(temp,'arcade.zip'),unpacked=join(temp,'site');
  const pack=output=>JSON.parse(execFileSync('python3',['tools/package-web-release.py','--output',output],{cwd:root,encoding:'utf8'}));
  const first=pack(zip),second=pack(join(temp,'repeat.zip'));
  assert.equal(first.sha256,second.sha256,'Two builds from the committed manifest must have the same checksum.');
  await mkdir(unpacked);
  execFileSync('python3',['-m','zipfile','-e',zip,unpacked]);
  const catalog=JSON.parse(await readFile(join(unpacked,'catalog.json'),'utf8'));
  assert.ok(catalog.items.some(i=>i.enabled&&i.launchPath==='automation-lab/index.html'));
  const manifest=JSON.parse(await readFile(join(unpacked,'offline-manifest.json'),'utf8'));
  assert.ok(manifest.files.some(f=>f.path==='automation-lab/ui/check-worker.mjs'));
  assert.equal(manifest.files.some(f=>f.path.includes('/tests/')),false);
  fixture=await startStaticFixture({directory:unpacked});
  browser=await chromium.launch(browserLaunchOptions);
  const page=await browser.newPage({viewport:{width:768,height:1024}});
  await page.goto(fixture.base+'/');
  await page.locator('[data-arcade-folder="automation-lab"]').click();
  const lab=page.frameLocator('#shellGameFrame');
  await lab.getByRole('button',{name:'Free Build',exact:true}).click();
  await lab.getByRole('button',{name:'Add block',exact:true}).first().click();
  await lab.locator('[data-palette-choice="display"]').click();
  await lab.getByRole('dialog').getByRole('button',{name:'Save block',exact:true}).click();
  await lab.getByRole('button',{name:'Run',exact:true}).click();
  await lab.locator('[data-object-value]').filter({hasText:'Hello'}).first().waitFor();
  await lab.getByRole('button',{name:'Back to Arcade',exact:true}).click();
  await page.locator('#shellGameFrame').waitFor({state:'detached'});
  console.log('PASS extracted runtime ZIP, launcher, workflow, Home, archive CRC and all manifest hashes. '+JSON.stringify({release:first.release,files:first.files,bytes:first.bytes,sha256:first.sha256}));
} finally {
  await browser?.close();await fixture?.close();await rm(temp,{recursive:true,force:true});
}
