"""Local, unprivileged installer tests. Inject fixtures in a copy, never a production override."""
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

SCRIPT = (Path(__file__).resolve().parents[1] / 'bootstrap/install.sh').read_text()


class Bootstrap(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.home = Path(temp.name).resolve()
        self.path = self.home / 'tools'
        self.path.mkdir()
        self.script = self.home / 'setup'
        self.prep()

    def prep(self, distro='debian', arch='aarch64', root=False):
        text = SCRIPT.replace('/etc/os-release', str(self.home / 'release'))
        (self.home / 'release').write_text('ID="%s"\nVERSION_ID=13\n' % distro)
        text = text.replace('uname -m', 'echo ' + arch).replace('uname -s', 'echo Linux')
        text = text.replace('/usr/bin/sudo', str(self.home / 'deny'))
        self.exe(self.home / 'deny', 'echo denied >&2; exit 1')
        text = text.replace('getent passwd', str(self.home / 'passwd') + ' ')
        self.exe(self.home / 'passwd', '''case $1 in
          unknown) exit 1;; root) uid=0;; other) uid=123456;; *) uid=%d;; esac
          echo "person:x:$uid:500::%s:/bin/bash"''' % (os.getuid(), self.home))
        if root:
            text = text.replace('EUID != 0', '0 != 0')
        self.script.write_text(text)

    def exe(self, path, body):
        path.write_text('#!/bin/sh\n' + body + '\n')
        path.chmod(0o700)

    def invoke(self, *args, pipe=False, success=False):
        command = [shutil.which('bash')] + (['-s', '--'] if pipe else [str(self.script)])
        result = subprocess.run(command + list(args), start_new_session=True, cwd=self.home,
            env={'HOME': str(self.home), 'PATH': str(self.path) + ':/usr/bin:/bin'},
            input=self.script.read_text() if pipe else 'y\n', text=True,
            stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        self.assertEqual(result.returncode == 0, success, result.stdout)
        return result.stdout

    def test_platform(self):
        for distro in ('debian', 'ubuntu', 'rocky', 'fedora'):
            for cpu in ('aarch64', 'x86_64'):
                self.prep(distro, cpu)
                self.assertIn('Not approved', self.invoke('install', pipe=True))
        self.prep('other')
        self.assertIn('Unsupported OS', self.invoke('install'))
        self.prep(arch='s390x')
        self.assertIn('Unsupported architecture', self.invoke('install'))

    def test_identity(self):
        for name in ('root', 'unknown', '-n', 'x;id'):
            self.assertNotIn('System packages', self.invoke('install', '--user', name))
        self.prep(root=True)
        self.assertIn('non-root', self.invoke('install'))

    def test_consent(self):
        for name in ('sudo', 'getent', 'awk', 'uname', 'apt-get', 'dnf', 'env', 'python3'):
            self.exe(self.path / name, 'touch %s/unsafe' % self.home)
        out = self.invoke('install', '--user', 'other', '--bashrc', pipe=True)
        self.assertIn('Prepend to ' + str(self.home / '.bashrc'), out)
        self.assertIn('Not approved', out)
        self.assertIn('denied', self.invoke('install', '--user', 'other', '--yes'))
        self.assertFalse((self.home / 'unsafe').exists())

    def fixtures(self):
        # Exercise the user lifecycle without touching a package manager,
        # developer config, host tool installation or the network.
        script = self.script.read_text().replace('if ((${#packages[@]}));', 'if false;')
        script = script.replace("'/usr/bin/curl'", repr(str(self.path / 'curl')))
        self.script.write_text(script)
        self.exe(self.path / 'curl', 'printf bad > "$7"')
        for cmd, version in {'node': 'v24.0.0', 'npm': '11.0.0', 'pi': '1.2.3', 'tmux': 'tmux 3.3a',
                             'git': 'git version 2.45', 'flock': 'flock 2.39', 'rg': 'ripgrep 15.0',
                             'fdfind': 'fdfind 8.6.1'}.items():
            self.exe(self.path / cmd, 'echo ' + version)
        self.base = self.home / '.local/share/pi-ssh-setup'
        self.bin = self.base / 'current/bin'
        self.rc = self.home / '.bashrc'
        self.rc.write_bytes(b'return\n# original\n')
        fork = self.home / 'myfork'
        files = fork / 'pi-extension/subagents'
        files.mkdir(parents=True)
        for file in ('index.ts', 'ssh-resolve.ts'):
            (files / file).touch()
        (fork / 'package.json').write_text('{"name":"pi-interactive-subagents","pi":{"extensions":["pi-extension/subagents/index.ts"]}}')
        self.settings = self.home / '.pi/agent/settings.json'
        self.settings.parent.mkdir(parents=True)
        self.settings.write_text('{"packages":["' + str(fork) + '"],"theme":"test"}')

    def test_receipt(self):
        self.fixtures()
        original = self.settings.read_bytes()
        self.invoke('install', '--yes', success=True)
        self.assertEqual(self.rc.read_bytes(), b'return\n# original\n')
        self.invoke('install', '--yes', '--bashrc', success=True)
        version = self.bin.resolve()
        self.assertEqual(self.rc.read_bytes().count(b'# pi-ssh-setup'), 1)
        self.invoke('install', '--yes', '--bashrc', success=True)
        self.assertEqual(version, self.bin.resolve())
        (self.bin / 'fd').unlink()
        self.invoke('install', '--yes', success=True)
        self.assertTrue((self.bin / 'fd').is_file())
        self.invoke('update', '--yes', success=True)
        self.invoke('uninstall', '--yes', success=True)
        self.assertFalse(self.bin.exists())
        self.assertEqual(original, self.settings.read_bytes())
        self.assertEqual(self.rc.read_bytes(), b'return\n# original\n')

    def test_preserve(self):
        self.fixtures()
        self.rc.unlink()
        self.rc.symlink_to(self.settings)
        self.assertIn('unsafe file', self.invoke('install', '--yes', '--bashrc'))
        self.rc.unlink()
        self.invoke('install', '--yes', '--bashrc', success=True)
        before = self.rc.read_bytes()
        self.rc.write_bytes(before + b'return\n')
        self.assertIn('changed .bashrc', self.invoke('uninstall', '--yes'))
        self.assertEqual(self.rc.read_bytes(), before + b'return\n')
        self.rc.write_bytes(before)
        link = self.bin / 'fd'
        link.unlink()
        link.symlink_to(self.settings)
        self.assertIn('managed files changed', self.invoke('update', '--yes'))
        self.assertEqual(link.resolve(), self.settings)
        receipt = self.bin.parent / 'receipt.json'
        receipt.write_text('touch ' + str(self.home / 'unsafe'))
        self.assertIn('changed receipt', self.invoke('uninstall', '--yes'))
        self.assertFalse((self.home / 'unsafe').exists())
        receipt.unlink()
        self.assertIn('missing or changed receipt', self.invoke('uninstall', '--yes'))
        self.assertTrue(self.settings.is_file())

    def test_failure(self):
        self.fixtures()
        for name in ('node', 'npm'):
            (self.path / name).unlink()
        self.exe(self.path / 'node', 'exit 1')
        self.assertIn('SHA256 mismatch', self.invoke('install', '--yes'))
        self.assertFalse(self.bin.exists())
        self.exe(self.path / 'curl', 'exit 22')
        self.assertIn('exit status 22', self.invoke('install', '--yes'))
        self.assertFalse(self.bin.exists())

    def test_read_only(self):
        self.exe(self.path / 'tmux', 'echo tmux 3.2a')
        self.exe(self.path / 'node', 'echo v22.19.0')
        before = list(self.home.rglob('*'))
        out = self.invoke('check')
        self.assertIn('tmux: incompatible', out)
        self.assertIn('node: ready', out)
        self.assertIn('SSH login separately', out)
        self.assertEqual(list(self.home.rglob('*')), before)


if __name__ == '__main__':
    unittest.main()
