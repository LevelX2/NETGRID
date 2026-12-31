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

## Externe Bildsicherung

Die private Sicherung ist von der öffentlichen Auslieferung getrennt.
Anwendung, Studio, CI, Dot und Installationsprogramme benötigen keinen
Zugriff. Ein Renderlauf lädt keine Dateien hoch.

Für freigegebene Pakete den Ablauf zur [inkrementellen Paketsicherung](card-asset-publication.md#inkrementelle-paketsicherung)
verwenden. Vor einer Bereinigung prüfen, ob alle betroffenen Quellen,
Indizes und Archive abgedeckt sind. Ältere Archive können auch für neuere
Pakete erforderlich sein. Private Scans, IMG07- und Maintenance-Importe,
Datenbanken, Zugänge und Arbeitskopien ausschließen.

Bei gesondert gesicherten Beständen den Ausgangscommit, relative Pfade,
Größen und SHA-256 in einer Liste erfassen. Nur die geprüfte Auswahl und
die Liste kopieren. Die Prüfsumme der Liste getrennt vom Ziel aufbewahren.
Abgeschlossene Synchronisierung und Wiederherstellbarkeit getrennt belegen.

Für eine beauftragte Wiederherstellungsprobe den Listenhash und jeden
Eintrag prüfen. Nur bestätigte Archive in ein leeres Verzeichnis entpacken.
Dateien und aktive Bindungen einschließlich Sonderquellen mit dem Inventar
abgleichen. Abweichungen sperren die Abnahme. Festhalten, ob die Prüfung
aus dem synchronisierten Ordner oder nach erneutem Download erfolgte.
Für einen erzwungenen Cloudbezug die Änderung des Cachezustands gesondert
freigeben lassen. Vorher Synchronisierung, Prüfsummen und ursprüngliche
Verfügbarkeit je Datei erfassen. Vor dem Download für die gesamte Auswahl
gleichzeitig null lokal belegte Inhaltsbytes nachweisen. Danach den
ursprünglichen Verfügbarkeitsstatus wiederherstellen und die Inhalte
erneut prüfen. Die Sicherung erteilt keine Löschfreigabe.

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
