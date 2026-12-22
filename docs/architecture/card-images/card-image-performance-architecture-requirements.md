# Card Image Performance and Architecture Requirements

Stand: 2026-05-15
Status: current

## Aktueller Stand 2026-12-20

Die zentralen Bildorte verwenden CardImage. Die normale HTTP-Auslieferung
verwendet nur NETGRID-Bilder. Persönliche Bilder liegen als WebP in IndexedDB.
Die [Browserauflösung](personal-card-image-import.md#bevorzugte-bildquelle)
liest die benötigte Größe und gibt die Objekt-URL beim Wechsel wieder frei.
Eine lokale Paketrevision trennt ersetzte Bilder im Client. Es gibt keine
HTTP-Cacheeinträge für persönliche Bilder. Die Wartung kann weiterhin im
Managed Store zusätzlich verlustfreie Master verwalten.

Der verbleibende potenzielle Stufe-2-Punkt ist Listenvirtualisierung. Sie wird
nur bei einem separaten Firefox-Messbefund umgesetzt; die aktuelle Messung
belegt zuerst den Runtime- und Browsercache als wirksamen Ursachenfix.

## Bildanfragen und Deck-Tisch (2026-09-18)

Die Bildroute erstellt die Zuordnung von Katalog-ID zu Printing-ID einmal
pro geladenem Runtime-Modul. Einzelne Thumbnail- und Preview-Anfragen bauen
den vollständigen Katalog nicht erneut auf. Die ID-Zuordnung enthält keine persönlichen Bildbindungen.

Bild-Tooltips in Deckeditor, Spiel und Chronik mounten ihr Preview-Bild erst
beim Öffnen und laden es dann sofort mit hoher Priorität. Tischkarten bleiben
bei kleinen, lazy geladenen Thumb-Derivaten. Die Namensleisten verwenden unabhängig vom Theme weiße
Schrift auf nahezu deckendem dunklem Hintergrund, damit das Kartenmotiv
den Textkontrast nicht bestimmt.

Der Deckeditor lädt seine Kartenliste beim Öffnen gesammelt. Der gemeinsame
Katalogdetail-Loader begrenzt Abrufe für Spiel, Katalogansicht und Replay
auf zwei gleichzeitig benötigte Karten. Bei einem Wechsel entfallen Abrufe
für Karten, die keine der aktuellen Ansichten benötigt. Die Katalog-API
verwendet ihren validierten Runtime-Pool pro Testkartenprofil wieder.
Änderungen an den eingebundenen Katalogquellen erfordern ein neu geladenes
Runtime-Modul. Persönliche Bildimporte werden live aktualisiert.

## Katalogvorschau und NETGRID-Bildgrößen

Der Katalog fordert die gewählte Karte bereits aus ihrer Listenidentität
als priorisierte Vorschau an. Kartendetails und Vorschau laden parallel.
Die Bildroute erzeugt auch für eigene NETGRID-Bilder echte
`preview`- und `thumb`-Varianten aus der gebundenen Anzeigequelle und
verwendet denselben Größenvertrag wie für persönliche Importe. Ein
begrenzter Prozesscache teilt laufende und abgeschlossene Ableitungen
mit unverändertem Quelldateifingerabdruck. Variante und Vorschauversion
fließen in die ETags der Ableitungen ein. Vollbilder behalten ihre
Originalqualität.

Im Releaseprofil werden neue öffentliche Kartenvorschauen optional im
löschbaren Ableitungscache `runtime/card-image-previews/` des Datenverzeichnisses
wiederverwendet. Der Cache hat 512 feste Plätze von maximal 128 KiB (64 MiB
fertige Dateien, zusätzlich höchstens 64 MiB feste Schreibzwischenstände).
Ein Platzkonflikt führt zur Neuerzeugung und verdrängt den vorherigen Eintrag,
nicht zur Auslieferung eines fremden Bilds. Quellpfad, Fingerabdruck samt
Renderfassung und Variante müssen zum gespeicherten Schlüssel passen;
beschädigte Einträge werden verworfen. Große Vorschauen bleiben ungespeichert.
Atomare Umbenennung veröffentlicht nur fertig geschriebene Dateien.
Verwaiste Zwischenstände über einer Stunde werden beim erneuten Zugriff auf
den betroffenen Platz entfernt. Der gültige Render wird bei einem Cachefehler
weiter ausgeliefert; der Fehlercode wird einmal pro Prozess ohne Pfad
protokolliert. Persönliche Bilder, Vollbilder und bestehende Zugriffskontrollen
bleiben unverändert. Cache nicht sichern und bei Bedarf komplett löschen.
Entwicklung verwendet weiter nur den Arbeitsspeicher.

## Zweck

Dieses Artefakt plant die Härtung der lokalen Kartenbildanzeige in zwei Stufen. Ziel ist spürbar schnellere Wiederanzeige bekannter Kartenbilder, ohne das private lokale Asset-Gate, Hidden-Info-Grenzen oder die Trennung von UI und Engine aufzuweichen.

Kartenbilder bleiben reine Anzeige-Artefakte. Sie sind keine Regelquelle, kein Decklegalitätskriterium, kein Match-State, kein KI-Input und kein Replay-/StateHash-Input.

## Führende Vorgaben

- `docs/releases/mvp/mvp-0-91-card-images/card-image-asset-gate-spec.md`
- `docs/releases/mvp/mvp-0-91-card-images/card-image-display-spec.md`
- `docs/releases/v1/v1-0-6-ui-resource-clarity/resource-card-display-spec.md`
- `docs/releases/v1/v1-0-7-browser-e2e-visual-qa/test-matrix.md`

## Entscheidung zu Rückseiten

Die zwei selbst generierten NETGRID-Kartenrückseiten des Projekts sind als generische, eigene Platzhalter erlaubt. Sie gelten nicht als offizielle oder externe Card Backs.

Bedingungen:

- nur diese zwei selbst generierten Rückseiten,
- keine offiziellen, externen oder nachgebauten fremden Rückseiten,
- keine Nutzung als Identitäts- oder Typinformation,
- kein per-card oder per-instance Back,
- kein Bildpfad, Alttext, Titel, CSS-Klasse oder Ladezustand, der verdeckte Karten unterscheidbar macht,
- für verdeckte gegnerische Karten bleibt der Zustand generisch und side-sicher.

## Ausgangslage

Die aktuelle Bildanzeige hat mehrere Performance- und Architektur-Risiken:

- Die Bildroute lädt lokale Kartenbilder mit zu restriktivem Cache-Verhalten.
- Die Zuordnung `cardId -> lokaler Bildpfad` wird nicht als zentrale, serverseitige Lookup-Schicht behandelt.
- Kleine Listenbilder, Tooltipbilder und größere Vorschauen können dieselben großen Originaldateien laden.
- Mehrere UI-Stellen bauen Bild-URLs oder Bildzustände direkt statt über eine zentrale CardImage-Schicht.
- Tooltipbilder können unnötig früh im DOM landen.

Positiv:

- Bilder werden weiterhin im Webclient angereichert und nicht in Engine, Shared-GameState oder PlayerActions getragen.
- Hidden-Info-Regeln sind fachlich klar: verdeckte Karten bekommen keine echten Frontbild-URLs und keine identifizierenden Bildattribute.

## Architekturziel

Langfristig soll es eine zentrale Bildschicht geben:

- `CardImageService` oder gleichwertige Hilfsschicht für URL-, Cache-, Größen- und Fallback-Entscheidungen.
- Eine zentrale UI-Komponente `CardImage` oder ein klarer Vorläufer davon.
- Eingaben nur aus side-sicheren Daten: `cardId`, Sichtbarkeitsstatus, erlaubter Titel, gewünschter Darstellungsmodus.
- Ausgabe nur als Anzeigeentscheidung: Bild, Text-Fallback, generischer Platzhalter oder erlaubter selbst generierter Rückseitenplatzhalter.

Verboten bleiben:

- Bild-URLs in Match-Payloads für verdeckte Karten,
- Bilddaten in Engine, KI, Replays, Logs oder StateHash,
- absolute lokale Pfade in Browserantworten,
- unterscheidbare Lade- oder Fehlerzustände für verdeckte Karten.

## Stufe 1: Cache, Lookup und Render-Härtung

Ziel: kleiner, risikoarmer Technik-Slice mit messbarer Wirkung.

In Scope:

- Bildroute `apps/web/app/api/card-images/[cardId]/route.ts` prüfen und härten.
- Cache-Header für bekannte lokale Bilder einführen:
  - versionierte generierte Bilder: `private`, lange Cache-Zeit, `immutable`, sofern die URL-Version eindeutig ist,
  - lokale O:NR-Frontbilder ohne URL-Version: `private`, begrenzte Cache-Zeit, Revalidation über `ETag` und `Last-Modified`.
- Serverseitige `cardId -> imagePath`-Lookup-Map einführen oder vorbereiten, damit der lokale Snapshot nicht pro Bildrequest neu geparst wird.
- Fehlerantworten ohne absolute Pfade, ohne private Details und ohne Kartendaten-Leak.
- UI-Bildladepunkte so anpassen, dass Listenbilder `loading="lazy"` und `decoding="async"` nutzen, sofern passend.
- Tooltipbilder im Bildmodus erst bei sichtbarem Tooltip oder Hover-Intent mounten.
- Zentrale CardImage-Schicht mindestens vorbereiten: neue kleine Komponente oder Helper, der vorhandene Direktpfade reduziert, ohne das gesamte Deckeditor-Layout umzubauen.
- Messpunkte für erste Anzeige, Wiederanzeige und Tooltip-Öffnung ergänzen oder dokumentieren.

Out of Scope:

- echte Thumbnail-Dateigenerierung,
- WebP-/PNG-Derivatpipeline,
- Deckeditor-Redesign,
- Virtualisierung großer Listen,
- Service Worker oder IndexedDB,
- neue Asset-Gate-Entscheidungen,
- Engine-, KI-, Replay- oder StateHash-Änderungen.

Akzeptanzkriterien:

- Wiederholtes Anzeigen derselben bekannten Karte löst nicht unnötig vollständige Reload-Kosten aus.
- Die Bildroute liefert nachvollziehbare `ETag`-/`Last-Modified`- oder passende immutable Cache-Verträge.
- Hidden Cards erzeugen keine Frontbild-Requests und keine identifizierenden `src`, `alt`, `title`, `data-*` oder CSS-Zustände.
- Selbst generierte Rückseiten bleiben generisch und leaken keine Kartenidentität.
- Katalog, Deckeditor, Matchansicht, Chronik und Tooltip bleiben funktional.
- Relevante Web-/Visibility-Tests und Typecheck sind grün.

Empfohlene Checks:

- `corepack pnpm --filter @netgrid/web test`
- `corepack pnpm typecheck`
- ein gezielter Hidden-Info-/DOM-Leak-Test gegen Bildpfade, Alttexte, Titel und Card-Back-Routen
- Browser- oder Script-Messung der Bildrequests vor/nach Wiederanzeige

## Stufe 2: Derivate, zentrale Komponente und Editor-Layout

Status: Derivate und zentrale Komponente umgesetzt; Editor-Layout und mögliche
Virtualisierung bleiben messungsabhängig.

In Scope:

- echte Bildvarianten:
  - `thumb` für Listen,
  - `preview` für Tooltips und Seitenvorschau,
  - `full` nur für explizite Zoom-/Detailansicht.
- lokale Derivat-Erzeugung für private Assets in ignorierten Asset-Pfaden.
- Cleanup- und Invalidierungsregeln für Derivate.
- zentrale `CardImage`-Komponente für alle Bildorte.
- Deckeditor-Kompaktlayout:
  - Sticky Action Bar mit Speichern, Prüfen und Matchstart,
  - kompaktere Filter,
  - seitliche oder einklappbare Preview,
  - bessere Desktop-Priorisierung.
- optional spätere Listenvirtualisierung nach Messbefund.

Out of Scope:

- öffentliche Asset-Verteilung,
- offizielle oder externe Card Backs,
- neue Regel- oder Kartenfreigabe,
- Service Worker oder IndexedDB, solange URL- und Hidden-Info-Vertrag nicht separat freigegeben sind.

Akzeptanzkriterien:

- Listen nutzen kleine Bildderivate statt Originaldateien.
- Preview und Fullsize sind getrennte bewusste Ladepfade.
- Deckeditor bleibt schneller und Aktionen sind ohne langes Scrollen erreichbar.
- Kein Hidden-Info-Leak über Derivatnamen, URL, Ladezustand oder DOM.
- Asset-Derivate bleiben lokal/ignoriert und werden nicht versehentlich versioniert.

## Umsetzungsempfehlung

Stufe 1 sollte vor Stufe 2 umgesetzt werden. Sie reduziert Wiederlade- und Serverkosten, klärt die Architekturgrenze und erzeugt Messdaten. Stufe 2 sollte erst starten, wenn die Stufe-1-Messung zeigt, wo die größten verbleibenden Bildkosten liegen.
