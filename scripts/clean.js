import { rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');

const targets = ['dist'];

for (const t of targets) {
  try {
    await rm(path.join(root, t), { recursive: true, force: true });
    console.log(`Removed: ${t}`);
  } catch {
    // already gone
  }
}
console.log('Clean done.');
