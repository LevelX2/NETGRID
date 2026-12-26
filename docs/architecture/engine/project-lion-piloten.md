# Project Lion – Bilanz der beiden Piloten

Stand 26.12.2026 · [LION-09](project-lion.md#lion-09--trap-und-entscheidung-über-den-umfang)

## Regelverhalten und Zuständigkeiten

| Aufgabe | Vor den Piloten | Mit den Piloten |
| --- | --- | --- |
| Bezahlter Stresstest | Ein eigener Rückweg hing vom Zeitpunkt der letzten Wahl ab. War die Korp-Antwort beendet und die Ziehung noch offen, blieb die Auszahlung liegen. | `on_play_damage` wartet auch über das Ende der Antwort hinweg. Nach Abschluss der Ziehung erhält der ursprüngliche Regelcode die bezahlte Aktion mit ihrem nächsten Effekt. Alle fünf Varianten zahlen genau fünf Credits. |
| Nachtapotheke | Die Liste der ausstehenden Quellen enthielt zusätzlich den Zustand einer unterbrochenen Ziehung. | `first_damage_draw` wartet über dem Aufrufer. Die anderen Kopien bleiben in der Liste. Verzicht, Ziehen und Rückkehr nach einer weiteren Korp-Antwort führen zum selben Abschluss. |
| Zugriff | Fünf Aufrufe von `resumeAccessDamageIfReady` entschieden je nach Ende von Ersatz, Prävention, Reaktion oder Spiel über dieselbe Fortsetzung. Zwei Zweige legten den Wartezustand ab. | Eine gemeinsame Stelle hält die Ausführung der Zugriffskarte an. `access_damage` trennt noch offenes Schadensresultat und bereits verbuchten Schaden. Die nächste Karte bleibt in der Zugriffsfolge. |
| Rückkehr | Die Auswahlauflösung musste die Reihenfolge konkreter Aufrufer kennen. | Der [Treiber](../../../packages/engine/src/game/choices/advance-execution.ts) prüft den innersten Eintrag nach der Antwort und nach abhängigen automatischen Schritten. Der [Stapel](execution-stack.md) nimmt ihn vor dem Aufruf ab. Beim Spielende bleibt allenfalls ein noch ausstehender Schadensbeleg. |

Die [Erstschadenfälle](../../../packages/engine/src/index-tests/mechanics/maintenance-window-first-damage.test.ts)
prüfen TRAP jeweils mit und ohne Prävention, mit Ziehen und mit Verzicht.
Die [Zugriffsfolge](../../../packages/engine/src/index-tests/mechanics/trap-damage-return.test.ts)
prüft zusätzlich den nächsten Zugriff, den Abbruch durch Flatline, die
Zahlung und die Wiederaufnahme einschließlich Replay. Die Chronik meldet
einen erhaltenen und später entfernten Tag als Erhalt. Wird der Tag vermieden,
bleibt der Erhalt bei null.

**Verbleibende Aufgaben.** Regelmodule prüfen Quelle, Aktivierung, Modus,
geleistete Zahlung, Schadensart und nächsten Effekt. Die Schadensauflösung
unterscheidet Ersatz, vollständige Prävention und tatsächlichen Schaden.
Die Korp kann eine Zahlung vorab bewerten. Eine solche Vorschau endet
am Paket und hat keinen Spieler, der auf eine offene Frage antwortet.
Die Vorschau erzeugt deshalb keinen wartenden Aufrufer. Die Behandlung
der Tag-Vermeidung, die Reihenfolge der Zugriffskarten und die
Entscheidungen über das Run-Ende bleiben eigenständig.

**Zusätzlicher Aufwand.** Ein neuer Aufrufer benötigt einen typisierten
Eintrag, seine Bindung, die Behandlung der Rückgabe einschließlich
Spielende und Gegenproben. Bei den Piloten mussten wir die Nacharbeit nach
einer Wahl, das getrennte Veröffentlichen des Schadensbelegs, den Abbruch
der Vorschau und den Erhalt der ursprünglichen Paketmenge bei
Teilprävention ausdrücklich berücksichtigen. Neue Felder für die Spieler
waren überflüssig.

## Kostenvergleich

Ausgangsstand `379b50a51d` nach LION-07, Endstand LION-09 auf `1838b2be75`
einschließlich der geprüften Änderungen dieses Pakets. Der
[Messlauf](../../../tests/project-lion/measure-pilots.ts) ist mit
`node --import tsx tests/project-lion/measure-pilots.ts` im Repository
aufrufbar. Zum Vergleich mit LION-07 dasselbe Skript verwenden. Es wurde
erst in LION-08 eingecheckt.

- Windows, Node 24.22.3. Nach einem gleich langen Aufwärmblock ist jeder
  Messwert der Median von sieben Blöcken. Ein Block spielt zehnmal die
  gesamte Folge vom identischen Ausgangszustand, misst 100 Kopien mit
  `cloneGameStateForAction` oder zwei Korp-Entscheidungen.
- Die Größe zählt UTF-8-Bytes des JSON mit leerem `eventLog`. Ohne offene
  Korp-Antwort gilt der Stand vor der Entscheidung der Nachtapotheke,
  sonst der vor der Korp-Antwort. Die Ressourcenkontrolle würfelt in
  allen Stresstest-Folgen eine Eins. Die Kopie verwendet den realen
  Aktionspfad. Die Rate ergibt sich aus der Versionsdifferenz geteilt durch
  die Laufzeit der ganzen Folge mit Angebotsauswahl. Ein interner Rückweg
  zählt nicht als eigene Aktion.
- Für die Korp dient `prefabrication-line` mit zwei Quellen, finanziertem
  Vorschub und den Karten 546, 559, 71 und 560 in HQ als Kontrollstellung
  mit vielen Vorschauen. Gemessen sind das Leeren des Planungsspeichers,
  Kopie, Eingabe samt Vorschauen und `chooseAiAction`. In allen Läufen bleibt
  es bei 15 Angeboten und der Aktion `c2.c2mt.c2mt`.
- Die Ausgangs- und Endkennungen sind die hexadezimalen Anteile des
  `fnv1a`-StateHash. Nach dem ersten Vergleich wurden je zwei neue
  Node-Prozesse pro Stand abwechselnd in der Reihenfolge alt, neu, neu,
  alt ausgeführt. Die geänderten Engine- und Shared-Quellen des alten
  Stands kamen dafür über einen lokalen Node-Ladehook direkt aus Git.
  Die Initialisierung liegt außerhalb der Messung. Die Zwischen- und
  Endkennungen des alten Standes stimmen mit dem ursprünglichen Lauf
  vor dem Umbau überein.

Pro Seite des Pfeils stehen zuerst die ursprüngliche Messung und dann
die beiden Wiederholungen in ihrer zeitlichen Reihenfolge. Der erste
neue Lauf lag vor der Nacharbeit aus dem Review, beide Wiederholungen
enthalten die Korrekturen. Die Kennungen und Größen der geprüften Stände
blieben dabei jeweils identisch.

### Gleiche Arbeit vor und nach dem Umbau

| Folge | Start | Schritte | Bytes | Kopie in µs | Übergänge/s oder ms für Korp | Ende |
| --- | --- | ---: | --- | --- | --- | --- |
| Stresstest, 1 Apotheke ohne Umleitung | aaa5a0ba | 2 | 20008 → 20047 | 130 / 144 / 145 → 150 / 133 / 130 | 583 / 511 / 404 → 541 / 520 / 534 | 8fd1a99e |
| Stresstest, 2 Apotheken, Pool | 83f281f9 | 4 | 20752 → 20834 | 144 / 155 / 165 → 163 / 141 / 138 | 717 / 626 / 546 → 564 / 682 / 715 | 0f8b74e0 |
| Stresstest, 2 Apotheken, Umleitung | 83f281f9 | 4 | 20752 → 20834 | 141 / 151 / 158 → 168 / 139 / 139 | 782 / 689 / 591 → 552 / 717 / 763 | 2982bc8f |
| TRAP direkt | d2f83ce1 | 6 | 24449 → 24532 | 180 / 181 / 210 → 213 / 165 / 168 | 693 / 665 / 565 → 499 / 717 / 712 | 431c0238 |
| TRAP mit Prävention und Pass | e77b345c | 7 | 24528 → 24611 | 182 / 183 / 198 → 185 / 169 / 167 | 622 / 668 / 553 → 604 / 719 / 715 | db747937 |
| Korp-Entscheidung | 192eb7f0 | – | 15611 → 15611 | 108 / 117 / 128 → 114 / 110 / 108 | 94,18 / 95,6 / 115,43 → 104,15 / 94,29 / 97,76 | – |

### Fehlerfälle mit zusätzlicher Auszahlung

| Folge | Start | Schritte | Bytes | Kopie in µs | Übergänge/s oder ms für Korp | Ende |
| --- | --- | ---: | --- | --- | --- | --- |
| Fehlerfall Pool | 28818ee0 | 3 | 20644 → 20726 | 144 / 157 / 166 → 154 / 142 / 141 | 679 / 656 / 546 → 619 / 694 / 707 | ff5e8aab → e97ccb6b |
| Fehlerfall Umleitung | 28818ee0 | 3 | 20644 → 20726 | 140 / 158 / 169 → 147 / 143 / 148 | 710 / 659 / 530 → 595 / 697 / 702 | eace29d4 → f0a706ee |

Beide Ausgangsabläufe ließen nach drei Aktionen einen ungültigen Zustand
und null Credits zurück. Beide neuen Abläufe enden nach drei Aktionen
mit gültigem Zustand und fünf Credits. Die Zeiten sind dokumentiert, aber
wegen der fehlenden Auszahlung für einen Leistungsvergleich ungeeignet.

### Einordnung

Bei den funktionierenden Kontrollen sind die Endkennungen identisch.
Der Wartezustand wächst um 39 bis 83 Byte, jeweils weniger als 0,4 %.
Die Korp-Stellung ohne Unterbrechung wächst um null Byte. Die Kopierzeiten
und Raten streuen deutlich. Schon der alte Stresstest ohne Umleitung
liegt zwischen 404 und 583 Übergängen pro Sekunde. Die neuen Messungen
liegen dort zwischen 520 und 541. Die Kontrollentscheidung der Korp
benötigte zuvor 94,18 bis 115,43 ms, danach 94,29 bis 104,15 ms.
Der erste Einbruch bei TRAP direkt von 693 auf 499 Übergänge pro Sekunde
wiederholte sich in den beiden Vergleichsläufen mit 717 und 712 nicht.

Für diese Abläufe ist der zusätzliche Platzbedarf klein. Die
Wiederholungen belegen keinen anhaltenden Einbruch. Die Schwankungen
erlauben keine verlässliche Aussage über kleine Laufzeitunterschiede.
Aus den beiden Piloten folgt keine Geschwindigkeitszusage für andere
Mechaniken oder vollständige Partien.

### Nachprüfung der Rückkehrbindung

Aufbauend auf `ca3d403c32` bindet die Erstschadenfolge bereits beim
Angebot ihren Aufrufer mit `returnTo`. Die erneute Messung verwendet
dieselben acht Fälle. Nur die Größe und die Kennung der sieben wartenden
Zustände ändern sich. Alle Ausgangsstellungen, Übergangszahlen und
Endkennungen sowie die Korp-Wahl bleiben gleich.

| Wartezustand | Byte vorher | Byte danach | Änderung |
| --- | ---: | ---: | ---: |
| Stresstest, eine Apotheke ohne Umleitung | 20 047 | 20 075 | +28 |
| Stresstest, eine Apotheke mit Umleitung, beide Antworten | 20 726 | 20 754 | +28 |
| Stresstest, zwei Apotheken mit Umleitung, beide Antworten | 20 834 | 20 862 | +28 |
| TRAP direkt | 24 532 | 24 559 | +27 |
| TRAP mit Prävention | 24 611 | 24 638 | +27 |
| Korp ohne Unterbrechung | 15 611 | 15 611 | 0 |
