# NETGRID auf GitHub veröffentlichen

Die vollständige englische Releaseinfo steht beim jeweiligen
[GitHub-Release](https://github.com/LevelX2/NETGRID/releases). Die englische
[Release History](../wiki/Release-History.md) gibt einen kurzen Überblick
und verlinkt auf die Releaseinfo und Downloads.

## Navigation im Wiki und in Releases

Auf der [Wiki-Startseite](../wiki/Home.md) stehen unter „About NETGRID“
die Release History für veröffentlichte Versionen und die Update History
für tägliche Änderungen direkt untereinander. Beide Seiten zeigen unmittelbar
unter dem Titel dieselbe Linkzeile.

```markdown
[Release History](https://github.com/LevelX2/NETGRID/wiki/Release-History) · [Update History](https://github.com/LevelX2/NETGRID/wiki/Update-History) · [Downloads](https://github.com/LevelX2/NETGRID/releases)
```

Jede Beta und jede stabile Version erhält nach der Einleitung und wichtigen
Update-Hinweisen diese englische Navigation. Zusätzliche Links zu Feedback,
Anleitungen und Vergleichen bleiben im jeweiligen Abschnitt erhalten.

```markdown
[Play online](https://netgrid-game.de/) · [Player guide](https://github.com/LevelX2/NETGRID/wiki) · [Release History](https://github.com/LevelX2/NETGRID/wiki/Release-History) · [Update History](https://github.com/LevelX2/NETGRID/wiki/Update-History)
```

## Vergleichsstand wählen

| Kanal | Darstellung auf GitHub | Grundlage der Releaseinfo |
| --- | --- | --- |
| Entwicklung | Temporäre CI-Pakete | Git-Historie und tägliche Update History. Kein Eintrag in der Release History. |
| Beta | Pre-release | Änderungen seit der letzten veröffentlichten Beta. |
| Stable | Reguläres Release | Änderungen seit der letzten veröffentlichten Stable einschließlich der zwischenzeitlichen Betas. Die erste Stable beschreibt den gesamten verfügbaren Funktionsumfang. |

Die Vergleichsversion aus den veröffentlichten NETGRID-Releases ermitteln.
Entwürfe und alleinstehende Tags zählen nicht. Änderungen zwischen dem
Vergleichstag und dem ausgewählten CI-Commit anhand der tatsächlichen
Produktänderungen prüfen. Spätere Änderungen auf `main` gehören nicht dazu.

## Tägliche Update History

Die [Update History](https://github.com/LevelX2/NETGRID/wiki/Update-History)
fasst seit der ersten öffentlichen Beta am 24.12.2026 (Build 12913)
Änderungen für Spielende auf Englisch zusammen. Der laufende Server kann
einen älteren Stand haben. Die Seite wird direkt im separaten Wiki-Repository
gepflegt. Bei einem Abgleich mit `docs/wiki/` die Tagesseite erhalten.

Dot führt „NETGRID Update History veröffentlichen“ täglich um 03:00 Uhr
(Europe/Berlin) in der Cloud aus. Maßgeblich ist der auf GitHub verfügbare
Stand von `LevelX2/NETGRID` auf `main`. Fehlende abgeschlossene Tage und
verspätete Pushes nachholen. Grundlage ist jeweils der letzte Commit vor
Mitternacht entlang der ersten Eltern von `main`. Die neue Spanne reicht
vom letzten Build des Vortags plus eins bis einschließlich
`git rev-list --count <Tagesendstand>`. Für den Inhalt zählen alle neu
erreichbaren Commits einschließlich der gemergten Zweige und die
tatsächliche Änderung gegenüber dem Vortag.

Ein Merge kann die First-Parent-Linie von `main` so verändern, dass bereits
veröffentlichte Tagesgrenzen abweichen. Vor einem Nachtrag den letzten
betroffenen Wiki-Abschnitt mit der aktuellen First-Parent-Linie vergleichen.
Bei überlappenden Buildspannen die Tagesendstände und Diffs der betroffenen
Tage neu ermitteln. Nach Freigabe den bestehenden Abschnitt und den Nachtrag
gemeinsam korrigieren und die Änderungen anhand der Tagesdiffs zuordnen.

Pro Tag einen Abschnitt wie `## December 26, 2026 · Builds 13068–13220`
voranstellen. Zusammengehöriges in möglichst drei bis zehn Punkten bündeln.
Tage ohne Änderungen für Spielende und ohne Release auslassen.
Nur `Update-History.md` im Wiki aktualisieren und die öffentliche Seite
prüfen. Die Freigabe für diese Routine umfasst keine anderen Seiten,
Releases oder Deployments.

Bis zur ersten bestätigten Veröffentlichung durch Dot prüft die lokale
Codex-Automatisierung um 04:00 Uhr die Rückgabe im Netgrid-Space, die
Wiki-Revision und den öffentlichen Tagesabschnitt. Sie übernimmt nur
fehlende Einträge, wenn Dot nicht mehr daran arbeitet. Nach dem ersten
bestätigten Erfolg von Dot deaktiviert sie sich. Ein unveränderter Lauf
oder eine lokale Veröffentlichung genügt dafür nicht.

Eine interaktive GitHub-Anmeldung in Dots Cloud-Browser bestätigt den
Wiki-Zugriff für die geprüfte Sitzung, wenn der Editor der Update History
mit aktiver Schaltfläche „Save page“ erreichbar ist. Ob der geplante Lauf
diese Anmeldung nutzen kann, zeigt erst seine eigene Zugriffsprüfung.
Wird er zur GitHub-Anmeldung umgeleitet, den Fehler auf der Auftragsseite
festhalten und die lokale Vertretung bis zur ersten verifizierten
Veröffentlichung durch Dot aktiv lassen.

### Veröffentlichte Builds im Tagesverlauf

Dot und die lokale Vertretung prüfen bei jedem Lauf die veröffentlichten
[GitHub-Releases](https://github.com/LevelX2/NETGRID/releases), auch ohne
neue Commits. Für jede Beta und jede stabile Version Tag-Ziel, Zugehörigkeit
zu `main` und Buildnummer aus der vollständigen Historie prüfen. Entwürfe
und alleinstehende Tags auslassen. Die Navigation und die Einleitung erhalten.

Jede Version einmal beim Tagesabschnitt ihres Builds mit dem direkten
Release-Link markieren. Bei späterer Veröffentlichung den Abschnitt
nachtragen und das tatsächliche Veröffentlichungsdatum aus `published_at`
in Europe/Berlin ergänzen. Auch ein Tag ohne weitere Neuerungen kann
eine Release-Markierung enthalten.

Den Tagesdiff am geprüften Release-Commit teilen. Nur bis dahin enthaltene
Änderungen unter der Version aufführen. Spätere Änderungen separat mit
ihrer Buildspanne ausweisen. Bei mehreren Releases am selben Tag die
Abschnitte in Buildreihenfolge trennen. Leere Folgeabschnitte weglassen.
Bei unklarer Zuordnung die Abweichung melden und die Seite unverändert lassen.

```markdown
## December 26, 2026 · Builds 13068–13220

📦 **Public Beta 2 · Build 13079** — [Release notes and downloads](https://github.com/LevelX2/NETGRID/releases/tag/v1.0.13079)

- On Windows, you can switch an existing installation between local play and a private LAN.

**After Public Beta 2 · Builds 13080–13220**

- In the game log, expand or collapse a turn or run to follow the action.
```

## Tag und Entwurf vorbereiten

1. Den gewählten erfolgreichen [CI-Lauf](../../.github/workflows/ci.yml)
   auf dem geschützten `main` von `LevelX2/NETGRID` prüfen. Für neue
   Releasekandidaten [`package_mode=full`](linux-release-output.md#prüfungen-und-updatepakete-manuell-starten)
   wählen. Reine Linux-Entwicklungspakete sind für Entwürfe ungeeignet. Laufnummer,
   numerische ID aus der Lauf-URL und vollständigen Commit auseinanderhalten.
   Die Version ist `1.0.<Build>`. Die Buildnummer liefert
   `git rev-list --count <Commit>` bei vollständiger Historie.
2. Die [CI-Artefakte](../../.github/workflows/netgrid-update-packages.yml)
   desselben Laufs auf Verfügbarkeit prüfen. Windows-Setup, MSI, Linux-Paket,
   Launcher-Metadaten und signiertes Entwicklungsmanifest werden derzeit
   14 Tage aufbewahrt. Ein Git-Tag markiert den Quellstand und verlängert
   diese Frist nicht. Fehlen Pakete, den Entwurf anhalten und einen
   möglichen Ersatzbuild als eigenen Kandidaten ausweisen.
3. Den Tag `v1.0.<Build>` lokal und auf GitHub prüfen. Bei passendem Ziel
   wiederverwenden, bei abweichendem Ziel anhalten. Wenn beauftragt, den
   fehlenden Tag direkt auf den CI-Commit setzen, nur diesen Tag pushen und
   sein Ziel auf GitHub bestätigen.
4. Vorhandene Entwürfe und Veröffentlichungen für den Tag prüfen. Für einen
   neuen Entwurf [Prepare an approved NETGRID release draft](../../.github/workflows/publish-netgrid-update.yml)
   auf `main` mit `run_id`, `commit`, `tag` und `channel` (`beta` oder
   `stable`) ausführen. Die Lauf-ID gehört zum ursprünglichen Paketbau.
   Den erfolgreichen Abschluss einschließlich Paket- und Signaturprüfung
   abwarten. Bei Wiederaufnahme denselben Entwurf verwenden.
5. Den automatisch eingesetzten Commit-Betreff im Beschreibungstext durch die englische Releaseinfo
   ersetzen. Für die Beta den Titel `NETGRID v1.0.<Build> – Public Beta <Nummer>`
   verwenden. Im Entwurf Titel, Text, Tag, Kanal und Vorabversionsmarkierung
   zurücklesen. Größen und SHA-256 der drei Pakete mit dem signierten
   Manifest vergleichen. Zusätzlich müssen `update-manifest.json`,
   `update-manifest.sig`, `release-metadata.json` und `SHA256SUMS.txt` vorliegen.

## Releaseinfo schreiben

Mit den wichtigsten Änderungen für Spielende beginnen. In einfachem
Englisch erklären, was sie jetzt tun können und woran sie eine Korrektur
erkennen. Nach Themen gruppieren und interne Testpflege weglassen.
Hinweise zu laufenden Partien oder erforderlichen Schritten vor dem Update
gut sichtbar machen. Besonderheiten für Windows und Linux getrennt nennen.
Die [gemeinsame Navigation](#navigation-im-wiki-und-in-releases) einfügen.
Auf Anleitung, Feedback und den GitHub-Vergleich verlinken, soweit vorhanden.

## Veröffentlichen und Wiki aktualisieren

- Bei einem reinen Entwurfsauftrag den Entwurfslink zurückgeben. Eine
  ausdrücklich beauftragte Wiki-Vorschau darf den Stand als `Upcoming`
  führen. Kein Veröffentlichungsdatum vorwegnehmen.
- Erst mit ausdrücklichem Veröffentlichungsauftrag den geprüften Entwurf
  freigeben. Auf GitHub Kanal, öffentlichen Link, englischen Text und alle
  sieben Dateien prüfen. Die öffentliche URL lautet
  `https://github.com/LevelX2/NETGRID/releases/tag/v1.0.<Build>`.
- Für die Release History die neueste Version oben mit Link, Status,
  tatsächlichem GitHub-Veröffentlichungsdatum (`published_at`) und kurzen
  Highlights eintragen. Eine vorhandene Vorschau aktualisieren. Die
  [Wiki-Quelle](../wiki/Release-History.md) und das separate GitHub-Wiki
  abgleichen. Nur im beauftragten Umfang ins Wiki veröffentlichen und die
  öffentliche Seite samt Release-Link prüfen.
- Die vier Links der veröffentlichten Releaseinfo sowie die Navigation
  beider Wiki-Seiten prüfen. Nach dem Wiki-Lauf die Markierung, den
  direkten Release-Link und die Trennung späterer Builds kontrollieren.
- Release, Wiki-Veröffentlichung, Übernahme der lokalen Quelle nach `main`
  und VPS-Aktualisierung haben getrennte Freigaben. Offene Schritte benennen.
  Es gelten die [Projektregeln](../../AGENTS.md).

Technische Details stehen bei den [Linux-Serverupdates](linux-release-output.md#github-pakete-in-administration--serverupdate)
und [Windows-Paketen](windows-release-output.md#abgrenzung-github-serverupdates).
