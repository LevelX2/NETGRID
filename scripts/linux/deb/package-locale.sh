# Inlined by build-deb.py: preinst runs before package files are available.
netgrid_locale() (
  effective=${LC_ALL:-${LC_MESSAGES:-${LANG:-}}}
  primary() {
    printf '%s' "$1" | LC_ALL=C tr '[:upper:]' '[:lower:]' | LC_ALL=C sed 's/[-_.@].*$//'
  }
  case "$(primary "$effective")" in c|posix) printf '%s' de; return ;; esac
  case ${LANGUAGE-} in
    *[!A-Za-z0-9._@:-]*) candidates=$effective ;;
    *) candidates=${LANGUAGE-}:$effective ;;
  esac
  IFS=:
  set -f
  for candidate in $candidates; do
    case "$(primary "$candidate")" in
      de) printf '%s' de; return ;;
      en) printf '%s' en; return ;;
      fr) printf '%s' fr; return ;;
    esac
  done
  printf '%s' de
)

netgrid_message() {
  case "$1:$(netgrid_locale)" in
    usage:de) printf '%s\n' 'Aufruf: sudo netgrid setup' ;;
    usage:en) printf '%s\n' 'Usage: sudo netgrid setup' ;;
    usage:fr) printf '%s\n' 'Utilisation : sudo netgrid setup' ;;
    permission:de) printf '%s\n' 'Bitte sudo netgrid setup verwenden.' ;;
    permission:en) printf '%s\n' 'Run sudo netgrid setup.' ;;
    permission:fr) printf '%s\n' 'Exécutez sudo netgrid setup.' ;;
    unsafeLock:de) printf '%s\n' 'Ungültiges NETGRID-Sperrverzeichnis.' ;;
    unsafeLock:en) printf '%s\n' 'Invalid NETGRID lock directory.' ;;
    unsafeLock:fr) printf '%s\n' 'Répertoire de verrouillage NETGRID invalide.' ;;
    busy:de) printf '%s\n' 'Die NETGRID-Einrichtung oder ein Paketwechsel läuft bereits.' ;;
    busy:en) printf '%s\n' 'NETGRID setup or a package operation is already in progress.' ;;
    busy:fr) printf '%s\n' 'Une configuration NETGRID ou une opération sur le paquet est déjà en cours.' ;;
    manual:de) printf '%s\n' 'Vorhandene NETGRID-Installation erkannt. Paket übernimmt sie nicht.' ;;
    manual:en) printf '%s\n' 'An existing NETGRID installation was detected. The package will not take it over.' ;;
    manual:fr) printf '%s\n' 'Une installation NETGRID existe déjà. Le paquet ne la reprend pas.' ;;
    unmanaged:de) printf '%s\n' 'Nicht verwaltete NETGRID-Paket-Verzeichnisse erkannt.' ;;
    unmanaged:en) printf '%s\n' 'Unmanaged NETGRID package directories were detected.' ;;
    unmanaged:fr) printf '%s\n' 'Des répertoires non gérés du paquet NETGRID ont été détectés.' ;;
    stop:de) printf '%s\n' 'NETGRID-Dienste vor Aktualisierung oder Entfernung geordnet beenden.' ;;
    stop:en) printf '%s\n' 'Stop NETGRID services cleanly before upgrading or removing the package.' ;;
    stop:fr) printf '%s\n' 'Arrêtez proprement les services NETGRID avant une mise à jour ou une désinstallation.' ;;
    serviceUser:de) printf '%s\n' 'Unpassendes vorhandenes Dienstkonto netgrid-deb.' ;;
    serviceUser:en) printf '%s\n' 'The existing netgrid-deb service account is unsuitable.' ;;
    serviceUser:fr) printf '%s\n' 'Le compte de service netgrid-deb existant ne convient pas.' ;;
    configDir:de) printf '%s\n' 'Ungültiges NETGRID-Konfigurationsverzeichnis.' ;;
    configDir:en) printf '%s\n' 'Invalid NETGRID configuration directory.' ;;
    configDir:fr) printf '%s\n' 'Répertoire de configuration NETGRID invalide.' ;;
    *) return 2 ;;
  esac >&2
}
