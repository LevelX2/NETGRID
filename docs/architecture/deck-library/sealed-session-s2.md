# Sealed S2: private Vorbereitung und Registrierung

> **Überholter Zwischenstand.** Die Beschreibung endet vor der Integration
> des Spielstarts. Für Vorbereitung, Besitzprüfung und Registrierung gilt
> [SEALD 1](sealed-mvp.md#deckbau). Zur Entfernung nach Freigabe vorgesehen.

Stand 27.12.2026. Zweiter Implementierungsschnitt des
[Sealed-Mindestkonzepts](sealed-mvp.md) nach dem
[S1-Generatorvertrag](sealed-generator-s1.md). Basis
`83934ebca4ee6970293021e27216ea586e8669c5` plus die vollständig geprüfte
S1-Lieferung SHA-256
`5a5dc3e377fc043f6625ae275c353b298d91d630dd7242973df8961995240f20`.
S2 ist inkrementell auf dieses Ergebnis anzuwenden, nicht zusätzlich auf
einen bereits kumulativen Patch.

## Nutzerpfad und Grenze

In der vorhandenen Spiel-Startmaske zwischen Constructed und Sealed wählen.
Constructed bleibt unverändert. Im Sealed-Modus bestimmen Produktmengen,
tatsächliche Boosterkartenzahl (Classic 8), Zusatzpack, festes Seitenpaar/
Seitenwechsel und anfängliche Spielseite die Rezeptur. Nur das in S1
geprüfte Unlimited-Format ist freigegeben. Der serverseitige Preview meldet
mathematisch unmögliche Rezepturen oder das Risiko; ein gesicherter
Punktestand ist keine Stärke-Garantie. Die Bestätigung erzeugt die konkrete
Zuteilung genau einmal. Eine zufällige Anfangsseite wird serverseitig
bereits vor Deckbau einmal gelost und bleibt gebunden. Die UI bietet
gespeicherte Vorbereitungen erneut an und öffnet den eigenen Deckbau.

S2 umfasst kontogebundene Vorbereitung gegen einen reservierten Bot-Slot,
keine gestartete Sealed-Partie. S3 verbindet den Bot-Deckbau, die normalen
Spieloptionen und den tatsächlichen Start; S4 vervollständigt beiderseitige
Account-/Einladungsbindung, gemeinsame Platzreservierung und Ablauf;
S5 ergänzt Serienwechsel und Folgestart. Kein Gast-, PvP-, Spielstart-
oder Serienpersistenz-Fallback. Der normale `POST /api/matches` lehnt eine
explizit übermittelte Sealed-Session beziehungsweise Sealed-Erwerbsart bis
zur tatsächlichen S3-Integration ab. Die normale Constructed-Erzeugung
nutzt unverändert ihre bisherige Deckauswahl. Der Spielseed, LegalActions,
Siegziel und Replays bleiben unverändert.

Der bestehende `DeckEditorPanel` wird wiederverwendet (Listen-/Tischlayout,
Filter und Kartenansicht). Sealed liefert ihm nur die eigenen verfügbaren
Titel samt Mengen und Booster-/Vital-Herkunft; UI- und serverseitige Mengen-
prüfungen sind getrennt. Unfertige Listen mit nicht ausreichender
Deckgröße/Punktzahl sind als private Entwürfe speicherbar, aber nicht
registrierbar. Fremde Titel, falsche Seite und Übermengen sind auch in
Entwürfen nicht zulässig. Mehrere Varianten können dieselben eigenen Kopien
jeweils vollständig enthalten. Ein explizites Kopieren in die persönliche
Bibliothek nutzt den Schreibpfad der geladenen Bibliothek mit ihrem
50er-Limit. Sie zeigt die gespeicherte Kopie sofort an und bewahrt andere
Entwürfe. Sealed-Entwürfe belegen keinen persönlichen Platz.
Der eigene Pool zeigt die Anzahl der geprüften Icebreaker pro ICE-Typ.
Die Zählung umfasst die Kandidaten beider Vital-Profile aus allen eigenen
Packs. Andere Karten können ebenfalls ICE überwinden.
Neue Sealed-Texte in DE/EN/FR. Registrierung ist bewusst ein eigener
Serveraufruf. Ein später editiertes Deck bleibt ein Entwurf, ändert die
bereits registrierte Deckversion nicht.

## API und Speicherung

Reine gemeinsame DTOs und aggregierte kanonische Besitzprüfung:
`@netgrid/decks` (Sealed-Session-Verträge und `validateSealedOwnership`).
Der Client lädt keinerlei privates Registrierungs-Snapshot, Hash,
Katalogfingerprint, Gegnerkarten oder Seed.

Die accountgebundenen Endpunkte verwenden das bestehende Authentifizierungs-
Cookie, bei Änderungen die vorhandene Origin-/CSRF-Prüfung. Alle Antworten
sind `cache-control: no-store`. Identitäten aus Requestbody verleihen keine
Rechte.

| HTTP | Aufgabe |
| --- | --- |
| POST /api/account/sealed/preview | S1-Rezeptur serverseitig prüfen |
| POST /api/account/sealed | idempotent mit requestId, Anfangsseite und Rezeptur erstellen |
| GET /api/account/sealed | nur eigene Vorbereitungen listen |
| GET /api/account/sealed/:sessionId | nur den eigenen Pool und eigene Entwürfe ausliefern |
| POST /api/account/sealed/:sessionId/drafts | neue unabhängige Variante |
| PUT /api/account/sealed/:sessionId/drafts/:draftId | Änderung mit erwarteter Version (CAS) |
| DELETE /api/account/sealed/:sessionId/drafts/:draftId | nicht registrierte Variante löschen |
| POST /api/account/sealed/:sessionId/register | exakt servergespeicherte draftId und erwartete Version registrieren |

`SealedSessionService` benutzt die konfigurierte Account-SQLite-Datei
(`openSqliteAccountDatabase`, bestehende Fremdschlüssel-/Busy-Timeout-/
Transaktionskonventionen). Additive Tabellen `sealed_sessions`,
`sealed_participants`, `sealed_drafts`, `sealed_registrations`; separate
logische Daten innerhalb der bestehenden SQLite-Plattform, keine alternative
Dateiablage oder parallele Matchverwaltung. Eindeutige Paarung aus Account
und Request-ID, kanonischer Requestfingerprint (gleiche Inhalte trotz
unterschiedlicher Produktreihenfolge), `BEGIN IMMEDIATE` und in derselben
Transaktion Session + zwei Teilnehmerslots. Erst innerhalb der erfolgreichen
Neuanlage werden private Zufallswerte und beide gemeinsam produzierten
Pools festgelegt. Wiederholte Anfragen lesen die vorhandene Session,
abweichende Inhalte mit derselben Request-ID scheitern. Der geheime
256-Bit-Seed wird unabhängig vom Matchseed serverseitig gespeichert,
nicht in die DTO übernommen. Tatsächliche Rezeptur, Packdaten und
Revisionen sind als unveränderliche Produktion persistiert, mit separatem
Integritätsdigest; keine Regeneration bei Neustart oder Katalogwechsel.
Die Teilnehmerbindung liegt in `sealed_participants` mit stabilem Slot
und Pool-ID, die Slot-0-Accountbindung ist S2-Serverautorität. Slot 1 ist
reservierter Bot ohne Account-Berechtigung. S4 muss in der gleichen
Erstellungstransaktion vor dem Generatoraufruf die gemeinsame
Begegnungs-/Kontoreservierung und (für PvP) die beiderseitige Annahme
verbindlich integrieren; keine simulierte Match-ID oder Quote in S2.

Der serverseitige Besitzvergleich zählt positive ganzzahlige Mengen pro
kanonischer Karten-ID über alle Zeilen/Printings. Er führt Provenienz auf
vorhandenes Printing zurück, prüft die tatsächliche Seite und aggregiert
gegen die aus den eigenen konkreten Packdaten gewonnenen Mengen; die
Set-Union erteilt kein Besitzrecht. Die Formatvalidierung nutzt unverändert
`classicFormatProfile`, `validateEditableDeck` und `createDeckSnapshot`.
Die neutralen Identitäten 3/587 und die Katalog-/Formatbindung kommen vom
Server. Eine Registrierung referenziert die autoritative Entwurfs-ID,
Version, Seite, Session/Teilnehmerslot und Pool-ID. Eine zweite identische
Anfrage ist idempotent; eine andere bereits registrierte Version derselben
Seite ist im S2-Vertrag gesperrt. Entwurfsbearbeitung nach Registrierung
ändert nur den Entwurf. Die Registrierung wird getrennt als unveränderlicher
`DeckSnapshot` gespeichert. Der Server prüft jede benötigte Seite erneut
vor einer späteren Spielzulassung.

## Anschluss für S3

Die tatsächliche S3-Integration und persönliche Testschritte beschreibt
[Sealed Solo](sealed-solo-s3.md).

In `apps/server/src/sealed-sessions.ts` ist
`prepareForStart(ownerAccountId, sessionId)` die **private** serverseitige
Zulassungsquelle. Sie liest alle benötigten registrierten Seiten unter
Teilnehmerautorisierung, prüft Integrität, Pool-ID/Version/Seite,
`validateDeckSnapshot`, aktuell legalen Katalog und tatsächliche
Besitzmenge/Printing-Verfügbarkeit erneut und liefert normalisierte
Rezeptur, Anfangsseite, Match-Set-Union, Generator-/Katalogbindung und
unveränderliche registrierte Deck-Snapshots. `registrationsForStart` liefert
nur deren Decks. S3 darf ausschließlich diese privaten Snapshots verwenden,
keine vom Client übermittelten Listen oder Standarddeck-Ersatzpfade.
`botPoolForPreparation` ist eine private serverinterne Leseschnittstelle
für die bereits zugeteilte Besitzmenge des Bot-Slots; kein HTTP-Endpunkt.
S3 führt den geprüften Bot-Deckbau und die tatsächliche normale
Engine-/Matchausführung an denselben fixierten Seiten durch. S4/S5 sorgen
danach für langlebige Account-/Serien-/Pausen- und Ablaufsteuerung.

## Gezielte Abnahme

`corepack pnpm exec vitest run apps/server/src/sealed-sessions.test.ts`
prüft native SQLite, accountgebundene HTTP-Schnittstellen mit synthetischen
Konten, unabhängige Bibliotheksquote, Wiederöffnung, parallele Erzeugungs-
/Registrierungsanfragen, CSRF, falsche Konten, Deck-/Kopien-/Printinggrenzen,
45/18 und 44/18, 45/17, 46/18, unveränderliche Registrierung und Startprüfung
inklusive Manipulation, beide erforderlichen Seiten und unveränderte
Constructed-HTTP-Anlage. Keine Sealed-Partie wird gestartet. Web prüft
betroffene Komponenten und die hierfür neue Sealed-UI, nicht das gesamte
Paket. Die tatsächlich ausgeführten Befehle und Resultate stehen im
privaten S2-Auftrag; der hier dokumentierte Vertrag ist die
Integrationsgrundlage.
