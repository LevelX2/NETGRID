# NETGRID-Bildbestand sichern und prüfen

Für den laufenden Betrieb gelten die [Bildverwaltung](../architecture/card-images/netgrid-asset-management.md),
die [Arbeitsprofile](card-asset-workspaces.md) und die
[Auslieferung](card-asset-delivery.md).

## Bestand und Änderungen

Die [Bezugsdatei](../../data/card-assets/delivery-selection.json) bindet
den Softwarestand an die Spiel- und Produktionsindizes. Beim Wechsel auf
Pakete entsprachen 2.930 Spielbilder und 983 Produktionsdateien genau
3.908 verschiedenen Git-Pfaden mit 4.326.219.066 Byte. Fünf Vollkarten
haben eine zweite Rolle als Produktionsquelle. Bewahrt sind insbesondere
die deutschen und englischen Renderquellen von MW-C69 und die fünf
englischen Ausschnittquellen. Die historischen Quellen für MW-C69 und
MW-C72 stehen ausschließlich im Produktionsindex.

1. Vor dem Ändern das passende [Profil](card-asset-workspaces.md) vorbereiten.
   Die aktive Auswahl und lokale Entwürfe getrennt halten.
2. Nach dem Rendern die führenden Manifeste aktivieren und
   `corepack pnpm check:display-assets` ausführen. Mit
   `corepack pnpm check:card-asset-git` beide Bestände gegen den Git-Index
   und die Ignore-Regeln prüfen. Bei neuen Quellpfaden die Regeln ergänzen.
3. [Deltas](card-asset-packages.md) mit den geprüften bisherigen Indizes und
   ZIPs bilden. Nur neue Inhalte benötigen Archivplatz. Alle weiterhin
   verwendeten früheren Archive aufbewahren. Einen neuen Bildstand vor dem
   Wechsel sichern und die [Veröffentlichung](card-asset-publication.md)
   getrennt freigeben lassen.
4. Beide Bestände beim ersten Bezug aus leerem Speicher und anschließend
   offline prüfen. Keine alte Git-Datei als Ersatz verwenden. Bei einer
   Abweichung die Quelle, Bildzuordnung oder Paketerzeugung berichtigen.

Zur Wiederherstellung älterer Quellen enthält `outputs.zip` der ersten
Sicherung 2.631 ersetzte Vollkarten und 279 frühere Galeriebilder.
`design-lf.zip` enthält die 976 französischen Titelrohlinge. Die sieben
französischen Manifeste in Git binden die Originalmotive. Die
[Galerievorschau](card-asset-workspaces.md#statische-bildverweise-und-galerien)
zeigt aktuelle Paketbilder.

Eine spätere Bereinigung erfordert ein neues Inventar, eine unabhängige
Wiederherstellungsprobe, den Abgleich aller betroffenen Worktrees und
eine ausdrückliche Freigabe. Frühere Commits und Tags bleiben erhalten.

## Bildsicherung im privaten OneDrive

Das private OneDrive des Betreibers ist das externe Sicherungsziel für
den eigenen NETGRID-Bildbestand. Es ist vom GitHub-Repository getrennt.
Nur der Betreiber benötigt Zugriff. Anwendung, Studio, CI, Dot und
Installationsprogramme beziehen daraus keine Dateien. Es gibt keine
öffentliche Freigabe und keinen automatischen Upload bei einem Renderlauf.

Für freigegebene Paketstände übernimmt
[`assets:stage-publication`](card-asset-publication.md#inkrementelle-paketsicherung)
die automatische Prüfung des freien Cloudspeichers für neue Dateien,
die inkrementelle Sicherung und die Prüfung des Windows-Cloudstatus.
Die Wiederherstellung im leeren Speicher erfolgt nur auf ausdrücklichen
Auftrag mit `assets:backup --verify-only`. Der Aufruf setzt die Freigabe für
die private Sicherung voraus. Für eine unabhängige Probe mit erzwungenem
Cloudbezug gilt weiterhin der gesonderte Ablauf unten. Der folgende
manuelle Ablauf beschreibt auch Sonderbestände außerhalb der Bildpakete.

1. **Stand auswählen.** Vor einer Bereinigung oder einem umfangreichen
   Neusatz den zu erhaltenden Bildstand bestimmen. Bei einem neuen Set die
   benötigten Produktionsquellen und den freigegebenen Stand sichern.
   Für ein unverändertes Set genügt die vorhandene geprüfte Sicherung.
   Die Sicherung muss die Dateien abdecken, die später entfallen könnten.
2. **Privates Ziel prüfen.** Unter Windows das Konto „Persönlich“ mit
   `$env:OneDriveConsumer` abgleichen. Nur unter diesem Stamm den Ordner
   `NETGRID\Sicherungen\Bildbestand\JJJJ-MM-TT_<Commit-Kurzkennung>`
   anlegen. Die allgemeine Variable `$env:OneDrive` kann auf ein geschäftliches
   Konto zeigen. Bei fehlender oder mehrdeutiger Zuordnung anhalten.
   Für Sonderbestände den freien Cloudspeicher ohne Oberfläche mit
   `powershell.exe -NoProfile -NonInteractive -File scripts/get-card-asset-quota.ps1`
   als Differenz aus `totalBytes` und `usedBytes` prüfen. Bei unklarer
   Zuordnung oder fehlenden Werten anhalten. Vorhandene Stände erhalten. Bei belegtem
   Ziel erst den bestehenden Stand prüfen und keine Datei überschreiben.
3. **Auswahl prüfen und kopieren.** `sicherungsumfang.json` enthält den
   vollständigen Ausgangscommit sowie je Datei den relativen Pfad, die
   Bytezahl und SHA-256. Den Hash der Liste getrennt vom Sicherungsordner
   festhalten. Nur die geprüften Einträge unter ihren relativen Pfaden und
   die Liste selbst kopieren. Private Scans, IMG07- und Maintenance-Importe,
   Datenbanken, Zugänge, Arbeitskopien und verworfene Probeexporte ausschließen.
   Bei späteren Bildpaketen auch den zugehörigen Index und die für diesen
   Stand erforderlichen Pakete berücksichtigen.
4. **Synchronisierung belegen.** Pfade, Anzahl, Größen und SHA-256 am Ziel
   vergleichen. Für jede Datei die abgeschlossene Synchronisierung im
   persönlichen Konto kontrollieren. Unter Windows lässt sich dazu der
   [Cloud-Dateistatus](https://learn.microsoft.com/en-us/windows/win32/api/cfapi/ne-cfapi-cf_placeholder_state)
   `CF_PLACEHOLDER_STATE_IN_SYNC` auswerten. Ein vorhandener Ordner oder
   eine lokal lesbare Kopie allein belegt keinen abgeschlossenen Upload.
5. **Wiederherstellen.** Die Sicherung aus OneDrive in einem leeren,
   getrennten Verzeichnis prüfen. Zuerst den Hash von `sicherungsumfang.json`
   gegen den separat festgehaltenen Wert und alle Einträge gegen die Liste
   prüfen. Nur die in `sicherung/verified-archives.json` bezeichneten Archive
   entpacken. Pfade, Größen und SHA-256 aller Dateien mit
   `sicherung/inventory.json` vergleichen. Aktive Bindungen und Sonderquellen
   einschließlich MW-C69 abgleichen. Fehlende, zusätzliche oder abweichende
   Inhalte sperren die Abnahme. Im Prüfbericht angeben, ob aus dem
   synchronisierten Ordner oder nach erneutem Download geprüft wurde.
   Für die unabhängige Rücksicherungsprobe einen frischen Cloudbezug verwenden.

Eine Sicherung erteilt keine Freigabe für Bereinigung, Überschreiben oder
Löschen. Auch die älteren Sicherungsordner bleiben erhalten.

**Cloudbezug auf demselben Rechner prüfen.** Bei Bedarf lässt sich die
Rücksicherung über [OneDrive-Dateien bei Bedarf](https://learn.microsoft.com/en-us/onedrive/files-on-demand-windows)
prüfen. Die lokale Projektsicherung bleibt unabhängig davon erhalten.
Den ursprünglichen Verfügbarkeitsstatus je Datei aufnehmen. Erst nach
erfolgreicher Synchronisierung, erneutem Hashabgleich beider Kopien und
ausdrücklicher Freigabe die Cachekopien genau der bestätigten Dateien auf
„Nur online“ setzen. Keine Änderung am übergeordneten Ordner vornehmen.
Vor jedem Inhaltszugriff für alle Dateien gleichzeitig die Synchronisierung
und [null lokal belegte Inhaltsbytes](https://learn.microsoft.com/en-us/windows/win32/api/cfapi/ns-cfapi-cf_placeholder_standard_info)
(`OnDiskDataSize`) nachweisen. Die angezeigte Dateigröße bleibt dabei
unverändert. Erneut herunterladen, die vorherige lokale Verfügbarkeit
wiederherstellen und die Prüfung aus Punkt 5 durchführen.

**Erste Sicherung vom 24.12.2026.** Der Versionsordner
`2026-12-24_75aaca6038` gehört zum Referenzcommit `75aaca6038`.
Er enthält vier Archive, neun Nachweisdateien und die Sicherungsliste
mit insgesamt 6.916.614.770 Byte. Die vier ZIPs unter `sicherung/` heißen
`sources.zip`, `outputs.zip`, `design-lf.zip` und `renderer.zip`.
Die Beschränkung für spätere GitHub-Release-Dateien gilt nur für die
Auslieferung. Die Sicherungsarchive haben einen eigenen Zuschnitt.

Der erwartete SHA-256 von `sicherungsumfang.json` für diesen Stand ist
`a898403d30d710a7b9e9f5c1ef0902fc035168a42035d05c78b288a7e491bc81`.
Nach dem Upload meldete OneDrive alle 14 Dateien als synchronisiert.
Bei der freigegebenen Cloudprobe waren zunächst für jede Datei null
Inhaltsbytes lokal vorhanden. Nach dem erneuten Download am 25.12.2026
stimmten alle 14 Größen und Prüfsummen überein. Alle Dateien sind wieder
wie zuvor lokal angeheftet. Aus den vier neu bezogenen Archiven ließen
sich alle 9.491 Dateien bytegenau in einem leeren Verzeichnis wiederherstellen.
Der Abgleich umfasste 2.930 aktive Bilder, zehn Dateien zu MW-C69,
976 französische Rohlinge und fünf pixelgenau geprüfte Ausschnitte.
Dieser Nachweis gilt für den Referenzstand. Vor einer späteren Bereinigung
die Abdeckung der dann betroffenen Dateien erneut prüfen.

Die bestehende geprüfte OneDrive-Sicherung deckt die unveränderten
3.913 Bildbindungen ab. Für die zusätzliche private Kopie der drei ZIPs,
vier Indizes, Vorbereitungsliste und Sicherungsliste hat der Betreiber
am 25.12.2026 neun Dateien mit insgesamt 4.336.806.824 Byte ausdrücklich
freigegeben. Der neue Ordner unter dem privaten Sicherungsstamm heißt
`2026-12-25_9e36c702f8-asset-packages`. Hashabgleich, Cloudstatus und
Rücksicherungsnachweis werden getrennt geführt. Ein lokaler Dateibestand
allein bestätigt keinen abgeschlossenen Cloud-Upload.

Am 25.12.2026 um 11:28 MEZ bestätigte der Windows-Cloudstatus alle neun
Dateien als synchronisiert. Die anschließende unabhängige Rücksicherung
aus dem bestätigten OneDrive-Verzeichnis stellte alle 3.913 Bilddateien
mit zusammen 4.329.035.562 Byte ohne Abweichung wieder her. Dabei wurde
kein erneuter Cloud-Download durch Freigabe der lokalen Cachekopien erzwungen.
Der Hash der neuen Sicherungsliste lautet
`5ba3e67a4d4ce0fc25b23944015a5150d48d132d661e7d79594a9bbe2c76bdce`.

Die zusätzlichen veröffentlichten Indizes und ihre Sicherungsnachweise
stehen im [Veröffentlichungs-Runbook](card-asset-publication.md).

## Abnahme der Paketumstellung

Die lokalen Belege liegen unter `docs/Berichte/` in
`NETGRID-Bildverwaltung-Schritt9-20261226` und
`NETGRID-Bildverwaltung-Schritt10`. Die Paketumstellung ab `731101ae40`
wurde gegen den Ausgangsstand `943923de29` geprüft. Für den Softwarestand von
[CI #432](https://github.com/LevelX2/NETGRID/actions/runs/51875778536)
wurden die Bindungen, die unabhängige Wiederherstellung, der Betrieb ohne
Netz und die Rückwege mit Build 1.0.12954 als Vorgänger geprüft.
Der Lauf auf `24073d97e1` bestätigt alle 15 Jobs einschließlich der
983 Produktions- und 2.930 Spielbindungen. Der anonyme Erstbezug beider
Bestände gelang in [CI #430](https://github.com/LevelX2/NETGRID/actions/runs/51867412504)
und [CI #431](https://github.com/LevelX2/NETGRID/actions/runs/51869311699).
Die frühere HTTP-403-Ursache ist ungeklärt. Ein grüner Lauf belegt keine
Installation auf dem VPS.

- **Windows.** Neuinstallation, MSI-Update und direkte MSI-Rücknahme
  gelangen. Nach erfolgreichem MSI-Commit erforderte die Startstörung mit
  dem ursprünglichen Updater die [Reparatur](windows-release-output.md).
  Die [automatische Rückkehr](windows-updates.md#fehlschlag-und-rollback)
  gelang mit dem privaten Ausgangsupdater aus `9d79967a3b`. Dieser Fix
  muss bereits auf der Ausgangsseite wirksam sein.
- **Linux.** [Installation](https://github.com/LevelX2/NETGRID/actions/runs/51917554108)
  und [Update mit Rückkehr](https://github.com/LevelX2/NETGRID/actions/runs/51917468293)
  gelangen mit separat aktualisierter Steuerung. Beim unveränderten Tar
  relativ aus dem Releaseverzeichnis starten. Die [Korrektur des Einstiegs](https://github.com/LevelX2/NETGRID/actions/runs/51918324730)
  und das private DEB mit korrigierter Eingabeprüfung auf Debian 12/13
  und Ubuntu 22.04/24.04 wurden separat geprüft.

Die Nachweise gelten für diese Prüfstände. Für einen neuen Release die
tatsächlich gebauten Pakete mit dem vorgesehenen Vorgänger prüfen.

## Rückweg bei fehlgeschlagener Abnahme

Der Rückweg schützt die laufende Installation bei einem Versionswechsel.
Daraus folgt keine dauerhafte Bereitstellung früherer Spielversionen.

Vor der Umschaltung bleibt die aktive Installation unverändert. Einen
fehlerhaften Kandidaten sperren und den Fehler an seiner Quelle beheben.
Nach einer bereits freigegebenen Umschaltung gelten die Betriebsfreigaben
und Wiederherstellungsverträge der jeweiligen Plattform. Unter Windows
den [Installervertrag](../architecture/windows/windows-installer-product-contract.md)
mit zwei kompatiblen Builds, vollständigem Datensnapshot und Healthcheck
einhalten. Auf Linux vor dem Rückwechsel die Datenverträglichkeit prüfen,
Programm und Bildindex gemeinsam wechseln und die Anmeldung erneut prüfen.
Bei ungeklärtem Zustand bleibt die Sperre bestehen. Keine automatische
Datenrücksicherung. Anschließend Version und ausgelieferte Bildhashes
gegen den alten Nachweis prüfen.
Eine Korrektur in Git erhält einen neuen Commit. Kein Umschreiben der
Historie und kein Überschreiben bereits veröffentlichter Archive.
