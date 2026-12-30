"""Private workspace service. One isolated invocation and one store lock per request.

Only workspace/ may be exposed to a guest. Resolve every component below open
folders; neither Git nor recursive cleanup runs in the guest-controlled tree.
"""
import base64
import errno
import fcntl
import hashlib
import json
import os
import re
import secrets
import stat
import subprocess
import sys
import unicodedata
from contextlib import contextmanager


class Denied(Exception):
    pass


def require(ok, message="Unsafe workspace path or identity"):
    if not ok:
        raise Denied(message)


def token():
    return secrets.token_hex(16)


def valid_id(value):
    return isinstance(value, str) and re.fullmatch('[a-f0-9]{32}', value)


def identity(fd):
    st = os.fstat(fd)
    return f'{st.st_dev}:{st.st_ino}'


def parts(path):
    require(isinstance(path, str) and not re.search(r'[\x00-\x1f\x7f\\]', path))
    result = path.split('/')
    require(not any(p in ('', '.', '..') for p in result))
    return result


def directory(parent, name, create=False, private=False):
    if create:
        try:
            os.mkdir(name, 0o700, dir_fd=parent)
        except FileExistsError:
            pass
    fd = os.open(name, os.O_DIRECTORY | os.O_NOFOLLOW, dir_fd=parent)
    st = os.fstat(fd)
    if private:
        require(st.st_uid == os.getuid() and not st.st_mode & 0o077)
    if parent is not None:
        require(st.st_dev == os.fstat(parent).st_dev)
    return fd


@contextmanager
def folder(root, path, create=False):
    fd = os.dup(root)
    try:
        for name in parts(path) if path else []:
            child = directory(fd, name, create)
            os.close(fd)
            fd = child
        yield fd
    finally:
        os.close(fd)


def absolute(path, create=False):
    require(path.startswith('/') and path != '/')
    fd = os.open('/', os.O_DIRECTORY)
    for name in parts(path[1:]):
        if create:
            try:
                os.mkdir(name, 0o700, dir_fd=fd)
            except FileExistsError:
                pass
        child = os.open(name, os.O_DIRECTORY | os.O_NOFOLLOW, dir_fd=fd)
        os.close(fd)
        fd = child
    return fd


def split(path):
    names = parts(path)
    return '/'.join(names[:-1]), names[-1]


def read(root, path):
    parent, name = split(path)
    with folder(root, parent) as fd:
        flags = os.O_NOFOLLOW | os.O_NONBLOCK | os.O_RDONLY
        with os.fdopen(os.open(name, flags, dir_fd=fd), 'rb') as file:
            before = os.fstat(file.fileno())
            require(stat.S_ISREG(before.st_mode) and before.st_nlink == 1 and
                    before.st_dev == os.fstat(root).st_dev)
            data = file.read()
            after = os.fstat(file.fileno())
            require(before.st_ctime_ns == after.st_ctime_ns and len(data) == before.st_size,
                    'File changed during read')
            return data, bool(before.st_mode & 0o100)


def write(root, path, data, executable=False):
    parent, name = split(path)
    with folder(root, parent, True) as fd:
        mode = 0o700 if executable else 0o600
        flags = os.O_CREAT | os.O_EXCL | os.O_WRONLY | os.O_NOFOLLOW
        with os.fdopen(os.open(name, flags, mode, dir_fd=fd), 'wb') as file:
            file.write(data)


def version(data, executable):
    return hashlib.sha256(bytes([executable]) + data).hexdigest()


def sensitive(path):
    # Host input policy, independent of Git tracking and project consent.
    for component in parts(path):
        name = unicodedata.normalize('NFKC', component).casefold().rstrip(' .')
        if name in {'.git', '.pi', '.ssh', '.aws', '.gnupg', '.docker', '.kube', '.azure',
                    '.config', '.netrc', '.npmrc', '.pypirc', '.git-credentials', '.gitconfig',
                    '.mozilla', '.password-store', '.yarnrc.yml', '.gcloud', '.vault',
                    'auth.json', 'mcp-auth.json', 'keychains', 'browser', 'chrome', 'chromium',
                    'firefox', 'cookies', 'cookies.sqlite', 'login data', 'local state', 'user data',
                    'profiles.ini', 'logins.json', 'key4.db', 'places.sqlite', 'storage-state.json',
                    'storagestate.json', '.auth', 'service-account.json', '.bash_history', '.zsh_history'}:
            return True
        if re.search(r'(^|[._-])(env|credentials?|secrets?|tokens?|passwords?|id_rsa|id_ed25519|id_ecdsa|id_dsa)([._-]|$)', name):
            return True
        if name.endswith(('.pem', '.key', '.pfx', '.p12', '.jks', '.kdbx', '.keystore')):
            return True
    return False


def entries(fd, prefix='', inputs=False):
    for name in sorted(os.listdir(fd)):
        path = prefix + name
        if inputs and sensitive(path):
            continue
        st = os.stat(name, dir_fd=fd, follow_symlinks=False)
        if stat.S_ISDIR(st.st_mode):
            with folder(fd, name) as child:
                yield from entries(child, path + '/', inputs)
        elif stat.S_ISREG(st.st_mode) and st.st_nlink == 1:
            yield path
        elif not inputs:
            raise Denied('Unsupported link or special file in workspace')


def clear(fd):
    # Never follow a link, including on an intervening replacement.
    for name in os.listdir(fd):
        if stat.S_ISDIR(os.stat(name, dir_fd=fd, follow_symlinks=False).st_mode):
            child = directory(fd, name)
            clear(child)
            os.close(child)
            os.rmdir(name, dir_fd=fd)
        else:
            os.unlink(name, dir_fd=fd)


@contextmanager
def scratch(store):
    name = '.' + token()
    os.mkdir(name, 0o700, dir_fd=store)
    tmp = directory(store, name, private=True)
    try:
        os.fchdir(tmp)
        yield tmp
    finally:
        os.chdir('/')
        clear(tmp)
        os.close(tmp)
        os.rmdir(name, dir_fd=store)


def git(*args, data=b'', allowed=(0,)):
    run = subprocess.run(['/usr/bin/git', *args], input=data, stdout=subprocess.PIPE,
                         stderr=subprocess.DEVNULL, env={'PATH': '/usr/bin:/bin',
                         'HOME': '/dev/null', 'GIT_CONFIG_NOSYSTEM': '1',
                         'GIT_CONFIG_GLOBAL': '/dev/null', 'GIT_CEILING_DIRECTORIES': os.getcwd()})
    require(run.returncode in allowed, 'Git failed; check the project index and Git installation')
    return run.stdout


def index_data(project, path):
    # Inspect the index, not project Git configuration, hooks or filters.
    if stat.S_ISDIR(os.stat('.git', dir_fd=project, follow_symlinks=False).st_mode):
        gitdir = directory(project, '.git')
    else:
        pointer = read(project, '.git')[0].decode().rstrip('\n')
        require(pointer.startswith('gitdir: '))
        target = os.path.normpath(os.path.join(path, pointer[8:]))
        require(os.path.basename(os.path.dirname(target)) == 'worktrees')
        gitdir = absolute(target)
        require(read(gitdir, 'gitdir')[0].decode().rstrip('\n') == path + '/.git')
    try:
        return read(gitdir, 'index')[0]
    except FileNotFoundError:
        return None
    finally:
        os.close(gitdir)


def seed(store, project, path, baseline, work):
    with scratch(store) as tmp:
        git('init', '-q', '--template=')
        index = index_data(project, path)
        if index is not None:
            write(tmp, '.git/index', index)
        tracked = git('ls-files', '--cached', '-z').decode().split('\0')[:-1]
        selected = set(tracked)
        try:
            rules = read(project, '.worktreeinclude')[0]
        except FileNotFoundError:
            rules = b''
        if rules.strip():
            write(tmp, '.git/info/exclude', rules)
            candidates = b''.join(p.encode() + b'\0' for p in entries(project, inputs=True))
            extras = git('check-ignore', '--no-index', '-z', '--stdin', data=candidates, allowed=(0, 1))
            selected.update(extras.decode().split('\0')[:-1])
        for name in sorted(selected):
            if sensitive(name):
                continue
            try:
                data, mode = read(project, name)
            except (FileNotFoundError, NotADirectoryError, IsADirectoryError):
                continue  # Working deletion, submodule or replaced directory.
            except OSError as error:
                if error.errno == errno.ELOOP:
                    continue
                raise
            if b'PRIVATE KEY-----' in data:
                continue
            write(baseline, name, data, mode)
            write(work, name, data, mode)


def manifest(root):
    return {path: version(*read(root, path)) for path in entries(root)}


def digest(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True).encode()).hexdigest()


def delta(baseline, work):
    before, after = manifest(baseline), manifest(work)
    changes = {name: 'added' if name not in before else 'deleted' if name not in after else 'modified'
               for name in sorted(before.keys() | after.keys()) if before.get(name) != after.get(name)}
    return changes, before, after


def export(store, project, state, baseline, work, request):
    patch = request.get('patch', False)
    artifacts = request.get('artifacts', [])
    require(isinstance(patch, bool) and isinstance(artifacts, list) and (patch or artifacts),
            'Select patch and/or artifact paths')
    changes, before, after = delta(baseline, work)
    drift = {}
    for name, kind in changes.items():
        if state['origin'] != state['project'] or state['session'] or sensitive(name):
            drift[name] = 'unverified'
            continue
        try:
            current = version(*read(project, name))
        except FileNotFoundError:
            current = None
        except (OSError, Denied):
            drift[name] = 'conflict'
            continue
        if current != before.get(name):
            drift[name] = 'collision' if kind == 'added' else 'changed'
    with scratch(store) as tmp:
        if patch:
            git('init', '-q', '--template=')
            for side, root, hashes in [('a', baseline, before), ('b', work, after)]:
                os.mkdir(side, dir_fd=tmp)
                for name in changes:
                    if name in hashes:
                        file = read(root, name)
                        require(version(*file) == hashes[name], 'Concurrent change during export')
                        write(tmp, side + '/' + name, *file)
            diff = git('diff', '--no-index', '--binary', '--no-ext-diff', '--no-textconv',
                       '--no-prefix', '--', 'a', 'b', allowed=(0, 1))
            write(tmp, 'out/changes.patch', diff)
        for name in artifacts:
            file = read(work, name)
            require(version(*file) == after.get(name), 'Concurrent change during export')
            write(tmp, 'out/artifacts/' + name, *file)
        require(manifest(work) == after, 'Concurrent change during export')
        exports = directory(store, 'exports', True, True)
        dest = directory(exports, state['id'], True, True)
        export_id = token()
        os.rename('out', export_id, src_dir_fd=tmp, dst_dir_fd=dest)
        return {'id': state['id'], 'export': export_id, 'changes': changes, 'hostDrift': drift}


def files(record, work, request):
    action = request['action']
    path = request.get('path', '')
    if action == 'ls':
        with folder(work, path) as folder_fd:
            return {'entries': sorted(os.listdir(folder_fd))}
    parent, name = split(path)
    if action == 'read':
        file = read(work, path)
        encoded = request.get('base64', False)
        return {'version': version(*file), 'executable': file[1],
                'content': base64.b64encode(file[0]).decode() if encoded else file[0].decode()}
    if action in ('mkdir', 'rmdir'):
        with folder(work, parent) as folder_fd:
            (os.mkdir if action == 'mkdir' else os.rmdir)(name, dir_fd=folder_fd)
        return {'path': path}

    # Every guest mutation must hold a writer lease for its whole duration.
    # Parent writers hold the store lock, and require an observed file version.
    expected = request.get('version')
    new = action == 'write' and expected == 'new'
    if not new:
        file = read(work, path)
        require(expected == version(*file), 'Conflict: read the current file version first')
    with folder(work, parent, new) as fd:
        if action == 'unlink':
            os.unlink(name, dir_fd=fd)
            return {'removed': path}
        if action == 'move':
            dest, target = split(request['to'])
            with folder(work, dest) as dest_fd:
                os.link(name, target, src_dir_fd=fd, dst_dir_fd=dest_fd, follow_symlinks=False)
                os.unlink(name, dir_fd=fd)
            return {'path': request['to'], 'version': expected}
        require(action == 'write', 'Unsupported operation')
        data = request['content']
        data = base64.b64decode(data, validate=True) if request.get('base64') else data.encode()
        mode = request.get('executable', False if new else file[1])
        tmp = '.' + token()
        write(record, tmp, data, mode)
        try:
            if new:
                os.link(tmp, name, src_dir_fd=record, dst_dir_fd=fd, follow_symlinks=False)
            else:
                os.replace(tmp, name, src_dir_fd=record, dst_dir_fd=fd)
        finally:
            if new:
                os.unlink(tmp, dir_fd=record)
        return {'path': path, 'version': version(data, mode)}


def save(record, state):
    name = '.' + token()
    write(record, name, json.dumps({'state': state, 'checksum': digest(state)}).encode())
    os.replace(name, 'state.json', src_dir_fd=record, dst_dir_fd=record)


def scope(path, fd):
    return [path, identity(fd)]


def roots(store, records, record, baseline, work):
    return [identity(fd) for fd in (store, records, record, baseline, work)]


def load(store, records, record, wid, baseline, work):
    saved = json.loads(read(record, 'state.json')[0])
    state = saved['state']
    require(saved['checksum'] == digest(state) and set(state) == {
        'id', 'roots', 'origin', 'project', 'owner', 'session', 'generation',
        'tree', 'writers', 'mode', 'baseline'} and state['id'] == wid and
        state['roots'] == roots(store, records, record, baseline, work) and
        valid_id(state['generation']) and state['mode'] in ('empty', 'snapshot') and
        (state['tree'] is None or valid_id(state['tree'])) and
        isinstance(state['writers'], list) and all(map(valid_id, state['writers'])) and
        (state['tree'] or not state['writers']), 'Unknown workspace identity or liveness')
    return state


@contextmanager
def opened(store, records, wid):
    require(valid_id(wid), 'Expected a managed workspace ID')
    record = directory(records, wid, private=True)
    try:
        baseline = directory(record, 'baseline', private=True)
        try:
            work = directory(record, 'workspace', private=True)
            try:
                yield record, baseline, work, load(store, records, record, wid, baseline, work)
            finally:
                os.close(work)
        finally:
            os.close(baseline)
    finally:
        os.close(record)


def describe(state, owner):
    return {'id': state['id'], 'mode': state['mode'], 'controlled': state['owner'] == owner,
            'generation': state['generation'], 'active': state['tree'] is not None}


def create(store, records, project, caller, request):
    mode = request['mode']
    require(mode == 'empty' or (mode == 'snapshot' and caller['trusted']),
            'Snapshot requires a trusted Git project root')
    wid = token()
    with scratch(store) as tmp:
        record = directory(tmp, 'record', True, True)
        baseline = directory(record, 'baseline', True, True)
        work = directory(record, 'workspace', True, True)
        if mode == 'snapshot':
            seed(store, project, caller['cwd'], baseline, work)
        state = dict(id=wid, mode=mode, project=caller['project'], origin=caller['project'],
                     roots=roots(store, records, record, baseline, work),
                     owner=caller['owner'], session=None if caller['trusted'] else caller['session'],
                     generation=token(), tree=None, writers=[], baseline=digest(manifest(baseline)))
        save(record, state)
        os.rename('record', wid, src_dir_fd=tmp, dst_dir_fd=records)
    return describe(state, caller['owner'])


def authorized(state, caller):
    if state['project'] != caller['project']:
        return False
    if state['session'] is not None:
        return state['session'] == caller['session']
    return caller['trusted']


def manage(store, records, project, caller, request):
    action, owner = request['action'], caller['owner']
    if action == 'create':
        return create(store, records, project, caller, request)
    if action == 'list':
        result = []
        for wid in sorted(os.listdir(records)):
            try:
                with opened(store, records, wid) as (_, _, _, state):
                    if authorized(state, caller):
                        result.append(describe(state, owner))
            except (OSError, ValueError, Denied, KeyError, TypeError):
                continue  # An unusable record must not hide healthy ones.
        return {'workspaces': result}

    wid = request['id']
    with opened(store, records, wid) as (record, baseline, work, state):
        same = authorized(state, caller)
        if action == 'adopt':
            require(state['tree'] is None, 'Active workspace')
            if not same:
                require(caller['trusted'] and state['session'] is None and
                        state['project'][0] != caller['cwd'], 'Workspace access denied')
                challenge = {'id': wid, 'from': state['project'], 'to': caller['project'],
                             'revision': digest(state)}
                if 'approval' not in caller:
                    return {'confirm': challenge}
                require(caller['approval'] == challenge, 'Workspace changed during confirmation')
            else:
                require('approval' not in caller and request.get('generation') == state['generation'],
                        'List first: workspace ownership changed or generation missing')
            state.update(project=caller['project'], owner=owner, generation=token())
            save(record, state)
            return describe(state, owner)
        require(same and state['owner'] == owner, 'Workspace access denied; list and adopt first')

        if action == 'start':
            require(state['tree'] is None, 'Active workspace')
            state['tree'] = token()
            save(record, state)
            return {'tree': state['tree'], 'identity': identity(work)}
        if action in ('begin', 'end', 'stop'):
            require(state['tree'] and state['tree'] == request['tree'], 'Wrong tree lease')
            if action == 'begin':
                writer = token()
                state['writers'].append(writer)
                save(record, state)
                return {'writer': writer}
            if action == 'end':
                state['writers'].remove(request['writer'])
                save(record, state)
                return {}
            require(not state['writers'], 'Guest writers still active')
            state['tree'] = None
            save(record, state)
        if action == 'remove':
            require(state['tree'] is None, 'Active workspace')
            require(set(os.listdir(record)) == {'baseline', 'workspace', 'state.json'})
            # Reopen by ID immediately before deletion, but delete only via
            # the already pinned descriptors. Never recurse on the ID path.
            with opened(store, records, wid) as (_, _, _, latest):
                require(latest == state, 'Workspace changed during removal')
            for name, fd in [('workspace', work), ('baseline', baseline)]:
                clear(fd)
                os.rmdir(name, dir_fd=record)
            os.unlink('state.json', dir_fd=record)
            os.rmdir(wid, dir_fd=records)
            return {'removed': wid}

        # Only the owning adapter can open a window after draining and
        # suspending the guest VFS. Keep the durable writer pinned throughout.
        require(not state['writers'] or (state['tree'] == caller.get('pausedTree') and
                state['writers'] == [caller.get('pausedWriter')]), 'Conflict: guest mutation in progress')
        if action in ('inspect', 'stop', 'export'):
            require(digest(manifest(baseline)) == state['baseline'], 'Baseline changed')
            if action == 'export':
                return export(store, project, state, baseline, work, request)
            changes = delta(baseline, work)[0]
            if action == 'stop':
                return {'id': wid, 'changes': changes}
            return {**describe(state, owner), 'changes': changes}
        return files(record, work, request)


def main(message):
    caller, request = message['caller'], message['request']
    os.umask(0o077)
    require(sys.version_info >= (3, 9) and os.O_NOFOLLOW and os.O_DIRECTORY and
            {os.open, os.mkdir, os.stat, os.unlink, os.rmdir, os.rename, os.link} <= os.supports_dir_fd
            and os.listdir in os.supports_fd, 'Python 3.9+ with Unix dir_fd support required')
    project = absolute(caller['cwd'])
    require(scope(caller['cwd'], project) == caller['project'], 'Project identity changed')
    if request['action'] == 'create' and request.get('mode') is None:
        request['mode'] = 'empty'
        if caller['trusted']:
            try:
                os.stat('.git', dir_fd=project, follow_symlinks=False)
                request['mode'] = 'snapshot'
            except FileNotFoundError:
                pass
    if request.get('mode') == 'snapshot' or request.get('patch'):
        version_info = re.match(rb'git version (\d+)\.(\d+)', git('--version'))
        require(version_info and tuple(map(int, version_info.groups())) >= (2, 30), 'Git 2.30+ required')
    path = caller['data']
    base = absolute(os.path.dirname(path), create=True)
    st = os.fstat(base)
    require(st.st_uid == os.getuid() and not st.st_mode & 0o022)
    store = directory(base, os.path.basename(path), True, True)
    try:
        fcntl.flock(store, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        raise Denied('Workspace store busy; inspect before retrying')
    records = directory(store, 'workspaces', True, True)
    return manage(store, records, project, caller, request)


if __name__ == '__main__':
    try:
        print(json.dumps(main(json.load(sys.stdin))))
    except Denied as error:
        print(json.dumps({'error': str(error)}))
    except FileExistsError:
        print(json.dumps({'error': 'Conflict: destination exists'}))
    except (OSError, ValueError, KeyError, TypeError, AttributeError, RecursionError):
        print(json.dumps({'error': 'Missing, unsafe or invalid workspace, input or prerequisite'}))
