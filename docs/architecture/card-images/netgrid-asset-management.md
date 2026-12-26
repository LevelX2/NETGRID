# Künftige Verwaltung der NETGRID-Spielbilder

Stand 26.12.2026 · Paketbau für Windows und Linux geprüft · Installationspilot offen

Die [heutige Bildproduktion](../card-asset-retention-2026-07-10.md) bleibt
bis zur Abnahme im [Umstellungsplan](../../runbooks/netgrid-asset-migration.md)
maßgeblich. Die private Bildsicherung ist eingerichtet. Der lokale
[Paketgenerator für Spielbilder](../../runbooks/card-asset-packages.md)
ist in `main` integriert. Die [lokale Synchronisierung](../../runbooks/card-asset-sync-local.md)
und die Offline-Prüfung beider Bestände sind separat abgenommen.
Die lokale, ausdrücklich selektierte Einbindung der Entwicklungsverbraucher
beschreibt das [Worktree-Runbook](../../runbooks/card-asset-workspaces.md).
Die native Windows-Abnahme der Verbraucher ist am 25.12.2026 erfolgt
und mit `9e36c702f8` lokal in `main` integriert. Dazu gehören zwei reale
Next-Anwendungen in Firefox und automatische lokale Illustrationsentwürfe.
Schritt 7 ist mit `c32a7470e8` integriert. Beide Bildbestände sind als
unveränderliche Releases im öffentlichen Repository
[LevelX2/NETGRID-Assets](https://github.com/LevelX2/NETGRID-Assets)
veröffentlicht. Der getrennte anonyme Abruf mit leeren Speichern und die
anschließende Offline-Prüfung aller 3.913 Bindungen sind bestanden.
Die Anbindung von CI, Windows und Linux ist in `main` integriert.
Windows liefert die Spielbilder im Installer mit. Unter Linux wird die
zum Paket gehörende Bildauswahl vor der Aktivierung separat vorbereitet.
Der [Umstellungsplan](../../runbooks/netgrid-asset-migration.md#8-auslieferungswege-umstellen)
trennt den geprüften Paketbau von der noch offenen Installationsprobe.
Bis zum Abschluss der Umstellung bleiben beide Bildbestände zusätzlich
in Git. Neue Worktrees verwenden standardmäßig `-AssetSource Git`.

Der [Schritt-8a-Vertrag](../../runbooks/card-asset-delivery.md) bindet
die Softwaretextstände unabhängig an je einen festen Spiel-/Produktionsindex.
Ältere unveränderliche Quellen bleiben für neue Deltas erhalten; der
Normalbezug liest nur Archive fehlender aktueller Inhalts-Hashes. Die
lokale Abnahme und Plattformumschaltung bleiben getrennt.

Der [Veröffentlichungsnachweis](../../runbooks/card-asset-publication.md#veröffentlichter-und-anonym-geprüfter-bestand)
bindet beide Bestände an feste Repo-/Release-Tags, unabhängig bestätigte
Index-SHA und geprüfte Archivbytes. Die privaten OneDrive-Sicherungen
bleiben vom öffentlichen Abruf getrennt.

## Entscheidung und Umfang

Für den Spielbetrieb zählt nur der aktuell freigegebene Bildstand.
Der lokale Paketbau trennt fertige WebP-Vollkarten und die beiden
Systemidentitäten von den Basisillustrationen. Die Produktionspakete
enthalten die Originalbytes der aktuell benötigten Motive und ihre
belegten Bildabhängigkeiten. Nur die Bildproduktion braucht sie. Im Hauptrepository
bleiben der Katalog, die CardSpecs, Übersetzungen, Renderer, Bildbindungen,
Prüfsummen und zunächst die Produktionsquellen. Kleine UI-Bilder,
Boosterhüllen und Testdaten folgen weiter ihren eigenen Verträgen.
Private Scans, persönliche [IMG07-Pakete](personal-card-image-import.md),
Maintenance-Importe und Kontodaten gehören in keinen dieser Exporte.

Der gemeinsame Git-Bestand erleichterte anfangs den vollständigen Checkout.
Bei mehreren Sprachen und Neusatz ganzer Sets erzeugen bereits wenige
inhaltliche Änderungen viele weitere Binärversionen. Sparse Checkout spart
Dateien im Arbeitsverzeichnis. Partial Clone spart den vorgezogenen Bezug
älterer Dateiinhalte. Beide lassen das Wachstum der Git-Historie durch neue
Bildversionen bestehen. Deshalb trennen wir die fertigen Bilder ab und
erhalten die [Buildnummer aus der Commit-Anzahl](../../decisions/product-version-and-build-identification-2026-07-17.md).
Eine Umschreibung der Historie ist nicht vorgesehen.

**Warum Deltas?** Bei den vier französischen Korrekturen in `ce2385c50d`
umfassten die neuen Vollkarten rund 2,15 MB, die gesamte französische
Originalset-Ausgabe rund 190 MB. Die Verteilung nach neu hinzugekommenen
Bildinhalten vermeidet die erneute Übertragung aller unveränderten Karten.
Set und Sprache bleiben Auswahlmerkmale im Manifest. Sie bestimmen keine
festen Archivgrenzen.

## Was ein Softwarestand festlegt

1. **Fachliche Zuordnung.** Die bestehenden Bildmanifeste bleiben führend
   für Druckkennung, Sprache bzw. sprachneutrale Identität, Bildfamilie und
   logischen Dateipfad. Jede Bindung erhält den vollständigen SHA-256 des
   erwarteten WebP und seine Bytezahl. Auch gleichbleibende Dateinamen können
   eine neue Fassung bezeichnen. Ein Hashpräfix im Namen reicht nicht aus.
2. **Bezug.** Ein versionierter Paketindex in Git ordnet jedem benötigten
   Inhalt genau eine Bezugsquelle für diesen Stand zu. Er enthält
   Schemaversion, Basisstand und je benötigtem Archiv Repository, festen
   Release-Tag, Dateinamen, Bytezahl, SHA-256 und die Zuordnung der enthaltenen
   Bildhashes. Kein Bezug über `latest`. Der Index entsteht aus den
   fachlichen Bindungen und den geprüften Paketlisten. Er führt keine
   zweite manuell gepflegte Kartenliste.
3. **Vollständigkeit.** Ein frischer Checkout des aktuellen Stands muss allein aus seinem
   Git-Stand und den darin benannten Paketen alle benötigten Bilder beziehen
   können. Ein Eintrag, der entfällt, verschwindet aus der aktuellen Auswahl.
   Alte Basisarchive dürfen frühere Fassungen enthalten. Nur aktuell gebundene
   Inhalte gelangen in die Ausgabe. Fremde, nicht im jeweiligen Paket
   deklarierte Dateien sind ein Fehler.

Ein **Basispaket** enthält einmal alle aktuell benötigten Bildinhalte.
Besteht es aus mehreren Archiven, gehören diese zusammen. Ein **Delta**
enthält vollständige WebP-Dateien für die im aktuellen Paketbestand noch
fehlenden Hashes. Beim Zusammenstellen zählt die Verfügbarkeit des Inhalts
im gebundenen Bestand, nicht nur der Unterschied zum vorigen Commit.
Für die Wiederherstellung ist keine Folge von Dateipatches abzuspielen.
Unveränderte Inhalte dürfen mehrere Bindungen bedienen.

## Erstellen, verteilen und aktualisieren

| Befehl                         | Verantwortung                                                                                                                                                                                                         |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `corepack pnpm assets:package` | Aus aktiven Bindungen und geprüften lokalen Bildern eine Basis oder ein Delta samt Paketliste und Indexentwurf bauen. Mit `--kind game` für Spielbilder und `--kind production` für Basisillustrationen. Kein Upload. |
| `corepack pnpm assets:sync`    | Die benötigten Archive des gewählten Bestands lokal beziehen und die vollständige geprüfte Auswahl im eigenen Ziel bereitstellen.                                                                                     |
| `corepack pnpm assets:verify`  | Gemeinsamen Speicher und Ziel ohne Archivzugriff anhand von Bindungen, Größen, Prüfsummen und Bildformaten kontrollieren.                                                                                             |

### Wann ein Bildpaket sinnvoll ist

Während der Entwicklung eines Sets entstehen viele Fassungen derselben
Karte. Nach der Freigabe erwarten wir nur noch gelegentliche Änderungen.
Maßgeblich für die Paketbildung ist der nächste gemeinsam benötigte
Bildstand. Die Zahl der Renderläufe spielt dabei keine Rolle.

| Anlass                                        | Vorgehen                                                                                                                                                                               |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Neues Set in Arbeit                           | Motive und Layouts im Arbeitsbereich erproben, benötigte Quellen sichern. Für lokale Tests genügt der Entwurf.                                                                         |
| Erste gemeinsame Testfassung oder Setfreigabe | Nur die ausgewählten Fassungen aller benötigten Sprachen bündeln. Ein neues Set kann als Delta zum bisherigen Bestand hinzukommen. Unveränderte Sets behalten ihre bisherigen Inhalte. |
| Stabiles Set                                  | Solange die Bildinhalte gleich bleiben, genügt der bestehende Paketindex. Es gibt keinen turnusmäßigen Neubau.                                                                         |
| Einzelne Korrektur                            | Bei einer Textkorrektur die betroffenen Sprachen neu setzen. Bei einem neuen Motiv alle Fassungen prüfen, die es verwenden. Nur neue Bildinhalte ins nächste Delta aufnehmen.          |
| Neuer Rahmen oder gemeinsames Layout          | Alle betroffenen Karten und Sprachen neu setzen. Die neuen Bildinhalte als Delta bündeln, auch wenn der Neusatz alle Karten betrifft.                                                  |

Ein Rahmenwechsel kann einen vollständigen Neusatz erfordern. Die Illustrationen
selbst bleiben dabei verwendbar, soweit sie zum neuen Ausschnitt passen.
Für ältere Spielversionen halten wir keine eigenen Bildstände vor.

### Ablauf bei neuen Karten, Korrekturen und neuen Sets

1. Bildfamilie, CardSpecs und Quellen wie bisher pflegen. Ausschließlich
   in einem eigenen Arbeitsbereich rendern. Die Vorschau und lokale Tests
   verwenden diesen ausdrücklich gewählten Entwurf. Keine Veröffentlichung
   pro Commit und keine Schreibzugriffe auf den gemeinsamen Bestand.
2. Vor der Weitergabe eines gemeinsamen Bildstands die freizugebenden
   Änderungen bündeln. Alle benötigten Fassungen und die Herkunft etwaiger
   Sonderquellen prüfen. Die Paketliste aus den aktiven Bindungen erzeugen,
   niemals durch pauschales Verpacken von `data/local-assets/`.
3. Den Entwurf in einem leeren lokalen Speicher einspielen und jede
   Rückbindung prüfen. Bei unveränderten Inhalten vorhandene Pakete
   weiterverwenden. Eine reine Änderung der Zuordnung braucht kein neues ZIP.
4. Nach ausdrücklicher Freigabe die geprüften Archive als Entwurf im
   vorgesehenen Repository `LevelX2/NETGRID-Assets` bereitstellen. Nach
   abschließender Kontrolle veröffentlichen und die abrufbaren Dateien
   erneut gegen den Indexentwurf prüfen. Erst dann darf ein gemeinsamer
   Softwarestand vom neuen Index abhängen. Den Paketindex gemeinsam mit den
   zugehörigen Bildbindungen übernehmen. Bei parallelen Änderungen vor der
   Übernahme gegen den aktuellen Zielstand neu abgleichen.
5. Für einen Software-Release den exakt gebundenen Stand synchronisieren,
   offline verifizieren und in Windows bzw. Linux bereitstellen. Im Spiel
   erfolgt kein Abruf bei GitHub. Eine Korrektur eines veröffentlichten
   Pakets erhält einen neuen Tag und einen neuen Index.

### Größe und Aufbewahrung

[GitHub Releases](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases#storage-and-bandwidth-quotas)
erlaubt je Release bis zu 1.000 Dateien mit jeweils **weniger als 2 GiB**.
Bei Bedarf die Basis an Dateigrenzen auf mehrere selbstständig lesbare
Archive verteilen und die tatsächlichen ZIP-Größen prüfen. Die Lösung
plant mit dem bestehenden GitHub-Zugang und ohne zusätzliches Speicherabo.
Verfügbarkeit und dauerhaft unveränderte Konditionen sind nicht garantiert.

Je Bestand entsteht zu Beginn eine Basis. Danach bündeln wir neue Inhalte
in Deltas. Erst wenn sich viele Deltas angesammelt haben, prüfen wir, ob
wir sie zu einer neuen Vollbasis zusammenfassen. Die bisher vorgeschlagenen
20 Deltas sind ein Orientierungswert ohne Automatik. Ein in mehrere ZIPs
geteiltes Delta zählt einmal. Weder Zeitablauf noch Downloadgröße, Setfreigabe
oder Rahmenwechsel lösen für sich einen Neubau der Basis aus.

Die neue Basis enthält nur die aktuell benötigten Inhalte. Vor dem Wechsel
den aktuellen Stand aus der neuen Basis allein in einem leeren Speicher
prüfen. Ein älteres Paket bleibt erforderlich, solange es auch nur ein
aktuell gebundenes Bild liefert. Ersetzte Bilder können deshalb bis zur
Zusammenfassung im selben ZIP verbleiben. Es gibt keine Pflicht, zusätzlich
eine Vorgängerversion spielbar zu halten. Benötigte Produktionsquellen wie
die Quellkarte für MW-C69 und laufende Arbeiten bleiben geschützt.

[Immutable Releases](https://docs.github.com/en/code-security/concepts/supply-chain-security/immutable-releases)
schützen einzelne Dateien veröffentlichter Releases vor Änderungen und
Löschung. Ein ganzes Release kann dennoch verloren gehen. Vor einer
gesondert freigegebenen Bereinigung alle Abhängigkeiten des gesamten
Releases prüfen. Die [Bildsicherung im privaten OneDrive](../../runbooks/netgrid-asset-migration.md#bildsicherung-im-privaten-onedrive)
bewahrt Quellen, Bildstände und Prüfnachweise in getrennten Versionsordnern.
Sobald die Auslieferung auf Pakete umgestellt ist, gehören auch der Index
und die zugehörigen Archive dazu. Die Sicherung bleibt vom laufenden
Bildbezug und den GitHub Releases unabhängig.

## Gemeinsamer Speicher und Betrieb

Vorgesehen ist unter Windows ein konfigurierbares Verzeichnis außerhalb
aller Worktrees, beispielsweise `C:\Projekte\NETGRID-Assets`. Die Inhalte
liegen unveränderlich unter ihrem vollständigen Hash. Jeder Worktree und
jeder Build wählt seinen Stand über den eigenen Index. Es gibt keinen
globalen Umschalter für alle Worktrees. Die Lesepfade unterstützen auch
isolierte Speicher für CI und lokale Tests.

Neue Inhalte in einem getrennten Verzeichnis desselben Dateisystems prüfen.
Paketgröße, Prüfsummen, zugelassene Einträge, Pfade, Größenlimits,
Dekodierbarkeit und erwartete Maße vor Freigabe kontrollieren. Bei paralleler
Bereitstellung denselben Inhalt nur nach erfolgreicher Prüfung teilen.
Den vollständigen Stand je Verbraucher atomar aktivieren. Bei Ausfall
bleibt der vorige Stand unbeschädigt. Der angeforderte neue Stand scheitert
mit einer Diagnose von Paket und Bindung. Kein stiller Wechsel zu alten
Dateien, einer anderen Sprache oder privaten Bildern.

- **Worktrees und Studio.** Standard und AI benötigen für reine Logikarbeit
  keinen Bilddownload. Web und Full verwenden die für ihre Aufgaben nötigen
  Bilder. Produktionsquellen und lokale Entwürfe bleiben getrennt. Pfade
  explizit auflösen, damit lokale Änderungen keinen zweiten Worktree verändern.
- **Windows.** Das [MSI](../windows/windows-release-boundary.md#netgrid-kartenbilder-unter-windows)
  enthält weiterhin die vollständige geprüfte Auswahl. Installation und
  Spielbetrieb müssen mit den lokalen Installationsdateien offline funktionieren.
- **Linux.** Der [Spielserver](../../runbooks/linux-release-output.md) behält
  seinen lokalen, schreibgeschützten Bildbestand. Programm und zugehöriger
  Bildstand werden zusammen geprüft und bei Rücknahme zusammen gewechselt.
  Der laufende Dienst benötigt keine GitHub-Anmeldung.
- **Spielgrenzen.** Nur die Bildauflösung ändert sich. Verdeckte Karten
  bleiben ohne Bildabruf. Regeln, KI, sichtbare Informationen, Replay und
  StateHash bleiben unabhängig vom Speicherort der Bilder.
