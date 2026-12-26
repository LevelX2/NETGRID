export ORIGIN=https://pilot.example
export NODE_EXTRA_CA_CERTS=/etc/letsencrypt/live/pilot.example/fullchain.pem
node=/usr/lib/netgrid-server/node
if test "$boot" = 1; then
  certificate pilot.example
  export DEBIAN_FRONTEND=noninteractive
  apt install -y -o Dpkg::Use-Pty=0 -o quiet=1 /pilot/*.deb
  for unit in netgrid-package-{server,web}; do
    systemctl show "$unit" -p ActiveState -p UnitFileState
    test "$(systemctl show "$unit" -p ActiveState --value)" = inactive
    test "$(systemctl show "$unit" -p UnitFileState --value)" = disabled
  done
  provision netgrid-deb /var/lib/netgrid-server/card-asset-cache
  echo PILOT_SETUP "$SECONDS"
  python3 -u setup-deb.py
fi
dpkg-query -W netgrid-server
test -z "$(dpkg --audit)"
apt-get -qq check
for unit in netgrid-package-{server,web}; do
  cmp "/usr/lib/systemd/system/$unit.service" "$(systemctl show "$unit" -p FragmentPath --value)"
  test -z "$(systemctl show "$unit" -p DropInPaths --value)"
  systemctl is-active "$unit"
  systemctl is-enabled "$unit"
  pid=$(systemctl show "$unit" -p MainPID --value)
  test "$(ps -o user:20= -p "$pid" | xargs)" = netgrid-deb
  echo PILOT_UNIT "$unit" "$pid" "$(id -u netgrid-deb)"
done
"$node" images.mjs 13079 "deb-$boot"
test "$(find /usr/lib/netgrid-server/game-assets/game -type f -user root ! -perm /022 | wc -l)" = 2930
echo PILOT_DEB_VERIFIED "$SECONDS"
