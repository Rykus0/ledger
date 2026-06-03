import { rm } from 'fs/promises';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');

const targets = ['dist'];

for (const t of targets) {
  try {
    await rm(join(root, t), { recursive: true, force: true });
    console.log(`Removed: ${t}`);
  } catch {
    // already gone
  }
}
console.log('Clean done.');
