# GitHub-Prüfläufe eingrenzen

Für einen fehlgeschlagenen Lauf zuerst Commit, Job und erste konkrete
Fehlermeldung feststellen. Der Pflichtcheck `Test suite` ist nur grün,
wenn alle Pakettestgruppen erfolgreich waren. Sein roter Status ist keine
zusätzliche Fehlerursache.

## CodeQL und Dependabot prüfen

Bei einer Warnung die gemeldete Commit-ID und den vollständigen Datenfluss
mit dem aktuellen Code abgleichen. Zeilennummern können sich seit dem
Scan verschoben haben. Den Status nach der Korrektur im neuen Scan für
denselben Branch und dieselbe Sprache prüfen.

Für `js/insufficient-password-hash` entscheidet der Wert am Aufruf.
Spielerkonten und Wartungszugang verwenden die scrypt-Ableitung in
`apps/server/src/password-kdf.ts`. In `maintenance-auth.ts` erzeugt
`MaintenanceAuthService.createSession` nach der Passwortprüfung zwei
unabhängige Zufallstokens mit jeweils 32 Bytes. Nur die Sitzungs- und
CSRF-Tokens gelangen an `hashSecret`. Bei einem entsprechenden Fund auch
die Cookie- und Headerwerte in `http-server.ts` bis zum Aufruf verfolgen
und die Trennung mit `maintenance-auth.test.ts` prüfen.

Die Anmeldung über eine bestehende Sitzung reicht
nur `session.sessionToken` an `authenticateSession` weiter.
`AccountSessionService.hashSecret` bildet den HMAC für Sitzung oder
CSRF. Bei Änderungen an diesen Pfaden die Trennung anhand von
`account-password.test.ts`, `account-local-access.test.ts` und
`account-session.test.ts` erneut prüfen.

`scripts/benchmark-ai-checkpoints.mts` vergleicht Eingaben und Ergebnisse
des KI-Benchmarks per SHA-256. Der im Datenfluss genannte
`bypassCodeFixture` gehört zur Spielkarte Bypass Code. Prüfen, ob der
Benchmark weiterhin ausschließlich Spiel- und Diagnosedaten verarbeitet.

Bei Meldungen zur Zufallsverteilung zuerst den Verwendungszweck prüfen.
Die gemeldeten Ziehungen in `access.js` und `BetaGate.tsx` bestimmen nur
das Hintergrundbild der Anmeldung und des Warteraums.
Die Bildauswahl teilt die 32-Bit-Werte in gleich große Bereiche und
zieht bei einem Restwert erneut. Die Grenzfälle prüfen
`access.browser.test.mjs` und die Warteraumtests in `beta-gate.spec.ts`.

Bei `normalizedToken` in `corp-upgrade-placement.ts` fasst der erste
Schritt jede Folge von Trennzeichen zu einem Unterstrich zusammen.
Deshalb genügt es, an jedem Rand einen Unterstrich zu entfernen.
Für die Zuordnung öffentlicher Kartenreferenzen zu Spielseiten prüft
`public-card-bindings.test.ts` beide Ebenen der Zuordnung auf fehlende
Prototypen und das unveränderte JSON-Format.

Bei Dependabot zusätzlich transitive Versionen in `pnpm-lock.yaml`
nachverfolgen. Insbesondere kann `tsx` eine eigene Version von
`esbuild` einbinden. Nach einem Update die aufgelösten Versionen gegen
das Advisory prüfen und die Installation mit `--frozen-lockfile` bestätigen.

## CodeQL-Umfang

`.github/workflows/codeql.yml` ersetzt das Default Setup von GitHub. Beide
gleichzeitig funktionieren nicht: Solange das Default Setup aktiv ist, weist
GitHub die Ergebnisse des Workflows zurück.

Der Scan läuft bei Pull Requests und einmal pro Nacht auf `main`, nicht bei
jedem Push. NETGRID CI enthält ihn nicht. Vor einem Release den Workflow
`CodeQL` bei Bedarf von Hand auf `main` starten.

Der Checkout lässt Bilder, `data/`, `docs/` und die KI-Fixtures weg.
`.github/codeql/codeql-config.yml` nimmt außerdem Testcode von der Analyse
aus. Neue Ausschlüsse nur für Code ergänzen, der weder ausgeliefert noch auf
dem Server ausgeführt wird. Testhilfen deshalb als `*.test-support.ts` oder
`*.test-helper.ts` benennen, damit sie automatisch erfasst sind.

## Aufteilung der GitHub-Pakettests

Die Paketmatrix verteilt die KI auf sechs Shards, die Engine auf drei
und Web und Server auf jeweils zwei. Root mit Testfindung und der übrige
Workspace laufen getrennt. Alle 15 Jobs müssen für `Test suite` bestehen.
Der vollständige Nachtlauf nutzt dieselbe Aufteilung.

`AI timing plan` legt für die Matrix einen gemeinsamen Messstand fest.
Nach einer grünen Paketmatrix auf `main` prüft `Test suite` die sechs
Messberichte und speichert das neue Profil im Actions-Cache. Die Zeile
`AI timings` nennt die bisherige und die neue Run-ID. Im nächsten Lauf
müssen die sechs Zeilen `AI runtime partition` dieselbe neue ID nennen,
sofern inzwischen kein weiterer Messstand hinzugekommen ist. Bei leerem
Cache beginnt die [Gewichtung](../architecture/test-tiers-and-package-boundaries-2026-07-10.md#laufzeitgewichtete-ci-shards)
mit den eingecheckten Zeiten. Bei einem während des Laufs verlorenen
Messstand die gesamte CI neu starten. Ein Teilwiederholungslauf benötigt
auch die sieben Tage aufbewahrten Messberichte der erfolgreichen Jobs.

Der Regressionsvergleich akzeptiert als Vorgänger auch eine vollständige
Matrix mit fünf KI-Shards. Ein fehlender Shard macht den Vergleich mit
dem betreffenden Lauf unmöglich.
Für die lokale Diagnose eines CI-Shards dessen Bruch übernehmen, etwa
`corepack pnpm test:ai:shards --shard=4/6`. Der lokale Gesamtaufruf ohne
Argument behält drei parallele Shards.

Jeder Server-Job nutzt einen Vitest-Worker. Damit konkurrieren die
Server-Testdateien weder miteinander noch mit Web- oder Engine-Tests auf
demselben Runner. Die Zeitlimits für einzelne Tests und für Matrix-Jobs
bleiben unverändert. Bei einem neuen Timeout zuerst zwischen dem einzelnen
Vitest-Test und dem gesamten GitHub-Job unterscheiden. Bleibt ein Test auch
isoliert langsam, seinen Aufbau und seine Laufzeit messen, bevor Zeitlimits
geändert werden. Anweisungen zur gezielten Ausführung stehen weiter unten.

Der Web-Checkout lässt wie das lokale Web-Profil
`data/scenarios/ai-decision-checkpoints/` weg. Die KI-Jobs behalten die
Checkpoints. Beide Web-Shards beziehen die vollständige Spielbildauswahl
über die gemeinsame Aktion `.github/actions/game-assets`. Auch bei einem
Cachetreffer prüft `sync-card-assets.mjs` die Bytes aller gebundenen
Bilder. Bis zu vier Kartenbilder werden parallel dekodiert. Identitäten
und Produktionsbilder werden einzeln geprüft. Die Reihenfolge der Fehler
und Archivanforderungen folgt weiterhin dem Manifest.

## Bildprüfungen

`Game image checks` und `Production image checks` laufen unabhängig.
Beide Checkouts lassen die KI-Checkpoints weg. Der erste Job prüft
Bildmanifeste, Auslieferung, Spielbilder und Aktivierung. Die Aktivierung
liest und hasht jede Edition. Für bis zu vier verschiedene Inhalte zugleich
prüft sie die vollständige Dekodierung. Identitäten behalten ihre eigene
Prüfung. Bei mehreren Dekodierfehlern führt die Manifestreihenfolge.
Der zweite Job prüft die Produktionsbindungen und die Quellen. Für die
[Prüfung der Produktionspakete](card-asset-delivery.md#ci-plattformgrenzen-und-nachweis)
gelten weiter die PR-Pfadauswahl und `verify_production`. Erst nach
dieser Auswahl wird der Cache der Produktionsarchive angefordert.
`cachedArchives` zählt die vom Server als unverändert bestätigten ZIPs
auf. `downloadedImageBytes` misst den Bezug vom Release, `archiveBytes`
die tatsächlich geprüften Archivbytes. Für den Zeitvergleich den
Cachetransfer und beim ersten Lauf auch das Speichern berücksichtigen.

Beim Updatebau verwendet Linux ausschließlich die unter dem gebundenen
Namen gefundene Indexdatei mit `--index`. Das Werkzeug prüft Pfad, Name,
Größe, SHA-256, Bildbasis und aktuelle Bindungen. Ein defekter Eintrag
oder ein fehlender Index bei einem exakten Cachetreffer stoppt den Bau.
Bei einem Cache ohne passenden Eintrag lädt Linux den öffentlichen Index.
Der HTTP-Smoke prüft weiter das entpackte Paket mit den Spielbildern.

Für die REST-Metadaten von `LevelX2/NETGRID-Assets` übergibt die CI
`github.token` ausschließlich an die Bildvorbereitung. Der CI-Einstieg
`scripts/ci-asset-metadata.mjs` authentifiziert die GET-Abfragen zu
Repository, Release, Tag und Dateiliste. Er folgt keinen API-Weiterleitungen.
Die Prüfungen auf öffentliche Sichtbarkeit, unveränderlichen Release und
feste Bindungen bleiben Pflicht. Index, Archive und alle Downloadweiterleitungen
werden anonym abgerufen. Auch die [Veröffentlichungsprüfung](card-asset-publication.md#4-unabhängiger-anonymer-abruf-nach-veröffentlichung)
und die installierte Linux-Laufzeit bleiben vollständig anonym.

Bei fehlendem Index im Spielbildjob prüft die Auslieferung die Quelle.
Bei vorhandenem Index läuft vor der Signatur nach der Aktivierung ein
separater Online-Schritt. Den vom Server gemeldeten Grenzwert zeigt
`NETGRID_ASSET_METADATA x-ratelimit-limit` bei erfolgreicher Repositoryabfrage.
`actions_http` kennzeichnet abgelehnte CI-Metadatenanfragen,
`anonymous_http` solche ohne Anmeldung. Ablehnungen sperren die Signatur.
Es gibt keinen zweiten Versuch mit anderen Berechtigungen.

## Browser-Testaufbau

`corepack pnpm e2e` startet über `scripts/run-e2e.mjs` eigene Server- und
Webprozesse auf freien Ports. Der Webprozess erhält die gewählte Serveradresse
über `NETGRID_SERVER_BASE_URL`. Das Root-Layout projiziert diese Adresse in
`data-netgrid-server-origin`; die Browserclients lesen sie dort bei Verwendung.
`NEXT_PUBLIC_NETGRID_SERVER_URL` ist kein Eingang dieses Laufzeitvertrags.
Der Starter setzt es für die Maintenance-Oberfläche auf denselben Testserver.

Server, Account-Bootstrap, Webprozess und Browserprüfung erhalten dieselbe
explizite Testumgebung. Match- und Account-SQLite, lokale Deckbibliothek,
Backups, Verbindungslog und Maintenance-Authentifizierung liegen unter dem
eigenen `tmp/e2e-runtime-*`-Verzeichnis; geerbte Betreiberpfade werden überschrieben.
Die normalen Ports `3100` und `8787` bleiben frei vom Testaufbau. Nach dem
Lauf beendet der Starter nur seine eigenen Prozesse und entfernt deren
Runtime- und Next-Verzeichnisse.

Die Browserhelfer beziehen ihre beiden Deck-Snapshot-IDs aus
`packages/runtime-data/src/product-default-decks.ts`. Die aktuelle
Katalogversion wird damit von derselben Quelle wie die Produktvorbelegung
bestimmt; ein entfernter Versionssuffix bleibt nicht als Testvoraussetzung stehen.

Fehlende Deckoptionen und ein fehlendes Accountformular können dieselbe
Ursache haben: Der Browser erreicht den Testserver nicht. In diesem Fall die
projizierte Adresse gegen den tatsächlich gestarteten Serverport prüfen,
bevor Wartezeiten oder UI-Selektoren geändert werden.

## Paketweise Tests

`pnpm --filter` startet Tests aus dem jeweiligen Paketverzeichnis.
Pfadtests müssen ihre erwartete Projektwurzel unabhängig vom aktuellen
Arbeitsverzeichnis bestimmen, beispielsweise relativ zur Testdatei.

Gezielte Prüfungen für Pfadauflösung und KI-Modulgrenze:

```sh
corepack pnpm --filter @netgrid/server exec vitest run src/runtime-paths.test.ts --maxWorkers=1
corepack pnpm --filter @netgrid/ai exec vitest run src/decision/module-boundaries.test.ts src/access/runner-access-trash-impact.test.ts --maxWorkers=1 --testTimeout=30000
```

Eine erfolgreiche Teilprüfung belegt ausschließlich ihren Umfang. Andere
Verhaltens- oder Simulationsfehler bleiben bis zu ihrer eigenen fachlichen
Prüfung offen; Testerwartungen und Zeitlimits werden nicht allein für einen
grünen Gesamtstatus geändert.

## Vollständige KI-Spiele und lokale Zeitbudgets

Der Corporate-Downsizing-Test mit Seed `ai-behavior-baseline-v1-03`
simuliert bis zu 500 Aktionen und prüft anschließend das Replay. Der
untersuchte Lauf endete nach 462 Aktionen regulär mit einem Corp-Sieg;
Fehlerlisten und Replay waren sauber. Seine gemessenen 41–45 Sekunden
überschritten das bisherige lokale Limit von 30 Sekunden. Dieser einzelne
Integrationstest erhält deshalb 120 Sekunden Spielraum für CI-Last.
Aktionslimit, terminales Ergebnis, Plan-first-Score und fehlerfreies Replay
bleiben Prüfbedingungen; das globale Testlimit bleibt unverändert.

Beim Checkpoint `cp-5285-140-harmful-non-etr-break` reicht die Vorhersage
allein nicht als Nachweis: Der Regressionstest führt den Run bis zum Zugriff
aus. Er prüft zehn tatsächlich bezahlte Credits einschließlich zweckgebundener
Pools, 14 verbleibende freie Credits, die unveränderte Hand und die Bindung
der freiwilligen Aktionen an Run-Owner, Step und aktuelle Route.
