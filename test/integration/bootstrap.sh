#!/bin/bash
# Inside a fresh, disposable Linux fixture ONLY. Run as the synthetic sudo
# administrator after copying the installer and this file to /tmp/.
set -euo pipefail
[[ ${APPROVED_BOOTSTRAP:-} == disposable && $(id -un) == admin && -f /.dockerenv ]]
user() { sudo -n -H -u node -- /bin/bash -euo pipefail -c 'cd "$HOME"; exec /bin/bash -euo pipefail -s'; }
user <<'PREPARE'
[[ $HOME == /home/node && ! -e .pi && ! -e .local/share/pi-ssh-setup ]]
! sudo -n -- /usr/bin/true 2>/dev/null || exit 1
umask 077
mkdir -p .pi/agent/{agents,sessions} unrelated
printf '%s\n' '{"theme":"dark","packages":["../../unrelated"]}' >.pi/agent/settings.json
printf '%s\n' '{"name":"synthetic-only"}' >unrelated/package.json
touch .pi/agent/{agents/fixture.md,sessions/witness,auth-witness}
printf '\nreturn # early return\n' >>.bashrc
sha256sum .bashrc unrelated/package.json .pi/agent/{agents/fixture.md,sessions/witness,auth-witness} >seed
PREPARE
bash -s -- install --user node --yes --bashrc </tmp/install.sh
user <<'LIFECYCLE'
base=$HOME/.local/share/pi-ssh-setup
setup=$base/current/bin/pi-ssh-setup
first=$(readlink "$base/current")
[[ -z $(find "$base" .pi ! -user node -print -quit) ]]
[[ $(grep -c '# pi-ssh-setup' .bashrc) == 1 ]]
"$setup" install --yes --bashrc
[[ $(readlink "$base/current") == "$first" ]]
if [[ -x /usr/bin/fdfind ]]; then [[ "$base/current/bin/fd" -ef /usr/bin/fdfind ]]; fi
if [[ $(/usr/bin/tmux -V) == 'tmux 3.2a' ]]; then [[ $("$base/current/bin/tmux" -V) == 'tmux 3.6a' ]]; fi
# Fail integrity before activation; no previously active version may disappear.
python3 -c 'import pathlib; print(pathlib.Path("/tmp/install.sh").read_text().replace("== sha,", "== sha + chr(48),"))' >bad.sh
if bash bad.sh update --yes >failure 2>&1; then exit 1; fi
grep -q 'SHA256 mismatch' failure
[[ $(readlink "$base/current") == "$first" ]]
"$setup" update --yes
[[ $(readlink "$base/current") != "$first" ]]
link=$base/current/bin/pi
mv "$link" saved-link
ln -s "$HOME/seed" "$link"
if bash /tmp/install.sh uninstall --yes; then exit 1; fi
[[ $(readlink "$link") == "$HOME/seed" ]]
mv -Tf saved-link "$link"
mv "$base/current/receipt.json" saved-receipt
if bash /tmp/install.sh uninstall --yes; then exit 1; fi
[[ -x $link ]]
mv saved-receipt "$base/current/receipt.json"
"$setup" uninstall --yes
sha256sum -c seed
[[ ! -e $setup && -x /usr/bin/git ]]
python3 -c 'import json; assert json.load(open(".pi/agent/settings.json")) == {"theme":"dark","packages":["../../unrelated"]}'
bash /tmp/install.sh install --yes --bashrc
python3 -c 'import json; p=json.load(open(".pi/agent/settings.json"))["packages"]; assert len(p)==2 and p[0]=="../../unrelated" and p[1].endswith("/current/fork")'
echo 'Lifecycle, receipt, failed update, preservation and reinstall passed'
LIFECYCLE
