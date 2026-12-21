# Öffentliche Serverübersicht

Die Übersicht gehört zur gemeinsamen Spieleroberfläche von LAN und privater
Internet-Beta. Start- und Match-Kopfzeile verwenden dieselbe Komponente.
Auf dem Startbildschirm ist die Übersicht offen, im Match standardmäßig
eingeklappt. Die Servermeldung ist unabhängig vom Bereich erreichbar.
Sie lässt sich auf ein Megafonsymbol reduzieren. Änderungen an Text,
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
  Konto-, Sitzungs-, Match- oder Verbindungskennung wird ausgegeben.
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

## Lebenszeichen und Abmeldung

Der Spielclient sendet alle acht Sekunden und zusätzlich bei Rückkehr zum Tab
ein Lebenszeichen mit einer undurchsichtigen Tab-Kennung. Beide Kopfzeilen im
selben Tab nutzen dieselbe Kennung. Der Server hält die zugehörige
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
