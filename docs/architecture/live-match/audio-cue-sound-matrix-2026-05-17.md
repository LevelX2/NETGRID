# Klang im Live-Spiel

Stand 29.12.2026

NETGRID spielt über Web Audio 38 Spielsignale aus 45 lokalen WAV-Dateien ab.
Der Beitrittsruf und kurze Auswahlbestätigungen entstehen direkt im
Browser. Die Zuordnung gilt für beide Spielseiten. Audio verändert
weder Spielzustand noch Replay.

## Aktionen und Folgen

| Spielmoment | Klang | Verhalten |
| --- | --- | --- |
| Menü und Arbeitsbereiche | `beyond-the-firewall.ogg` | 48 Sekunden in Schleife nach der ersten Eingabe. Beim Wechsel zu Spielbrett, Startlogo oder Audio-Labor blendet die Musik aus. In ausgeblendeten Tabs bleibt sie stumm. |
| Beitritt | `playLobbyJoined` | Zwei aufsteigende Tonpaare beim Wechsel vom Warten zur Startbereitschaft oder zum Countdown. |
| Spielbeginn | `match-start` | Vier Töne über dem Anfang von „Beyond the Firewall“ begleiten das Startlogo. Der Akkord setzt nach 600 ms ein. |
| Zugbeginn | `corp-turn`, `runner-turn` | Die Korp erhält einen fallenden Doppelton mit gedämpftem Anschlag, der Runner einen aufsteigenden mit heller Glasresonanz. |
| Ziehen, Pflichtziehen | `draw` | Drei abwechselnde Papiergeräusche. Bis zu fünf Impulse im Abstand von 84 ms, mit abnehmendem Pegel. |
| Credits nehmen | `credit` | Zwei abwechselnde Münzklänge. Ein Einsatz je bestätigtem Gewinnereignis, unabhängig vom Betrag. |
| Creditverlust | `credit_loss` | Absteigende Töne für öffentlich aufgelöste positive `lose_credits`. Normale Kosten und Reservierungen bleiben still. |
| Installation | `install_hidden`, `install_known` | Mechanisches Einrasten nach bestätigter Installation. Verdeckte Slots haben ein gemeinsames Motiv. Eine offene Installation klingt heller aus. |
| Ausbauen | `advance` | Gedämpfter Kontakt mit der ursprünglichen Durterz D–Fis als gemeinsamer Clip, auch bei verdeckter Karte. |
| Event oder Operation | `play` | Kurzer Kartenkontakt. Öffentliche Zieh- und Geldfolgen schließen sich in der Reihenfolge ihres ersten Auftretens an. |
| Fähigkeit, Reparatur | `ability`, `repair` | Ein kurzer Kontakt für die Aktivierung, zwei mechanische Kontakte für die Reparatur. Bei Fähigkeiten haben konkrete Folgen wie Ziehen, eine Auszahlung oder ein Run Vorrang. |
| Rez | `ice-rez`, `rez_card` | Beim ICE schließt ein schwerer Riegel. Andere Karten klingen kürzer und leiser. |
| Run und Encounter | `run-start`, `pump`, `break_subroutine` | Ein Kontakt öffnet den Kanal. Schnelle Verstärkungen werden stufenweise leiser und höher. Beim Brechen wechseln sich zwei kurze Knackgeräusche ab. |
| Run-Ausgang | `jack_out`, `run_stopped`, `run_success` | Beim Rückzug sinkt der Ton ab. Beim erzwungenen Ende fällt ein Riegel ins Schloss. Ein aufsteigendes Motiv bestätigt den Erfolg, auch beim letzten Pass vor dem Zugriff. |
| Zugriff | `access` | Derselbe kurze Scan für jede Karte. |
| Agenda | `agenda-corp`, `agenda-runner` | Beide verbinden den mechanischen Kontakt mit einem Akkord aus „Beyond the Firewall“. Beim Punkten der Korp klingt er tiefer aus als beim Diebstahl. |
| Trash, Virusbereinigung | `trash`, `purge` | Wegschieben einer Karte oder digitaler Bereinigungseffekt. |
| Trace | `trace`, `trace_lock`, `trace_escape` | Ein Ortungsimpuls für das Korp-Gebot. Bei Erfolg schließt ein Riegel, bei Fehlschlag löst sich der Ton nach oben auf. |
| Tags | `gain-tag`, `remove_tag` | Zwei kurze Ortungstöne beim Erhalt, ein fallender Ton beim Entfernen. Ein Signal je bestätigtem Taggewinn, unabhängig von dessen Höhe. |
| Schaden | `damage-net`, `damage-meat`, `damage-core` | Elektrischer Impuls, gedämpfter Schlag oder keramisches Knacken. Zwei Varianten pro Schadensart wechseln sich ab. Bis zu drei leiser werdende Treffer pro Folge derselben Art. |
| Schutz | `shield` | Eine kurze Glasresonanz bestätigt wirksamen Schutz vor Schaden, Tags oder dem Trashen einer installierten Karte. |
| Flatline | `flatline` | Ein stehender Warnton bricht ab, ein Motor läuft aus. Die Wiedergabe verwirft die laufende geordnete Folge und die übrigen Töne des tödlichen Ereignisses. |
| Auswahl | `choice` | Dezente Bestätigung, sofern keine spezifische Folge zu hören ist. |
| Ergebnis | `game-won`, `game-lost`, `game-draw` | Sechs Rufnoten und ein Anstieg in A-Dur, ein Abstieg in fis-Moll oder das Motiv A–H–A für den Gleichstand. |

## Spielbeginn, Seitenwechsel und Ergebnis

Das Startmotiv dauert 2,16 Sekunden. Es beginnt einmal, wenn Startlogo
und Spielbrett zur selben Partie gehören. Der erste empfangene Spielstand
bildet den Ausgangspunkt. Die bis dahin gespielten Züge bleiben still.

Die öffentliche Bestätigung der letzten Mulligan-Entscheidung
(`setupStep` gleich `mulligan` und `setupStatus` gleich `complete`)
eröffnet den ersten Korp-Zug. Danach kennzeichnet `nextTurnSide` den
tatsächlichen Zugwechsel. Muss die aktive Seite noch Karten abwerfen,
erklingt das Motiv erst nach dem letzten Abwurf. Der abschließende
Auswahlklick entfällt. Pflichtziehen, Run und Rückkehr in die Aktionsphase
lösen keinen weiteren Seitenwechsel aus.

Am Zugende können mehrere Quellen im selben Ereignis jeweils einen
Taggewinn auslösen. Jeder bestätigte öffentliche Effekt erhält vor dem
Zugmotiv einen eigenen Einsatz. Eine gleichzeitige Auszahlung bleibt
hörbar. Sind alle Tags automatisch abgewehrt, erklingt einmal der
Schutzklang. Die Anzeige der Effekte spielt die Töne nicht erneut ab.

Bei gemeinsamer Zustellung mehrerer Züge bleibt jeder Wechsel an sein
Ereignis gebunden. Innerhalb desselben Ereignisses liegen erstmals mit
`atTurnStart` bestätigte Ressourceneffekte hinter dem Zugmotiv.
Gleichartige Effekte teilen sich den Klang an der ersten bestätigten Stelle.
Flatline hat auch hier Vorrang.

Das Ergebnis folgt auf das entscheidende Ereignis einer laufenden Partie.
Maßgeblich ist `viewerOutcome` der eigenen Spielseite. Bei abgeschlossener
Serie mit feststehendem Ausgang gilt `viewerSeriesOutcome`, auch wenn
die letzte Partie anders ausging. Das erneute Öffnen eines Endstands
und das Einschalten des Tons nach einem stummen Ergebnis bleiben still.

## Karten und Credits

Eine offene Zahlungsentscheidung bestätigt noch keine Aktion. Beim
Ausspielen eines Runner-Events, Installieren, Trashen und Aktivieren
erklingt der Ton erst nach der Zahlung. Das gilt auch dann, wenn der
Server den ersten Schritt bereits quittiert hat.

Ein positiver öffentlicher Effekt `gain_credits` oder
`take_hosted_credits` löst einen Münzklang aus. Mehrere solche Effekte
im selben Ereignis teilen ihn sich. Einlagen auf einer Karte, Angebote
und Auszahlungen von null Credits erzeugen keinen Münzklang. Bei
Investment Firm zählt nur der bestätigte Betrag `poolCredits` der
abgeschlossenen Verteilung. Das gilt auch, wenn dasselbe Ereignis die
nächste Verteilung öffnet. Kontostände und erwartete Kosten dienen
nicht zur Ermittlung dieser Klänge.

Die Engine verwendet `gain_credit` auch für andere Kartenaktionen.
Beim Rescheduler zählt die tatsächlich nachgezogene Menge. Wenn der
Cowboy Sysop eine Karte ins HQ zurücknimmt, erklingt die Aktivierung.

## Trace, Tags und Schutz

Der Gebotston bleibt bei jedem Betrag gleich, auch bei verdeckten Geboten.
Das Ergebnis braucht ein bestätigtes `traceSuccessful`. Eine noch offene
Link-Entscheidung liefert kein Ergebnis. Erteilt der Trace im selben
Ereignis einen Tag oder beendet er den Run, hat diese Folge Vorrang
vor dem Riegel. Öffnet der erfolgreiche Trace erst eine Abwehrwahl,
erklingt der Riegel. Erst die Entscheidung bestätigt Schutz oder Tag.
Das gilt auch bei gebündelter Zustellung, wenn die Anzeige beides in
einem Fenster zusammenfasst.

Der Schutzklang gilt für eine tatsächlich abgewehrte Menge. Eine
Auswahlmöglichkeit oder ein ungenutzter Schutz erzeugt ihn nicht.
Jeder bestätigte Einsatz kann vor dem nächsten Abwehrfenster erklingen.
Bleibt nach dem Schutz Schaden übrig, folgt der Treffer für den Rest.
Ein tatsächlich erhaltener Tag hat Vorrang vor einem gleichzeitig
abgewehrten Tag. Verursacht der erhaltene Tag Schaden, bleiben beide
Folgen hörbar. Bei Flatline übernimmt ausschließlich das Abschaltsignal.

Die Lautstärkegruppe für Warnungen und Schaden umfasst die drei
Schadensarten, Flatline, Trace, Tag-Erhalt und Schutz. Tag-Entfernung
und Virusbereinigung gehören zu den Spielaktionen.

## Reihenfolge und Abstände

Die neun Run-Signale sind unabhängig spielbar. Die Ereignisverarbeitung
löst sie unmittelbar nach Bestätigung aus. Pausen entstehen durch die
Entscheidungen der Spielenden. Ein Zahlungsfenster für den Run, einen
Breaker, den Rückzug oder den Agendadiebstahl bleibt bis zur Entscheidung
still. Weitergehen und Rez-Verzicht ohne Ergebnis bleiben ebenfalls still.
Bei Vacuum Link erklingt der Rückzug erst mit der bestätigten Wahl
`jack_out`. Wurf, offene Wahl und Rückversetzung bleiben still.
Nach 1,2 Sekunden Pause, einem neuen Run oder einer ICE-Aktivierung beginnt
die Tonhöhe der Verstärkungen wieder auf der ersten Stufe.

Die visuellen Hinweise dürfen mehrere Verstärkungen zusammenfassen oder
dem Zugriff Platz machen. Auch bei ausgeblendeten oder verspäteten
Hinweisen bleiben die Klänge für Karten, Wirtschaft, Runs und Warnungen
in Spielreihenfolge. Das Einblenden wiederholt sie nicht. Bei einer Meldung mit mehreren
Folgen hat Schaden Vorrang vor dem allgemeinen Aktionsklang.

Bei rasch aufeinanderfolgenden Ereignissen lädt die
[WAV-Wiedergabe](../../../apps/web/lib/audio-assets.ts) die Dateien parallel
und plant die Einsätze in Spielreihenfolge. Die Abstände gelten für die
Anfänge der Töne. Ausklänge dürfen sich überlappen.

| Vorheriger Einsatz | Mindestabstand zum nächsten Einsatz in der Folge |
| --- | ---: |
| Aktivierung einer Fähigkeit | 120 ms |
| Ausspielen, Creditgewinn, Creditverlust oder letzter Impuls einer Ziehfolge | 140 ms |
| Installation oder Reparatur | 160 ms |
| Ausbau oder Rez einer anderen Karte als ICE | 180 ms |
| Trash | 190 ms |
| Tag entfernen | 200 ms |
| Schutz | 220 ms |
| Trace entkommen | 240 ms |
| Trace erfolgreich | 250 ms |
| Trace-Gebot | 260 ms |
| Beginn eines Korp- oder Runner-Zugs | 260 ms |
| Tag erhalten oder Virusbereinigung | 280 ms |
| Run-Beginn, Rückzug oder erzwungenes Ende | 240 ms |
| ICE-Aktivierung | 220 ms |
| Verstärkung | 120 ms |
| Gebrochene Subroutine | 160 ms |
| Run-Erfolg | 180 ms |
| Zugriff oder einzelner Schadenstreffer, auch beim Wechsel der Schadensart | 140 ms |
| Punkten einer Agenda, Agendadiebstahl oder Flatline | 550 ms |
| Spielbeginn | 1.480 ms |

Eine Rücknahme mit ersetztem Verlauf, der Wechsel der Partie oder
Spielseite und das Ausschalten des Tons verwerfen die laufende Folge.
Für die Vorschau in den Optionen und im Audio-Labor gelten die
Wiederholsperren aus dem Manifest getrennt vom Live-Spiel.

## Gesamtmischung

Der erste Einsatz einer Aktion trägt die Information. Folgt schnell
derselbe Klang, bleibt die Anzahl hörbar, während der Pegel sinkt.
Für Creditgewinn, Ziehen, Ausbau und Zugriff gelten bei höchstens
320 ms Abstand die Stufen 0, −1,5, −3 und ab dem vierten Einsatz −4,5 dB.
Die Wiedergabe misst den Abstand zwischen den geplanten Einsätzen. Ein
Kartenfächer zählt als eine Ziehaktion. Der Abstand zur nächsten beginnt
bei seiner letzten Karte. Eine andere Aktion in der WAV-Folge, eine
längere Pause oder ein Zurücksetzen der Folge beendet die Abstufung.
Die Vorschau zählt separat und bleibt auf dem normalen Pegel.

Run-Beginn und ICE-Aktivierung dürfen einzeln ausklingen. Setzt schon
der nächste Klang der Folge ein, senkt die Wiedergabe den noch laufenden
Ausklang weich um 10 dB ab (Zeitkonstante 28 ms). Dasselbe gilt für eine
Agenda oder Flatline, sobald unmittelbar darauf das Ergebnis einsetzt.
So bleibt der erste Ton der Schlussmelodie auch nach dem letzten Punkt
hörbar. Das [Manifest](../../../apps/web/lib/audio-manifest.ts) legt
die Grundpegel in dB relativ zu den WAV-Dateien fest. Insbesondere liegen
Agendadiebstahl und Punkten der Korp sowie erzwungenes Run-Ende und
Run-Erfolg jeweils nahe beieinander.

Die [Menümusik](../../../apps/web/features/settings/useMenuMusic.ts)
spielt mit −3 dB vor dem Gruppenregler. Sie blendet mit 50 ms
Zeitkonstante ein und endet nach einer 200 ms langen Ausblendung.
Bei hörbarem Beitrittsruf sinkt sie um weitere 9 dB (Zeitkonstante
12 ms). Nach 1,25 Sekunden beginnt die Rückkehr zum Grundpegel
(Zeitkonstante 160 ms). Diese Änderung liegt vor den Reglern. Ein
stummer Ruf senkt die Musik nicht ab. Die Rückkehr hebt keine
Stummschaltung auf.

## Wiedergabe und Einstellungen

- [Aktionszuordnung](../../../apps/web/app/action-cues.ts) und
  [Ereignisverarbeitung](../../../apps/web/features/actions/useActionCueEvents.ts)
  verwenden die für die Spielseite freigegebenen Ereignisse. Verdeckte
  Kartentypen, Texte, Angebote und erwartete Kosten sind keine Klangquellen.
  Bei einer aufgeschobenen Installation bleibt der erste Schritt still.
  Die Bestätigung nach Speicherfreigabe löst das Einrasten aus. Abbruch
  und blockierte Installation lösen es nicht aus.
- [Lokale Bestätigungen](../../../apps/web/features/actions/local-action-sounds.ts)
  verwenden die Erfolgsquittung nur für Ausbau und den Basiscredit des
  Runners. Events und Operationen warten auf die öffentliche Auflösung,
  weil sofortiger Schaden den Kartenkontakt ersetzt. Die Anzeige unterdrückt
  denselben Ton anhand von Seite, Zustandsversion und Aktion. Ein anderes
  Ergebnis bleibt hörbar.
  Ohne visuelle Hinweise übernimmt die Ereignisverarbeitung die Wiedergabe.
  Öffentliche positive Ressourceneffekte sind unabhängig von der Anzeige.
- Die [Optionen](../ui/options-defaults.md#audio) steuern vier
  [Gruppen](../../../apps/web/lib/audio-mix.ts). Bei 45 Prozent
  Gesamtlautstärke beginnen die drei Gruppen für Spielaktionen, Warnungen
  und Schaden sowie Beitritt, Spielbeginn, Züge und Ergebnis mit je
  100 Prozent, die Menümusik mit 40 Prozent. Die Regler wirken auch auf
  laufende Töne. Die lokale Speicherung verwendet `netgrid-s01-audio`.
  Der Pegelfaktor je WAV-Quelle ist auf 0,8 begrenzt. Für die Summe
  gilt diese Grenze nicht. Sind beim Einsatz bereits acht WAV-Quellen
  gleichzeitig aktiv, weichen zuerst Verstärkung oder Ziehgeräusch,
  danach Vorschau, übrige Spielaktionen und dann andere Klänge ohne
  Ergebnis. Die Schlussmelodie hat die höchste Priorität. Innerhalb
  jeder Stufe weicht die zuerst eingeplante, zu diesem Zeitpunkt
  klingende Quelle.
- Das [Manifest](../../../apps/web/lib/audio-manifest.ts) führt Dateien,
  Faktoren und Mindestabstände. Das [Audio-Labor](../../../apps/web/app/audio-lab.tsx)
  ist über `?audioLab=1` erreichbar. Der Testmodus für synthetische
  Ersatzklänge steht nur bei Motiven mit dieser bestehenden Funktion zur
  Verfügung. Herkunft und Prüfsummen stehen im
  [Audionachweis](../../../apps/web/public/audio/netgrid/audio-provenance.json).

## Erstes Laden und Grenzen

- Mit dem [Spielbeginn](../../../apps/web/lib/audio.ts) lädt der Client
  bei eingeschaltetem Ton die im Manifest markierten Dateien vor. Dazu
  gehören alle Zug-, Ergebnis-, Run-, Schadens-, Tag-, Trace- und Schutzsignale.
  Fehlt beim Einsatz noch ein Puffer, wartet
  die Wiedergabe auf die Dekodierung. Die Spielaktionen bleiben verfügbar.
- **Tiefe Frequenzen.** Beim Spielstart liegen 10,14 Prozent und bei
  den beiden Varianten für Hirnschaden 26,27 und 23,29 Prozent der
  Signalenergie unter 180 Hz. Grundlage
  sind die vollständigen 48-kHz-WAVs, die quadrierten Beträge der
  Fourierkoeffizienten je Kanal, über die Kanäle summiert. Das beschreibt
  die Dateien. Die Erkennbarkeit auf kleinen Lautsprechern ist offen.

## Hörprüfung

In einem lauten Abschnitt der Menümusik den Beitrittsruf auslösen.
Bei stummem Ruf muss die Musik gleichmäßig weiterlaufen. Beim Wechsel
zum Startlogo auf einen weichen Übergang achten. Für den Pegelvergleich
zuerst die gesamte Hörfolge beider Fassungen auf dieselbe integrierte
Lautheit bringen. Einzelne Signale behalten ihre Pegelverhältnisse.
Die Spitzen der unbearbeiteten Summe zusätzlich bei voller
Gesamtlautstärke und unveränderten Gruppenreglern messen.

Beim ersten Start das Logo, den Abschluss der Starthandwahl und das
Pflichtziehen getrennt abhören. Beim Wechsel zur Korp darf das
Papiergeräusch den zweiten Ton nicht verdecken. Eine Partie mit dem
letzten Agendapunkt und eine durch Flatline beenden. Aus beiden
Spielersichten auf die zugehörige Schlussmelodie achten. Bei einer
Serie zusätzlich einen vom letzten Einzelspiel abweichenden Ausgang
und einen Gleichstand prüfen.

Mit unveränderter Gesamtlautstärke jeweils mehrere Karten ziehen, Credits
nehmen, verdeckt und offen installieren sowie ausbauen. Bei einer
Installation mit Speicherwahl Abbruch und Abschluss getrennt prüfen.
Beim Ausspielen von Livewire’s Contacts (309) folgt auf den Kontakt eine
Münze, bei Bodyweight™ Synthetic Blood (291) folgen fünf Papiergeräusche.
Short-Term Contract (390) bringt beim Installieren nur das Einrasten,
bei der Auszahlung eine Münze. Bei aktiver Investment Firm (541) einen
Basiscredit einmal vollständig umleiten und einmal behalten. Nur im
zweiten Fall ist die Münze nach der Wahl zu hören. Hostile Takeover (415)
dreimal ausbauen und punkten. Die Auszahlung folgt 550 ms nach dem Akkordbeginn.

Für die Abwehr Hunter (461) gegen Fall Guy (373) testen. Bei erfolgreichem
Trace nach dem Gebot auf den Riegel achten. Danach einmal den Tag
akzeptieren und einmal vermeiden. Mit Total Genetic Retrofit (328)
vor dem Run die automatische Abwehr prüfen. Neural Blade (470) mit und
ohne „Green Knight“ Surge Buffers (340) vergleichen. Bei Punitive
Counterstrike (513) mit Armored Fridge (333) einen Punkt abwehren und
den zweiten zulassen. Ohne Schutz sind zwei Schläge im Abstand von
140 ms zu hören. Bei leerem Grip bleibt nur Flatline. Cortical Scrub
(443) liefert einen einzelnen Hirnschaden.

Für den Run-Vergleich eignen sich die öffentlichen Ereignisse 155 bis 172
aus `packages/engine/src/test-fixtures/meta586/bizarre-unrezzed-g15-d354.json`.
Auf Run-Beginn und ICE-Rez folgen vier Verstärkungen, zwei gebrochene
Subroutinen, der Übergang zum Zugriff, ein Scan und der Agendadiebstahl.
Die Zeitabstände beim Vergleich beider Fassungen gleich halten. Zusätzlich
eine gebündelte Zustellung im schnellen Bot-Spiel prüfen. Zum Vergleich
die visuellen Hinweise ausschalten und jede Lautstärkegruppe einzeln
stummschalten. Spielstart, Schadensarten, Flatline und den letzten
Agendapunkt auf Kopfhörern und kleinen Lautsprechern vergleichen.

Mit der aktuellen Engine lässt sich die Folge durch einen Run auf F&E
mit Jackhammer gegen Fire Wall (457) und das bereits aktive innere ICE
(449) nachstellen. Oben auf F&E liegt Project Venice (65).
Nach dem äußeren ICE den Rückzug wählen oder in einem
eigenen Durchlauf dessen Subroutine auslösen. Für gemischten Schaden
die [Rückzahlung am Run-Ende](../../../apps/web/features/chronicle/chronicle-run-credit-repayment.test.tsx)
prüfen. Bei Hirnschaden, zweimal Netzwerkschaden und Fleischschaden
liegen die vier Einsätze bei 0, 140, 280 und 420 ms. Das gilt auch
beim ersten Laden.
