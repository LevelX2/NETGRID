#!/bin/bash
set -euo pipefail
pilot="$GITHUB_WORKSPACE/.github/asset-pilot-9"
cd "$RUNNER_TEMP"
case "$DISTRO" in
  ubuntu:24.04|ubuntu:22.04) kernel=linux-image-virtual ;;
  debian:12|debian:13) kernel=linux-image-amd64 ;;
  *) exit 2 ;;
esac
test -c /dev/kvm
phase=${1:-all}
if [[ "$phase" = all || "$phase" = provision ]]; then
sudo apt-get update -qq
sudo apt-get install -qq --no-install-recommends qemu-system-x86 seabios > host-packages.log
docker run --name guest --env DEBIAN_FRONTEND=noninteractive --env "KERNEL=$kernel" "$DISTRO" bash -ec '
 apt-get -qq update
 apt-get -qq install --no-install-recommends systemd-sysv dbus xz-utils ca-certificates nginx openssl python3-pexpect iproute2 procps libatomic1 libstdc++6 util-linux adduser kmod initramfs-tools zstd "$KERNEL" > /root/provision.log
 echo MODULES=most > /etc/initramfs-tools/conf.d/pilot
 echo RESUME=none >> /etc/initramfs-tools/conf.d/pilot
 update-initramfs -u -k all
'
fi
if [[ "$phase" = all || "$phase" = input ]]; then
truncate -s 17G disk.img
mkfs.ext4 -q -F disk.img
mkdir guest
sudo mount -o loop disk.img guest
docker export guest | sudo tar -x --numeric-owner --exclude='.dockerenv' --exclude='run/.containerenv' -C guest
sudo cp guest/boot/vmlinuz-* vmlinuz
sudo cp guest/boot/initrd.img-* initrd
sudo chmod 644 vmlinuz initrd
sudo install -d -m755 guest/pilot
sudo cp "$pilot"/*.{sh,py,mjs} "$GITHUB_WORKSPACE"/scripts/lib/verify-windows-card-images.mjs guest/pilot/
sudo install -m644 "$pilot/pilot.service" guest/etc/systemd/system/
sudo ln -s ../pilot.service guest/etc/systemd/system/multi-user.target.wants/pilot.service
sudo ln -sf /dev/null guest/etc/systemd/system/systemd-networkd-wait-online.service
echo '127.0.0.1 localhost pilot.example netgrid-game.de vmd216724.contaboserver.net' | sudo tee guest/etc/hosts
echo 'pilot' | sudo tee guest/etc/hostname
echo "$MODE" | sudo tee guest/pilot/mode
test "$MODE" = deb && sudo cp built/*.deb guest/pilot/
if [[ "$MODE" = tar ]]; then
  sudo cp -r input guest/pilot/
  if [[ "${FRESH:-no}" = yes ]]; then
    echo fresh | sudo tee guest/pilot/mode
  else
    sudo cp -r previous guest/pilot/
  fi
  sudo cp node-v*-linux-x64.tar.xz guest/pilot/
  printf '%s\n' "$PUBLIC_PEM" | sudo tee guest/pilot/public.pem >/dev/null
fi
idx=assets-game-v1.index.json
item=$(tar -tzf input/*.tar.gz | grep "/$idx$")
tar -xOf input/*.tar.gz "$item" | sudo tee "guest/pilot/$idx" >/dev/null
echo "928eeef4fc28e1bd7655dc5a504ae8954425b0cad51af8e5f6e62af428ce30e9  guest/pilot/$idx" | sha256sum -c
zip=assets-game-v1-part-0001.zip
curl -fsSL --retry 4 "https://github.com/LevelX2/NETGRID-Assets/releases/download/assets-game-v1/$zip" | sudo tee "guest/pilot/$zip" >/dev/null
echo "010296408110892cbdfc5c42dde3062005112b70510e77f19c0a8076af6b4f3c  guest/pilot/$zip" | sha256sum -c
df -h . guest
sudo umount guest
echo PILOT_READY "$SECONDS"
fi
if [[ "$phase" = all || "$phase" = boot ]]; then
for boot in 1 2; do
  sudo timeout -k 15s 18m qemu-system-x86_64 -accel kvm -cpu host -smp 2 -m 4096 -nic none -display none -monitor none -serial stdio -no-reboot -kernel vmlinuz -initrd initrd -drive file=disk.img,if=virtio,format=raw -append 'root=/dev/vda rw console=tty0 quiet systemd.unit=multi-user.target panic=20 systemd.show_status=true systemd.mask=console-getty.service systemd.mask=serial-getty@ttyS0.service systemd.mask=getty.target' > "boot-$boot.log" 2>&1 &
  instance=$!
  for retry in {1..90}; do
    if grep -q PILOT_SYSTEMD "boot-$boot.log" || ! kill -0 "$instance" 2>/dev/null; then break; fi
    sleep 2
  done
  if ! grep -q PILOT_SYSTEMD "boot-$boot.log"; then
    cat "boot-$boot.log"
    echo "No systemd pilot within three minutes"
    exit 1
  fi
  if ! wait "$instance"; then tail -100 "boot-$boot.log"; exit 1; fi
  cat "boot-$boot.log"
  grep -q "PILOT_BOOT_OK $boot" "boot-$boot.log"
done
fi
