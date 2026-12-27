# Meister · Wo der Agendaeinbau ausscheidet

[Projektauftrag](projekt-meister.md#8--angebot-und-architektur) ·
[Versuchswerkzeuge](../../../scripts/meister-angebot/) ·
[H und die Geldzüge](meister-geldzuege.md)

## 8.1 · Vom legalen Befehl bis zur Ausführung

**Befund auf f7e29fad28.** Bei 171 von 348 Corp-Hauptentscheidungen
konnte H eine Agenda aus HQ einbauen. Die ersten acht C3-Entwicklungsstarts
decken acht Corp- und vier Runnerlisten ab. Die Zahlen beschreiben diese
Auswahl. Mehrere Entscheidungen aus einer Partie sind voneinander abhängig.

| Weitester Weg mindestens eines legalen Einbaus je Entscheidung | Anzahl |
| --- | ---: |
| Alle Einbauten vor der Strategiewahl ausgeschieden | 155 |
| Im Portfolio vorhanden, vor der Optionsliste ausgeschieden | 1 |
| Als Option erfasst, kein abschließender Wertvergleich und kein Einbau | 5 |
| Im Wertvergleich unterlegen | 0 |
| Eingebaut, davon zweimal nach einem früheren Einwand zum selben Befehl | 10 |

Bei den 155 Ausschlüssen verlangte die Wertung 102-mal Schutz und
verschob 21-mal den Einbau am letzten Klick. 17-mal war die Schutzwirkung
unbekannt. In zwei Fenstern lagen je nach Ort Schutzbedarf und eine
Finanzierungslücke vor. Zwölfmal hatte ein laufendes Wertungsvorhaben
Vorrang. Einmal blieben nach der Zusammenfassung der Wege andere
Erstbefehle übrig. Von den fünf erfassten Optionen scheiterten je eine
an einer anderen Wirkung, unvollständiger Vorschau und verschiedenen
Projekten. Zweimal hielt der Planer an der Fortsetzung fest.

**Wie zählen wir?** Die [Auswertung](../../../scripts/meister-angebot/analyse.mts)
folgt pro Eingabe der eigenen Agenda und dem legalen Befehl samt Ort.
Sie bewahrt die Herkunft jeder Wertungsroute, ihren Zweck und den
gebundenen Risikovergleich. Ein früher Einwand (`first`) kann auch
einen später zugelassenen Weg betreffen. Für das tatsächliche Ausscheiden
(`stop`) zählt bei fehlender Ausführbarkeit der Grund der Wertung,
bei ausführbaren Wegen die Kürzung des Angebots. Die Optionen bindet
die Auswertung zusätzlich an Kandidat, Plan und Aufruf. Ein Eintrag
in der Abrechnung von H belegt den Wertvergleich. Den Vollzug belegt
der bestätigte Engine-Befehl. Die erste Tabelle zählt jede Entscheidung
einmal, auch bei mehreren Orten, Agenden oder Ursachen.

- **1/3** lässt den Einbau in ein neues Fort rechtlich zu. Die Vorschau
  für das Abwarten ist offen. Die Wertung verlangt Schutz. Der ICE-Einbau
  vor F&E gewinnt damit keinen direkten Vergleich gegen die Agenda.
- **2/132** hat zwei ausführbare Einbauorte. Die Kürzungen
  `prepared_install` und `same_project` lassen für das Vorhaben
  eine Operation als Erstbefehl übrig. Die Corp zieht tatsächlich eine Karte.
- **7/4** ist die einzige der 45 Kollisionen mit dringlichem P3, bei der
  eine Agenda die Restzugsuche erreicht. Der Einbau `cc.c1p.r1.c1p` und
  der Schutz von HQ erfüllen beide die P3-Pflicht. Die Restzugsuche
  bevorzugt HQ mit +121 gegenüber −189 für die Agenda, einschließlich
  360 Risikoabzug. Der spätere Maestro-Vergleich ist durch `priority`
  gesperrt. Seine einzige Option ist die Vorauswahl HQ. Bei **7/5**
  baut die Corp genau diese Agenda in r1 ein.
  Der neue Zustand erfordert eine neue Prüfung. Die Folgen eines
  sofortigen Einbaus bleiben offen.
- **Fast/28** verwirft für `cc.c2ie.r1.c2ie` den Ursprung 1 und führt
  Ursprung 3 aus. **38/121** erreicht mit Ursprung 1 in r1 den Vergleich.
  H wählt Grundgeld mit −6 vor dem Einbau mit −14,5. Hier kann die zweite
  Arbeitsrichtung die Wahl bei gleichem Angebot umkehren. Bei 1/3 fehlt
  diese Grundlage. Beide Kontrollfälle und Ivory zählen separat.

Die Listen stammen aus dem Entwicklungsbestand. Die aktuelle
Ausführbarkeit liefern Engine, Planer und Ausführungsbeleg. First Blood
kann aus der Liste weder die bezahlte Handlung noch die konkrete
Zugriffslage ableiten. Es entsteht kein weiterer Deckwert.

### Nachvollziehen

Im Worktree mit den privaten H-Kontrollen aus `Projekt-Meister/C3/screen`
unter `docs/Berichte/` ausführen. Die Aufzeichnung schreibt einmalig nach
`docs/Berichte/Projekt-Meister/Angebot/` und überschreibt keine Belege.
Bei vorhandenen Daten genügt der zweite Befehl. Ohne die optionalen
Fallnummern zeigt er die Verteilung.

```powershell
node --import tsx scripts/meister-angebot/capture.mts 1 2 3 4 5 6 7 8 38 fast ivory
node --import tsx scripts/meister-angebot/report.mts 1/3 2/132 7/4 7/5 fast/28 38/121
```

Alle neun beendeten Spiele stimmen mit den bisherigen H-Kontrollen
überein. Fast und Ivory sind absichtlich auf 62 und 238 Befehle begrenzte
Teilverläufe mit je einer eigenen Kontrolle ohne Detaildiagnose.
Befehle, Planbindungen, Auflösungen und Endhash stimmen jeweils überein.
Alle elf Diagnoseverläufe bestätigten ihr Replay.
