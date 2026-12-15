# Installationszug und unverhinderbarer Subroutinenschaden

## Wertungssperre im Installationszug

`scoreRestriction: { kind: "not_installed_this_turn" }` bezeichnet eine
Wertungssperre für die Korp. Sie verändert weder Entwicklungsbedarf noch
Agendapunkte und verhindert weder die Entwicklung noch den Diebstahl durch den
Runner. Erster Nutzer ist Synthetic Intelligence (RIP-C010, 1110).

Jede tatsächliche Installation erhält am gemeinsamen Installationsowner den
aktuellen `turnSerial` als privaten `installedAtTurnSerial`-Beleg. Die Karte darf
erst gewertet werden, wenn der aktuelle Seitenzug eine andere Seriennummer hat.
Eine Installation im Runner-Zug sperrt somit diesen Runner-Zug; im folgenden
Korp-Zug ist die Zeitbedingung erfüllt. Ein bloßer Fortwechsel bei durchgehender
Installation erneuert den Beleg nicht. Verlassen der installierten Zone entfernt
ihn; eine Wiederinstallation erzeugt einen neuen Beleg. Derselbe Vertrag gilt
für Installation aus HQ und den tatsächlichen HQ/Fort-Austausch.

`agendaScoreRestrictionMet` ist die gemeinsame Prüfung für LegalAction-Angebot,
Score-Ausführung und Score-Prognose. Ein fehlender oder ungültiger Beleg bei
einer installierten, eingeschränkten Agenda ist ein ungültiger Spielzustand und
wird nicht als frühere Installation interpretiert.

Der Beleg bleibt aus PlayerView und KI-Eingaben ausgeschlossen. Die Korp erhält
stattdessen an aktuelle Karte, Fort und Version gebundene Fakten:

- Installationsprognose: `agendaInstallScoreHorizonQuoteScoreTimingBlockedThisTurn`;
- installierte Agenda: `scoreTimingBlockedThisTurn` in der Fortsetzungsprognose;
- Entwicklungspfad: `conditional_next_corp_turn`, gegebenenfalls mit null noch
  nötigen Entwicklungsmarkern, unveränderten Agendapunkten und ohne Score-Schritt.

Die KI hält damit mehrzügige Entwicklung, aktuelle Wertung und beschleunigte
Wertungspfade auseinander. Vollständige Entwicklung allein erlaubt keine Wertung.
Im nächsten Zug muss sie die neu angebotene Score-LegalAction auswählen.

## Unverhinderbarer gedruckter Schaden

Bei einer gedruckten `damage`-Subroutine ist `preventable` ein verpflichtender
boolescher CardSpec-Parameter. Der vorhandene gemeinsame Vertrag trägt ihn
unverändert über feste und abgeleitete Schadensmengen bis zur Ausführung.
Die Runtime- und Sichtprojektionen verwenden `preventable?: boolean`; eine
fehlende Angabe bedeutet gemäß ihrem bisherigen Vertrag gewöhnlichen,
verhinderbaren Schaden. Ein explizites `false` darf an keiner Grenze verloren gehen.

`preventable: false` überspringt Schadensverhinderung, einschließlich der
AP-Netzschadensreduktion durch Microtech ’Trode Set. Verhinderungsvorräte und
verfügbare Verhinderungskarten werden dafür nicht verbraucht. Ignorieren einer
ganzen Subroutine durch einen anderen Effekt sowie normales Brechen bleiben
eigenständige Regeln und gelten weiterhin. „Nicht verhinderbar“ bedeutet nicht
„nicht brechbar“.

Die übrige Schadensabwicklung bleibt beim bestehenden Damage-Owner: zufälliger
Handkartenverlust, permanenter Hirnschaden (`core`), Handgrößenreduktion, Flatline,
Schadensbelohnungen und etwaige ausstehende Choices. Unterbrochene Begegnungen
setzen danach bei der nächsten tatsächlich offenen Subroutine fort. Ein
Spielende verhindert nachfolgende Subroutinen und spätere Belohnungen.

Arena Champion (RIP-C013, 1113) verwendet nach Programmtrash je einen
unverhinderbaren Core- und Netzschaden. Magnetic Grapple (RIP-C027, 1127)
verwendet unverhinderbaren Netzschaden vor einer eigenen Runende-Subroutine.
Alle drei Schadenssubroutinen sind normal brechbar.

Die öffentliche ICE-Prognose und die positive KI-Datenprojektion erhalten das
Flag. Schadensbewertung und Mitigationsplanung zählen diesen Schaden vollständig
und lassen Schutz für spätere verhinderbare Schadenspakete verfügbar.
Unterschiedlich verhinderbare Subroutinen sind keine austauschbaren Break-Ziele.
Die Chronik ergänzt bei explizitem `false` ihre lokalisierte Beschreibung.

Auch der geschlossene Vertrag für bedingte Fort-Eintrittsprognosen erhält das
Flag ausschließlich bei Schadenssubroutinen. Producer und KI-Decoder verwerfen
falsche Typen oder eine Verhinderbarkeitsangabe auf anderen Subroutinen. Das
statische Eintrittsbudget behält bei verhinderbarem tödlichem Schaden und
nichtleerer unbekannter Runnerhand die offene private Ersatzreaktion; bei
explizit unverhinderbarem Schaden überspringt die Engine dieses Fenster. Native
Gegenfälle mit derselben Arasaka-Handkarte belegen beide Pfade und ihr Replay.

## Nachweise und Quellen

Die CardSpecs referenzieren die Originalpositionen; Regeln und Werte dieser
Ergänzung wurden gegen die vorhandene kuratierte
[RIP-Spoilerliste](../../spoiler/repeat-intrusion-patterns.md) geprüft. Ein neuer
visueller Originalvergleich wurde nicht durchgeführt.

Die nativen Engine- und KI-Tests prüfen Sperre, Wiederinstallation, alternative
Installation, Diebstahl, Trashing, Präventionsgegenprobe, Subroutinenbruch,
Fortsetzung nach Choice, permanentes Handlimit, Flatline und Replay. Die
UI-Tests prüfen die echte Ereignischronik in DE/EN/FR aus beiden Spielersichten.
