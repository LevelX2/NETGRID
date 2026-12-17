# Corporation: gepaarter Versuch, aktueller Nachweis

**Zwischenstand.** Die produktive Bewertung bleibt unverändert. Basis:
`c714760124e047348065303012d52dae640e7eab`.
Das [Ausführungsrunbook](corp-paired-training-execution.md) beschreibt
die Fortsetzung. Das [Manifest](corp-paired-training-manifest.json) bindet
den eingefrorenen Versuchsplan; der
[maschinenlesbare Bericht](corp-paired-training-results.json) enthält nur
aggregierte, geprüfte Werte.

## Technischer Pilot

| Kennzahl                                                           |             Bestätigt |
| ------------------------------------------------------------------ | --------------------: |
| Pilotstarts                                                        |               8 von 8 |
| Vollständig nativ gespielt und per Replay geprüft                  |                    16 |
| Gültige Gegenwegpaare                                              |                     8 |
| Geeignete Entscheidungspunkte / zusätzliche Angebote               |               41 / 74 |
| Corp-Siege (A / B)                                                 |                 1 / 1 |
| Paare mit anderem Sieger                                           |               0 von 8 |
| Nachgewiesene wirksame Schutzalternativen bei sechs Runner-Punkten |                     0 |
| Kumulierte Workerzeit für die acht Starts                          |                 507 s |
| Laufzeit je Start                                                  |               9–151 s |
| Maximale Prozessbelegung                                           | 651.072 KiB (636 MiB) |

Ein zunächst auf dem gemeinsam genutzten Cloud-Rechner beendeter Prozess
blieb unversiegelt. Derselbe Start wurde mit dem begrenzten, lokal
gebündelten Worker erfolgreich erneut gespielt. Ein zweiter Start war
bereits versiegelt und wurde mit identischer Prüfsumme ohne neue Simulation
wiederverwendet. Der erste Start wurde aus demselben Manifest nochmals vollständig
gespielt. Zwei neue replay-geprüfte Partien ergaben dieselbe
Ergebnisprüfsumme einschließlich Präfixbeleg, Wahl und Endzustands-Hashes:
`aa027e0fcc41b315bc08806eae3406850de9f48ba6298995d4c27da39061ab52`.
Diese zwei Wiederholungspartien und zwei vorgelagerte Diagnosepartien
sind nicht in den 16 Pilotpartien enthalten und liefern keine
Trainingslabels.
Der Bericht unterscheidet geschützte Entscheidung, fortbestehende Bindung,
einzelnes Angebot und unvollständig projizierte Zugenden.

Alle 14 Katalogdecks wurden vorab vollständig geprüft. Die 309
Decklistenpositionen beider Seiten lösen zur Laufzeit ausschließlich auf
Originalset (203), Proteus (63) oder Classic (43) auf. Die technischen
Seitenidentitäten sind separat gebunden. Es wurden weder eigene Decks
noch persönliche Sammlungen verwendet.

## Beobachtete Entscheidungen, keine Spielstärkeaussage

- Im ersten Pilotpaar wurde im 7. Zug ein HQ-ICE installiert (A) oder
  stattdessen ein Credit genommen (B). Der erste abweichende Befehl und
  der identische Präfix sind belegt. Beide Partien endeten 9:4 für den
  Runner.
- Im sechsten Pilotpaar galt im 5. Zug die umgekehrte Wahl: Credit (A)
  oder HQ-ICE (B). Die Corporation erzielte mit Schutz 6 statt 3
  Agendapunkten, verlor beide Spiele aber gegen 7 Runner-Punkte. Das
  zeigt veränderte Folgen bei unverändertem Sieger. Das registrierte
  Siegdelta bleibt korrekt 0; Agendapunkte werden nicht als Ersatzlabel
  verwendet.
- Dass im Pilot kein Siegerwechsel und kein wirksamer Schutzkontrast bei
  sechs Runner-Punkten beobachtet wurde, ist keine Aussage darüber, ob
  genügend Trainingssignal in den 200 frischen Starts vorhanden ist.

## Prüfungen und offene Phasen

Fokussierte Prüfungen bestanden: stabile, inhaltlich getrennte Gruppen;
Befehls-, Zufalls- und Präfixbindung; Vorzeichen beider Modelle; erneutes
Öffnen eines versiegelten Manifests und Ablehnung einer manipulierten
Prüfsumme; zwei bestehende Tests für das frühere Positionsmodell und ein
gezielter nativer Test der deterministischen Referenzwahl. Der
graphweite TypeScript-Lauf wurde in dieser Cloud vom Ressourcenwächter
abgebrochen und ist nicht als bestanden ausgewiesen.

Der 200er-Lauf begann nach dem positiven Wiederholungsnachweis.
Die Modellparameter und eine Empfehlung zur Spielstärke folgen erst aus
dem verifizierten Trainingskorpus und der unabhängigen Prüfung. Bis
dahin die deterministische Referenz unverändert lassen. Gemessen am
Pilotmittel von rund 63 s je Start liegen 200 Gegenwegstarts mit einem
Worker in der Größenordnung von 3½ Stunden; drei Partien je Prüfstart
sind zusätzlich zu rechnen. Das ist eine Ressourcenabschätzung, keine
Endzeitgarantie.

## Cloud-Rücksetzung und Wiederherstellung

Der Dot-Cloud-Arbeitsrechner wurde während des Trainings auf einen
früheren Zustand zurückgesetzt. Der laufende Prozess, die lokalen
versiegelten Laufdateien und ihre zusätzliche Kopie auf dem Dateisystem
derselben Cloud waren danach nicht mehr vorhanden. Die in diesem PR
bereits veröffentlichte Aggregation (3 Trainingsstarts, 6 replay-geprüfte
Partien) bleibt ein geprüfter historischer Stand. Sie enthält aber nicht
die Trainingsbeispiele und ist kein Ersatz für die verlorenen
Laufdateien. Ein höherer zwischenzeitlich beobachteter Betriebsstand
lässt sich ohne diese Dateien nicht als wiederhergestelltes Korpus
ausweisen.

Die Wiederherstellung verwendet denselben öffentlichen Quellhash und
denselben Designhash. Selbst die Prüfsumme des ursprünglichen Manifests
wurde exakt wiederhergestellt. Das Manifest wurde zusätzlich über einen
privaten Speicher außerhalb des Cloud-Dateisystems gespeichert,
zurückgelesen und bytegenau geprüft. Die Pilotstarts und die
Wiederholungsprüfung werden mit den ursprünglichen Seeds neu gespielt,
bevor das Training erneut freigegeben wird. Wiederholte Starts werden
nicht doppelt gezählt. Kurzfristige Laufzeitdaten werden weiterhin
nicht in Git gespeichert.

Die Wiederherstellung des Pilot-Gates ist abgeschlossen. Alle acht
Pilotpaare wurden tatsächlich neu gespielt und replay-geprüft. Sie
ergaben gemeinsam exakt die ursprüngliche deterministische Prüfsumme
`3658a0a38eb7ab9ee0d5b5ca379be609ad506bd69f96bef62ce23b91a8bb8ad3`.
Die zusätzliche, erneut nativ gespielte Wiederholung von Pilot-001
ergab wieder die oben angegebene Prüfsumme `aa027e0f…`. Alle
Pilot-Checkpoints einschließlich Wiederholungsnachweis wurden in
einer privaten Sicherung außerhalb der Dot Cloud bytegenau
zurückgelesen und mit dem unveränderten Runner geöffnet. Das Training
wurde anschließend mit dem ursprünglichen ersten Trainingsseed neu
gestartet. Der historische 3/200-Snapshot bleibt als solcher erhalten;
die rekonstruierten und historischen Stichproben werden nicht addiert.

Bei einer zweiten Cloud-Rücksetzung ging auch die neu gestartete
Arbeitsumgebung verloren. Die private, externe Sicherung bewährte sich:
Das vollständige Pilot-Gate und die Trainingsstarts 001/002 wurden
unverändert zurückgeladen, bytegenau geprüft und vom Runner
wiederverwendet. Der zuvor nicht versiegelte Trainingsstart 003 wurde
erneut nativ vollständig gespielt. Alle drei Trainingspaare sind
damit wieder vorhanden; der deterministische Digest der ersten drei
entspricht exakt dem historischen Snapshot
(`b8082f8fbb7dfbb6af4bb6c79abbbce0125b1e50262c0d3febacd8b7c3978a18`).
Eine aktualisierte private Sicherung wurde erfolgreich zurückgeladen
und vom Runner geprüft. Die 3/200 sind nun wieder aufnahmefähig, nicht
zusätzlich zum historischen Stand zu zählen.

Der jüngste aggregierte Zwischenstand enthält 7 der 200 geplanten
Trainingsstarts: 14 vollständig gespielte, replay-geprüfte Partien
und 7 gültige Paare, bisher ohne Siegerwechsel. Alle 7 Startdateien
wurden bereits privat außerhalb der Dot Cloud gesichert und
bytegenau zurückgeprüft. Der Lauf ist noch nicht abgeschlossen;
es gibt keine freigegebenen Modellparameter oder Prüfergebnisse.

Der erste Trainingsblock ist vollständig und zusätzlich privat
zurückgeprüft: **20 von 200 Starts**, 36 nativ gespielte und
replay-geprüfte Partien, 16 gültige Gegenwegpaare und 4 Starts ohne
geeignete Alternative. Unter den gültigen Paaren gab es bislang
keinen Siegerwechsel. Die 92 geeigneten Entscheidungspunkte und 151
ausführbaren Gegenangebote wurden ohne Ersatzlabels protokolliert.
Der Block benötigte kumuliert rund 24 Minuten Workerzeit und höchstens
535.688 KiB Prozessspeicher. Der zweite Block läuft. Das ist noch kein
belastbarer Spielstärkevergleich und kein Anlass, die Referenz-KI zu
ändern.

Zweiter vollständiger Block: Stand **40 von 200** vorbereiteten
Trainingsstarts, insgesamt 75 vollständig gespielte, replay-geprüfte
Trainingspartien, 35 gültige Gegenwegpaare und 5 Starts ohne
geeignete Alternative. Ein Paar wechselte von einem Corp-Sieg zu
einer Corp-Niederlage; es gab bisher keinen Wechsel zugunsten der
Corp. Das ist karg, aber nicht mehr null beobachtetes Signal und
kein Modell- oder Spielstärkenachweis. Block 2 trug 39 Partien und
19 Paare bei, bei rund 24 Minuten kumulierter Workerzeit. Die
Blockprüfsumme ist
`d2512ddfe724a8d1601b7a6ae6d07b5195b86de93f7026ae021c19ba9f31d386`.
Alle 40 Startdateien wurden extern privat gesichert und bytegenau mit
dem unveränderten Runner zurückgeprüft. Block 3 läuft.

Dritter vollständiger Block: Stand **60 von 200** Trainingsstarts,
112 nativ gespielte, replay-geprüfte Partien, 52 gültige Paare und
8 Starts ohne geeignete Alternative. Vier Paare wechselten den
Sieger, zwei zugunsten und zwei zulasten der Corp. Block 3 umfasste
37 Partien und 17 gültige Paare; kumulierte Workerzeit rund 20 Minuten,
Blockprüfsumme
`07927ba8f7f6226ea380567aec885528121f994e168428b35ad43ba775e2d7e3`.
Alle 60 Startdateien wurden extern privat gesichert und bytegenau
zurückgeprüft. Block 4 läuft; die Beobachtungen sind keine
vergleichende Spielstärkeevaluation.

Vierter vollständiger Block: Stand **80 von 200** Trainingsstarts,
151 nativ gespielte, replay-geprüfte Partien, 71 gültige Paare und
9 Starts ohne geeignete Alternative. Zehn Paare wechselten den Sieger,
vier zugunsten und sechs zulasten der Corp. Block 4 brachte 39 Partien
und 19 Paare; kumulierte Workerzeit rund 35½ Minuten, Blockprüfsumme
`e808454ed3bb4d2b890d43b536ef7a349f8d68010b074b0965c5c7b3dceca354`.
Alle 80 Startdateien wurden extern privat gesichert und bytegenau
zurückgeprüft. Block 5 läuft; Modellfit und unabhängige Prüfung stehen aus.

Fünfter vollständiger Block, Halbzeit: **100 von 200** Trainingsstarts,
190 nativ gespielte, replay-geprüfte Partien, 90 gültige Paare und
10 Starts ohne geeignete Alternative. Zwölf Paare wechselten den Sieger,
vier zugunsten und acht zulasten der Corp. Block 5 brachte 39 Partien
und 19 gültige Paare; kumulierte Workerzeit rund 22 Minuten,
Blockprüfsumme
`726705aa1e6a8eb56ef74c4f787be115c0ebb9c496d8536b3a628baf8a13d789`.
Alle 100 Startdateien wurden extern privat gesichert und bytegenau
zurückgeprüft. Block 6 läuft; Modellfit und unabhängige Prüfung stehen aus.

Sechster vollständiger Block: **120 von 200** Trainingsstarts,
226 nativ gespielte, replay-geprüfte Partien, 106 gültige Paare und
14 Starts ohne geeignete Alternative. Vierzehn Paare wechselten den
Sieger, vier zugunsten und zehn zulasten der Corp. Block 6 brachte
36 Partien und 16 gültige Paare; kumulierte Workerzeit rund 22 Minuten,
Blockprüfsumme
`f4f6981bc9792a3a8280dd696b543e934027151f04ee46cdc1f31e65e5030401`.
Alle 120 Startdateien wurden extern privat gesichert und bytegenau
zurückgeprüft. Block 7 läuft; Modellfit und unabhängige Prüfung stehen aus.

Siebter vollständiger Block: **140 von 200** Trainingsstarts,
263 nativ gespielte, replay-geprüfte Partien, 123 gültige Paare und
17 Starts ohne geeignete Alternative. Sechzehn Paare wechselten den
Sieger, fünf zugunsten und elf zulasten der Corp. Block 7 umfasste
37 Partien und 17 gültige Paare; kumulierte Workerzeit rund 19 Minuten,
Blockprüfsumme
`8b27002537aca7c39014e12085605398602412d850963ace0bb95a13993af765`.
Alle 140 Startdateien wurden extern privat gesichert und bytegenau
zurückgeprüft. Block 8 läuft; Modellfit und unabhängige Prüfung stehen aus.

Achter vollständiger Block: **160 von 200** Trainingsstarts,
298 nativ gespielte, replay-geprüfte Partien, 139 gültige Paare und
20 Starts ohne geeignete Alternative. Start 152 wurde zusätzlich
ohne Paar und ohne Ersatzlabel gesperrt: Die Referenzpartie lief
ins vorab festgelegte Aktionslimit, ohne regulären Sieger.
21 Paare wechselten den Sieger, sechs zugunsten und 15 zulasten
der Corp. Block 8 umfasste 35 nachgewiesene Partien; kumulierte
Workerzeit rund 35 Minuten, Blockprüfsumme
`888d91f7baedf70c8ee2738bc566c345ce1fb7f28098470d9698ae50e817d34d`.
Alle 160 Startdateien wurden extern privat gesichert und bytegenau
zurückgeprüft. Block 9 läuft; Modellfit und unabhängige Prüfung stehen aus.

Neunter vollständiger Block: **180 von 200** Trainingsstarts,
334 nativ gespielte, replay-geprüfte Partien, 155 gültige Paare,
24 Starts ohne geeignete Alternative und ein zuvor am Aktionslimit
ausgesonderter Start. 23 Paare wechselten den Sieger, sechs zugunsten
und 17 zulasten der Corp. Block 9 umfasste 36 Partien und 16 gültige
Paare; kumulierte Workerzeit rund 25 Minuten, Blockprüfsumme
`594e93df7dec07b0e469ef89a4b065f6df35e00f524a07f67fad60c154faa364`.
Alle 180 Startdateien wurden extern privat gesichert und bytegenau
zurückgeprüft. Der letzte Trainingsblock läuft.

## Alle Trainingsstarts und beide Modellfits abgeschlossen

**200 von 200** Trainingsstarts sind versiegelt: 370 vollständig
nativ gespielte, replay-geprüfte Partien, 172 gültige Paare und 26
Starts ohne geeignete Alternative. Zwei weitere Referenzpartien
(152 und 189) liefen ohne reguläres Ende in das vorab festgelegte
Aktionslimit. Sie wurden als solche erfasst und gingen ohne
Ersatzlabel nicht in den Fit ein. 23 gültige Paare wechselten den
Sieger, sechs zugunsten und 17 zulasten der Corp. Die kumulierte
Workerzeit für die 200 Starts betrug rund 4 Stunden 21 Minuten;
die höchste Prozessbelegung lag bei 623.016 KiB.

Beide [Modellparameter](corp-paired-training-models.json) wurden aus
denselben 172 Paaren mit 33 Merkmalen trainiert und vor Sichtung der
40 Prüfstarts eingefroren. Das lineare Modell lernt 33 Gewichte,
das kleine neuronale Modell verwendet sechs verborgene Einheiten.
Interne Leave-one-Corp-Deck-Group-out-Prüfung über acht Gruppen:

| Bewertung      | Mittlerer quadratischer Fehler |
| -------------- | -----------------------------: |
| Nullvorhersage |                       0,133721 |
| Linear         |                       0,132765 |
| Neuronal       |                       0,136235 |

Das lineare Modell liegt in diesem internen Fehlermaß knapp vor
der Nullvorhersage, das neuronale dahinter. Beide Werte sind
**keine** Aussage darüber, ob die jeweilige Bewertung das Spiel
verbessert. Die unabhängige Prüfung und ihre Grenzen folgen unten. Sämtliche Trainingsstartdateien und beide
Modelle wurden extern privat gesichert und bytegenau zurückgeprüft.
Die versionierte Modelldatei enthält nur Gewichte, Merkmalsnamen,
Prüfsummen und aggregierte Fit-Kennzahlen, keine Spielprotokolle.

## Unabhängige Prüfung: fortsetzbarer Zwischenstand

Der eingefrorene Vergleich verbuchte **24 von 40** Prüfstarts mit
**54 vollständig gespielten, replay- und vergleichsgeprüften Partien**.
Nur **12** Starts lieferten einen gültigen vollständigen Dreier
(Referenz, linear und neuronal). Ein verbuchter Start ist daher nicht
gleichbedeutend mit drei gültigen Partien.

| Corp-Decks | Verbuchte Starts | Gültige Partien | Vollständige Dreier | Workerzeit | Maximum RSS |
| ---------- | ---------------: | --------------: | ------------------: | ---------: | ----------: |
| Bekannt    |            20/20 |              45 |                  10 |    2.077 s | 595.688 KiB |
| Neu        |             4/20 |               9 |                   2 |      832 s | 528.112 KiB |

Ein bekannter Referenzstart endete bei 600 Aktionen ohne regulären
Sieger; für ihn gibt es keine Modellvergleiche. Von 23 verbuchten
Starts mit geprüfter Referenz scheiterten neun lineare und sechs
neuronale Vergleiche an der festgeschriebenen Angebotsquittung
vor der ersten abweichenden Entscheidung (`pair:prefix_offer_binding`).
Bekannt: sieben linear, fünf neuronal. Neu: zwei linear, einer
neuronal. Keine dieser Varianten ging in die Siege ein. Dieser Beleg
bindet die vollständige Quittung einschließlich des Bewertungsvektors
(`values`), den ein Modell auch bei unverändertem Befehl verschieben
kann. Das ist eine plausible systematische Ausfallursache, keine
einzeln nachgewiesene Diagnose. Der Belegfehler allein bezeugt weder
ein Datenleck noch einen illegalen Befehl. Die Ausfälle dürfen nicht
als zufällige Stichprobe behandelt werden.

Je Zeile verwendet A dieselben **gültigen gemeinsamen Starts** wie
das angegebene Modell. Die vier Nenner sind verschieden; die
Spaltenwerte sind nicht als direkter Modell-gegen-Modell-Vergleich
interpretierbar.

| Decks   | Modell   | Paare | Corp-Siege A / Modell | Siegergewinn / -verlust | Gleich | Andere Befehlswahl | Fehlende Folgeangebote | Wertungsfenster A / Modell |
| ------- | -------- | ----: | --------------------: | ----------------------: | -----: | -----------------: | ---------------------: | -------------------------: |
| Bekannt | Linear   |    12 |                 4 / 5 |                   1 / 0 |     11 |                  3 |                      0 |                    18 / 20 |
| Bekannt | Neuronal |    14 |                 4 / 4 |                   0 / 0 |     14 |                  2 |                      0 |                    19 / 19 |
| Neu     | Linear   |     2 |                 0 / 0 |                   0 / 0 |      2 |                  0 |                      0 |                      2 / 2 |
| Neu     | Neuronal |     3 |                 1 / 1 |                   0 / 0 |      3 |                  2 |                      0 |                      6 / 7 |

Beispiel mit bekanntem Deck: Die Referenz installierte im 17. Zug
in einem neuen Server; die lineare Bewertung nahm stattdessen einen
Credit. Die Referenz erzielte nach der Abzweigung keinen weiteren
Agenda-Punkt und verlor. Der alternative Spielverlauf wertete nach
136 folgenden Aktionen eine Agenda und die Corp gewann. Das belegt
den Unterschied in diesem einen gepaarten Verlauf, keine allgemeine
Überlegenheit der Credit-Aktion. Bei einem neuen Deck nahm das
neuronale Modell einen Credit statt einer Wirtschaftsoperation;
die nächste Corp-Wertung kam 54 statt 38 Aktionen später, bei
unverändertem Sieger.

Die im JSON dokumentierten deskriptiven 95%-Bootstrap-Intervalle
bilden Unterschiede auf gemeinsamen Starts und pro Corp-Deck
ab. Für das lineare Modell auf bekannten Decks beträgt der
Unterschied +8,3 Prozentpunkte; die Intervalle reichen von 0 bis
+25,0 Prozentpunkten über Starts beziehungsweise 0 bis +21,4
über Decks. Bei den übrigen Zeilen gab es keine Siegerwechsel;
ein dort auf null kollabierendes Intervall ist bei so wenig
Beobachtungen kein Nachweis gleicher Spielstärke. Die lückenhafte
Abdeckung begrenzt beide Modelle zusätzlich.

### Sperre und Wiederanlauf

`heldout-005` wurde im ersten Versuch und in einer vollständigen
Wiederholung jeweils bei unverändert 420 Sekunden externer Workerzeit
im neuronalen Verlauf unterbrochen (`ETIMEDOUT`). Die unversiegelten
Versuche und die bereits darin beobachteten Teilverläufe zählen nicht
zur Wertung. 16 geplante Starts sind nicht verbucht: der zweimal
unterbrochene und 15 nachfolgende. Die eingefrorene CLI verarbeitet
`evaluate` streng in Manifestreihenfolge und beendet den Lauf beim
ersten unversiegelten Workerfehler; sie hat absichtlich keine
Auswahl einzelner Prüfstarts und keinen Prüf-Shard. Kein Start
wurde übersprungen; weder Timeout noch Aktionslimit, Modell,
Spielverhalten oder Belege wurden geändert.

Auf passender, leistungsfähigerer **Dot Cloud** und mit demselben
privaten Checkpoint-Verzeichnis, exakt Node v24.24.0 und
gebundenem Quellstand:

```sh
NODE_OPTIONS=--max-semi-space-size=4 NETGRID_PAIRED_DIAGNOSTICS=1 \
  node --max-old-space-size=440 --import tsx \
  scripts/corp-paired-training.mts evaluate "$RUN_DIR"
node --import tsx scripts/corp-paired-training.mts report "$RUN_DIR"
```

Der Wiederanlauf-Befehl wurde tatsächlich ausgeführt: Alle 24
versiegelten Starts wurden anhand ihrer Prüfsummen und des
eingefrorenen Modells wiederverwendet; er startete nativ erneut
bei `heldout-005` und traf dort erneut das unveränderte Zeitlimit.
Der private Checkpoint wurde als gepinnte Version heruntergeladen,
bytegenau verifiziert und mit erneut erzeugtem Bericht identisch
bestätigt. Es sind weder vollständige Spielprotokolle,
Datenbanken noch Versuchszwischenstände einzelner Aktionen enthalten.

**Empfehlung:** Die deterministische Bewertung aktiv lassen. Das
lineare Modell ist die sinnvollere experimentelle Fortsetzung:
Es liegt bei der internen Prüfung nur knapp vor der Nullvorhersage
und zeigte einen zusätzlichen Corp-Sieg im Teilvergleich. Für
eine Aktivierung fehlt der Nachweis auf neuen Decks; das neuronale
Modell zeigte in den gültigen Vergleichen keinen zusätzlichen Sieg.
Vor einer Entscheidung die 16 offenen Prüfstarts unter unveränderten
Regeln abschließen und die beobachteten Quittungsabweichungen
gezielt diagnostizieren. Bestehende Modelle und versiegelte Daten
dabei unverändert lassen.
