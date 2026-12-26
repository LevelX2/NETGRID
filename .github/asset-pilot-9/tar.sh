export ORIGIN=https://netgrid-game.de
export NODE_EXTRA_CA_CERTS=/etc/letsencrypt/live/netgrid-game.de/fullchain.pem
root=/opt/netgrid
data=/var/lib/netgrid
state=/var/lib/netgrid-updater
current=$root/current
node=$root/node/bin/node
pin=e52158e692e438060626db77ca41e152f2f60ce824e0169f54480ec967ac0e3f
function control { runuser -u netgrid -- python3 -u /pilot/control.py "$@"; }
function start_plan {
  systemctl start netgrid-updater
  for i in {1..100}; do test ! -S /run/netgrid-updater/control.sock || break; sleep .2; done
  systemctl is-active netgrid-updater
  control status idle
}
function probe {
  systemctl is-active netgrid-server netgrid-web netgrid-updater
  "$node" /pilot/images.mjs "$@"
  "$node" "$root/updater/update-access.mjs"
  echo PILOT_CURRENT "$(readlink -f "$current")" "$SECONDS"
}
function pids { systemctl show netgrid-server netgrid-web -p MainPID --value | xargs; }
if test "$boot" = 1; then
  test ! -e "$root"
  adduser --system --group --quiet --no-create-home --home "$data" --shell /usr/sbin/nologin netgrid
  install -d -m755 "$root" "$root"/{node,updater,release,old,next} "$state" /etc/netgrid
  install -d -o netgrid -g netgrid -m700 "$data" "$data/runtime" "$data/runtime/backups" "$state/incoming" "$state/incoming/$pin"
  tar xf node-*.tar.xz --strip-components=1 -C "$root/node"
  tar xf previous/*.tar.gz --strip-components=1 --no-same-owner -C "$root/old"
  tar xf input/*.tar.gz --strip-components=1 --no-same-owner -C "$root/next"
  chmod -R go-w,a+rX "$root/old" "$root/next"
  for dir in "$root/old" "$root/next"; do
    (cd "$dir"; runuser -u netgrid -- "$node" runtime.mjs check; "$node" -p 'const b=require("./build.json"); [b.revision,b.buildNumber,b.updateProtocol]')
  done
  cmp "$root/old/release/contabo.conf" "$root/next/release/contabo.conf"
  ln -s "$root/old" "$current"
  python3 legacy.py
  certificate netgrid-game.de
  certificate vmd216724.contaboserver.net
  install -m644 "$NODE_EXTRA_CA_CERTS" /etc/netgrid/loopback.crt
  install -m600 /etc/letsencrypt/live/netgrid-game.de/privkey.pem /etc/netgrid/loopback.key
  install -m644 public.pem /etc/netgrid/update-public-key.pem
  install -m644 "$current/release/contabo.conf" /etc/netgrid/nginx.conf
  install -d /etc/systemd/system/nginx.service.d
  cat >/etc/systemd/system/nginx.service.d/test.conf <<'UNIT'
[Service]
ExecStartPre=
ExecStartPre=/usr/sbin/nginx -t -c /etc/netgrid/nginx.conf
ExecStart=
ExecStart=/usr/sbin/nginx -c /etc/netgrid/nginx.conf
UNIT
  for role in server web; do
    unit=/etc/systemd/system/netgrid-$role.service
    cat > "$unit" <<UNIT
[Unit]
After=network.target
[Service]
User=netgrid
Group=netgrid
Environment=NETGRID_WEB_BASE_URL=$ORIGIN NETGRID_DATA_ROOT=$data PORT=19124 NETGRID_SERVER_PORT=19125
WorkingDirectory=$current
ExecStart=$node runtime.mjs $role
KillMode=mixed
[Install]
WantedBy=multi-user.target
UNIT
  done
  install -d /etc/systemd/system/netgrid-{server,web,updater}.service.d
  (umask 077; echo NETGRID_TOKEN_SALT="$(openssl rand -hex 32)" > /etc/netgrid/server.env)
  cat >/etc/systemd/system/netgrid-server.service.d/update.conf <<'UNIT'
[Service]
EnvironmentFile=/etc/netgrid/server.env
Environment=NETGRID_WEB_UPDATES=enabled
UNIT
  cat >/etc/systemd/system/netgrid-web.service.d/pilot.conf <<'UNIT'
[Service]
ExecStartPre=/bin/bash /pilot/condition.sh
UNIT
  cat >/etc/systemd/system/netgrid-updater.service.d/tls.conf <<UNIT
[Service]
Environment=NODE_EXTRA_CA_CERTS=$NODE_EXTRA_CA_CERTS
UNIT
  install -m644 "$current"/updater/update-*.{mjs,py} "$root/updater/"
  install -m644 "$current"/release/update-trust.mjs "$root/release/"
  install -m644 "$current"/updater/netgrid-updater.service /etc/systemd/system/
  systemctl daemon-reload
  systemctl restart nginx
  (set -a; . /etc/netgrid/server.env
   export NETGRID_ACCOUNT_BOOTSTRAP_PASSWORD="$(cat /root/pilot-password)" NETGRID_DATA_ROOT="$data" NETGRID_SERVER_PORT=19125 NETGRID_WEB_BASE_URL="$ORIGIN"
   cd "$current"
   runuser -u netgrid -- "$node" runtime.mjs account-auth bootstrap testadmin TestAdmin >/root/account.log)
  systemctl enable netgrid-{updater,server,web}
  systemctl start netgrid-server netgrid-web
  start_plan
  probe 12954 original
  before=$(pids)
  echo PILOT_PIDS "$before"
  install -d -m700 /root/original
  cp -a "$root/updater" /root/original/
  cmp "$current/release/update-trust.mjs" "$root/next/release/update-trust.mjs"
  for f in "$root/next"/updater/update-*.mjs; do "$node" --check "$f"; done
  control status idle
  systemctl stop netgrid-updater
  install -m644 "$root/next"/updater/update-*.{mjs,py} "$root/updater/"
  for f in "$root/next"/updater/update-*.{mjs,py}; do cmp "$f" "$root/updater/$(basename "$f")"; done
  start_plan
  test "$before" = "$(pids)"
  test "$(readlink "$current")" = "$root/old"
  test ! -e "$root/candidate"
  "$node" "$root/updater/update-access.mjs"
  echo PILOT_SUPERVISOR_OK "$before" "$SECONDS"
  install -m600 -o netgrid -g netgrid input/update-manifest.{json,sig} "$state/incoming/$pin/"
  install -m600 -o netgrid -g netgrid input/*.tar.gz "$state/incoming/$pin/package.tar.gz"
  provision netgrid "$state/incoming/game-asset-cache"
  control stage prepared
  test "$before" = "$(pids)"
  test "$(readlink "$root/candidate")" = "$root/signed-13079-$pin"
  touch /pilot/reject
  control schedule rolledBack
  journalctl --no-pager -u netgrid-web -o cat | grep -Fx PILOT_FAULT
  test "$(readlink "$current")" = "$root/old"
  probe 12954 rollback
  mv /pilot/reject /pilot/rejected
  control schedule done
fi
test "$(readlink "$current")" = "$root/signed-13079-$pin"
test ! -e "$state/pause"
test -n "$(find "$data/runtime/backups" -type f -size +0c -print -quit)"
test "$(find "$root/game-assets/game" -type f -user root ! -perm /022 | wc -l)" = 2930
probe 13079 "target-$boot"
echo PILOT_TAR_VERIFIED "$SECONDS"
