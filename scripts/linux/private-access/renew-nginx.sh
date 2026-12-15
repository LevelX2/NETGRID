#!/bin/sh
set -eu
/usr/sbin/nginx -t -c /etc/netgrid/nginx.conf
/usr/bin/systemctl reload nginx
