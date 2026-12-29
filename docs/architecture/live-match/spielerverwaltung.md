# Spielerverwaltung

Stand 29.12.2026 · Führende Projektseite für den Kontobetrieb

Die Spielerverwaltung regelt, wer auf den Server darf, wer gerade spielt
und welche Partie später fortgesetzt werden kann. Die Anzeige „Jetzt online“
zählt verbundene Spielende. Sie können etwa gerade im Deck-Editor arbeiten.
„Laufend“ zeigt dagegen die öffentlich zugänglichen laufenden Partien.
Eine verlassene Partie soll aus der öffentlichen Liste verschwinden, ohne
dass ein kurzer Netzausfall den Spielstand kostet.

Die Seite beschreibt den Kontobetrieb für Partien zwischen Menschen und
gegen den Computer. Die [Wiki-Hilfe](../../wiki/FAQ-and-troubleshooting.md#what-should-i-do-after-a-disconnect)
führt Spielende durch die Rückkehr. Die [Oberflächenrichtlinien](../ui/ui-structure-guide.md#einstellungen-dialoge-und-erneutes-laden)
regeln die Menüführung. Für den Betrieb von Simulationen gelten die
[Servergrenzen](../../runbooks/closed-beta-player-access.md).

## Vom Konto zur Partie

| Was wird verwaltet? | Was die Zuordnung bewirkt |
| --- | --- |
| Konto und Anmeldung | Das Konto verbindet Profil, Decks und persönliche Spielhistorie auf dieser Installation. Die Anmeldung gilt für eine Sitzung. Unter „Profil“ lässt sich auch der Zugang auf allen Geräten beenden. |
| Spielerplatz | In der Internet-Beta teilen sich die Tabs und Geräte eines Kontos einen Platz auf dem Server. Wer ihn verliert, bleibt angemeldet und kann erneut Einlass anfordern. |
| Aktive Partie | Die aktive Zuordnung belegt einen Teil des persönlichen Spiellimits. Eine private Übung gegen den Computer während der Wartelobby hat beim Start der Begegnung zwischen Menschen Nachrang. |
| Teilnahme | Die Bindung der Spielenden an ihre Begegnung bleibt auch bei getrenntem Browser bestehen. Sie bestimmt, wer den Spielstand unter „Meine Spiele“ sehen und fortsetzen darf. |
| Speicherplatz | Eine gespeicherte Begegnung bleibt für ihre Frist verfügbar. Sie bindet für diese Dauer weder einen Spielerplatz noch einen aktiven Computergegner. Für eine Serie zählt die Begegnung einmal je beteiligtem Konto. |

### Zugang und Identität

Lokal und im LAN kann der Betreiber Profile mit oder ohne Passwort
oder den Zugang per Einladung wählen. Im Internetprofil steuert die
Administration getrennt, ob Registrierungen zulässig sind, ob eine
Einladung nötig ist und ob eine bestätigte E-Mail-Adresse verlangt wird.
Eine Kontoeinladung wird einmal eingelöst. Eine Einladung zu einer
privaten Partie gibt Zugang zu genau dieser Begegnung.

Beim Beitritt übernimmt der Server den öffentlichen Anzeigenamen aus
dem Profil. Die Kontobindung bleibt intern. Anmeldename, Konto-ID und
Sitzungsdaten gehören weder in den Spielzustand noch ins Replay oder in
die öffentliche Ergebnisliste. Der [Kontobetrieb](../../runbooks/account-alpha-operations.md#zugangsmodi)
beschreibt die Zugangsmodi, [Einladungen und Passwortwechsel](../../runbooks/account-alpha-operations.md#einladungen-und-resets)
sowie [Sicherung und Wiederherstellung](../../runbooks/account-alpha-operations.md#backup-und-wiederherstellung).

### Einlass und Abmeldung

Der Betreiber kann den Einlass und den Start neuer Partien getrennt
steuern. Bei voller Belegung erhält jedes wartende Konto einen Eintrag.
Priorisierte Konten kommen zuerst, innerhalb jeder Gruppe zählt die
Ankunftszeit. Ein Platzangebot bindet Kapazität bis zur Annahme oder zum
Ablauf. Ein Admin kann auch bei Vollbelegung verwalten, braucht zum Spielen
aber ebenfalls einen Platz. Die [Beta-Anleitung](../../runbooks/closed-beta-player-access.md#administration)
erklärt die getrennten Zähler für Konten, Plätze und Wartende.

Im Hauptmenü beendet **Abmelden** rechts neben „Profil“ die aktuelle
Sitzung. Auf kleinen Bildschirmen zeigt der Knopf nur das Symbol mit
zugänglicher Beschriftung. In einer laufenden Partie führt der Weg über
„Profil“ mit Bestätigung. Meldet sich das letzte verbundene Gerät ab,
wird der Spielerplatz sofort frei. Wer den Browser schließt, löst die
Verbindungsfristen aus. Beide Vorgänge lassen den Spielstand zunächst
bestehen. Eine Pause oder Aufgabe erfordert eine eigene Entscheidung.

## Was geschieht mit der Partie?

| Anlass | Sichtbarkeit und Uhr | Fortsetzung |
| --- | --- | --- |
| Kurze Trennung | Während der Rückkehrzeit kann die Partie noch öffentlich erscheinen. Die geltenden Uhrregeln bleiben wirksam. | Die bestehende Sitzung kann sich wieder verbinden. Eine bereits übermittelte Spielaktion wird nicht wiederholt. |
| Längere Trennung | Sobald eine erforderliche menschliche Spielverbindung lange genug fehlt, verschwindet die Partie aus der öffentlichen Liste und dem Zuschauerzugang. Das gilt auch, wenn der andere Mensch noch wartet. | Unter „Meine Spiele“ stehen Grund und verbleibende Frist. Die technische Unterbrechung garantiert keinen Stillstand der Spieluhr. |
| Inaktivität | Der Server warnt den Menschen, dessen Entscheidung aussteht. Ohne Rückmeldung unterbricht er die Partie. Warten auf den Gegner, Zuschauer oder Hintergrundabfragen sind keine eigene Entscheidung. | Der Zeitpunkt der Unterbrechung bestimmt die Rückkehrfrist. Die Spielart und bei Computergegnern der Fortschritt bestimmen ihre Dauer. |
| Bewusstes Speichern | Gegen den Computer genügt „Partie bewusst speichern“ mit Bestätigung. Bei zwei Menschen wählt einer unter „Partie“ den Eintrag „Pause anfragen“. Sobald alle erforderlichen Bestätigungen vorliegen, halten die Uhren an und der aktive Platz wird frei. | Die gespeicherte Begegnung bleibt privat erreichbar. Bei zwei Menschen müssen beide die Fortsetzung ausdrücklich bestätigen. |

**Wenn das Gegenüber verschwindet.** Der verbleibende Spieler sieht die
Wartezeit und den spätesten Rückkehrtermin. Sobald der Server es erlaubt,
kann er ohne Wertung abbrechen, weiter warten oder zur Übersicht zurückkehren.
Kehrt das Gegenüber zurück, entfällt das Abbruchrecht für diesen Ausfall.
Fehlen beide, gewinnt dadurch niemand. Ein bereits eingetretener regulärer
Zeitablauf hat Vorrang. Die [Spieluhr](player-clock-grace-period-contract-2026-05-19.md#sichtbarkeit-bei-mensch-gegen-ki)
behandelt die Sichtbarkeit des menschlichen Tabs gegen den Computer gesondert.

**Wenn die Partie versehentlich gestartet wurde.** Gegen den Computer ist
der bestätigte Abbruch ohne Wertung möglich, bis eine der beiden Seiten
erstmals regulär handelt. Starthand, Mulligan und erstes Pflichtziehen der
Korp gehören zur Vorbereitung. Eine Zurücknahme stellt das Abbruchrecht
nicht wieder her. Nach Verbindungsverlust wird eine noch ausstehende
Computerentscheidung nicht mehr angewandt.

**Wenn die Frist endet.** Ein wertungsfreier Abbruch erscheint in der
persönlichen Historie mit Grund. Er vergibt keinen Sieg, keine Niederlage
und keine neuen Serienpunkte. Bereits abgeschlossene Spiele behalten ihre
Wertung. Eine betroffene laufende Serie endet ohne Gesamtsieger. „Aufgeben“
bleibt eine gewertete Entscheidung. Für die [Lobby vor Spielbeginn](README.md#verbindung-in-lobby-und-partie)
und die [Zeit zwischen Serienspielen](README.md#fortsetzung-einer-matchserie)
gelten eigene Fristen.

## Fristen und Kapazitäten

Die folgenden Werte sind einstellbare Vorgaben des Quellstands. Für eine
konkrete Partie zählt der vom Server zugesagte Termin. Eine Frist läuft ab
dem festgestellten Ausfall, bei einer vereinbarten Pause ab der letzten
erforderlichen Zustimmung. Ausblendung, Abbruchrecht und Spielende werden
nicht addiert. Weitere Trennungen während desselben Ausfalls, Listenabrufe
oder ein Neustart verschieben den Termin nicht.

| Einstellung | Vorgabe | Bedeutung |
| --- | ---: | --- |
| Spielerplätze der Beta | 20 | Getrennt von der Zahl angelegter Konten und vom serverweiten Limit für neue Computerspiele. |
| Angebot im Warteraum | 90 Sekunden | So lange kann das ausgewählte Konto den angebotenen Platz annehmen. |
| Platzreservierung bei Trennung | 5 Minuten | Gilt für Platz oder Warteposition nach der letzten Verbindung. Eine bestehende längere Platzbindung kann Vorrang haben. |
| Warnung und Platzfreigabe | Menü 13 / 15 Minuten, Computerpartie 20 / 25 Minuten | Betrifft den Einlass. Bei Partien zwischen Menschen greift die Menügrenze nicht. |
| Ausblendung bei Verbindungsverlust | 30 Sekunden | Gilt für die öffentliche Liste, die laufende Zählung und das Zuschauen. |
| Computerpartie vor / nach der ersten regulären Aktion | 5 Minuten / 24 Stunden | Technische Rückkehrfrist für die menschliche Seite. |
| Freiwilliger Abbruch bei fehlendem Gegner | 5 Minuten | Nur bei zwei Menschen und nur solange die Partie noch fortsetzbar ist. |
| Technische Unterbrechung zwischen Menschen | 48 Stunden | Reguläre Rückkehrfrist. Nur bei Verbindungsverlust und vollem Speicher gilt die kurze Sonderfrist. |
| Verbindungsabbruch bei vollem Spielspeicher | 5 Minuten | Eigene kurze Frist für die Partie zwischen Menschen. |
| Warnung und Unterbrechung bei ausstehender Entscheidung | 25 / 30 Minuten | Betrifft die Partie. Die Platzfreigabe bei Computerpartien kann bereits früher greifen. |
| Aktive Spiele | 1 je Konto | Eine gemeinsame Wiederaufnahme verdrängt auch bei höherem Limit keine andere laufende Partie. |
| Gemeinsamer Spielspeicher | 5 Plätze je Konto | Constructed und Sealed teilen sich die Plätze. Für gespeicherte Solopartien gilt innerhalb dieser Grenze zusätzlich das Limit von 1. |
| Bewusste Speicherung | 100 Tage | Gilt für neue Speicherzusagen. Bei Sealed kann schon die Vorbereitung einen Platz reservieren. |

Das kurze Zeitfenster für die Bestätigung beider Seiten bei der
[Wiederaufnahme](#wiederaufnahme-und-zuständigkeiten) ist im Server
festgelegt. Es gehört zu den technischen Schritten beim Verbinden und
ist keine einstellbare Aufbewahrungsfrist.

Die [Platzverwaltung](../../../apps/server/src/beta-player-admission.ts)
und die [Unterbrechungsrichtlinie](../../../apps/server/src/match-interruption-policy.ts)
führen die Vorgaben. Die [Serversteuerung](../../runbooks/closed-beta-player-access.md#spielunterbrechungen-und-gespeicherte-partien)
erklärt die Bedienung und die Abhängigkeiten. Änderungen wirken auf neue
Zusagen. Eine Senkung verdrängt keine vorhandenen Spielstände.

## Wenn alle fünf Speicherplätze belegt sind

Eine weitere Constructed-Partie kann beginnen. Vor dem Start sieht der
Gastgeber bei vollem eigenen Speicher die aktuelle Belegung und die kurze
Rückkehrfrist. Beim Ausblenden prüft der Server die Belegung beider
Konten erneut. Ein Browserabbruch verschafft keinen zusätzlichen Platz.

Beispiel mit den Vorgaben für eine Partie zwischen zwei Menschen, ohne
Zeitlimit und ohne bereits reservierten Platz.

1. Um 18:00 Uhr geht die Verbindung verloren. Um 18:00:30 Uhr verschwindet
   die Partie aus der öffentlichen Liste. Bis zur Klärung bleibt die aktive
   Zuordnung des Gastgebers belegt.
2. Kehren beide rechtzeitig in die Partie zurück, spielen sie weiter.
   Ist um 18:03 Uhr bei allen Beteiligten Platz verfügbar, kann der Server
   die Unterbrechung speichern. Dann endet die reguläre Frist zwei Tage
   später um **18:00 Uhr**.
3. Ohne Rückkehr und ohne freien Platz endet die Partie um **18:05 Uhr**
   automatisch ohne Wertung. Die bisherigen Spielstände bleiben erhalten.
   Da die beiden Fristen hier gleichzeitig enden, gibt es vorher keinen
   Zeitraum für einen freiwilligen Abbruch.

Die kurze Sonderfrist gilt nur bei Verbindungsverlust zwischen Menschen.
Bei Inaktivität oder einer Computerpartie bleibt bei vollem Speicher die
jeweilige reguläre Frist wirksam. Solange die Speicherung aussteht, bleibt
der aktive Platz belegt.

Ein Speichern auf Wunsch braucht einen verfügbaren Platz. Im gemeinsamen
Speicher zählt bei zwei Konten je ein Platz, auch für den eingeladenen
Spieler. Ein bereits reservierter Sealed-Platz zählt nicht doppelt.
Der technische Name `maxStoredHumanMatchesPerHost` bezeichnet hier das
gemeinsame Kontingent. Identität, Belegung und Ablauf regelt der
[Speichervertrag für Constructed und Sealed](encounter-storage.md).

## Wiederaufnahme und Zuständigkeiten

1. [Meine Spiele](../../../apps/web/features/games/ContinueGames.tsx) zeigt eigene
   öffentliche und private Begegnungen. Ein angezeigter Online-Status,
   ein Zuschauer oder eine Kontoanmeldung allein belegt keine spielbereite
   Verbindung. Ein gespeicherter Stand gehört nicht in den Schnellzugriff
   für die letzte laufende Partie.
2. Der [Webclient](../../../apps/web/features/match-session/useAccountReadySocket.ts)
   bestätigt die Bereitschaft im sichtbaren Fenster. Beim gemeinsamen
   Fortsetzen sollten beide „Spiele“ oder „Meine Spiele“ geöffnet haben.
   Auch wer in genau dieser Partie wartet, kann bereit sein. Eine offene
   Eingabe, ein Dialog oder eine andere Partie kann die Übergabe verhindern.
3. Der [Server](../../../apps/server/src/http-server.ts) prüft beim Fortsetzen
   Kontobindungen, Spielzugang, Version, Erreichbarkeit und freie Konten.
   Bei technischer Unterbrechung kann er beide Seiten zusammen zurückführen.
   Nach einer vereinbarten Pause müssen beide innerhalb von 60 Sekunden
   auf „Fortsetzen“ klicken. Läuft dieses Fenster ab, ist ein neuer
   gemeinsamer Versuch bis zum Speichertermin möglich.
   Ein abgelehnter Versuch startet später keine Partie von selbst.
4. Der [Partiedienst](../../../apps/server/src/multiplayer.ts) stellt den
   bisherigen Stand wieder her. Erst wenn die erforderlichen Spielverbindungen
   stehen, geht die Partie weiter. Scheitert die Übergabe, bleibt die
   ursprüngliche Frist bestehen. Nach Erfolg gilt die frühere Sichtbarkeit.
   Private Partien bleiben privat.

Die [Live-Match-Schnittstellen](README.md#spielunterbrechung-und-wiederaufnahme)
regeln die Übergänge und Fehlerfälle. Die [Serverübersicht](server-overview.md)
regelt Präsenz, öffentliche Ereignisse und Zuschauer. Die Rules Engine
entscheidet weiter über zulässige Spielaktionen. Spielerplatz, Speicherung
und Sitzungswechsel erzeugen keine zusätzlichen Kartenaktionen.

## Prüfstand und Grenzen

Die Kontoabläufe für Unterbrechungen und Abmeldung sind umgesetzt.
Für die gemeinsame Speicherung und die erneute Zustimmung gelten die
[Speicherprüfungen](encounter-storage.md#folgespiel-und-neustart). Der
Quellstand belegt weder die installierte Version noch die eingestellten
Werte eines konkreten Servers.

- [Platzvergabe](../../../apps/server/src/beta-player-admission.test.ts)
  und [HTTP-Zugang](../../../apps/server/src/beta-admission-http.test.ts)
  prüfen unter anderem Warteschlange, Platzverlust und Kontogrenzen.
- [Unterbrechungen](../../../apps/server/src/human-ai-interruption.test.ts)
  und [Wiederbeitritt](../../../apps/server/src/account-match-rejoin-http.test.ts)
  decken Fristen, konkurrierende Rückkehr und wertungsfreie Ergebnisse ab.
- Der [HTTP-Test für beide Zustimmungen](../../../apps/server/src/sealed-s4-http.test.ts)
  prüft das Warten auf die zweite Seite und die Fortsetzung mit den
  bisherigen Uhrwerten.
- Der [Firefox-Test zur Pause](../../../tests/e2e/match-pause-resume.spec.ts)
  prüft zwei Konten und eine Zuschaueransicht. Die erste Bestätigung lässt
  Spielstand, eingefrorene Uhr und Speichertermin bestehen. Erst nach der
  zweiten kehren beide Konten in dieselbe Partie mit derselben Zustandsversion
  zurück und Zuschauer sehen das Spielfeld wieder. Eine andere laufende
  Partie blockiert die Rückkehr. Der gezielte Lauf am 29.12.2026 bestand
  auch die Fälle mit veralteter Version und ungültiger Verbindungskennung.
- Der [Browserfall zur Abmeldung](../../../tests/e2e/menu-logout.spec.ts)
  prüft die getrennten Abmeldewege. Für gezielte Wiederholungen gelten
  die [Testregeln](../../runbooks/testing.md).

**Grenze des Kontobetriebs.** Die gemeinsame Wiederaufnahme benötigt zwei
Kontobindungen. Im ursprünglichen Vergleich gelang die Gast-Rückkehr vor
der Ausblendung, ab der Grenze meldete der Server `match_resume_unavailable`.
Vor einer Freigabe von Gastpartien den Wiedereinstieg mit zwei Gästen und
mit gemischter Besetzung an dieser Grenze erneut prüfen. Eine dauerhafte
Speicherzusage für Gäste ist nicht vorgesehen.
