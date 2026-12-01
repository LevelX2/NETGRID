# Cloud-Entwicklung für NETGRID

Stand: 2026-12-01

Diese Einordnung beschreibt den geprüften Ausgangspunkt und ein empfohlenes
Vorgehen für Entwicklungsaufträge, die unabhängig vom lokalen PC laufen.
Die Linux-Grundumgebung ist inzwischen eingerichtet; Browserinstallation und
Browsertests stehen noch aus. Daraus folgt kein Hostingbeschluss für die
Anwendung und noch kein vollständig geprüfter Stand für Nachtaufträge.

## Geprüfter Ausgangspunkt vom 29.11.2026

- GitHub meldet `LevelX2/NETGRID` am Prüfdatum als **öffentlich**. Ein Push
  veröffentlicht die enthaltenen Dateien; die private Nutzung der Anwendung
  ändert diese Repository-Sichtbarkeit nicht.
- Eigene generierte Kartenbilder sind bereits teilweise versioniert. Dazu
  gehören 120 deutsche/englische Wartungsfenster-Vollkarten sowie die
  separaten Illustrationen und deutschen Vollkarten für 33 Originalset-Agenden.
  Führend ist der [Assetvertrag](../architecture/card-asset-retention-2026-07-10.md).
- `.gitignore` schließt private Originalscans, verwaltete Bildsammlungen,
  Bildpakete, Secrets, SQLite-Dateien und lokale Berichte aus. Für eigene
  `generated-*`-Bildfamilien bestehen gezielte Ausnahmen.
- `.github/workflows/nightly.yml` definiert bereits nächtliche Prüfungen auf
  Ubuntu mit Node 24 und pnpm 10.33.2. Der Workflow implementiert keine
  eigenständige Featureentwicklung. Seine aktuelle Aktivierung und erfolgreiche
  Ausführung auf GitHub wurden hier nicht geprüft.
- Kartenbilder sind Anzeigeinhalte und keine Regel- oder KI-Inputs. Die
  [Bildarchitektur](../architecture/card-images/personal-card-image-import.md)
  erlaubt deshalb Engine-/KI-Entwicklung ohne private Originalbilder.

## Daten für einen Cloud-Auftrag

| Bestand                                                      | Vorgehen                                                                                                                                                                                                            |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Code, CardSpecs, Standarddecks, Tests und Arbeitsanweisungen | Über geprüfte, gepushte Commits bereitstellen. Lokale Änderungen und außerhalb des Repositories installierte Skills werden dadurch nicht übertragen.                                                                |
| Eigene Illustrationen, Rahmen und benötigte Laufzeitbilder   | Regulär versionieren, soweit die Bestandteile selbst verwendet werden dürfen. Kontaktbögen und entbehrliche Renderderivate bleiben lokal.                                                                           |
| Originalscans, private Quellen und persönliche Bildpakete    | Für den üblichen Entwicklungsauftrag lokal lassen. Der bestehende private lokale Nutzungsentscheid ist keine Cloud- oder Veröffentlichungserlaubnis.                                                                |
| `.env`, Tokens und lokale Authentifizierungsdateien          | Erforderliche Cloud-Werte separat konfigurieren; eigene Testwerte verwenden.                                                                                                                                        |
| Lokale SQLite-Daten, Accounts und persönliche Deckbibliothek | Eigene Cloud-Testdaten erzeugen. Für eine konkrete Fehlerreproduktion nur die benötigte, ausdrücklich ausgewählte Fixture bereitstellen. SQLite-Dateien nicht bidirektional synchronisieren.                        |
| Selbstspiel- und Analyseergebnisse                           | Benötigte Ergebnisse zurückholen; finale Berichte lokal unter `docs/Berichte/` sichern. Bei entsprechenden Analyseaufträgen die zentrale Evidence-Registry und ihr Backup nach dem geltenden Vertrag aktualisieren. |

Das vollständige [Rechnerwechsel-Transferarchiv](netgrid-local-transfer.md)
enthält unter anderem Secrets und Originalscans. Es ist kein geeigneter
Standardweg zur Ausstattung eines Cloud-Entwicklungsauftrags.

## Stand der Cloud-Einrichtung

Der abgeschlossene Einrichtungsauftrag meldet für Ausgangscommit `2c3d8e7d`
Node 24.22.3, pnpm 10.33.2 und eine erfolgreiche Installation mit eingefrorener
Lockdatei. Typechecks, Strukturprüfungen, Webbuild, 90 Vertrags-/Servertests
und wiederholte Runtime-Isolationsprüfungen sind auf diesem Stand bestanden.
Private Daten wurden nicht übernommen.

Downloads von Firefox und Chromium scheiterten mit HTTP 403. Vor einem
Nachtauftrag müssen die Downloads von `cdn.playwright.dev` und
`playwright.download.prss.microsoft.com` in der Cloud-Umgebung freigegeben,
die Browser installiert und die Browsertests abgeschlossen werden. Ein
späterer Quellstand benötigt seine eigenen passenden Prüfungen; die
Einrichtungsprüfung belegt nicht automatisch den aktuellen lokalen Stand.

## Vorgehen für weitere Cloud-Aufträge

1. Den vorgesehenen Arbeitsstand committen und im Rahmen eines erteilten
   Pushauftrags nach GitHub übertragen. GitHub synchronisiert keine
   uncommittierte Arbeit und keine ignorierten Dateien.
2. Eine wiederverwendbare Codex-Cloud-Umgebung mit Repositoryzugriff, Node 24,
   pnpm 10.33.2 und `pnpm install --frozen-lockfile` vorbereiten. Für die
   vorhandenen E2E-Tests Firefox und Chromium samt Systemabhängigkeiten
   installieren. Einen frischen Checkout und die relevanten Checks prüfen,
   bevor die Umgebung für unbeaufsichtigte Arbeit verwendet wird.
3. Testdatenpfade und bei Servertests URLs, Origins und Ports ausdrücklich
   setzen. Der Cloud-Testbetrieb verwendet eine eigene Datenbank. Windows-
   Launcher, MSI und native Windows-Abnahmen brauchen weiterhin eine passende
   Windows-Umgebung; die Ubuntu-CI belegt diese Pfade nicht.
4. Einen abgegrenzten Entwicklungsauftrag mit Ziel, betroffenen Bereichen,
   Abnahmekriterien und passenden Tests auf einem eigenen `codex/`-Branch
   ausführen lassen. Repository-Anweisungen müssen in der Cloud lesbar sein;
   lokale absolute Pfade und nicht übertragene Skills sind dort keine
   verfügbaren Quellen.
5. Änderungen und Prüfergebnisse morgens reviewen und anschließend integrieren.
   Rückgabe über einen gepushten Branch oder PR benötigt den entsprechenden
   Auftrag. Ein öffentlicher PR veröffentlicht ebenfalls seine Inhalte.

Codex Cloud arbeitet laut aktueller
[Produktdokumentation](https://learn.chatgpt.com/docs/cloud) unabhängig vom
schlafenden lokalen PC. Jede Aufgabe besitzt einen eigenen Arbeitsbereich.
Die [Umgebungsdokumentation](https://learn.chatgpt.com/docs/environments/cloud-environments)
beschreibt wiederverwendbare vorbereitete Umgebungen, Repositoryaktualisierung
und separate Konfiguration von Variablen und Netzwerk-Secrets. Gespeicherter
Aufgabenstand ersetzt Git nicht. Daraus folgt keine Zusage für einen beliebig
langen ununterbrochenen Lauf; tatsächliche Laufzeit und verfügbare
Verbrauchsgrenzen sind vor einem Nachtauftrag zu prüfen.

## Rechtliche Abgrenzung der Bilder

Eigene generierte Illustrationen können grundsätzlich verwendet und
versioniert werden. Bei OpenAI ordnen die
[europäischen Nutzungsbedingungen](https://openai.com/policies/eu-terms-of-use/)
die Rechte am Output im Verhältnis zwischen Nutzer und OpenAI dem Nutzer zu,
soweit rechtlich möglich. Das ersetzt weder Rechte an fremden Bestandteilen
noch eine Prüfung, ob ein Ergebnis geschützte Originalgestaltung übernimmt.
Für andere Generatoren gelten deren Bedingungen.

Ein vollständig KI-generierter Inhalt besitzt nach der
[Einordnung des DPMA](https://www.dpma.de/docs/dpma/veroeffentlichungen/broschueren/bro_ip_welt_dt.pdf)
keinen eigenen urheberrechtlichen Werkschutz. Menschliche schöpferische
Bearbeitung ist gesondert zu beurteilen. Nutzbarkeit und exklusiver Schutz
gegenüber Dritten sind unterschiedliche Fragen.

Eine neue Illustration macht eine vollständige Originalset-Karte nicht
automatisch vollständig zu eigenem Inhalt. Übernommene geschützte Texte,
Übersetzungen, Illustrationen oder andere geschützte Gestaltungen bleiben
gesondert relevant. Ob ein konkreter Regeltext überhaupt geschützt ist,
hängt von seiner Gestaltung ab; Spielmechanik und konkrete Ausdrucksform
sind zu unterscheiden. Für Übersetzungen und Bearbeitungen gelten
[§ 3 UrhG](https://www.gesetze-im-internet.de/urhg/__3.html) und
[§ 23 UrhG](https://www.gesetze-im-internet.de/urhg/__23.html).

Eigentum an physischen Originalkarten begründet keine pauschale digitale
Veröffentlichungserlaubnis. Privatkopien dürfen nicht aufgrund der
Privatkopieschranke öffentlich wiedergegeben werden; maßgeblich sind
[§ 44 UrhG](https://www.gesetze-im-internet.de/urhg/__44.html) und
[§ 53 UrhG](https://www.gesetze-im-internet.de/urhg/__53.html).
Ein privates Repository begrenzt den Zugriff, ersetzt aber keine notwendigen
Nutzungsrechte. Der bestehende
[Originalbild-Nutzungsentscheid](../../data/card-assets/card-image-policy-0.91.json)
ist ein interner privater lokaler Nutzungsentscheid, keine Lizenz eines
Rechteinhabers. Eine Einzelprüfung der vorhandenen Bilder und Texte erfolgte
in dieser Einordnung nicht.

Bei häufig geänderten großen Bilddateien ist zusätzlich der Speicherbedarf
der Git-Historie zu beachten. GitHub blockiert Dateien über 100 MiB im
normalen Git; dafür ist Git LFS vorgesehen.
[GitHub-Dokumentation](https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github)
