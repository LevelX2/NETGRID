# Internetzugang über Sites und Supabase

Stand: 2026-11-29
Status: geprüfte Machbarkeitseinordnung; kein Umsetzungs- oder Hostingbeschluss

## Ziel und bestehender Stand

NETGRID soll vergleichbar zum bestehenden Wissensquiz über eine Webadresse
ohne lokale Installation und ohne laufenden Betreiber-PC erreichbar sein
können. Die Benutzererfahrung ist technisch erreichbar. Die vollständige
Übernahme des Wissensquiz-Hostingmodells ist noch nicht nachgewiesen.

NETGRID verwendet einen Next.js-Webclient und einen eigenen Node-Spielserver.
Der Server besitzt den vollständigen Spielzustand, serialisiert Aktionen je
Match und lässt die Rules Engine jede Aktion erneut validieren. HTTP,
WebSocket, Wiederverbindung, KI und Persistenz sind bestehende Serveraufgaben.
Match- und Accountdaten liegen derzeit in SQLite; Teile der Web-API verwenden
ebenfalls lokale Dateien. Der aktuelle Webbuild ist kein statischer Export.

Maßgebliche Quellen:

- [Serverregeln](../../apps/server/AGENTS.md) und
  [Webregeln](../../apps/web/AGENTS.md);
- [Aktionspersistenz](maintenance/action-persistence-contract.md);
- [Accountbetrieb](../runbooks/account-alpha-operations.md), insbesondere
  Same-Site-Cookies und das Profil `private_internet`;
- `apps/server/src/storage-sqlite.ts` (`node:sqlite`, `node:fs`),
  `apps/server/src/http-server.ts`, `apps/web/next.config.ts` und
  `apps/web/app/api/decks/library/route.ts`.

## Plattformgrenzen und Optionen

Sites unterstützt statische Ausgaben oder ein Cloudflare-Worker-ES-Modul mit
Fetch-Handler. Der bestehende Node-Server ist damit kein unmittelbar
deploybares Sites-Artefakt. Auch ein Sites-Webclient benötigt einen passenden
Build und eine Prüfung seiner serverseitigen Routen und Dateizugriffe. Die
Sites-Laufzeit besitzt 128 MB Speicher pro Worker-Isolate. Ob die bestehenden
Engine-/KI-Pfade in diese Grenze und die verfügbaren CPU-Budgets passen, ist
nicht gemessen; die Größe des Quellbaums beantwortet diese Frage nicht.
Quelle: installierter Sites-Skill 1.1.7, Abschnitte „Hosting manifest“ und
„Capabilities“.

Sites stellt über deklarierte Bindungen Cloudflare D1 für strukturierte Daten
und R2 für Dateien bereit. D1 basiert auf SQLite, ist aber kein dauerhaftes
lokales Laufwerk für den bestehenden synchronen `node:sqlite`-Adapter. Eine
Umstellung benötigt einen passenden Storageadapter und einen nachgewiesenen
Vertrag für atomare Matchaktionen; die heutige Datei allein hochzuladen macht
den Node-Server nicht Sites-kompatibel. Quelle: Sites-Skill 1.1.7,
`references/storage.md`.

Nach der am 29.11.2026 geprüften
[OpenAI-Hilfe zu Sites](https://help.openai.com/en/articles/20001339-creating-and-using-chatgpt-sites)
ist Sites-Hosting derzeit in ChatGPT Plus und Pro enthalten. Erstellen und
Ändern zählen zum Codex-Verbrauch. Eine Site-Datenbank darf bis zu 10 GB
speichern; für Dateispeicher nennt OpenAI keine feste Grenze pro Site.
Gemeinsame Nutzungs- und Speicherlimits gelten trotzdem. Daraus folgt keine
Zusage für unbegrenzten oder dauerhaft kostenlosen Betrieb. Kosten eines
zusätzlichen Node-Hosts oder einer eigenen Domain sind davon getrennt.

Supabase kann Authentifizierung, Postgres, geschützte Speicherung und
Realtime-Nachrichten bereitstellen. Realtime ersetzt weder die Rules Engine
noch die autoritative Verarbeitung einer Matchaktion. Bei einer entsprechenden
Umsetzung dürfen Clients ausschließlich autorisierte Spielerprojektionen
lesen; vollständige Spielzustände bleiben serverprivat. RLS auf einer
vollständigen Matchzeile allein ersetzt keine seitenspezifische Projektion.

Die gehosteten [Supabase Edge Functions](https://supabase.com/docs/guides/functions/limits)
haben am ursprünglichen Prüfdatum 09.11.2026 256 MB Speicher und zwei Sekunden CPU-Zeit je Anfrage;
asynchrones Warten zählt nicht als CPU-Zeit. Die Worker-Lebensdauer ist auf
150 Sekunden im Free- und 400 Sekunden in bezahlten Plänen begrenzt.
[WebSockets werden unterstützt](https://supabase.com/docs/guides/functions/websockets),
unterliegen aber ebenfalls den Laufzeitgrenzen. Das ist kein Nachweis, dass
NETGRIDs konkrete Engine-/KI-Pfade diese Budgets überschreiten; dafür fehlen
Cloudmessungen. Es begründet eine erforderliche Machbarkeitsprüfung vor einer
vollständigen Edge-Verlagerung.

Mögliche Zuschnitte:

| Zuschnitt | Einordnung |
| --- | --- |
| Sites für die Oberfläche, Supabase für Identität und ausgewählte Daten, separater Node-Dienst für Engine/KI/Matchaktionen | Empfehlung für die weitere Untersuchung: erhält die bestehende Regelautorität und reduziert die Änderungen am Spielruntime. |
| Ausschließlich Sites mit Worker, D1 und R2 | Größerer Umbau des bestehenden Node-/SQLite-Betriebs. Vor einer Zusage sind Storageatomarität, Matchkonkurrenz, Nachrichtenverteilung und Engine-/KI-Laufzeit zu prüfen. Supabase ist für diesen Zuschnitt keine Voraussetzung. |
| Ausschließlich Sites und Supabase | Zu prüfen: aktionsweise zustandslose Engine-Ausführung, atomare Speicherung und Matchkonkurrenz, Wiederverbindung, sichere Nachrichtenverteilung und KI innerhalb gemessener Edge-Budgets. |

Supabase ist keine Voraussetzung für einen ersten Internetpiloten. Ein
gehosteter Node-Betrieb mit dauerhaftem SQLite-Datenträger und bestehendem
Accountmodell ist eine zusätzliche Option, falls zunächst der geringste
Umbauaufwand entscheidend ist. Kosten und Betriebsfähigkeit dieser Optionen
sind noch nicht verglichen.

## Laufzeitunterschied und Portabilität

Sites verwendet für gehosteten Servercode Cloudflare Workers, keine spezielle
Node.js-Version. JavaScript-/TypeScript-Syntax und normale Berechnungslogik
bleiben gleich; unterschiedlich sind die angebotenen Plattformfunktionen und
das Lebenszyklusmodell. Der installierte Vinext-Starter aktiviert
`nodejs_compat`. Diese Kompatibilität ist keine Zusage, den vorhandenen
Node-Server einschließlich aller Abhängigkeiten unverändert betreiben zu
können. Node als lokales Buildwerkzeug bedeutet ebenfalls nicht, dass der
gehostete Code anschließend in Node läuft.

Konkrete heutige Bindungen sind `node:http` und `ws` in
`apps/server/src/http-server.ts`, die lokale `DatabaseSync` in
`apps/server/src/storage-sqlite.ts` sowie `node:worker_threads`, MessageChannel
und SharedArrayBuffer im KI-Ausführungsweg
`apps/server/src/ai-decision-worker-pool.ts`. Dauerhafte prozesslokale
Matchsteuerung und Caches dürfen in einer Worker-Verlagerung keine ungesicherte
Korrektheitsvoraussetzung über Instanzen oder Neustarts hinweg sein. Der
Cloudflare-Worker und ein Node-Worker-Thread sind verschiedene
Laufzeitkonzepte. Die konkreten vorhandenen Pfade sind gegen die Sites-Laufzeit
zu prüfen, bevor eine Ersatzimplementierung gewählt wird.

Eine bessere Trennung von Regel-/KI-Kern und Hostinganbindung kann auch dem
normalen Node-Betrieb nutzen: HTTP-Einstieg, Speicherung, Verbindungsverteilung
und KI-Ausführung erhalten explizite Zuständigkeiten und können gezielt geprüft
werden. Das ist eine Architekturwirkung, kein gemessener Leistungsgewinn.
Die Engine bleibt in allen Varianten alleinige Regelautorität.

Eine direkte Bindung gemeinsamer Spiellogik an D1, R2 oder Sites-Identitäten
würde einen späteren Wechsel auf einen anderen Host erschweren. Bei tatsächlich
beauftragter Unterstützung beider Plattformen ist ein gemeinsamer Fachkern mit
expliziten Node-/SQLite- und Sites-Anbindungen die portable Option. Auch dann
bleiben zusätzliche Implementierungen, lokaler Worker-Testbetrieb und
Integrationstests zu pflegen. Eine vollständige Umstellung ist deshalb weder
neutral noch automatisch eine Verbesserung. Dafür liegt noch kein
Umsetzungsbeschluss vor.

## Cloud-Entwicklung und Aktualisierung

Cloud-Entwicklung und Sites-Veröffentlichung können zusammenarbeiten. Der
Sites-Workflow speichert Quellcode in einem Site-Repository und veröffentlicht
eine gebaute, an einen konkreten Commit gebundene Version. Ein berechtigter
Cloudauftrag kann damit Änderungen bauen, prüfen und als neue Version
veröffentlichen. Entwicklungsumgebung und dauerhaft gehostete Anwendung sind
getrennte Laufzeiten; die Anwendung darf nicht von einem weiterlaufenden
Entwicklungsauftrag abhängen.

Das vorhandene NETGRID-GitHub-Repository wird dadurch nicht automatisch zum
Sites-Deployment. Quellenabgleich und Veröffentlichungsablauf müssen einmal
konkret eingerichtet werden. Ein Push nach GitHub allein belegt kein Update
der Site. Lokale SQLite-Dateien, private Assets und `.env`-Dateien sind nicht
Teil dieses Quellcodeabgleichs. Quelle: Sites-Skill 1.1.7, „Source helper“,
„Validate and package“ und „Publish“.

## Speichereinordnung: lokale Messung vom 29.11.2026

Gemessen wurden logische Dateigrößen im primären Checkout; Verknüpfungsziele
wurden nicht zusätzlich verfolgt. GB und MB sind dezimale Einheiten. Es handelt
sich um eine Bestandsaufnahme, nicht um die Größe eines fertigen Cloudbuilds.

| Bestand | Gemessene Größe | Bedeutung für Hosting |
| --- | --- | --- |
| Gesamter lokaler Projektordner | ca. 54,6 GB | Enthält Entwicklung, Sicherungen, Berichte, Git und Werkzeuge; kein benötigtes Deploymentpaket. |
| Versionierte Arbeitsdateien laut `git ls-files` | ca. 1,58 GB | Enthalten auch große Testfixtures und Designentwürfe; ebenfalls kein Runtimepaket. |
| `data/runtime/multiplayer/netgrid.sqlite` | ca. 824 MB | Bestehende Match-/Accountdatenbank; WAL/SHM kommen veränderlich hinzu. |
| `data/local/ai-selfplay-evidence.sqlite` | ca. 2,94 GB | Lokale KI-Nachweise, für einen normalen Spielbetrieb nicht erforderlich. |
| `data/local-assets/card-images/` und `data/card-assets/` zusammen | ca. 855 MB | Bildbestände einschließlich Varianten und Metadaten; nicht jede Datei ist notwendiges oder öffentlich verteilbares Runtimeasset. |

Die bestehende Spiel-Datenbank liegt größenmäßig unter der Sites-Grenze von
10 GB. Das belegt weder D1-Kompatibilität der einzelnen Datensätze und
Operationen noch ausreichende Laufzeitbudgets. Spiel-Datenbank und genannte
Bildbestände ergeben zusammen ca. 1,68 GB; Programmcode, Laufzeitabhängigkeiten,
Wachstum und Betriebssicherungen sind zusätzlich zu planen. Für einen neuen
Internetpiloten ist die Übernahme alter lokaler Matches keine Voraussetzung.

## Vor einer Umsetzung zu entscheiden und nachzuweisen

- Zielgruppe: zunächst eingeladene Spieler oder offene Registrierung. Das
  bestehende `private_internet`-Profil erlaubt keine Selbstregistrierung.
- Eine führende Kontoautorität wählen. Supabase Auth wäre eine bewusste
  Änderung des Accountvertrags; bestehende Cookies dürfen nicht ungeprüft
  zwischen einer Sites-Domain und einer anderen Backend-Domain verteilt werden.
- Einen echten Ablauf nachweisen: Anmeldung, Matchstart, menschliche Aktion,
  KI-Antwort, Neuladen und Wiederverbindung, Persistenz und Replay/StateHash.
  CPU, RAM und Antwortzeiten der repräsentativen KI-Pfade messen.
- Matchzustand und Historie atomar versionieren; konkurrierende Aktionen und
  Idempotenz über alle Serverinstanzen sichern. Prozesslokale Locks allein
  reichen bei mehreren Instanzen nicht aus.
- Maintenance und privilegierte KI-Diagnose vom Spielerzugang trennen;
  private Kartenbilder nicht mit dem öffentlichen Build veröffentlichen.
  Für zusätzliche Bildverteilung gilt weiterhin das bestehende Asset-Gate.

Diese Einordnung erteilt keine Freigabe für neue Cloudressourcen,
Veröffentlichung, geänderte Zugriffsrechte oder eine Account-/Storage-Umstellung.
