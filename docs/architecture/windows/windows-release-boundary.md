# Windows-Releasegrenze

Stand: 2026-12-25

## Zweck

Dieser Vertrag trennt den installierbaren NETGRID-Produktkern von
Entwicklung, Tests und lokalen Daten. Ein späterer Windows-Installer darf nur
den geprüften Output von `build:windows-release-output` konsumieren. Er darf
weder das Repository noch beliebige Unterverzeichnisse daraus paketieren.

Die Vorarbeit implementiert bewusst keinen Installer. Das beschlossene
Installer-, Launcher- und Updatezielbild steht in
`windows-installer-product-contract.md`; der sequenzielle spätere
Umsetzungsweg in `windows-installer-package-process.md`. GitHub Releases ist
der einzige Veröffentlichungs- und Updatekanal.

## Produkt- und Datengrenze

`scripts/release-product-boundary.json` ist die maschinenlesbare positive
Klassifikation:

| Klasse             | Bedeutung im Release                                                         |
| ------------------ | ---------------------------------------------------------------------------- |
| `product_runtime`  | statische, unmittelbar benötigte Produktdaten                                |
| `product_optional` | eigene redistribuierbare Anzeigeassets nach ausdrücklichem Produktentscheid  |
| `development_gate` | Tests, Benchmarks, Freigabe- und Analyseevidence; nie ausliefern             |
| `local_runtime`    | veränderliche Datenbanken, Logs und lokale Analyseevidence; nie ausliefern   |
| `private_asset`    | private Quellen, Scans und persönliche Kartenbildpakete; nie im Hauptrelease |

Normale Produktquellen beziehen statische Daten über die kleinen Subpath-
Exports von `@netgrid/runtime-data`. Evaluation, Selfplay und Reports dürfen
ihre Entwicklungsdaten weiterhin direkt verwenden. Das ist eine
Abhängigkeitsgrenze, kein zweites fachliches Datenmodell.

Insbesondere nicht Bestandteil des Hauptreleases sind:

- SQLite-Dateien, gespeicherte Matches, Nutzerkonten, Replays und lokale
  Deckbibliotheken aus Entwicklungs- oder Playtest-Instanzen;
- interne Testkarten, Demo-Deck-Snapshots, Testspiele und Tutorial-Fixtures;
- Selfplay-Registries, Benchmarks, Soaks, Mining-, League- und HTML-Reports;
- Coverage, Playwright-Ergebnisse, Buildcaches, Workspacequellen und Git;
- Secrets, `.env`-Dateien, Verbindungslogs, Backups und Maintenance-Tokens;
- private Scans, persönliche Kartenbilder und erzeugte IMG07-Pakete.

Standarddeck-Katalog, Deck-Guides, freigegebene Karten- und KI-Metadaten sowie
die normalen Spieler-Lokalisierungen sind dagegen Produktbestandteile.

## NETGRID-Kartenbilder unter Windows

Für Windows sind die eigenen Vollkarten und die Systemidentitäten aus der
Klasse `product_optional` verbindlicher Produktbestandteil. Der Paketbau
ermittelt die erwarteten Dateien aus dem Laufzeitkatalog ohne `testset`
und den aktiven Bildbindungen. Jede reguläre Karte braucht DE, EN und FR.
Die beiden Systemidentitäten haben je ein sprachunabhängiges Bild. Die
deutschen Korp-Karten mit separatem Display-Skin gehören zur deutschen
Abdeckung. Persönliche Bilder, Quelldateien und ungenutzte Renderstände
bleiben ausgeschlossen.

Der Build bezieht diese Dateien aus der vollständig geprüften
Paket-Verbraucherauswahl. Der versionierte Bezug bindet den festen
Spielindex mit Bytezahl, SHA-256 und eigenständiger Bildbasis; die aktuellen
Kartenbindungen werden vollständig dagegen geprüft. Auch deutsche
Sonderpfade und Systemidentitäten besitzen eigene SHA-256-/Größenbindungen.
Git-Bilddateien sind keine Quelle für Paketbau, Audit oder Smoke. Der
[Bezugsablauf](../../runbooks/card-asset-delivery.md) bereitet die Auswahl
vor; fehlende oder beschädigte Inhalte sperren die Auslieferung.

Das MSI verwaltet `app/netgrid-images/` einschließlich `de/rendered/full/`.
Das eigenständige Webprogramm läuft in `app/apps/web` und liest unter
Windows im Releaseprofil die NETGRID-Bilder aus diesem Programmbaum.
Damit verwendet ein Upgrade sofort die zum Webclient passenden Dateien.
Persönliche Importe und der Cache für Vorschauen bleiben unter
`NETGRID_DATA_ROOT`. Das Update braucht keine neue Konfigurationsvariable.
Für Linux gilt weiter der separate Bildbestand im Datenverzeichnis.

## Laufzeitmodell

Der Releaseoutput ist unveränderlich; alle veränderlichen Daten liegen unter
einem absoluten externen `NETGRID_DATA_ROOT`. Der vorgesehene Windows-Default
ist `C:\ProgramData\NETGRID`. Serverpfade für Match- und Account-SQLite,
Backups, Auditlog, Maintenance-Authentifizierung und persönliche Bilder werden aus
diesem Root abgeleitet. Relative Einzelpfad-Overrides sind im Releaseprofil
unzulässig.

`NETGRID_RUNTIME_PROFILE=release` ist fail-closed:

- Testkarten können auch durch einen internen Override nicht aktiviert
  werden;
- alte Demo-Deckbestände werden beim Build durch leere Releaseautoritäten
  ersetzt;
- Produktdefaults verweisen auf kuratierte Standarddecks;
- fehlende oder inkonsistente Runtimekonfiguration bricht sichtbar ab.

Die Browser-API-Adresse ist eine Laufzeitkonfiguration, keine Buildvariable.
Das dynamische Rootlayout projiziert ausschließlich den validierten Origin
aus `NETGRID_SERVER_BASE_URL` als React-escaped `data-netgrid-server-origin`.
Alle Browser-API-Aufrufer lesen diesen Wert bei Verwendung über
`apps/web/lib/server-endpoint.ts`; eine fehlende Projektion scheitert sichtbar.
`NEXT_PUBLIC_NETGRID_SERVER_URL` darf den Releaseclient nicht mehr steuern,
da Next.js solche Werte beim Build einfriert. Geheimnisse und die übrige
Runtimeumgebung werden nicht projiziert. Maintenance verwendet weiterhin
seinen bestehenden Loopback-Vertrag und erhält dabei den konfigurierten Port.
Nur serverseitiger Entwicklungsbetrieb ohne Releaseprofil besitzt den
ausdrücklichen lokalen Default `http://127.0.0.1:8787`.

Der installerneutrale Output besitzt diese öffentlichen Verträge:

```text
product-layout.json
product-manifest.json
config/runtime.env.example
app/server.mjs
app/maintenance-auth.mjs
app/apps/web/server.js
```

`product-layout.json` nennt Produktversion, fortlaufende Buildnummer,
Commitbindung, Plattform, Node-Anforderung, Entrypoints, Defaultports,
`de`/`en`/`fr` und die externe Datenablage. Das Manifest enthält
für jede ausgelieferte Datei Pfad, Größe und SHA-256. Symlinks und nicht
positiv zugelassene Pfade werden vom Audit abgewiesen.

Der Installer ergänzt diese unveränderte Produktmenge nur um die gepinnte
Node.js-x64-Laufzeit, den selbstenthaltenen Windows-Runtimekonfigurator, den
selbstenthaltenen Tray-Launcher, First Run, Setup-Host und die zugehörigen
Rechtsdateien. `app/maintenance-auth.mjs` ist der eng gebündelte bestehende
Bootstrap-Entrypoint für First Run und keine zweite Authentifizierungsautorität. Der
Installer-Audit bindet jede dieser Dateien
ebenfalls durch Größe und SHA-256 an den Buildinput. npm, Corepack,
Entwickler-SDKs, Symbole und sonstige Inhalte der Runtimearchive werden nicht
mitgeliefert.

## Dauerhafter Pflegeaufwand

Der permanente Aufwand ist bewusst klein:

- neue statische Runtime-Daten müssen einmal positiv klassifiziert und über
  `@netgrid/runtime-data` exportiert werden;
- neue Produkt-Entrypoints oder native Abhängigkeiten müssen Build, Manifest
  und Smoke-Test erweitern;
- neue veränderliche Daten erhalten einen Pfad unter `NETGRID_DATA_ROOT`;
- neue Sprachen erweitern Produktlayout, Web-i18n-Gate und später die
  Installerressourcen gemeinsam.

Es gibt keine Dual-Read-/Dual-Write-Strecke, keine Releasekopie der
Spieldatenbank, keine permanente Migration alter V0-Entwicklungsdaten und
keine zweite Card-, Deck- oder KI-Autorität. Generierte Releaseindizes und
Substitutionen entstehen nur im Build und werden nicht als paralleler
versionierter Bestand gepflegt.

## Grenze des späteren Installerprojekts

Der Installer konsumiert ausschließlich den auditierten Releaseoutput. Seine
beschlossenen Produkt-, Daten-, Netzwerk-, Konto-, Update-, Support-,
Lokalisierungs- und Brandingverträge sowie die zurückgestellten Punkte stehen
vollständig in `windows-installer-product-contract.md`. Der Paketprozess
WIN-I01 bis WIN-I08 ist der umsetzungsreife Handoff; er ersetzt keine Gates
dieser Releasegrenze.

## Veröffentlichungs- und Updatekanal

GitHub Releases ist in der aktuellen Phase der einzige Distributionskanal.
Eine neue Version wird dort bewusst als Release mit Installer, Versionsangabe,
Änderungshinweisen und Prüfsumme veröffentlicht. Der beschlossene spätere
Launcher prüft einmal beim Start, bietet stabile Releases standardmäßig und
GitHub-Pre-Releases nach Opt-in an und lädt beziehungsweise installiert erst
nach ausdrücklicher Zustimmung. WIN-I06 hat diese Updateprüfung und den
abgesicherten Upgrade-/Rollbackpfad umgesetzt. Es gibt keinen
zusätzlichen Paketfeed, Store-Kanal oder eigenen Updateserver.

## Führende Gates

- `corepack pnpm check:release-boundary:selftest`
- `corepack pnpm check:release-boundary`
- `corepack pnpm check:release-card-index`
- `corepack pnpm check:windows-release-output:selftest`
- `corepack pnpm build:windows-release-output`
- `corepack pnpm smoke:windows-release-output`

Der Build und der Smoke sind Integrationsgates der Releasegrenze, nicht Teil
jedes normalen Entwicklungszyklus.

Der vom GitHub-Paketworkflow erzeugte signierte NETGRID-Paketsatz und seine
Entwicklungsartefakte sind kein Ersatz für den veröffentlichten Windows-Kanal
oder dessen Freigabevertrag. Insbesondere macht die Manifest-Signatur einen
unsigned Alpha-Installer nicht zu einem Authenticode-signierten Installer.
