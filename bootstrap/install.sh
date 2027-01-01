#!/bin/bash
# The final call is deliberately outside the function: a truncated pipe must
# not run half an installer. Only this fixed package phase ever invokes sudo.
setup() {
    set -euo pipefail
    local login_path=$PATH action=${1:-install} user='' answer='' yes=no rc=no
    export PATH=/usr/sbin:/usr/bin:/sbin:/bin LC_ALL=C
    cd /
    if (($#)); then shift; fi
    case $action in check|install|update|uninstall) ;; *) echo 'Usage: pi-ssh-setup check|install [--user NAME] [--bashrc]|update|uninstall [--yes]' >&2; return 2;; esac
    while (($#)); do
        case $1 in
            --user) [[ $action == install && ! $user && ${2:-} =~ ^[a-zA-Z_][a-zA-Z0-9_.-]*$ ]] || { echo 'Expected install --user NAME' >&2; return 2; }; user=$2; shift;;
            --bashrc) [[ $action == install ]] || return 2; rc=yes;;
            --yes) [[ $action != check ]] || return 2; yes=yes;;
            *) echo 'Unexpected argument' >&2; return 2;;
        esac
        shift
    done
    local os version arch
    [[ $(uname -s) == Linux && -r /etc/os-release ]] || { echo 'Unsupported OS: need Linux' >&2; return 1; }
    os=$(awk -F= '$1=="ID" {gsub(/"/,"",$2); print $2}' /etc/os-release)
    version=$(awk -F= '$1=="VERSION_ID" {gsub(/"/,"",$2); print $2}' /etc/os-release)
    arch=$(uname -m)
    case $(uname -s):$os:$arch in
        Linux:debian:*|Linux:ubuntu:*|Linux:rocky:*|Linux:fedora:*) ;;
        *) echo "Unsupported OS: $os (need Debian, Ubuntu, Rocky or Fedora Linux)" >&2; return 1;;
    esac
    case $arch in aarch64|x86_64) ;; *) echo "Unsupported architecture: $arch" >&2; return 1;; esac
    ((EUID != 0)) || { echo 'Run as a non-root user (admin: install --user NAME)' >&2; return 1; }
    local name pw uid gid gecos home shell data=${XDG_DATA_HOME:-} agent=${PI_CODING_AGENT_DIR:-}
    IFS=: read -r name pw uid gid gecos home shell < <(getent passwd "${user:-$EUID}") || { echo 'Unknown account' >&2; return 1; }
    [[ $uid =~ ^[1-9][0-9]*$ && $home == /* && $home != / && -n $name ]] || { echo 'Need an existing non-root account' >&2; return 1; }
    [[ $rc == no || ${shell##*/} == bash ]] || { echo '--bashrc requires a Bash account' >&2; return 1; }
    local -a clean=(/usr/bin/env -i PATH="$PATH" LC_ALL=C) switch=() packages=()
    if [[ $uid != "$EUID" ]]; then
        switch=("${clean[@]}" /usr/bin/sudo -n -H -u "#$uid" --)
        login_path="$home/.local/bin:$home/bin:/usr/local/bin:$PATH"
        data='' agent=''
    fi
    [[ $data == /* ]] || data=$home/.local/share
    [[ -n $agent ]] || agent=$home/.pi/agent
    local base=$data/pi-ssh-setup apt=no build=no
    local line="export PATH=$(printf %q "$base/current/bin"):\"\$PATH\" # pi-ssh-setup"
    if [[ $action == install ]]; then
        [[ $os != debian && $os != ubuntu ]] || apt=yes
        [[ -x /usr/bin/python3 ]] || packages+=(python3)
        [[ -x /usr/bin/curl ]] || packages+=(curl)
        [[ -x /usr/bin/git ]] || packages+=(git)
        [[ -x /usr/bin/flock ]] || packages+=(util-linux)
        [[ -e /etc/ssl/certs/ca-certificates.crt || -e /etc/pki/tls/certs/ca-bundle.crt ]] || packages+=(ca-certificates)
        if [[ $apt == yes ]]; then
            [[ -x /usr/bin/rg ]] || packages+=(ripgrep)
            [[ -x /usr/bin/fdfind || -x /usr/bin/fd ]] || packages+=(fd-find)
        fi
        case $os:$version in rocky:9*|ubuntu:22.*|debian:11) build=yes;; esac
        if [[ -x /usr/bin/tmux ]]; then
            [[ $(/usr/bin/tmux -V) =~ ^tmux\ (3\.[3-9][0-9]*|[4-9]\.[0-9]+)[a-z]?$ ]] && build=no || build=yes
        elif [[ $build == no ]]; then packages+=(tmux); fi
        if [[ $build == yes ]]; then
            local dep
            local -a deps=(gcc make bison libevent-devel ncurses-devel)
            if [[ $apt == yes ]]; then deps=(gcc make bison libc6-dev libevent-dev libncurses-dev); fi
            for dep in "${deps[@]}"; do
                if [[ $apt == yes ]]; then
                    [[ $(dpkg-query -W -f='${db:Status-Status}' "$dep" 2>/dev/null) == installed ]] || packages+=("$dep")
                else rpm -q "$dep" >/dev/null || packages+=("$dep"); fi
            done
        fi
    fi
    if [[ $action != check ]]; then
        printf '%s for %s (%s %s, %s): %s\n' "$action" "$name" "$os" "$version" "$arch" "$base"
        printf 'System packages (retained): %s\n' "${packages[*]:-none}"
        printf 'User tools: pi-ssh-setup, Node/npm, Pi 1.x, tmux, rg, fd; fork registration in %s/settings.json.\n' "$agent"
        if [[ $rc == yes ]]; then printf 'Prepend to %s/.bashrc: %s\n' "$home" "$line"; fi
        if [[ $action == uninstall ]]; then echo 'Remove only verified managed files, registration and any owned .bashrc line.'; fi
        if [[ $yes != yes ]]; then
            printf 'Proceed? [y/N] ' >&2
            if ! IFS= read -r answer </dev/tty || [[ $answer != [yY] ]]; then echo 'Not approved' >&2; return 1; fi
        fi
    fi
    if ((${#switch[@]})); then "${switch[@]}" /usr/bin/true </dev/null; fi
    if ((${#packages[@]})); then
        local -a admin=("${clean[@]}" /usr/bin/sudo -n)
        if [[ $apt == yes ]]; then
            "${admin[@]}" -- /usr/bin/apt-get update </dev/null
            "${admin[@]}" DEBIAN_FRONTEND=noninteractive -- /usr/bin/apt-get install -y --no-install-recommends --no-upgrade --no-remove "${packages[@]}" </dev/null
        else
            "${admin[@]}" -- /usr/bin/dnf install -y --setopt=install_weak_deps=False "${packages[@]}" </dev/null
        fi
    fi
    [[ -x /usr/bin/python3 ]] || { echo 'missing: python3 (required for account checks)' >&2; return 1; }
    local source
    source=$(printf '#!/bin/bash\n'; declare -f setup; printf 'setup "$@"\n')
    "${switch[@]}" /usr/bin/env -i HOME="$home" USER="$name" PATH="$login_path" LC_ALL=C.UTF-8 \
        SETUP_SOURCE="$source" /usr/bin/python3 -IB - "$action" "$uid" "$base" "$agent" "$rc" "$line" "$arch" <<'PYTHON'
import json, os, re, shutil, subprocess, sys
from pathlib import Path

action, uid, base, agent, opt_in, line, arch = sys.argv[1:]
uid = int(uid)
if not uid or os.getuid() != uid or os.geteuid() != uid:
    sys.exit('Target identity mismatch')
os.umask(0o077)
home, base, agent = Path.home(), Path(base), Path(agent)
current = base / 'current'
bin_dir = current / 'bin'
source = os.environ.pop('SETUP_SOURCE') + '\n'
login_path = os.environ['PATH']
versions = {'node': r'v(?:22\.(?:19|[2-9]\d)|2[3-9]\.\d+|[3-9]\d\.\d+)\.\d+',
            'npm': r'\d+\.\d+\.\d+', 'pi': r'1\.\d+\.\d+',
            'tmux': r'tmux (?:3\.[3-9]\d*|[4-9]\.\d+)[a-z]?', 'git': r'git version .+',
            'bash': r'GNU bash, version .+', 'flock': r'flock .+', 'rg': r'ripgrep .+', 'fd': r'(?:fd|fdfind) \d+.+'}

def probe(name, path):
    exe = shutil.which(name, path=path)
    if not exe:
        return 'missing'
    try:
        result = subprocess.run([exe, '-V' if name == 'tmux' else '--version'], stdin=subprocess.DEVNULL,
            stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=10,
            env=dict(PATH=path, HOME='/nonexistent', PI_OFFLINE='1', npm_config_logs_max='0', LC_ALL='C.UTF-8'))
        first = result.stdout.decode(errors='replace').strip().split('\n')[0]
        if not result.returncode and re.fullmatch(versions['fd' if name == 'fdfind' else name], first):
            return 'ready'
    except (OSError, subprocess.TimeoutExpired):
        pass
    return 'incompatible'

def report(path):
    status = {name: probe(name, path) for name in versions}
    for name, state in status.items():
        print('%s: %s' % (name, state))
    print('Current command environment only; verify a fresh noninteractive SSH login separately.')
    return all(value == 'ready' for value in status.values())

import fcntl, hashlib, stat, tarfile, tempfile

def require(test, message):
    if not test:
        sys.exit('pi-ssh-setup: ' + message + '; preserved, inspect before retrying')

def exists(path):
    return os.path.lexists(path)

def safe_dir(path, create=False):
    require(path.is_absolute() and '..' not in path.parts, 'unsafe directory')
    for p in reversed([path, *path.parents]):
        if not exists(p):
            if not create:
                continue
            p.mkdir(mode=0o700)
        st = p.lstat()
        require(stat.S_ISDIR(st.st_mode) and st.st_uid in (0, uid) and
                (not st.st_mode & 0o022 or (not st.st_uid and st.st_mode & stat.S_ISVTX)), 'unsafe directory ' + str(p))

def read(path):
    safe_dir(path.parent)
    if not exists(path):
        return None
    s = path.lstat()
    require(stat.S_ISREG(s.st_mode) and s.st_uid == uid and s.st_nlink == 1 and
            not s.st_mode & 0o7022, 'unsafe file ' + str(path))
    return path.read_bytes()

def replace(path, before, after):
    safe_dir(path.parent, True)
    require(before == read(path), 'changed ' + str(path))
    if after is None:
        path.unlink()
        return
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as tmp:
        tmp.write(after)
        if before is not None:
            s = path.stat()
            os.fchown(tmp.fileno(), uid, s.st_gid)
            os.fchmod(tmp.fileno(), stat.S_IMODE(s.st_mode))
    if before is None:
        os.link(tmp.name, path)
        os.unlink(tmp.name)
    else:
        os.replace(tmp.name, path)

def unique(pairs):
    require(len(pairs) == len(dict(pairs)), 'duplicate JSON key')
    return dict(pairs)

def parse(raw):
    obj = json.loads(raw, object_pairs_hook=unique)
    require(isinstance(obj, dict), 'invalid JSON object')
    return obj

def encode(obj):
    return (json.dumps(obj, indent=2, allow_nan=False) + '\n').encode()

def digest(data):
    return hashlib.sha256(data).hexdigest()

def identity(path):
    s = path.lstat()
    require(s.st_uid == uid, 'foreign owner: ' + str(path))
    return [s.st_dev, s.st_ino, s.st_mode, s.st_gid]

# Record contents and identity. Never follow links, including during removal.
def inventory(root):
    result = {}
    def visit(path):
        fields = identity(path)
        mode = fields[2]
        if stat.S_ISLNK(mode):
            fields.append(os.readlink(path))
        elif stat.S_ISREG(mode):
            fields.append(digest(path.read_bytes()))
        elif stat.S_ISDIR(mode):
            for entry in path.iterdir():
                visit(entry)
        else:
            sys.exit('Unexpected managed file type: ' + str(path))
        result[str(path.relative_to(root))] = fields
    visit(root)
    return result

def validate(root, receipt):
    actual = inventory(root)
    actual.pop('receipt.json')
    expected = receipt['files']
    require(all(expected.get(k) == v for k, v in actual.items()), 'managed files changed')
    return expected.keys() - actual.keys()

def active():
    if not exists(current):
        require(not any(base.glob('release-*')), 'missing active link')
        return None, {}
    require(current.is_symlink() and current.lstat().st_uid == uid, 'conflicting active link')
    name = os.readlink(current)
    require(re.fullmatch(r'release-[a-f0-9]{64}', name), 'invalid active link')
    root = base / name
    raw = read(root / 'receipt.json')
    require(raw and 'release-' + digest(raw) == name and (root / 'receipt.json').stat().st_mode & 0o777 == 0o600,
            'missing or changed receipt')
    receipt = parse(raw)
    require(receipt['account'] == account, 'different account or configuration')
    return root, receipt

package = 'pi-interactive-subagents'
entry = 'pi-extension/subagents/index.ts'
registration = str(current / 'fork')
settings = agent / 'settings.json'

def fork_state():
    # Match the two accountSpawner catalogs, including a symlinked agents registry.
    found = []
    for directory in (agent, agent / 'agents/.pi'):
        path = directory / 'settings.json'
        if not exists(path):
            continue
        config = parse(path.read_bytes())
        for item in config.get('packages', []):
            src = item if isinstance(item, str) else item['source']
            if src == registration and directory == agent and item == src:
                found.append('managed')
                continue
            if src.startswith('npm:'):
                root = directory / 'npm/node_modules' / re.sub(r'(?<=.)@[^/]+$', '', src[4:])
            elif re.match(r'^(git:|https?://|git@)', src):
                repo = re.sub(r'^(?:git:)?(?:https?://|ssh://)?(?:git@)?', '', src).replace(':', '/')
                root = directory / 'git' / repo.split('@')[0].removesuffix('.git')
            else:
                root = directory / os.path.expanduser(src)
            manifest = root / 'package.json'
            meta = parse(manifest.read_bytes()) if manifest.is_file() else {}
            if package not in src and meta.get('name') != package:
                continue
            filters = item.get('extensions') if isinstance(item, dict) else None
            enabled = filters is None or filters == [entry] or filters == ['+' + entry]
            ok = enabled and meta.get('name') == package and entry in meta.get('pi', {}).get('extensions', []) and (
                root / entry).is_file() and (root / 'pi-extension/subagents/ssh-resolve.ts').is_file()
            found.append('reused' if ok else 'incompatible')
    if len(found) > 1:
        return 'ambiguous'
    return found[0] if found else 'missing'

account = [uid, str(home), str(base), str(agent)]
safe_dir(home)
identity(home)
safe_dir(base)
if action == 'check':
    ready = report(login_path)
    state = fork_state()
    if state == 'managed':
        if not (current / 'fork' / entry).is_file():
            state = 'missing'
        else:
            old, receipt = active()
            require(old and 'fork' in receipt['managed'] and not validate(old, receipt), 'missing managed files')
    print('fork: ' + ('ready' if state in ('reused', 'managed') else state))
    if bin_dir not in map(Path, login_path.split(':')):
        print('Managed bin absent from PATH; consider install --bashrc for Bash.')
    sys.exit(0 if ready and state in ('reused', 'managed') else 1)

require(action == 'install' or exists(base), 'no installation receipt')
safe_dir(base, True)
require(identity(base)[2] == stat.S_IFDIR | 0o700, 'need private state directory')
lock = os.open(base, os.O_RDONLY)
fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
old, receipt = active()
missing = validate(old, receipt) if old else set()
managed = set(receipt.get('managed', []))
require(old or action == 'install', 'no installation receipt')
state = fork_state()
require(state not in ('ambiguous', 'incompatible') and
        (state != 'managed' or 'fork' in managed) and
        (state != 'reused' or 'fork' not in managed), 'conflicting or disabled Pi package')
require(action != 'update' or state != 'missing', 'missing registration; run install')
original = read(settings) if state != 'reused' else None
config = parse(original) if original is not None else {}
bashrc = home / '.bashrc'
prefix = (line + '\n').encode()
marker = receipt.get('bashrc')
before = read(bashrc) if marker or opt_in == 'yes' else None
if marker:
    require(digest(before or b'') == marker['hash'] or
            (action == 'install' and opt_in == 'yes' and digest(prefix + (before or b'')) == marker['hash']),
            'changed .bashrc (for incomplete PATH setup retry install --bashrc)')
elif opt_in == 'yes':
    require(b'# pi-ssh-setup' not in (before or b''), 'unowned PATH line')
    marker = {'new': before is None, 'hash': digest(prefix + (before or b''))}

if action == 'uninstall':
    if state == 'managed':
        config['packages'].remove(registration)
        replace(settings, original, encode(config))
    if marker and before and before.startswith(prefix):
        replace(bashrc, before, None if marker['new'] and before == prefix else before[len(prefix):])
    validate(old, receipt)
    current.unlink()
    shutil.rmtree(old)
    print('Removed managed installation; retained system packages and other account data.')
    sys.exit(0)

def run(args, **kwargs):
    subprocess.run(args, check=True, stdin=subprocess.DEVNULL, **kwargs)

def unpack(url, sha, dest):
    archive = work / 'download'
    run(['/usr/bin/curl', '-qfsSL', '--proto', '=https', '--max-time', '300', '-o', archive, url])
    require(digest(archive.read_bytes()) == sha, 'SHA256 mismatch for ' + url)
    # Only immutable pinned inputs. Debian 12 lacks Python's data filter.
    with tempfile.TemporaryDirectory(dir=work) as directory, tarfile.open(archive, 'r:gz') as tar:
        tar.extractall(directory, **({'filter': 'data'} if hasattr(tarfile, 'data_filter') else {}))
        root, = Path(directory).iterdir()
        require(root.is_dir() and not root.is_symlink(), 'unexpected archive layout')
        root.rename(dest)
    archive.unlink()

def build(name):
    target = stage / name
    arm = arch == 'aarch64'
    cpu = 'arm64' if arm else 'x64'
    if name == 'node':
        sha = ('b6f6681e3560e4d61ffbcd6686e25640624276f4b6b28015647bbeee0fb9a5a8' if arm else
               'dde10a3a9dc4b3a942ecd0aef322dd9ed3ad869eebe7988cfba8101efd6ea937')
        unpack('https://nodejs.org/dist/v24.24.0/node-v24.24.0-linux-' + cpu + '.tar.gz', sha, target)
    elif name == 'pi':
        run(['npm', 'install', '--prefix', target, '--ignore-scripts', '--no-fund', '--no-audit',
             '--engine-strict', '@earendil-works/pi-coding-agent@1'], cwd=work)
    elif name == 'fork':
        unpack('https://codeload.github.com/GyroZepelix/pi-interactive-subagents/tar.gz/e2aeb22d66060dfa61efbc192a21cfd2a416c338',
               'a1322346ac2019c9b3b872c661b83222b8638143ac94847340ba7a6cf212dead', target)
        require(parse((target / 'package.json').read_bytes())['name'] == package and (target / entry).is_file(), 'bad fork')
        # Let Pi validate and register the local package in an isolated catalog.
        # Publish only that entry, using its stable post-activation path.
        catalog = work / 'catalog'
        run(['pi', 'install', str(target)], cwd=work, env=dict(os.environ, PI_CODING_AGENT_DIR=str(catalog)))
        items = parse((catalog / 'settings.json').read_bytes())['packages']
        require(len(items) == 1 and (catalog / items[0]).resolve() == target, 'unexpected Pi registration')
    elif name == 'tmux':
        unpack('https://github.com/tmux/tmux/releases/download/3.6a/tmux-3.6a.tar.gz',
               'b6d8d9c76585db8ef5fa00d4931902fa4b8cbe8166f528f44fc403961a3f3759', work / 'src')
        run(['./configure'], cwd=work / 'src', stdout=subprocess.DEVNULL)
        run(['make', '-j2'], cwd=work / 'src', stdout=subprocess.DEVNULL)
        shutil.copy2(work / 'src/tmux', target)
    elif name == 'fd' and probe('fdfind', external) == 'ready':
        target.symlink_to(shutil.which('fdfind', path=external))
    elif name in ('rg', 'fd'):
        triple = arch + '-unknown-linux-musl.tar.gz'
        if name == 'rg':
            url = 'BurntSushi/ripgrep/releases/download/15.1.0/ripgrep-15.1.0-' + (
                triple.replace('musl', 'gnu') if arm else triple)
            sha = ('2b661c6ef508e902f388e9098d9c4c5aca72c87b55922d94abdba830b4dc885e' if arm else
                   '1c9297be4a084eea7ecaedf93eb03d058d6faae29bbc57ecdaf5063921491599')
        else:
            url = 'sharkdp/fd/releases/download/v10.3.0/fd-v10.3.0-' + triple
            sha = ('996b9b1366433b211cb3bbedba91c9dbce2431842144d925428ead0adf32020b' if arm else
                   '2b6bfaae8c48f12050813c2ffe1884c61ea26e750d803df9c9114550a314cd14')
        unpack('https://github.com/' + url, sha, work / name)
        shutil.copy2(work / name / name, target)

external = ':'.join(p for p in login_path.split(':') if p.startswith('/') and Path(p) != bin_dir)
links = {'node': 'node/bin/node', 'npm': 'node/bin/npm', 'pi': 'pi/node_modules/.bin/pi',
         'tmux': 'tmux', 'rg': 'rg', 'fd': 'fd'}
if action == 'install':
    for name in links:
        if probe(name, external) != 'ready':
            managed.add('node' if name == 'npm' else name)
    if state == 'missing':
        managed.add('fork')
new = managed - set(receipt.get('managed', []))
rebuild = managed if action == 'update' else new | {p.split('/')[0] for p in missing}
if not old or missing or rebuild or marker != receipt.get('bashrc') or action == 'update':
    with tempfile.TemporaryDirectory(dir=base, prefix='.work-') as tmp:
        work = Path(tmp)
        stage = work / 'next'
        stage.mkdir()
        (stage / 'bin').mkdir()
        os.environ.update(PATH=str(stage / 'bin') + ':' + external, HOME=str(work),
                          npm_config_cache=str(work / 'cache'), PI_OFFLINE='1')
        for name in ('node', 'tmux', 'rg', 'fd', 'pi', 'fork'):
            if name not in managed:
                continue
            if name in rebuild:
                build(name)
            else:
                src = old / name
                if src.is_symlink() or src.is_file():
                    shutil.copy2(src, stage / name, follow_symlinks=False)
                else:
                    shutil.copytree(src, stage / name, symlinks=True)
            for cmd, dest in links.items():
                if dest.split('/')[0] == name:
                    (stage / 'bin' / cmd).symlink_to('../' + dest)
        tool = stage / 'bin/pi-ssh-setup'
        tool.write_text(source)
        tool.chmod(0o700)
        require(report(os.environ['PATH']), 'staged tool verification failed')
        raw = encode(dict(account=account, files=inventory(stage), managed=sorted(managed), bashrc=marker,
                          reused=[n for n in ('node', 'pi', 'tmux', 'rg', 'fd', 'fork') if n not in managed],
                          system=['git', 'bash', 'flock', 'python3', 'curl']))
        (stage / 'receipt.json').write_bytes(raw)
        release = base / ('release-' + digest(raw))
        require(not exists(release), 'release collision')
        if old:
            validate(old, receipt)
        stage.rename(release)
        (work / 'link').symlink_to(release.name)
        os.replace(work / 'link', current)
        if old:
            shutil.rmtree(old)
if state == 'missing' and 'fork' in managed and action == 'install':
    config.setdefault('packages', []).append(registration)
    replace(settings, original, encode(config))
if opt_in == 'yes' and not (before or b'').startswith(prefix):
    replace(bashrc, before, prefix + (before or b''))
print('Installed:', bin_dir / 'pi-ssh-setup')
print('Verify a fresh noninteractive SSH login. If PATH is missing, use install --bashrc for Bash.')

PYTHON
}
setup "$@"
