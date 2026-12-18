# GitHub-Prüfläufe eingrenzen

Für einen fehlgeschlagenen Lauf zuerst Commit, Job und erste konkrete
Fehlermeldung feststellen. Der Pflichtcheck `Test suite` ist nur grün,
wenn alle Pakettestgruppen erfolgreich waren. Sein roter Status ist keine
zusätzliche Fehlerursache.

## Aufteilung der GitHub-Pakettests

Die fünf KI-Shards, Server, Web und der restliche Workspace laufen in
getrennten Matrix-Jobs. Ein neunter Job führt die Testfindung und die
Root-Suite unabhängig von den Paketen aus. Alle neun Jobs müssen für
`Test suite` bestehen. Auch Nightly verteilt die KI auf fünf Runner.
Für die lokale Diagnose eines CI-Shards dessen Bruch übernehmen, etwa
`corepack pnpm test:ai:shards --shard=4/5`. Der lokale Gesamtaufruf ohne
Argument behält drei parallele Shards.

Der Server-Job nutzt einen Vitest-Worker. Damit konkurrieren die
Server-Testdateien weder miteinander noch mit Web- oder Engine-Tests auf
demselben Runner. Die Zeitlimits für einzelne Tests und für Matrix-Jobs
bleiben unverändert. Bei einem neuen Timeout zuerst zwischen dem einzelnen
Vitest-Test und dem gesamten GitHub-Job unterscheiden. Bleibt ein Test auch
isoliert langsam, seinen Aufbau und seine Laufzeit messen, bevor Zeitlimits
geändert werden. Anweisungen zur gezielten Ausführung stehen weiter unten.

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
