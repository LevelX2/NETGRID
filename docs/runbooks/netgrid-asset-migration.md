# NETGRID-Spielbilder auf Basis- und Delta-Pakete umstellen

Stand 27.12.2026 · Schritte 1–8c in `main` · Schritt 9 lokal abgeschlossen

Der [Pilot 9a–9f](#9-pilot-vor-dem-entfernen-der-git-bilder-abnehmen)
belegt den Bildbestand und die Rückwege für die unten genannten Prüfstände.
Die automatische Windows-Rückkehr gelang mit dem korrigierten Updater
des Ausgangsstands. Beim unveränderten Paketpaar war die Reparatur nötig.
Die Nachweise für die Korrekturen gelten jeweils für den separaten Testbau.
Die Bilddateien bleiben bis zur gesonderten Freigabe von Schritt 10 in Git.

Der lokal abgenommene Commit `633b505436` ist in `main` integriert.
Alle 2.930 Bildbindungen wurden
an den echten Dateien und in der isolierten Windows-Auswahl ohne Git
bestätigt. Aus zwei identischen Läufen entstanden bytegleiche Basis-ZIPs
mit je 1.599.264.444 Byte. Ein unveränderter Bestand erforderte kein
weiteres ZIP. Vier historische Bildkorrekturen ergaben ein Delta von
2.147.006 Byte. Die lokale Prüfdokumentation liegt unter
`output/asset-pilot-dot/abnahme-87c6c7e5/README.md`. Die frühere
OneDrive-Rücksicherung bleibt auf den Ausgangsstand `75aaca6038` bezogen.
Die [lokale Synchronisierung und Prüfung](card-asset-sync-local.md)
wurde auf Basis `3b709bb055` unter Windows auf NTFS abgenommen.
Die [Verbraucheranbindung](card-asset-workspaces.md) ist unter Windows lokal abgenommen,
einschließlich automatischer Illustrationsentwürfe. Schritt 6 wurde mit
`9e36c702f8` konfliktfrei nach `main` übernommen. Schritt 7 ist mit
`c32a7470e8` integriert. Beide Bildbestände sind getrennt veröffentlicht
und ohne Anmeldung aus leeren Bildspeichern vollständig geprüft.

Für den Spielbetrieb wird ausschließlich die aktuelle Fassung bereitgestellt.
Die [Regel für Basis und Deltas](../architecture/card-images/netgrid-asset-management.md#größe-und-aufbewahrung)
gilt auch für die separaten Produktionspakete mit den Basisillustrationen.
Die Abnahme von Schritt 5 umfasst beide Bestände.

**Ziel** ist ein vollständiger, auch offline nutzbarer Bildstand für
Windows und Linux mit weniger neuen Binärdaten in Git. Die
[Zielarchitektur](../architecture/card-images/netgrid-asset-management.md)
beschreibt die künftige Verwaltung. Bis zur Umschaltung führt der
[bestehende Bildvertrag](../architecture/card-asset-retention-2026-07-10.md).
Dieser Plan erteilt keine Ausführungs- oder Veröffentlichungsfreigabe.

## Ausgangspunkt und Erfolgskriterien

Referenz für die Planung ist `75aaca6038014f7778385c1ba960843a106392d9`.
Bei Beginn den tatsächlichen Integrationsstand bestimmen und die Zahlen
neu ermitteln. Die Werte sind Vergleichswerte, keine festen Testgrenzen.

| Ausgangsbefund                                                                                       | Woran die Umstellung erkennbar ist                                                                                                                                              |
| ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 976 Karten × 3 Sprachen = 2.928 Vollkarten, zusammen 1.594.979.814 Byte, dazu zwei Systemidentitäten | Jede aktive Bindung zeigt vor und nach der Umstellung dieselben WebP-Bytes. Bei zwischenzeitlichen Kartenänderungen denselben Commit vergleichen.                               |
| 291 deutsche Karten und zwei Identitäten werden beim Windows-Bau über Git geprüft                    | Jede aktive Datei hat eine unabhängig vom Git-Objekt prüfbare SHA-256-Bindung.                                                                                                  |
| 6,35 GiB Rasterbilder im aktuellen Git-Stand, rund 12,32 GiB erreichbare Git-Objekte insgesamt       | Neue Bildstände brauchen nur neue Inhalte. Ein Test mit vier Karten zeigt, welche Dateien das Delta tatsächlich enthält. Die alte Historie bleibt erhalten.                     |
| Frühere Vorschau mit 2.631 Bereinigungskandidaten und rund 1,36 GiB                                  | Vor einer Bereinigung neue Kandidatenliste am Zielstand, Herkunftsprüfung, wiederherstellbare Sicherung und ausdrückliche Freigabe.                                             |
| Lokale Worktrees und CI laden unterschiedliche Dateimengen                                           | Zwei parallele Worktrees können verschiedene Bildstände derselben Karte gleichzeitig verwenden. Ein erneuter Bezug eines vollständig vorhandenen Stands überträgt keine Bilder. |

Die Stichprobe der 24 Bildänderungen ohne Merge-Commits vom 19. bis
22.12.2026 umfasst umfangreiche Arbeiten an den französischen Fassungen.
Die Rechnung mit einem Paketstand pro Commit vergleicht die Verfahren
in einer intensiven Produktionsphase. Sie taugt nicht als Prognose für
den laufenden Speicherbedarf abgeschlossener Sets.

## Aufwand und Zuständigkeit

Grobe Planung in Arbeitsstunden für Entwicklung, Gegenprüfung und Abnahme
zusammen. Ein Personentag entspricht acht Stunden. Die Spanne beschreibt
den technischen Arbeitsumfang. Sie ist keine Zusage für die Kalenderdauer
oder den persönlichen Zeitaufwand des Betreibers. Wartezeiten auf den
Space, Freigaben, Downloads und Build-Rechner kommen hinzu.

| Schritt                                     | Federführung                            | Voraussetzung                    |   Stunden |
| ------------------------------------------- | --------------------------------------- | -------------------------------- | --------: |
| 1. Inventar und Wiederherstellung           | lokal, Dot kann den Prüfer vorbereiten  | geprüfter Ausgangsstand          |       3–6 |
| 2. Partial Clone und Arbeitsprofile         | Dot, lokal gegenprüfen                  | unabhängig von 1                 |       2–4 |
| 3. Vollständige Bildbindungen               | Dot, lokale Byteprüfung                 | Inventar aus 1                   |       4–7 |
| 4. Paketindex, Basis und Deltas             | Dot                                     | 3                                |       5–9 |
| 5. Bezug, lokaler Speicher und Verifikation | Dot, lokale Parallelprüfung             | vereinbartes Format aus 4        |      5–10 |
| 6. Web, Studio und Worktrees                | Dot für Code, lokal für echte Daten     | 4 und 5                          |       5–8 |
| 7. Asset-Repository und Pilot               | lokal mit Betreiberfreigabe             | 1 sowie 3–6                      |       2–4 |
| 8. CI, Windows und Linux                    | Dot für Vorbereitung, lokal für Abnahme | 5 und 6, für echten Bezug auch 7 |      6–10 |
| 9. Releaseprobe und Rücknahme               | lokal, passende Build-Umgebungen        | 7 und 8                          |       5–8 |
| 10. Umschalten und nachmessen               | lokal                                   | 9 und konkrete Freigaben         |       3–6 |
| **Summe**                                   |                                         |                                  | **40–72** |

Annahmen sind ein verfügbarer unabhängiger Sicherungsort, unveränderte
Spielbilder und ein verwendbarer Zugang zum vorgesehenen Repository.
Die spätere Auslagerung von Rohquellen, eine Änderung der Git-Historie,
ein neues CDN oder eine neue Updateplattform sind nicht eingerechnet.
Nach dem ersten lokalen Basis- und Delta-Versuch den Restaufwand anhand
der gefundenen Pfadabhängigkeiten und realen Laufzeiten neu schätzen.

**Erster Entscheidungspunkt nach Schritt 4.** Für Inventur, neuen Checkout,
Bildbindungen und Paketbau sind zusammen 14–26 Stunden angesetzt. Die
Paketprobe erfolgt lokal. Die unabhängige Sicherung läuft bereits über das
private OneDrive. Die Paketprobe braucht weder ein neues GitHub-Repository
noch eine Löschung. Erst mit diesem Nachweis den externen Bezug vorbereiten.

## Schrittfolge

### 1. Bestand einfrieren und Rücksicherung belegen

1. Ausgangscommit, Arbeitsbaum und beteiligte Worktrees aufnehmen.
   Die aktiven Pfade aus [Bildfamilien](../../scripts/card-image-manifests.json),
   Familienmanifesten, deutschem Display-Skin, Identitäten und
   [Produktgrenze](../../scripts/release-product-boundary.json) ermitteln.
   Pro Bindung Druckkennung, Sprache, Dateipfad, Größe und SHA-256 erfassen.
2. Produktionsquellen, aktive Ausgaben, als Quelle verwendete Vollkarten,
   Test- und Referenzbilder sowie ersetzte Ausgaben trennen. Bei
   **Reservehalle Delta (MW-C69)** die englische Quellkarte und benötigte
   DE/EN-Ausschnitte schützen. Die französischen Rohlinge und ihre
   Herkunftsnachweise sowie weitere feste Bildpfade in Renderer, Tests,
   Studio und Dokumentation einzeln abgleichen.
3. Vor der ersten Bereinigung die erforderlichen Quellen und Ausgaben,
   Manifeste und die Zuordnung zum Rendererstand im
   [privaten OneDrive sichern und zurücksichern](#bildsicherung-im-privaten-onedrive).
   Beim Export unter Windows für Git-Quellen die Zeilenenden des Commits
   erhalten. Bei der lokalen Probe veränderte `git archive` sonst 34
   Textdateien im Designbestand. Dafür nur beim Archivaufruf
   `git -c core.autocrlf=false -c core.eol=lf archive` verwenden und die
   entpackten Bytes gegen die Git-Objekte des Ausgangsstands prüfen.
4. `corepack pnpm assets:prune` nur als Vorschau verwenden. Kandidaten
   gegen die geschützte Liste und die Manifeste aller beteiligten Worktrees
   prüfen. Jeweils Commit und lokale Änderungen berücksichtigen. Am
   Referenzstand verwendete ein anderer Worktree noch 691 der 2.631
   Kandidaten. Vier Kandidaten gehörten zu MW-C69, einer davon überschnitt
   sich mit dem Worktree. Die 694 betroffenen Pfade zurückstellen und
   vor jeder Bereinigung den Abgleich wiederholen. Ungeklärte Verwendungen
   bleiben ebenfalls geschützt. Eine Bereinigung erfolgt nur separat nach
   [Cleanup-Runbook](netgrid-cleanup.md) und konkreter Bestätigung.
   Sie ist keine technische Voraussetzung für die Entwicklung.

**Abnahme.** Für jede benötigte Datei existiert eine geprüfte Quelle. Bei
fehlendem Sicherungsziel oder ungeklärter Herkunft bleiben die betroffenen
Bestände erhalten. Unabhängige Arbeiten können weiterlaufen.

#### Bildsicherung im privaten OneDrive

Das private OneDrive des Betreibers ist das externe Sicherungsziel für
den eigenen NETGRID-Bildbestand. Es ist vom GitHub-Repository getrennt.
Nur der Betreiber benötigt Zugriff. Anwendung, Studio, CI, Dot und
Installationsprogramme beziehen daraus keine Dateien. Es gibt keine
öffentliche Freigabe und keinen automatischen Upload bei einem Renderlauf.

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
   Freien Cloudspeicher prüfen. Vorhandene Stände erhalten. Bei belegtem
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
`2026-12-24_75aaca6038` gehört zum oben genannten Referenzcommit.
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

### 2. Neuen Checkout erproben

1. Die [Umzugsanleitung](netgrid-local-transfer.md) und die
   [Worktree-Profile](netgrid-cleanup.md#worktree-profile) gemeinsam prüfen.
   In einem separaten Testverzeichnis mit
   `git clone --filter=blob:none --no-checkout` von der GitHub-Quelle
   beginnen. Vor dem ersten Checkout die gezielte Dateiauswahl entsprechend
   dem [vorhandenen Skript](../../scripts/netgrid-worktree.mjs) setzen.
2. Vollständige Commit-Historie erhalten. Kein flacher Clone für den
   Releasebau. `git rev-parse --is-shallow-repository` muss `false` liefern,
   `git rev-list --count HEAD` am identischen Commit dieselbe Buildnummer.
   Den bereits bestehenden Hauptcheckout unverändert lassen.
3. Initialen Transfer, ausgecheckte Dateien und Nachladen für Standard,
   Web und Full getrennt messen. Spätestens vor Offline-Arbeit die dort
   benötigten Inhalte bereitstellen. Erst nach dieser Probe die Anleitung
   anpassen. Ein vollständiger Checkout lädt auch bei einem
   [Partial Clone](https://git-scm.com/docs/git-clone) aktuelle Inhalte nach.

**Abnahme.** Logikarbeit kommt ohne die großen Bildverzeichnisse aus.
Die Web- und Vollprofile lassen sich ergänzen. Ein reiner Metadatenabruf
gilt nicht als Messung einer arbeitsfähigen Entwicklungsumgebung.

**Lokale Referenzmessung vom 24.12.2026.** Beim frischen GitHub-Clone
des oben genannten Commits blieben alle 12.937 Commits von `main`
erhalten. Gemessen wurde der Zuwachs der Git-Paketdateien auf der
Festplatte. Indexdateien und Netzwerkprotokoll sind darin nicht enthalten.

| Stufe im selben Clone   | Zusätzliche Paketbytes | Ausgecheckte Dateien |
| ----------------------- | ---------------------: | -------------------: |
| Vor dem ersten Checkout |             16.850.830 |                    0 |
| Standard                |            188.262.394 |               10.439 |
| Web                     |          3.306.960.236 |               16.352 |
| Full                    |          3.417.966.527 |               19.584 |

Die 5.913 zusätzlichen Bilder im Webprofil stimmten bytegenau mit dem
Inventar überein. Davon gehören 2.930 zur aktiven Auslieferung.
Die übrigen 2.983 sind frühere Ausgaben, Referenzen und Entwicklungsdaten.
Das erklärt, weshalb sich die Umstellung auch bei einem bereits
funktionierenden Partial Clone lohnt.

### 3. Bildbindungen von Git-Objekten lösen

1. Die bisherigen Pfade in [Windows-Bildauswahl](../../scripts/lib/windows-card-images.mjs),
   [Manifestaktivierung](../../scripts/activate-card-image-manifests.mjs)
   und [Web-Auswahl](../../apps/web/features/cards/card-image-manifest.ts)
   vom Quelldokument bis zum Verbraucher verfolgen.
2. Für den deutschen Display-Skin und die beiden Identitäten die fehlenden
   Hashes aus überprüften Dateien ergänzen. Größen und bestehende Hashes
   aller übrigen Fassungen abgleichen. Nur führende Daten und Generatoren
   pflegen, abgeleitete Dateien über die vorhandene Aktivierung erzeugen.
3. Die neue Validierung vor dem Wechsel mit dem bisherigen Git-Nachweis
   vergleichen. Dann den Git-Objektvergleich für diese Bindungen ablösen.
   Fehlende, doppelte, beschädigte und falsch zugeordnete Dateien müssen
   erkennbar scheitern, auch bei unverändertem Dateinamen.

**Abnahme.** Vollständiger Vergleich der aktiven Dateien mit Schritt 1.
Windows akzeptiert den richtigen Inhalt aus einem isolierten Verzeichnis
ohne Git-Objektzugriff und lehnt ausgetauschte oder fehlende Bilder ab.

### 4. Basis und Delta lokal bauen

1. Das [Manifestformat](../architecture/card-images/netgrid-asset-management.md#was-ein-softwarestand-festlegt)
   mit einem kleinen synthetischen Beispiel festlegen. Ein lokaler Bestand
   enthält eine mehrsprachige Karte, eine deutsche Karte mit festem Pfad,
   eine Identität und zwei Bindungen mit gleichem Inhalt.
2. `assets:package` für eine vollständige Basis und eine Folgeversion
   implementieren. Nur erlaubte Inhalte aus den aktiven Bindungen aufnehmen.
   Stabile Reihenfolge und Archivmetadaten verwenden. Überschreitet die
   fertige ZIP-Datei die zulässige Größe, an Dateigrenzen aufteilen und
   alle Teile erneut prüfen. Kleine künstliche Grenzwerte für diesen Test
   verwenden.
3. Unveränderten Stand, neue Karte, reine Umbenennung, Ersatz am selben
   Pfad, entfernte Bindung, Rückkehr zu früherem Inhalt und Neuaufbau
   einer Basis prüfen. Keine Veröffentlichung aus dem Paketgenerator.
4. Die [typischen Änderungen eines Sets](../architecture/card-images/netgrid-asset-management.md#wann-ein-bildpaket-sinnvoll-ist)
   am synthetischen Beispiel durchspielen. Mehrere Entwürfe bis zur
   ersten Freigabe bündeln, danach ein Motiv in drei Sprachen ersetzen
   und schließlich einen gemeinsamen Rahmen wechseln. Für jeden Stand
   die betroffenen Bindungen, neuen Inhalte und Downloadmengen mit
   leerem und bereits gefülltem Speicher vergleichen.

**Abnahme.** Zweiter identischer Build produziert identische Paketbytes.
Kein Delta bei ausschließlich vorhandenen Inhalten. Unveröffentlichte
Zwischenfassungen bleiben außen vor. Pro neuem WebP-Hash enthält das Delta
genau eine Datei. Auch ein vollständiger Rahmenwechsel kann als Delta
ausgeliefert werden. Die separate Probe einer neuen Basis muss denselben
aktuellen Bildstand ohne ältere Archive liefern. Der Größenvergleich dient
der Messung. Erst viele Deltas geben Anlass, eine neue Basis zu erstellen.
Private oder nicht deklarierte Dateien fehlen im ZIP.

### 5. Spielbilder und Basisillustrationen synchronisieren und prüfen

1. Die [Paketierung der Spielbilder](card-asset-packages.md) um einen
   getrennten Bestand für die aktuell benötigten Basisillustrationen
   ergänzen. Führende Motivmanifeste, Renderer und Herkunftsnachweise
   je Druckkennung abgleichen. Originalformat, Bytes und SHA-256 erhalten.
   Gemeinsam verwendete Motive einmal speichern. Die Quellkarte und der
   Ausschnitt von MW-C69 bleiben als Produktionsabhängigkeit geschützt.
2. `assets:sync` und `assets:verify` zunächst gegen lokal bereitgestellte
   Pakete entwickeln. Den gewählten Bestand aus seinem Index auflösen.
   Nur Archive mit fehlenden Inhalten beziehen. Für die Spielbilder darf
   kein Zugriff auf den Produktionsbestand erforderlich sein. Die Prüfung
   funktioniert offline ohne Nachladen.
3. In einem getrennten Arbeitsverzeichnis prüfen. Manipulierte Hashes,
   fehlende Teile, unsichere Pfade, doppelte Einträge, unzulässige Größen,
   defekte WebP- und PNG-Dateien und einen abgebrochenen Bezug nachstellen.
4. Zwei gleichzeitige Aufträge für gleichen und unterschiedlichen Inhalt
   ausführen. Erst den vollständigen geprüften Stand freigeben. Getrennte
   Prozesse dürfen keine halbfertigen Dateien sehen. Bei Fehlern den
   betreffenden Auftrag abbrechen und die Ursache lokal melden.

**Abnahme.** Für beide Bestände getrennt prüfen. Leerer, teilweise und vollständig gefüllter Speicher ergeben
dieselben Zieldateien. Erneuter Aufruf mit vollständigem Bestand braucht
keinen Download. Ein unvollständiges Update lässt den vorigen Stand intakt.
Auch mit vorhandenen alten Git-Bildern muss der Fehler sichtbar bleiben.

**Lokaler Nachweis vom 25.12.2026.** Die 2.930 Spielbilder und 983
Produktionsbindungen wurden getrennt sowie parallel mit gemeinsamem
Speicher geprüft. Darunter sind 976 Motive, fünf Quellkarten für Ausschnitte
und zwei Renderquellen für MW-C69. Bei vollem Speicher wurden für beide
Bestände null Archivbytes gelesen. Der lokale Bericht liegt unter
`output/asset-pilot-dot/abnahme-5-3b709bb055/README.md`.

### 6. Webclient, Arbeitsprofile und Produktion anbinden

Für die ausdrücklich lokale Auswahl, Befehle und die native Gegenprobe
siehe [Kartenbilder je Arbeitsbereich](card-asset-workspaces.md). Der
Produktwechsel bleibt eine spätere separate Freigabe.

1. Pfadauflösung für Bildroute, Manifestprüfer, Studio und Renderer
   vereinheitlichen. Die lokale Vorschau erhält eine ausdrücklich gewählte
   Arbeitsfassung. Bestehende `assets:render`- und `assets:activate`-Abläufe
   dürfen keine gemeinsam genutzten Dateien überschreiben.
2. Die automatische Bereinigung der Renderausgaben auf den jeweiligen
   Arbeitsbereich begrenzen. Alte, noch benötigte Inhalte im gemeinsamen
   Speicher bleiben geschützt. Keine pauschale Git-Ausnahme für alle Bilder.
3. Zwei echte Worktrees mit unterschiedlichen Fassungen derselben Karte
   prüfen. Im isolierten Firefox-Testprofil Vollkarte, Vorschau, Thumbnail,
   Sprachwechsel und verdeckte Karten prüfen. Die persönliche Bildwahl
   bleibt getrennt. Nur direkt betroffene Tests nach [Testregeln](testing.md).

**Abnahme.** Wechsel und Neurendern in einem Worktree ändern den anderen
nicht. Der neue Pfad funktioniert in einem isolierten Checkout ohne lokale
Altbilder. Änderungen lassen sich vor jeder Veröffentlichung prüfen.

### 7. Veröffentlichung getrennt vorbereiten

**Abgeschlossen am 25.12.2026.** Mit ausdrücklicher Betreiberfreigabe wurde
`LevelX2/NETGRID-Assets` öffentlich angelegt. Die unveränderlichen Releases
`assets-game-v1` und `assets-production-v1` enthalten die drei unveränderten
ZIPs und die beiden geprüften Indizes. Alle fünf Dateien wurden vor dem
Publish aus den Drafts zurückgelesen und vollständig geprüft. Anschließend
wurden ohne Anmeldung 4.333.370.281 Byte in neue Speicher geladen,
2.930 Spielbilder und 983 Produktionsbindungen rekonstruiert und offline
bestätigt. Der Text-Checkout enthielt keine materialisierten Git-Bilder.
Neue Indizes und Plan sind zusätzlich im privaten OneDrive gesichert und
cloudbestätigt. Die festen Tags, Index-SHA und Bytezahlen stehen im
[Veröffentlichungsnachweis](card-asset-publication.md#veröffentlichter-und-anonym-geprüfter-bestand).

**Lokale Vorbereitung vom 25.12.2026.** Auf dem integrierten Stand
`9e36c702f846df0cdb8b4364aad30bc89360915c` wurden beide Bestände erneut
mit dem Paketgenerator geprüft. Die 2.930 Spielbindungen und 983
Produktionsbindungen enthalten keine neuen Bildhashes. Beide neuen
Draft-Indizes verwenden die vorhandenen drei ZIP-Dateien weiter und
erzeugen null neue Archive. Der lokale Stand liegt unter
`output/asset-pilot-dot/publication-prep-9e36c702f8/`.

Das Spiel-ZIP umfasst 1.599.264.444 Byte. Die Produktions-ZIPs umfassen
2.147.385.605 und 583.279.709 Byte. Alle Dateien bleiben strikt unter
2 GiB. Ein neuer Softwarecommit allein begründet keinen Archiv-Neubau.
Die Draft-Indizes enthalten weiterhin die bisherigen lokalen
Repository-/Tag-Platzhalter. Der Übergang zu echten, geprüften
Release-Bezügen ist Teil des
[P2-Auftrags für Dot](https://chatgpt.com/space/page_3720dcdb3d908191b4b9fcd2fdc7caba).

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

Vor der Betreiberfreigabe meldete der GitHub-Metadatenabruf von
`LevelX2/NETGRID-Assets` am 25.12.2026 404. Nach der ausdrücklichen
Freigabe wurden öffentliches Repository, Kontoeinstellung und konkrete
Veröffentlichungen tatsächlich angelegt und unabhängig nachgeprüft.
Die folgenden Arbeitsschritte bleiben die Vorlage für spätere gesondert
freigegebene Veröffentlichungen.

Der konkrete lokal prüfbare Kandidaten-/Abrufablauf steht im
[Veröffentlichungs-Runbook](card-asset-publication.md).

1. Erst nach Bestätigung von Eigentümer, Name und Sichtbarkeit das
   Repository `LevelX2/NETGRID-Assets` anlegen oder ein vorhandenes prüfen.
   Für allgemein lesbare, freigegebene Spielbilder ist ein öffentliches
   Repository vorgesehen. Nur die ausdrücklich freigegebenen eigenen
   Produktbilder dürfen hinein. Kein Spiegel des NETGRID-Repositorys.
2. Unveränderliche Releases vor der ersten Veröffentlichung einrichten.
   Die Freigabe zum Anlegen des Repositorys und die Freigabe für Upload
   und Veröffentlichung der geprüften Dateien getrennt beachten. Bei Bedarf
   beides in einem ausdrücklich benannten Auftrag zusammenfassen.
3. Die lokal geprüfte Basis aus dem aktuellen Inventar als Entwurf
   vorbereiten. Umfang, Downloadgröße, Paketlisten, Hashes und Ausschlüsse
   prüfen. Nach Veröffentlichung von einem leeren Speicher ohne
   Betreiberanmeldung abrufen und gegen die lokalen Hashes vergleichen.
   Eine echte Folgeveröffentlichung nur bei einer freigegebenen Änderung.
   Die Delta-Probe funktioniert vorab lokal.

**Abnahme.** Ein externer Build kann die bezeichnete Version ohne lokale
Pfade beziehen. Kein ungeprüfter Stand wird in das Software-Manifest
übernommen. Archivkopie und Rücksicherungsnachweis liegen vor.

### 8. Auslieferungswege umstellen

Die [Bildauslieferung](card-asset-delivery.md) aus 8a–8c ist in `main`
integriert. [CI #432](https://github.com/LevelX2/NETGRID/actions/runs/51875778536)
hat für `24073d97e1a357f1148a6d01928abc4d3750f974` alle 15 Jobs bestanden.
Build **1.0.13079** erschien mit Linux-x64-Tar, Windows-x64-Setup und MSI,
Launcher-Metadaten und signiertem Entwicklungsmanifest im Entwicklungskatalog.
Die Prüfung bestätigt die Bereitstellung. Ob dieser Build auf dem VPS aktiv ist
und welche Update-Steuerung dort läuft, wurde hier nicht geprüft.

**CI und Linux.** Die 114 Web-Bildfälle verwenden die Spielauswahl.
Die statische Prüfung kontrolliert die Produktionsbindungen getrennt.
Die vollständigen anonymen Abrufe in den Läufen #430 und #431 gelangen
aus leeren Speichern. Die Ursache des früheren HTTP 403 ist unbekannt.
In #432 wurden alle 983 Produktionsdateien geprüft und die 2.930 Spielbilder
aus dem Cache verifiziert. Das Linux-Paket meldete `LINUX_PACKAGE_OK` und
`LINUX_SMOKE_OK` einschließlich Bildabrufen über HTTP und der Prüfung
nach einer Rücksicherung. Das belegt weder eine Neuinstallation mit DEB
noch einen Wechsel der installierten Update-Steuerung.

**Frühere lokale Abnahme von 8a/8b.** Die folgenden Messungen stammen vom
25.12.2026. Die Windows-Installationsdateien gehören zu Build 1.0.12985.

Der echte normale Bezug hat alle 2.930 Spiel- und 983 Produktionsbindungen
aus getrennten leeren Speichern mit null Git-Bilddateien bereitgestellt.
Beide Folgeläufe benötigen null Netzabrufe und null Archivbytes. 56 gezielte
Node-Tests, 55 Web-Bildtests, der vollständige Web-Typecheck sowie die vier
Workflowverträge mit sieben echten synthetischen Sparse-Proben sind grün.

Der echte Windows-Build enthält alle 2.930 Spielbilder. MSI und Setup sind
gebaut, administrativ entpackt und mit 14.667 Dateien vollständig geprüft.
Die gemessenen Größen von 1.898.347.132 und 1.950.542.052 Byte liegen beide
unter 2 GiB. Die isolierte Produktkopie außerhalb von Git liefert mit der
mitzuliefernden Node-Version 24.20.0 alle 2.930 Vollbilder und 66 Vorschauen
ohne externe Fetch-Aufrufe. Auch nach dem Start sind alle 14.654 Dateien
des Programmoutputs unverändert. Der Update-Identitätsprüfer bestätigt die
echten Pakete gegen den vollständigen Quellcommit.

Der lokale Bericht steht unter
`docs/Berichte/NETGRID-Bildverwaltung-Schritt8-20261225/Abnahme-8a-8b.md`,
der maschinenlesbare Nachweis unter
`output/asset-pilot-dot/step8-final-acceptance.json`. Im selben lokalen
Berichtsordner dokumentiert `Abnahme-8c.md` die früheren Linux-Prüfungen.
Für die späteren Ergebnisse von #432 gilt der Abschnitt „Gemeinsamer Nachweis“
in `CI-13019-W01-Bildpruefungen.md`. Die ursprüngliche Rückgabe ist im
[P2-Auftrag im Netgrid-Space](https://chatgpt.com/space/page_ffe68e368db48191bf2d049ed97e3f9d)
nachvollziehbar.

1. **CI.** [CI](../../.github/workflows/ci.yml),
   [Nachtlauf](../../.github/workflows/nightly.yml) und
   [Paketbau](../../.github/workflows/netgrid-update-packages.yml)
   einzeln nach Verbrauchern prüfen. Nur die Bildjobs beziehen die
   erforderlichen Pakete. Einen Lauf mit leerem Cache einplanen.
   CI-Caches sind entbehrlich. Die vorhandenen Freigaben für signierte
   Software-Updates bleiben maßgeblich.
2. **Windows.** Die [Produktgrenze](../architecture/windows/windows-release-boundary.md),
   Paketklassifikation und [Ausgabeprüfung](windows-release-output.md)
   auf die synchronisierten Quellen ausrichten. Den geprüften Bestand in
   das MSI aufnehmen. Die [HTTP-Prüfung](../../scripts/lib/verify-windows-card-images.mjs)
   muss die richtigen Bytes einschließlich deutscher Sonderpfade liefern.
   Die Größe des fertigen Installers zusätzlich zur Größe der Bildarchive
   gegen die Releasegrenze prüfen. Der [Windows-Updatekanal](windows-updates.md)
   bleibt bei `LevelX2/NETGRID`. Die getrennten Asset-Releases werden dort
   nicht als Programmupdates angeboten.
3. **Linux.** Die im [Linux-Runbook](linux-release-output.md) dokumentierten
   einzelnen `images-*`-Bestände durch die vollständige, versionsgebundene
   Auswahl ablösen. Zuerst in einem isolierten Datenverzeichnis proben.
   Bildindex und Programmversion gemeinsam vorbereiten, aktivieren und
   zurücknehmen. Der Programmexport und die vorhandene Updateprüfung
   müssen die Zuordnung zum erwarteten Stand absichern.

**Abnahme.** Beide Plattformen liefern denselben fachlichen Bildbestand.
Private Dateien bleiben ausgeschlossen. Kein Zugriff auf die laufende
VPS-Installation und keine Aktivierung durch einen bloßen Paketbau.

### 9. Pilot vor dem Entfernen der Git-Bilder abnehmen

#### Prüfstände und Ergebnis

Referenz für den Pilotversuch ist [CI #432](https://github.com/LevelX2/NETGRID/actions/runs/51875778536)
mit Build `1.0.13079` und Commit `24073d97e1a357f1148a6d01928abc4d3750f974`.
Den Commit explizit auswählen, da `main` bereits weitergelaufen ist.
Die [Bildauswahl](../../data/card-assets/delivery-selection.json) **dieses
Commits** legt Indexnamen, Größen, SHA-256 und die getrennten Releases
`assets-game-v1` und `assets-production-v1` in `LevelX2/NETGRID-Assets` fest.
Beide beziehen sich auf die Bildbasis `9e36c702f846df0cdb8b4364aad30bc89360915c`.

Die fünf Artefakte pro Lauf aus #432 und [#425](https://github.com/LevelX2/NETGRID/actions/runs/51683400452)
sind mit Prüfsummen außerhalb der Versionierung gesichert. Die
Entwicklungsmanifeste und das eigene Beta-Manifest von 1.0.13079 sind
signaturgeprüft. Vor einem erneuten Lauf die Paketidentität mit den
gesicherten Prüfsummen vergleichen.
Beim Bezug Lauf, Commit, Kanal, Version, Signatur und Paketdigests über
den vorgesehenen Vertrauenspfad prüfen. Einen Neubau oder anderen Commit
als eigenen Kandidaten ausweisen. Keine Ergebnisse verschiedener Builds
als gemeinsamen Installationsnachweis zählen.

| Bestand | Erwartete Bindungen | Gegenstand der Prüfung |
| --- | ---: | --- |
| Spiel | 2.930 | Je 976 WebP-Vollkarten für DE, EN und FR sowie zwei Systembilder |
| Produktion | 983 | 976 Basisillustrationen, zwei Renderquellen und fünf Ausschnittquellen |

Am Referenzcommit von #432 sind **3.913 Bindungen auf 3.908 verschiedene
Git-Pfade** verteilt. Beide Auswahlen summieren sich auf 4.329.035.562 Byte.
Einmal pro Git-Pfad gezählt sind es 4.326.219.066 Byte. Die DE- und
EN-Vollkarten von MW-C69 dienen auch als Renderquellen. Die EN-Vollkarten
von MW-C71, MW-C74 und MW-R73 sind zugleich Ausschnittquellen. Die zwei
weiteren historischen Ausschnittquellen für MW-C69 und MW-C72 stehen nur
im Produktionsindex. Bei Schritt 10 jeden Pfad einmal betrachten und
sämtliche Rollen prüfen. Keine pauschale Entfernung ganzer Verzeichnisse.

9a und 9b sind für diesen Kandidaten geprüft. Git-Objekte, Full-Checkout,
beide öffentlichen Paketauswahlen, Inhaltsdateien und private Rücksicherung
stimmen in Pfadzuordnung, Größe und SHA-256 überein. Das Neurendern mit der
echten Illustration von Karte 400 war bytegleich. Die aktuelle Rücksicherung
verwendete die synchronisierten OneDrive-Dateien. Der separate Cloud-Neuabruf
aus Schritt 1 deckt laut Inventarabgleich alle heutigen Bildbindungen ab.
Die neueren Archivkopien wurden nicht erneut aus der Cloud angefordert.

Die lokalen Messwerte, Pfadlisten und offenen Punkte stehen in
`docs/Berichte/NETGRID-Bildverwaltung-Schritt9-20261226/Abnahme-Schritt-9.md`.
Die Fehler- und Delta-Proben mit separaten Testkopien haben bestanden.
Für 9f liegen zwei getrennte Pfadlisten und eine gemeinsame Liste vor.
Die 4.195 weiteren Rasterdateien einschließlich der 71 ungeklärten
Nutzungen bleiben außerhalb der Auswahl. Vor Schritt 10 die Auswahlen
aus den aktuellen Dateien neu ermitteln und einschließlich ihrer Rollen
mit den gesicherten Indizes vergleichen. Offene Änderungen in den
Worktrees einbeziehen. Den tatsächlich einzusetzenden Softwarestand
mit seinen Korrekturen gesondert prüfen und freigeben.

Für Linux sind die [Neuinstallation](https://github.com/LevelX2/NETGRID/actions/runs/51917554108)
und der [Wechsel von 12954 auf 13079](https://github.com/LevelX2/NETGRID/actions/runs/51917468293)
mit separat aktualisierter Steuerung, fehlgeschlagenem Zielstart,
Rückkehr und anschließendem erfolgreichem Wechsel geprüft. Bei diesen
Paketen im Arbeitsverzeichnis des Releases relativ mit `node runtime.mjs`
und der jeweiligen Rolle starten. Ein absoluter Einstieg über den Link
`current` kann ohne Dienststart Exit 0 melden. Die
[Korrektur](https://github.com/LevelX2/NETGRID/actions/runs/51918324730) ist
separat geprüft. Der signierte Kandidat bleibt unverändert.
Das private DEB mit korrigierter Prüfung des Anzeigenamens bestand auf
[Debian 12 und Ubuntu 22.04](https://github.com/LevelX2/NETGRID/actions/runs/51916092468)
sowie [Debian 13 und Ubuntu 24.04](https://github.com/LevelX2/NETGRID/actions/runs/51916768980).
Alle sechs Gäste starteten ohne externe Netzverbindung erneut und lieferten
die erwarteten 2.930 Vollbilder mit acht Vorschauen.

In Windows Sandbox gelangen Neuinstallation und direktes MSI-Update mit
Testpartie sowie der Offline-Neustart. Eine absichtlich gescheiterte
Startprüfung nach dem Programmaustausch führte zum MSI-Rollback. Nach
Wiederherstellung des Datensnapshots liefen 12954, Anmeldung und Testpartie
mit den bisherigen Bildhashes. Der echte Launcher lud die geprüfte
Beta von GitHub. Bei deaktivierter Benutzerkontensteuerung scheiterte die
Übergabe vor der Installation an `updater_restart_user_context_invalid`.
Für die [gebundene Rückkehr](windows-updates.md#fehlschlag-und-rollback)
genügte eine weitere Windows Sandbox mit im Gast aktivierter
Benutzerkontensteuerung und internem Neustart. Vor dem Installieren
die normale Sitzung, mittlere Integritätsstufe, sicheren Desktop und
dieselbe Gastkennung prüfen. Den Launcher normal starten. Die
Windows-Bestätigungen übernimmt der Nutzer ausschließlich im Gast.

Der Übergang von 12954 auf die geprüfte Beta 13079 erreichte den
erfolgreichen MSI-Commit nach regulärer Übergabe und bestätigter Sicherung.
Die gezielte Störung von Port 32141 führte beim anschließenden Start zu
`installation_gate_verification_start_invalid_state_cleanup_ok`.
Der Updater des Ausgangsstands brach vor dem automatischen Downgrade ab.
Die Korrektur in `9d79967a3b` unterscheidet einen geordnet gescheiterten
Kandidatenstart von unsicheren Protokoll- oder Stoppfehlern. Sie ist
separat geprüft und in keinem der beiden ursprünglichen Pakete enthalten.
Für eine unterbrochene Transaktion den [regulären Reparatureinstieg](windows-release-output.md)
verwenden. Keine manuelle Freigabe der Installationssperre.
Im Gast stellte die vom Nutzer bestätigte Reparatur den gesicherten
Stand wieder her. Nach dem Healthcheck und Start als normaler Benutzer
stimmten erneut Build 12954, Konto, Spielzustand, die 2.930 Bildhashes
und acht Vorschauen.

In einer zweiten Launcher-Transaktion lief ausschließlich der Updater
des Ausgangsstands als privater Testbau `1.0.12954-ng9.1` aus
`9d79967a3b`. Das Zielsetup war bytegleich mit #432. Bei derselben
Startstörung installierte der Updater automatisch die gesicherte
Vorversion, stellte die Daten wieder her und meldete `rollback_verified`.
Er startete den ursprünglichen Launcher in der Benutzersitzung.
Programmdateien, registriertes Setup, Konfiguration, Testkonto, Spielstand,
2.930 Bildhashes, acht Vorschauen und beide Sicherungspaare wurden geprüft.
Die Korrektur muss im bereits installierten Updater wirksam sein.
Ein neues Zielsetup allein ändert den laufenden Updater nicht.

#### Arbeitsfolge und Abnahme

1. **9a – Git und Pakete vergleichen.** Zwei neue isolierte
   [Full-Worktrees](card-asset-workspaces.md#worktree-und-auswahl) mit
   identischer Basis und jeweils `-AssetSource Git` bzw. `-AssetSource Packages`
   einrichten. Im zweiten die Abwesenheit der verwalteten Git-Bilder prüfen.
   Spiel und Produktion getrennt aus leerem Speicher bereitstellen. Pfade,
   Zuordnungen, Größen und SHA-256 aller Bindungen mit Git abgleichen.
   Kartenanzeige und einen Produktionslauf mit echter Illustration in
   isolierten Ausgabeverzeichnissen prüfen. Beim erneuten Bezug keine
   Bildübertragung erwarten. Dauer, Netzvolumen und Platzbedarf für beide
   Läufe festhalten.
2. **9b – Unabhängig wiederherstellen.** Die [private Sicherung](#bildsicherung-im-privaten-onedrive)
   einschließlich der Archiv- und Indexkopien aus Schritt 7 mit der
   Kandidatenauswahl abgleichen. Bereits belegte identische Prüfungen
   übernehmen. Fehlende Nachweise aus leerem Ziel ohne GitHub und ohne
   vorhandenen Bildspeicher ergänzen. Quellen, Pakete und alle 3.913
   wiederhergestellten Dateien prüfen. Die lokale OneDrive-Kopie und
   einen tatsächlich erneuten Cloudabruf getrennt ausweisen. Keine
   Cachefreigabe oder Änderung der Sicherungen.
3. **9c – Windows.** Die [Installerprobe](windows-release-output.md) mit
   dem [Updateverfahren](windows-updates.md) in einer eigenen sauberen
   Windows Sandbox oder Test-VM durchführen. Für den Wechsel einen
   kompatiblen, geprüften Vorgänger samt Setup, MSI, Metadaten und
   Prüfsummen festlegen. `scripts/run-windows-installer-sandbox.ps1`
   unterstützt die Vorbereitung mit `-PrepareOnly`. Für `-IncludeRollback`
   die [Grenzen der direkten Aufrufe](windows-updates.md#fehlschlag-und-rollback)
   beachten und den Rückweg über den echten Launcher prüfen.
   Neuinstallation des Zielstands, Update mit Testprofil und Testpartie,
   Offline-Neustart, Vollbilder und Vorschauen sowie Rückkehr bei Fehlern prüfen.
4. **9d – Linux.** Auf diesem Windows-Rechner war WSL nicht eingerichtet.
   Für native Prüfungen einen isolierten Linux-Runner vorsehen. Einen
   zusätzlichen GitHub-Prüflauf nur im beauftragten Umfang ausführen.
   Gemäß [Linux-Runbook](linux-release-output.md#einmalige-einrichtung-auf-dem-vps)
   die aktuelle Update-Steuerung vor dem Wechsel bereitstellen. Den
   Wechsel von einer kompatiblen Installation mit Protokoll 2 auf 3
   einschließlich Bildvorbereitung und Datenverträglichkeit prüfen.
   Neuinstallation, HTTP-Bildabruf, Neustart ohne externes Netz und
   [Rückweg](#rückweg-bei-fehlgeschlagener-abnahme) mit zugehörigem
   Bildstand nachweisen. DEB gesondert bauen und prüfen. Die Paketverwaltung
   benötigt eine isolierte Umgebung mit systemd. Das CI-Tar allein deckt
   diese Prüfung nicht ab.
5. **9e – Fehler und Deltas.** An separaten Testkopien fehlendes Delta,
   beschädigte Datei, falsche Prüfsumme und abgebrochenen Download prüfen.
   Ein unvollständiges Ziel darf nicht aktiviert werden. Die bestehende
   Version muss mit ihren Bildern weiterlaufen. Einen Ausfall von GitHub
   nach vollständiger Vorbereitung simulieren. Bei unveränderten Bildern
   darf kein neues ZIP entstehen. Bei einem geänderten Motiv nur neue
   Inhalte einschließlich betroffener Sprachfassungen ins Delta aufnehmen.
   Keine Veröffentlichung für diese Probe.
6. **9f – Entscheidung vorbereiten.** Pro Plattform und Prüfung Kandidat,
   Voraussetzungen, Befehle, Messwerte, Ergebnis und offene Grenzen unter
   `docs/Berichte/` lokal festhalten. Die Liste der nachweislich
   ausgelagerten Pfade nach Spielbildern und Produktionsquellen trennen.
   Abhängigkeiten, Ausnahmen und ungeklärte Dateien einzeln kennzeichnen.
   Die Entscheidung über Schritt 10 mit den Belegen begründen.

Nur isolierte Testdaten und freie Testports verwenden. Die Hauptinstanz,
der VPS, öffentliche Releases, die Sicherungen und die Git-Bildbestände
bleiben unverändert. Erforderliche Korrekturen in einem eigenen Worktree
vornehmen und gegen den betroffenen Fehler prüfen. Das signierte Paket
aus #432 bleibt unverändert.

**Abnahme.** Die vollständige Releaseprobe ist Voraussetzung für das
Herauslösen. Ein Zeitablauf oder nur grüne synthetische Tests genügen nicht.

### 10. Umstellen und in den Regelbetrieb übergehen

1. Vor dem Wechsel neue Bildänderungen seit der Probe abgleichen. Den
   letzten geprüften Software- und Bildstand festhalten. Betroffene
   Freigaben für Entfernung, Übernahme und Veröffentlichung einholen.
2. Nur die nachweislich ausgelagerten Binärdateien aus der Versionierung
   nehmen. Die fachlichen Bindungen und der Paketindex bleiben in Git.
   Gesicherte Basisillustrationen mit vollständigem Wiederherstellungsnachweis
   wie die Spielbilder in die Freigabeliste aufnehmen. Nicht abgedeckte
   Quellen, nachgewiesene Ausnahmen, UI-Dateien und Testdaten behalten.
   Git-Regeln und die prüfenden Skripte
   zusammen anpassen. Frühere Commits und Tags bleiben unverändert.
3. Einen frischen Checkout ohne Restdateien mit kaltem und warmem
   Bildspeicher prüfen. Zahlen aus Schritt 1 erneut erheben. Bei Abweichung
   den Wechsel stoppen bzw. zum letzten geprüften Paar zurückkehren.
   Kein verdeckter Rückgriff auf im Arbeitsbaum verbliebene Dateien.
4. Bildvertrag, Arbeitsprofile, CI-, Transfer-, Studio- und Releaseanleitung
   auf den belegten Betrieb umstellen. Den laufenden Betrieb in der
   Zielarchitektur fortführen. Diesen Plan nach Abschluss gemäß
   [Dokumentationsregeln](../decisions/docs-retention-current-state-policy-2026-07-08.md)
   und mit der nötigen Freigabe aus der aktiven Planung nehmen.

**Abnahme.** Der frische Checkout liefert alle erwarteten Bildhashes. Ein
anschließender Probewechsel einer Karte erzeugt nur die geänderten Inhalte
im Delta und keine neu versionierte Vollkarte in Git. Die Ergebnisse für
Downloadvolumen, Arbeitsverzeichnis und Git-Historie getrennt ausweisen.

### Rückweg bei fehlgeschlagener Abnahme

Der Rückweg schützt die laufende Installation während der Umstellung.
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

## Arbeitsteilung mit Dot

Die Einheiten A bis E und die Veröffentlichung aus Schritt 7 sind lokal
abgeschlossen. Die Build-Anbindung aus Einheit F ist integriert. Die Releaseprobe aus Schritt 9
und die Entfernung aus Schritt 10 bleiben gesonderte Schritte. Vor jeder Übergabe
die aktuelle Liste und betroffene Seiten im Space **Netgrid** prüfen.
Bestehende Testarbeiten an Kartenbildern, Manifest und Auslieferung abgleichen.
Für jede Einheit den erreichbaren GitHub-Commit, die betroffenen Dateien,
die Abnahmekriterien der betreffenden Schritte und die Grenzen vollständig
auf der Auftragsseite angeben. Ein rein lokaler Plan oder privater Pfad
steht Dot nicht automatisch zur Verfügung.

| Einheit                                        | Rückgabe von Dot                                                                                  | Lokale Verantwortung                                                               |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| A · Bestandsprüfung und Checkout, Schritte 1–2 | Lesender Prüfer, Abweichungsliste, Nachweis der Git-Auswahl und Vorschlag für die Umzugsanleitung | Echte Inventur, Schutzliste, Sicherung und Wiederherstellung                       |
| B · Bindungen, Schritt 3                       | Gemeinsame Prüfung einschließlich fester Dateinamen, gezielte Positiv- und Negativfälle           | Echte Hashes bestätigen, vollständigen Abgleich und Windows-Gegenprobe durchführen |
| C · Paketbau, Schritt 4                        | Format, reproduzierbarer Paketbau, synthetische Basis und Deltas                                  | Erstes vollständiges lokales Paket und Größenvergleich                             |
| D · Synchronisierung, Schritt 5                | Basisillustrationen separat paketieren, beide Bestände synchronisieren und offline prüfen         | Echte Motivbindungen, Windows-Pfade, Parallelbetrieb und Unterbrechungen prüfen    |
| E · Verbraucher, Schritt 6                     | Auflösung für Web und Studio, Nachweise für getrennte Arbeitsstände                               | Echte Renderer, Worktrees, Firefox und Sonderfälle                                 |
| F · Build-Anbindung, Schritt 8                 | Gemeinsame Bindung und Delta-Bezug mit CI, danach Windows und Linux mit gezielten Prüfungen       | Echte Bildbestände, Windows-Gegenprobe und Plattformnachweise; Releasepilot separat |

Dot prüft zu Beginn, ob zugewiesener Commit, relevante Manifeste und
benötigte Dateien tatsächlich lesbar sind. Mit synthetischen Daten
unabhängige Teile weiterführen. Fehlende Originaldaten mit Pfad und
offenem Nachweis benennen. Keine privaten Bilder, Kontodaten oder Schlüssel
übergeben. Rückgabe je Etappe mit Basis-Commit, Patch, geänderten Pfaden,
ausgeführten Befehlen, Ergebnis und offenen Fällen auf der Auftragsseite.
Lokale Prüfung und Übernahme bleiben getrennt. Für abhängige Etappen die
erreichbare geprüfte Basis aktualisieren oder die Änderungen innerhalb
desselben Auftrags zusammenhalten. Kein automatischer Push, PR, Merge,
Zeitplan, Release, Löschen oder Deployment.
