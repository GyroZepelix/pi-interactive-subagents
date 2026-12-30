// Executed by Node INSIDE Gondolin, never imported on the host. File names,
// symlinks, cwd, rg options and file bytes are interpreted only in the guest.
const fs = require('node:fs');
const { dirname, resolve } = require('node:path');
const { spawnSync } = require('node:child_process');
const { tool, args, roots } = JSON.parse(fs.readFileSync(0, 'utf8'));
const { path = '.', pattern, limit, offset = 1 } = args;
const log = text => process.stdout.write(text);
function lines(list, count) {
  const end = limit ?? count;
  log(list.slice(0, end).join('\n') + (list.length > end ? '\n[truncated]' : ''));
}
function edit() {
  const original = fs.readFileSync(path, 'utf8');
  const crlf = original.includes('\r\n');
  const lf = str => str.replaceAll('\r\n', '\n');
  let content = lf(original);
  const changes = args.edits.map(({ oldText, newText }) => {
    const old = lf(oldText);
    const start = content.indexOf(old);
    if (!old || start < 0 || start !== content.lastIndexOf(old)) throw Error('Expected one unique match');
    return { start, end: start + old.length, text: lf(newText) };
  }).sort((a, b) => b.start - a.start);
  let right = content.length;
  for (const { start, end, text } of changes) {
    if (end > right) throw Error('Overlapping edits');
    content = content.slice(0, start) + text + content.slice(end);
    right = start;
  }
  if (!changes.length || fs.readFileSync(path, 'utf8') !== original) throw Error('Empty edit or file changed');
  fs.writeFileSync(path, crlf ? content.replaceAll('\n', '\r\n') : content);
  log('Edited ' + path);
}
try {
  // Descendants see only the link-free project mount and explicitly
  // selected immutable skill roots. Reject aliases, including a symlink
  // outside these mounts followed by '..', before opening any file.
  if (roots) {
    const absolute = resolve(path);
    if (!roots.some(root => absolute === root || absolute.startsWith(root + '/')) ||
        path.split('/').includes('..') || (path.startsWith('/') && path !== absolute && path !== absolute + '/')) {
      throw Error('Path outside the role grant');
    }
    let existing = absolute;
    while (!fs.existsSync(existing)) existing = dirname(existing);
    if (fs.realpathSync(existing) !== existing) throw Error('Indirect path denied');
  }
  switch (tool) {
    case 'read': {
      const bytes = fs.readFileSync(path);
      const magic = bytes.subarray(0, 12).toString('hex');
      const mime = magic.startsWith('89504e470d0a1a0a') ? 'png' : magic.startsWith('ffd8ff') ? 'jpeg' :
        magic.startsWith('47494638') ? 'gif' : /^52494646........57454250/.test(magic) ? 'webp' : null;
      if (mime) log('image/' + mime + '\n' + bytes.toString('base64'));
      else {
        log('text\n');
        lines(bytes.toString().split('\n').slice(Math.max(0, offset - 1)), 2000);
      }
      break;
    }
    case 'write':
      fs.mkdirSync(dirname(path), { recursive: true });
      fs.writeFileSync(path, args.content);
      log('Wrote ' + path);
      break;
    case 'edit': edit(); break;
    case 'ls':
      lines(fs.readdirSync(path, { withFileTypes: true }).map(e => e.name + (e.isDirectory() ? '/' : '')).sort(), 500);
      break;
    case 'find':
    case 'grep': {
      const find = tool === 'find';
      const options = find ? ['--files', '--glob', pattern] : [
        '--line-number', '--with-filename', ...(args.literal ? ['-F'] : []), ...(args.ignoreCase ? ['-i'] : []),
        ...(args.glob ? ['--glob', args.glob] : []), ...(args.context ? ['-C', String(args.context)] : []), '-e', pattern,
      ];
      const result = spawnSync('/usr/bin/rg', ['--hidden', '--no-config', ...options, '--', path],
        { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
      if (result.error || ![0, 1].includes(result.status)) throw result.error || Error(result.stderr);
      lines(result.stdout.trimEnd().split('\n'), find ? 1000 : 100);
      break;
    }
    default: throw Error('Unsupported guest operation');
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
