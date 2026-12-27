#!/bin/sh
# Bereitet das Datenverzeichnis vor und startet die Hörspielbox ohne Root-Rechte.
# Damit entfallen mkdir/chown/chmod auf dem Host vor dem ersten Start.
set -eu

PUID="${PUID:-1000}"
PGID="${PGID:-1000}"
DATA_DIR="${DATA_DIR:-/data}"

case "$PUID$PGID" in
  ''|*[!0-9]*)
    case "${UI_LANGUAGE:-de}" in
      [eE][nN]) echo "PUID and PGID must be numbers (currently: PUID=$PUID, PGID=$PGID)" >&2 ;;
      *) echo "PUID und PGID müssen Zahlen sein (aktuell: PUID=$PUID, PGID=$PGID)" >&2 ;;
    esac
    exit 1
    ;;
esac

if [ "$(id -u)" = "0" ]; then
  mkdir -p "$DATA_DIR"
  # Nur abweichende Einträge korrigieren, damit ein großer Covercache
  # nicht bei jedem Start komplett durchlaufen wird.
  find "$DATA_DIR" \( ! -user "$PUID" -o ! -group "$PGID" \) -exec chown "$PUID:$PGID" {} +
  chmod u+rwx "$DATA_DIR"
  exec su-exec "$PUID:$PGID" "$@"
fi

# Mit --user gestartet: Rechte kann nur der Host setzen.
exec "$@"
