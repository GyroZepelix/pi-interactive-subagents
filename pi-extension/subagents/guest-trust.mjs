import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, realpathSync } from 'node:fs';
import { dirname } from 'node:path';

// Check at resolution and immediately before Pi loads executable code. An
// entry pin is not a sandbox: operators must also trust its dependencies.
export function verifyIntegration(path, digest) {
  const uid = process.getuid();
  const deny = () => { throw Error('Unsafe or changed host integration'); };
  if (realpathSync(path) !== path) deny();
  const file = lstatSync(path);
  if (!file.isFile() || file.uid !== uid || file.nlink !== 1 || (file.mode & 0o022)) deny();
  for (let dir = dirname(path); dir !== '/'; dir = dirname(dir)) {
    const s = lstatSync(dir);
    if (!s.isDirectory() || (s.uid !== 0 && s.uid !== uid) ||
        ((s.mode & 0o022) && !(s.uid === 0 && s.mode & 0o1000))) deny();
  }
  if (digest && createHash('sha256').update(readFileSync(path)).digest('hex') !== digest) deny();
}
