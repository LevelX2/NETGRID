# Deckformat-Validierung

Der einzige Validator für bearbeitbare Decks und unveränderliche Match-Snapshots
liegt in `packages/decks/src/index.ts`. Server und Webclient reichen Kartenkatalog
und ausgewähltes `DeckFormatProfile` ein; sie implementieren keine eigene
Agenda-Spanne. Profil-ID, Pool und gegebenenfalls Profilversion werden vor den
Karten- und Größenregeln geprüft.

Die [aktive Planung klassischer Formate](classic-format-support-plan.md)
beschreibt die beauftragte Vorbereitung von Unlimited, Revised Constructed
und 1/15. Die folgenden Abschnitte führen weiterhin den implementierten
Stand. Insbesondere entspricht die aktuelle `official_size_range`-Policy
nicht der im ursprünglichen WotC-Regelbuch beschriebenen klassischen
Agenda-Mindestregel; die Planung führt diesen Unterschied ausdrücklich auf.

## Poolbindung vor dem Beitritt

Die Deckauswahl eines Joiners bindet sich an den Kartenpool der Einladung.
`GET /api/matches/:matchId/join-info` projiziert ihn aus den gespeicherten
Match-Einstellungen nach gültiger Join-Token-Prüfung oder der bestehenden
Freigabe für einen offenen LAN-Beitritt. Private Statusabfragen ohne gültige
Freigabe erhalten keinen Kartenpool und keine Decklisten.

Der Webclient übernimmt diese Freigabe getrennt von den eigenen
Host-Starteinstellungen. Er bindet Antworten an Match-ID und Token und
verwirft veraltete Anfragen beim Wechsel der Einladung. Bis eine vollständige
Freigabe vorliegt, bleiben Deckauswahl und Beitritt gesperrt. Ein bereits
validierter Pool bleibt an die unveränderte Einladung gebunden; das Verlassen
der Lobby löst keine neue Poolabfrage aus und erhält die Austrittsbestätigung.
Fehlende oder
widersprüchliche Angaben scheitern mit einer strukturierten
`match_join_info`-Diagnose; es gibt keinen Rückgriff auf den lokalen Kartenpool.
Auch lokale Decks werden gegen den Pool der Einladung validiert. Der Server
prüft Pool und Beitrittsrecht beim tatsächlichen Join erneut.

Nachweise: `apps/server/src/multiplayer-join-card-pool.test.ts`,
`apps/web/features/match-start/join-card-pool.test.ts` und der reguläre
Zwei-Browser-Test für eine Classic-/Proteus-Einladung.

## Corp-Agenda-Spanne

`agenda.policy: official_size_range` aktiviert die deckgrößenabhängige Spanne.
Sie verlangt mindestens 40 Karten. Die Mindestpunktzahl ist
`2 * floor(Kartenanzahl / 5) + 2`, die Höchstpunktzahl genau einen Punkt höher.

| Deckgröße | Agenda-Punkte |
| --- | --- |
| 40–44 | 18–19 |
| 45–49 | 20–21 |
| 50–54 | 22–23 |
| 55–59 | 24–25 |

Je weitere fünf Karten steigen beide Grenzen um zwei. Höhere Mindestgrößen
des Profils oder der Identität bleiben bindend. Zu kleine Decks erhalten
`minimum_deck_size`; zu wenige bzw. zu viele Punkte liefern getrennt
`agenda_points_too_low` und `agenda_points_too_high`. Diese Policy ersetzt die
statische Agenda-Mindestzahl und die optionale Dichteprüfung für Corp-Decks.
Runner-Decks und nicht aktivierte Profile behalten ihre bisherigen Regeln.

Die vier normalen Profile in `deck-format-profiles-1.3.0.json` aktivieren die
Spanne. Alle aktiven Corp-Standarddecks werden darüber geprüft. Der
Standardkatalogtest enthält keine zweite Größenformel; eine eigene
Grenzwertmatrix testet den gemeinsamen Validator einschließlich beider
zulässiger Punktzahlen und der jeweils angrenzenden unzulässigen Werte.

## Interne Fixtures

Das vorhandene `local-demo-v0.8` bleibt ein ausdrücklich permissives Profil
für kleine Demo-/Mechanikfälle. Die sechs Corp-Snapshots Demo 1.3.0, Origins,
Origins Tag Ops, Proteus Region, Proteus Antibody und Classic in
`deck-snapshots-0.8.json` verwenden dieses Profil. Ihre Kartenlisten bleiben
gleich; Profilmetadaten, Validierung und Hashes sind konsistent neu erzeugt.
Sie sind keine Nachweise normaler Corp-Decklegalität.

Die alten reinen Classic-Corp-Listen und abgeleiteten bearbeitbaren Beispiele
unterschreiten die normale Agenda-Spanne. Der Test erwartet dafür den
konkreten Fehler; die Quelldaten bezeichnen sie als interne Mechanikfixtures.
Es gibt keine automatische Profilumschaltung für ungültige Nutzerdecks und
keinen Kompatibilitätspfad für alte Snapshot-Hashes.

Nachweise: `packages/decks/src/agenda-point-range.test.ts`,
`packages/decks/src/index.test.ts` und die fokussierten Server-Matchstarttests.

## Lokalisierbare Validierungs-Issues

`DeckValidationResult.issues` ist der vollständige Präsentationsvertrag:
stabiler `code`, `severity` und exakt benannte `params`. Die Parameterdefinition
liegt in `packages/decks/src/validation-issues.ts`; Zahlen und Karten-/Status-IDs
werden bereits beim Erzeugen getrennt typisiert. Auch Warnungen,
Snapshot-Unveränderlichkeit, Hashfehler und abgewiesene Payloads besitzen Codes.
Die vorhandenen `errors`-/`warnings`-Sätze bleiben technische Diagnose für
Logs und interne Checks. Sie sind kein alternativer Web-Präsentationspfad.

Der Web-Formatter `i18n/deck-validation.ts` validiert den Issue-Vertrag und
übersetzt ihn mit `Decks.issues` in DE/EN/FR. Fehlende Issues, unbekannte Codes,
abweichende Parameter oder unvollständige Schweregradlisten scheitern mit
`deck_validation_issue_contract_invalid`. Es gibt keine Regexübersetzung und
keinen Rückgriff auf rohe Diagnosesätze. Deckübersicht und lokale
Matchstartdetails verwenden denselben Formatter; JSON erhält alle Parameter.
Das I18N-Gate schützt diese beiden Consumer zusätzlich gegen direkten Zugriff
auf rohe Validierungsarrays. V0-Demo-Snapshots wurden einschließlich ihrer
Validierungsmetadaten und Prüfsummen neu erzeugt; alte Hashes werden nicht
über einen Kompatibilitätspfad angenommen.
