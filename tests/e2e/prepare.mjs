// Playwright globalSetup: copy the built extension and patch its manifest so
// the fixture page (localhost) is matched and the extension ID is stable.
import { cpSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';

const here = dirname(fileURLToPath(import.meta.url));
const distDir = resolve(here, '../../dist');
const outDir = resolve(here, '.test-extension');
const identity = JSON.parse(readFileSync(resolve(here, 'extension-identity.json'), 'utf8'));

rmSync(outDir, { recursive: true, force: true });
cpSync(distDir, outDir, { recursive: true });

const manifestPath = resolve(outDir, 'manifest.json');
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
// Chrome match patterns cannot include ports; port-less patterns match any port.
const localMatch = 'http://localhost/*';
manifest.host_permissions = [localMatch, ...manifest.host_permissions];
manifest.content_scripts[0].matches = [localMatch, ...manifest.content_scripts[0].matches];
manifest.key = identity.key; // pins the extension ID to identity.extensionId
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));

console.log(`test extension prepared at ${outDir} (id ${identity.extensionId})`);
export default function () {}
