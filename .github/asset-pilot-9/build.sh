#!/bin/bash
set -euo pipefail
pilot="$GITHUB_WORKSPACE/.github/asset-pilot-9"
if [[ -c /dev/kvm ]]; then echo KVM_AVAILABLE; else echo NO_KVM; fi
df -h "$RUNNER_TEMP"
node "$pilot/verify.mjs" "$RUNNER_TEMP/input" 13079
cd "$RUNNER_TEMP"
ver=v24.24.0
nodefile="node-$ver-linux-x64.tar.xz"
for file in SHASUMS256.txt SHASUMS256.txt.sig "$nodefile"; do
  curl -fsSLo "$file" --retry 3 "https://nodejs.org/dist/$ver/$file"
done
curl -fsSLo node.kbx --retry 3 https://raw.githubusercontent.com/nodejs/release-keys/aa9c60e03ede6da1e133786ee621a6083b3a5e71/gpg-only-active-keys/pubring.kbx
gpgv --status-fd=1 --keyring "$PWD/node.kbx" SHASUMS256.txt.sig SHASUMS256.txt | grep 'VALIDSIG '
awk -v path="$nodefile" '$2==path' SHASUMS256.txt > node.check
test "$(wc -l < node.check)" -eq 1
sha256sum -c node.check
cat node.check
if [[ "$MODE" = tar ]]; then exit 0; fi
python3 "$GITHUB_WORKSPACE/scripts/linux/build-deb.py" --release "$PWD"/input/*.tar.gz --release-sha256 e52158e692e438060626db77ca41e152f2f60ce824e0169f54480ec967ac0e3f --node "$PWD/$nodefile" --node-sha256 "$(cut -d' ' -f1 node.check)" --output "$PWD/built"
sha256sum built/*.deb
dpkg-deb -f built/*.deb Version
