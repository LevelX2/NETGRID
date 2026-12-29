# Sealed – spielbare Einzelpartie (S3)

> **Überholter Zwischenstand.** Für Bot-Auswahl, Deckbau und Start gilt
> [SEALD 1](sealed-mvp.md#partie-und-serie). Die Auswahl des Spielbots
> erfolgt inzwischen in der Startmaske. Zur Entfernung nach Freigabe vorgesehen.

S3 schließt die [private Vorbereitung aus S2](sealed-session-s2.md) an
den normalen Matchstart an. Ein angemeldeter Mensch spielt eine private
Unlimited-Einzelpartie mit fest zugeteilter Seite gegen einen Bot. Die
Startmaske bietet auf der Corp-Bot-Seite OldBoy (Standard) und Maestro
(experimentell); auf der anderen Seite den vorhandenen Runner-Bot. S3
baut keine zweite Spiel- oder Bewertungsarchitektur.

## Persönlich ausprobieren

1. Im eigenen lokalen Teststand S1, S2 und S3 in dieser Reihenfolge anwenden,
   Konflikte prüfen; normaler Projektstart aus dem lokalen Hauptcheckout
   gemäß Runbook, kein Server/VPS-Update.
2. Anmelden, Neues Spiel → Sealed. Für den ersten Versuch zehn Original-
   Booster und Original Vital wählen (150 Booster- und 14 Zusatzkarten),
   feste Corp- oder Runner-Seite (oder Los vor Deckbau), Einzelpartie.
3. Pool zuteilen, eigenes Deck im vorhandenen Editor speichern und
   registrieren: mindestens 45 Karten; bei genau 45 Corp-Karten mindestens
   18 Agendapunkte. Keine Karten aus fremdem Pool oder dem persönlichen
   Constructed-Deck übernehmen, die nicht tatsächlich vorhanden sind.
4. Im Deckeditor als Runner OldBoy oder Maestro wählen und auf
   „Sealed-Partie starten“ klicken. Als Corp spielt man gegen den
   vorhandenen Runner-Bot. Der Deckbau-Bot baut
   sein Deck einmal aus seinem privaten Pool. Normale Mulligan-, Zug-,
   Sieg- und Replay-Regeln gelten. Eine abgebrochene Antwort beim Start
   führt bei erneutem Aufruf nicht zu einer zweiten Partie; die bereits
   angelegte Partie in „Meine Spiele“ öffnen, sofern dort verfügbar.

## Deckbau und Autorität

`packages/ai/src/sealed-deckbuild.ts` ist ein eigener **Vorbereitungsowner**:
nur kanonische eigene Besitzmengen, Seite, zugelassene Set-Union, privater
Deckbau-Seed und Bauauftrags-/Versionsbindung. Keine gegnerische Hand,
kein gegnerischer Pool, kein GameState, keine LegalActions. Die vorhandenen
CardSpecs, Support-Hints, First-Blood-Fakten, Breaker-Abdeckung und
Corp-Funktionen liefern Rollen und Kosten. Agendapunkte und Deckgröße führt
der bestehende Deckvalidator. Bot-Unterstützung ist Pflicht; Richtwerte
für Wirtschaft/ICE und finanzierbare Breaker-Abdeckung sind Planungsziele,
keine zusätzlichen Sealed-Verbote. Bei knappen Pools kann die resultierende
legale Liste Rollendefizite aufweisen; Kosten für eine neutrale Reise-
Referenz sind keine tatsächlichen Engine-Quotes und keine Stärke-Garantie.
Keine nachträgliche Poolkorrektur, keine Fremdkarte, kein Ersatzdeck.
Ähnlich geeignete Alternativen werden mit separater, versionierter
reproduzierbarer Gewichtung variiert. Ein unmöglicher Bau blockiert den
Start mit generischer sicherer Diagnose.

`SealedSessionService.prepareSoloStart` lädt erst die autorisierten
menschlichen Frozen-Snapshots über `prepareForStart` und dann ausschließlich
den eigenen Bot-Pool. Der private HMAC-Kontext umfasst Deckbauversion,
Session, Slot und Seite, unabhängig von Booster-/Zuteilungs- und Spielzufall.
Die Bot-Registrierung sichert den geprüften unveränderlichen Snapshot,
Pool-ID, Deckbauversion, gewählte Corp-Variante und reservierte Match-ID
in `sealed_bot_registrations`. Beim erneuten Start werden aktuelles
Format, Besitz, Printing und Snapshot erneut geprüft. Der normale
`POST /api/matches` erfordert Account/Origin/CSRF, eine explizite Sealed-ID
und keine fremden Deck-/Seed-Eingaben. Seite, Format, Set-Union und Siegziel
werden serverseitig gebunden; unvereinbare Angaben werden abgewiesen.
Normale Account-/Beta-Zulassung und Accountbindung bleiben wirksam.
Der Server sperrt die reservierte Match-ID während der Existenzprüfung
und der ersten Speicherung. So kann selbst bei zwei gleichzeitig geöffneten
Tabs nur ein Start gelingen. Bei verlorenem Startresultat wird die vorhandene
Accountbindung bei Bedarf wieder vervollständigt. Das Spielbot-Profil ist von der Deckauswahl getrennt.

Die herkömmliche Constructed-Paarauflösung verlangt pro Teilnehmer
zwei Decks. S3 speichert dagegen nur die tatsächlich benötigten aktiven
Corp-/Runner-Snapshots über `privateSealedSolo` (normaler Match-Record und
private SQLite-Decktabelle). Kein ungespieltes Standarddeck als Platzhalter.
`assignedDeckSnapshot` bindet die aktive Seite an den korrekten Slot,
auch für normalen Bot-Input, Decksymbole, eigene Analyse und
private Replay-/Performance-Nachweise. Die Engine erhält die üblichen
DeckDefinitionen und verwendet normale Spielzustände, LegalActions und
PlayerActions. Kein neuer RNG- oder StateHash-Vertrag. Gegenseitige
private Decklisten und Seed bleiben verborgen, normale eigene Sicht bleibt
erhalten. `recreate` einer bereits gestarteten Sealed-Partie wird bis S5
gesperrt statt auf Constructed zurückzufallen.

## Anschlusspunkte und noch offene Etappen

Der umgesetzte gemeinsame Account-/Speichervertrag und PvP-Start sind
in [S4](sealed-persistence-s4.md) dokumentiert.

Die Side-Swap-Vorbereitung aus S2 bleibt verfügbar; deren tatsächlicher
Spielstart sowie Wiederholungsserien und Deckwechsel sind S5. S4 ergänzt
den gemeinsamen dauerhaften Account-/Encounter-/Speicherplatzvertrag,
PvP und Langzeit-Pausen. S3 behauptet weder diese Funktionen noch eine
Balance der Produkte; die Stichprobe von Pool-/Deck-Bauten, automatisierte
Spiele und echte Menschenpartien werden in den Abnahmebelegen separat
ausgewiesen. Der Codepfad ist vollständig, die menschliche Erprobung und
echte Browserbedienung bleiben gesonderte lokale Abnahmeschritte.
