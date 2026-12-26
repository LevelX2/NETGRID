#!/bin/bash
set -eEuo pipefail
echo PILOT_SYSTEMD
if ! test -d /run/systemd/system || ! test "$(cat /etc/hostname)" = pilot; then echo PILOT_WRONG_GUEST; exit 1; fi
echo PILOT_CONTEXT
trap 'rc=$?; echo PILOT_EXIT "$rc" at "$LINENO"; sync' EXIT
function report_failure {
  echo PILOT_FAIL "$1" "$2" "$SECONDS"
  systemctl show netgrid-{server,web,updater,package-server,package-web}.service -p Id -p ActiveState -p Result -p ExecMainStatus
  journalctl --no-pager -u "netgrid*" -o cat | python3 -c "import re,sys; print(sorted(set(re.findall(r'\b(?:[a-z][a-z0-9]+(?:_[a-z0-9]+){1,7}|E[A-Z]{3,20}|[A-Za-z]+Error)\b',sys.stdin.read()))))"
}
trap 'report_failure "$LINENO" "$BASH_SOURCE"' ERR
cd /pilot
. /etc/os-release
echo PILOT_OS "$PRETTY_NAME" "$(uname -r)" "$(cat /proc/sys/kernel/random/boot_id)"
test "$(ls /sys/class/net)" = lo
test -z "$(ip route)"
test -z "$(ip -6 route show default)"
if test -f /root/boot-one; then
  boot=2
  ! cmp -s /proc/sys/kernel/random/boot_id /root/boot-one || exit 1
else
  boot=1
  cat /proc/sys/kernel/random/boot_id >/root/boot-one
  (umask 077; openssl rand -hex 24 > /root/pilot-password)
  test -z "$(ss -Hlt 'sport = :19124 or sport = :19125')"
fi
function certificate {
  install -d -m755 "/etc/letsencrypt/live/$1"
  (cd "/etc/letsencrypt/live/$1"
   openssl req -x509 -newkey rsa:2048 -nodes -days 2 -subj "/CN=$1" -addext "subjectAltName=DNS:$1" -keyout privkey.pem -out fullchain.pem 2>/dev/null)
}
function provision {
  install -d -o "$1" -g "$1" -m700 "$2" "$2/packages"
  install -o "$1" -g "$1" -m400 /pilot/*.zip "$2/packages"
}
if test "$(cat mode)" = deb; then
  . /pilot/deb.sh
elif test "$(cat mode)" = fresh; then
  . /pilot/fresh.sh
else
  . /pilot/tar.sh
fi
echo PILOT_BOOT_OK "$boot" "$SECONDS"
