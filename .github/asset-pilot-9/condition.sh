if [[ -f /pilot/reject && $(readlink /opt/netgrid/current) = /opt/netgrid/signed-13079-* ]]; then
  echo PILOT_FAULT
  exit 1
fi
