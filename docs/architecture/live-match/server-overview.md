# Öffentliche Serverübersicht

Die Übersicht gehört zur gemeinsamen Spieleroberfläche von LAN und privater
Internet-Beta. Start- und Match-Kopfzeile verwenden dieselbe Komponente.
Unter „Spiele“ stehen die Spielerreihe und der Serververlauf unterhalb des
Hauptmenüs. Wartende stehen zuerst, danach bleibt die Reihenfolge stabil.
Zunächst sind bis zu zehn Spieler mit vorhandenem Profilporträt sichtbar.
Weitere Einträge lassen sich dort aufklappen. In anderen Ansichten klappt
die Spielerzahl ein Feld direkt unter dem Knopf auf. Ein zweiter Druck auf
den Knopf, ein Klick daneben oder Escape schließt es. Es liegt über dem Inhalt
und verschiebt weder Hauptmenü noch Spielfeld. Das Feld zeigt alle Spieler,
gruppiert nach Wartenden, Spielenden, Zuschauenden und übrigen Anwesenden.
Liste und Verlauf
scrollen am Rechner getrennt, auf schmalen Bildschirmen gemeinsam.
Der Verlauf zeigt zunächst zehn Ereignisse mit Uhrzeit einschließlich Sekunden.
Ältere Ereignisse werden seitenweise bis zur Grenze von 100 nachgeladen.
Meldungen bleiben auch bei geschlossenem Bereich sichtbar.

Die Servermeldung lässt sich auf ein Megafonsymbol reduzieren. Änderungen an Text,
Wichtigkeit oder Zielzeit öffnen sie erneut. Der laufende Countdown
ändert den Klappzustand nicht. Im Warteraum liefert die Platzabfrage
die aktuelle Meldung direkt, ohne Abruf der Spielerliste.
Die zusätzlich vorhandene Update-Anzeige bleibt zuständig für den Countdown
des Update-Dienstes. Sie startet oben mit Abstand zur Spielerleiste und lässt
sich am Griff mit Maus, Touch oder Pfeiltasten verschieben. Pos1 am Griff
setzt die Position zurück. Der Pfeil reduziert die Anzeige auf Titel und
Countdown. Die Position und der Klappzustand gelten für den jeweiligen
Termin. Beim Wechsel wird der Hinweis zur Wiederverbindung ausgeklappt.
Bei derselben Zielminute bleibt der manuelle Text
sichtbar und nur der Update-Dienst zeigt die Restzeit. Bestätigte Termine,
Verschiebungen und Absagen werden aus den Antworten des Update-Dienstes
übernommen. Die Übersicht startet oder stoppt keinen Betriebsvorgang.
Wichtige Meldungen bleiben auch bei ausgeblendeter Spielkopfzeile erreichbar.
Bei ausgeschalteter Fixierung bleibt die Kopfzeile für die Dauer einer wichtigen
ausgeklappten Meldung oben. Warnungen vor Platzverlust stehen in der
Kopfzeile. Ohne Platz gilt der [Warteraum](../../runbooks/closed-beta-player-access.md#warteraum).

## Spielersicht

- Die Antwort an den Spielclient enthält nur Serverzeit, sichtbare Namen mit
  Gastkennzeichnung, den jeweiligen öffentlichen Spielstatus, bis zu 100
  Ereignisse (neueste zuerst) und eine gegebenenfalls aktive Meldung.
  `selfIndex` bezeichnet nur die eigene Zeile dieser Antwort. Bei fehlender
  Zuordnung ist der Wert `null`. Der Name ist kein Identitätsnachweis. Keine
  Konto-, Sitzungs- oder Verbindungskennung wird ausgegeben, Matchkennungen nur
  für eigene laufende Partien mit [Zuschauern](#zuschauer).
- Eine Person zählt einmal. Im LAN sind unterschiedliche Gastsitzungen auch
  bei gleichen Namen getrennt; angemeldete Konten und lokale Profile werden
  unabhängig von Tabs und Geräten zusammengefasst. Identität, Name und
  Spielzugang stammen aus der Serveranbindung, nicht aus dem Browser-Payload. Ein
  noch namenloser LAN-Gast wird neutral gekennzeichnet. Ein Gastname kann
  aus einer tatsächlich veröffentlichten Partie übernommen werden, nie
  aus einem privaten Match. Ohne Internet-Spielplatz gibt es ausschließlich
  serverweite Meldungen, keine Spielerliste oder Ereignisse.
- Ein privates Match ist keine Datenquelle dieser Übersicht. Insbesondere
  bleibt der Spieler einer sichtbaren offenen Lobby auch dann als wartend
  sichtbar, wenn er parallel in einer privaten Partie übt. Öffentliche
  Matchstatus und Ergebnisnamen müssen aus dem öffentlichen Matchvertrag
  abgeleitet werden. Der Tracker entfernt die Matchsignale, wenn der
  Server eine bisher sichtbare Partie als privat kennzeichnet.
- Die LAN-Wartungsseite für Konten und die Internet-Administration verwenden
  dasselbe Formular und denselben Meldungsspeicher je Server. Der Server
  protokolliert Änderungen direkt beim Speichern, auch zwischen Abrufen.
  Er lehnt vergangene Zielzeiten ab. Beim Ablauf verschwindet die Meldung
  automatisch. Uhrzeiten folgen wie beim Update der lokalen Gerätezeitzone.
  Die Restzeit verwendet die mit jedem Abruf abgeglichene Serverzeit.
- Bei öffentlichen KI-Partien erhält der Client die Seiten der KI für
  die Übersetzung der Ereignisse und gegebenenfalls des Siegers. Die
  Spielerliste zählt Menschen. Private Übungspartien ändern weder den
  sichtbaren Wartestatus noch den Serververlauf.

## Unterbrochene Partien

Fehlt eine erforderliche menschliche Spielverbindung, entfallen der
öffentliche Eintrag und die laufende Zählung nach der konfigurierten
Ausblendfrist. Bei Inaktivität und vereinbarter Pause geschieht das mit
der Unterbrechung. Das gilt auch, wenn das Gegenüber noch verbunden ist.
Die Konto- und Menüpräsenz wird unabhängig davon ermittelt.

`GET /api/public/matches/:id/spectator` liefert dann versioniert nur
`interrupted` ohne Spielstand. Offene Zuschaueransichten erhalten keine
weiteren Spielstände. Erst die [erfolgreiche Wiederaufnahme](README.md#spielunterbrechung-und-wiederaufnahme)
stellt den vorher erlaubten Zugang wieder her. Gründe, Fristen und die
persönliche Liste erklärt die [Spielerverwaltung](spielerverwaltung.md).

## Zuschauer

- Jede Abfrage der Zuschaueransicht hält den Zuschauer 12 Sekunden lang als
  solchen fest. Eine geschlossene oder verdeckte Ansicht läuft von selbst ab.
  Der Status „Schaut zu“ steht hinter „Im Spiel“ und „Wartet auf Gegner“ zurück
  und nennt das angesehene Spiel nicht.
- Nur Teilnehmende einer Partie erfahren, wer ihr zuschaut. Die Zusammenfassung
  enthält dafür `spectatorCounts` und die Details `spectators`, jeweils nach
  Kennung der eigenen laufenden Partien. Die Zeilen selbst sind für alle gleich.
- Der Client zeigt im Spielerknopf ein Auge mit der Zahl für die Partie auf dem
  Bildschirm. Im Aufklappfeld stehen diese Zuschauer zuerst unter „Schaut bei
  dir zu“ und tragen dasselbe Auge. Ohne Zuschauer erscheint nichts.
- Zuschauer erzeugen keine Ereignisse im Serververlauf. Die Zuschaueransicht
  weist darauf hin, dass die Spieler sie sehen. Im Backend lautet der Bereich
  des Kontos „Schaut zu“.

## Lebenszeichen und Abmeldung

Im LAN sendet der sichtbare Spielclient alle acht Sekunden sowie bei Rückkehr
ein kompaktes Lebenszeichen mit einer undurchsichtigen Tab-Kennung.
Auch Hintergrundtabs halten nur die kleine LAN-Präsenzmeldung aufrecht.
Auf dem VPS trägt die bestehende Betapräsenz die kompakte Zusammenfassung.
Ein zusätzlicher regulärer Präsenzabruf der Übersicht entfällt für Spielberechtigte.
Beide Kopfzeilen im selben Tab nutzen dieselbe LAN-Kennung.
Der Server hält die zugehörige
Verbindung standardmäßig bis zu 30 Sekunden nach dem letzten Lebenszeichen.
Einzelne ausgefallene Tabs erzeugen deshalb keinen Austritt, solange
mindestens ein Lebenszeichen für dieselbe Person gültig ist. Im LAN ersetzt
ein Profilwechsel die bisherige Browserzuordnung. Eine zweite Anmeldung
desselben Profils auf einem anderen Gerät bleibt erhalten. Unabhängige
anonyme Gastsitzungen sind auch bei gleichem Namen getrennte Spieler.
Bei Abmeldung oder
Entzug des Spielzugangs darf die Serveranbindung den Eintrag sofort entfernen.
Die kurze Frist für die Anzeige ist unabhängig von der Fünf-Minuten-Reservierung
der Spielplätze; ein Lebenszeichen ist keine Bedienung und verlängert keine
Inaktivitätsfrist.

Die Verbindung zum Server kann ausfallen, ohne dass die gesamte Anwendung oder
ein Match beendet ist. Ein vorher geladener Stand wird in diesem Fall als
unterbrochen bezeichnet und nach Rückkehr neu geladen. Bei einem
Berechtigungsverlust wird dieser Stand verworfen, nicht weiter angezeigt.

## Laufzeit und Prüfung

Der Tracker führt den begrenzten Verlauf im aktuellen Serverprozess. Ein
neuer Serverprozess hat seine eigene Übersicht und meldet seinen Start.
Die letzte bekannte Release-Buildnummer bleibt getrennt davon in der
Serverdatenbank erhalten. Ein Versionswechsel wird nur beim Start mit einer
anderen bestätigten Buildnummer angenommen, nicht allein aus einem
fehlgeschlagenen Poll. Die Übersicht ist kein
dauerhaftes Betriebsarchiv, kein Lobbychat und keine Partienchronik.

Die Tests `server-overview.test.ts` prüfen Mehrfachverbindungen, Trennungsfrist,
Gäste mit gleichem Namen, private und öffentliche Matchdaten, widerrufene
Sichtbarkeit, Meldungen und die Grenze von 100 Ereignissen. Der Firefox-Test
`server-overview.spec.ts` nutzt eine lokale synthetische Antwort und rendert
beide vorhandenen Kopfzeilen in Desktop- und Mobilansicht. Er prüft
Spaltenwechsel, horizontale Bildschirmgrenzen, Wiederverbindung, die eigene
Zeile, die gemeinsame Zielminute mit dem Update-Dienst und sichtbare
Meldungen bei geschlossener Übersicht in allen drei Sprachen. Die HTTP-Tests
`beta-overview-http.test.ts` und `beta-admission-http.test.ts` prüfen
Gastsitzungen und Profile im LAN, die Trennung von Wartenden und Spielenden,
öffentliche Ereignisse, private Übungspartien und den Seitenwechsel in Serien.

Der öffentliche Countdown liest nur den aktiv geplanten Wechsel aus dem
bestehenden Update-Notice-Vertrag. Kanäle, Paketkennungen, Fortschritt,
Downloadfehler und Berechtigungen bleiben ausschließlich in der administrativen
Ansicht. Paketvorbereitung ohne Termin ist keine öffentliche Ankündigung.


## Versionsstände, vorbereitete Daten und Listen

Spieler, Verlauf und Meldung haben getrennte Versionsstände. Ein Prozesswechsel
ändert die Übersichtsepoche. Die öffentlichen Zeilen werden je sichtbarer
Änderung einmal aufbereitet. Der persönliche Eigenindex wird getrennt ergänzt.
Die kleine Zusammenfassung enthält Anzahl, Versionen, Meldung und Serverzeit.
Nur ein sichtbarer Bereich mit geändertem Stand fragt die Details ab. Der Verlauf
übernimmt neue Ereignisse anhand seines letzten Ereignisses. Neustart,
veralteter Cursor oder widerrufene Sichtbarkeit verlangen einen neuen Abschnitt.
Ein fehlgeschlagener Detailabruf wird bei weiterhin sichtbarer, berechtigter
Übersicht nach 15 Sekunden erneut versucht, auch wenn sich die Version nicht
geändert hat. Rechteverlust entfernt die zugänglichen Details.

Öffentliche Spiele werden bei sichtbarer Ansicht alle 15 Sekunden geprüft,
eigene aktive Spiele pro Konto alle 30 Sekunden. Änderungen an privaten Partien
verändern weder die öffentliche Liste noch ihren sichtbaren Versionsstand.
Jeder Abruf prüft Berechtigung und aktuelle Spielzuordnung. Gemeinsame Caches
enthalten keine privaten Kontolisten. Hintergrundtabs pausieren Listenabrufe.
Profilwechsel überträgt nur die geprüfte Porträtkennung, keine Bildbytes.

Die gezielten Browserprüfungen in `server-overview-component.spec.ts` decken
Erweitern, ältere Ereignisse und Fehlererholung ab. `server-overview.spec.ts`
rendert zusätzlich den vollständigen Start-/Match-Kopf und prüft Menüposition,
Aufklappfeld, Meldung und Rechteverlust in DE/EN/FR. Beide verwenden synthetische
Antworten und vorhandene Styles. Dies ist kein Lastnachweis für den VPS.

## Namen und kompakter Spieltransport

Neu vergebene Konto-Anzeigenamen werden in NFC normalisiert und haben 2 bis
12 Unicode-Buchstaben oder Dezimalziffern mit einem Buchstaben am Anfang.
Unsichtbare Steuerzeichen sind ausgeschlossen. Groß-/Kleinschreibung bleibt
sichtbar, kanonischer Unicode-Vergleich verhindert doppelte Kontonamen.
Die SQLite-Transaktion prüft den Konflikt vor dem Einlösen der Einladung.
Unveränderte Bestandsnamen bleiben erhalten. Anmeldenamen und systemseitige
LAN-Gastbezeichnungen haben ihre bestehenden getrennten Zuständigkeiten.

Der optionale WebSocket-Vertrag `state_update_view_delta_v1` wird beim Join
vereinbart. Die Differenz entsteht ausschließlich aus den bereits autorisierten
Sichten derselben Partie, Seite und Socketbindung. Sie kann geänderte Felder
setzen und optionale Felder entfernen. Der Empfänger prüft Versionsfolge und
den bestehenden Chronikanker. Eine fehlende oder falsche Basis erfordert die
vollständige Neusynchronisierung. Die UI-Eingabe-/HTTP-Überlagerung ist keine
Basis für ausgelassene Transportfelder. Der Server sendet die Differenz nur,
wenn sie tatsächlich kleiner ist. Ungeeignete Mehrschrittantworten bleiben
vollständig. Aktionen und Quittungen werden weiterhin sofort gesendet.

Die Messung `apps/server/live-transport-baseline.mjs --view-delta --extended`
vergleicht echte Loopback-Socket-Aktionen mit der bisherigen Chronikdifferenz
aus genau denselben Sichten. Sie prüft beide rekonstruierten Sichten gegen
separat angefragte Vollantworten sowie Replay und Zustandshash. Die Bytewerte
zählen Quittung und beide Seiten gemeinsam. Die Zielgröße 10–15 kB je Aktion
ist kein Höchstwert für späte Spiele oder mehrschrittige KI-Antworten.
