# Projekt Meister – Wie die Corporation ihre Züge plant

Stand 28.12.2026 · Zentrale Projektplanung · Bezugsstand `0a1550fe681`

## Arbeitsstand

Die zehn gemeinsamen Planmodule sind geprüft und überarbeitet. **Oldboy Bot
bleibt Standard, Maestro Bot H die Versuchsvariante.** Ein allgemeiner
Spielstärkevorteil ist für keinen der beiden belegt.

**Offene Entscheidung für den neuen Chat**

Muss Maestro genauer planen, was nach dem Runner-Zug noch gelingt, oder
kann er die heutigen Angebote schon mit einer einfacheren Änderung besser
nutzen? [Vorschlag](#strategischer-vorschlag-zur-neubewertung) ·
[Alternativen](#alternativen-und-spätere-arbeiten) ·
[Prüfauftrag](#auftrag-für-den-neuen-chat)

## Ziel und Grenzen

Die Corp soll begründen können, **welches Ergebnis sie bis wann erreichen
will, wozu der heutige Klick dient und wann sie umplanen muss**. Bei einem
Geldzug etwa sollte klar sein, welche wichtige Zahlung er rechtzeitig
ermöglicht und welche Wertung durch den verbrauchten Klick später käme.

| Ebene | Was heute geschieht |
| --- | --- |
| Gemeinsam | Die Engine liefert legale Aktionen und prüft den Vollzug. Die Planmodule ermitteln Ziele, Kosten, Fristen, Risiken und ausführbare Wege. Der Zugplaner berücksichtigt Pflichten, laufende Vorhaben und gebundene Mittel. |
| Oldboy Bot | Seine [Vorauswahl](corp-plan-decisions.md) bleibt die Referenz. Sachfehler in gemeinsamen Modulen dürfen seine Züge ändern. Seine Regeln für Vorrang und Auswahl bleiben bestehen. |
| Maestro Bot H | H [vergleicht zusätzlich die Folgen](corp-plan-contracts.md#freie-pläne-gemeinsam-bewerten) freier Angebote. Das beste bewertete Zugende vertritt den jeweiligen ersten Schritt. Ein Wechsel setzt einen belegten Vorteil voraus. Pflichten und gültige Bindungen bleiben bestehen. |

Beide Bots arbeiten regelbasiert. „KI“ bleibt hier neuronalen Netzen
vorbehalten. Vollständige Spielverläufe dienen der privaten Analyse.
Für jede Wahl zählt nur die damalige Sicht der Corp.

### Wie weit die Planung schon reicht

- Die [Deckstrategie](../../../packages/ai/src/strategic-intent-state.ts#L424)
  gibt eine Grundrichtung vor. Einzelne Wertungs- und Schutzvorhaben können als
  [Kampagnen](turn-campaign-planner.md#4-fortsetzungswert-mehrzügiger-kampagnen)
  den Gegnerzug überdauern. Eine veränderte taktische Wahl kann dabei
  weiterhin demselben langfristigen Ziel dienen.
- H prüft im Restzug je Vergleich bis zu 24 Projektionen mit höchstens
  vier Schritten je Weg. Für installierte Agenden schätzt die
  [Wertungsvorschau](../../../packages/ai/src/simulation/corp-score-windows.ts)
  auch Termine in den nächsten beiden eigenen Zügen. Dabei bleibt offen,
  wie der Runner tatsächlich reagiert und welchen Weg die Corp danach wählt.
- Ein konkreter Prüfpunkt ist der [Aufbau eines Markervorrats](../../../packages/ai/src/corp/score/corp-counter-bank-score-plan.ts#L375).
  Er bindet Quelle, Fort und Zielmenge. Die [Erkennung einer Wertungskampagne](../../../packages/ai/src/plans/corp-opponent-campaign-continuity.ts#L47)
  setzt hier eine konkrete Agenda voraus. Ob die spätere Neuberechnung den
  Zweck trotzdem zuverlässig wiederfindet, muss eine Gegenprobe zeigen.

## Was bisher erreicht wurde

In [80 Geldentscheidungen aus 24 älteren Partien](corp-learning-plan.md#1-die-verlorenen-wahlmöglichkeiten-lokalisieren)
erreichte beim ersten Klick jeweils nur ein Angebot den strategischen
Vergleich. Dort konnten andere Gewichte wenig ausrichten. Der
[Entscheidungsbericht](corp-decision-diagnostics.md#mehrere-partien-auswerten)
verfolgt heute legale Befehle, Ausschlüsse, Vorschau, Wahl und Ausführung.

### Modulprüfung und Reviewauftrag

Die [Prüfung aller zehn Module](meister-modulpruefung.md) führte zu
Korrekturen und gemeinsamen Berechnungen für Schutz und Finanzierung.
Ob alle sinnvollen Wege ankommen, bleibt im Einzelfall zu prüfen.

Die jüngste [Finanzierungskorrektur](meister-einbauzeitpunkt.md#finanzierung-nach-der-korrektur)
(`c3da276756d`) berücksichtigt auch bezahlte Subroutinen, günstigere
wirksame Abwehr und tatsächlich freie Geldklicks. In 051/308 bewahren
beide Bots die HQ-Reserve, in 072/185 genügt die günstigere Abwehr und
in 013/99 erlaubt aktives ICE die Entwicklung. Sechs Einzelentscheidungen
und sechs freie Partien bestätigten ihr Replay. Zwei Paare wichen bereits
vor der Prüfstelle ab. Die folgenden Serien liefen vor dieser Korrektur.

### Befund der 80 Starts

In B2 gewann die Corp auf 79 vollständigen Paaren 22-mal mit Oldboy und
21-mal mit H. Fünfmal wechselte der Sieger. Start 63 entfiel für beide
Bots, weil Oldboy die Grenze von 600 Befehlen erreichte.

### B2.1 nach der Modulprüfung

[80 neue Entwicklungsstarts](../../../scripts/meister-b21/README.md) mit
festem Runner deckten 32 Paarungen ab. Nach Korrekturen an der Vorschau
und der Zielzuordnung wurden zwei Starts gesondert nachgeholt.

| Messung | Paare | Corp-Siege Oldboy / H | Gleiche Befehlsfolgen |
| --- | ---: | ---: | ---: |
| B2.1 auf `68e9fc74c6e` | 78 | 21 / 24 | 48 |
| 029 und 053 auf `a5c17788789` | 2 | 1 / 0 | 0 |
| [Einbauzeitpunkt](meister-einbauzeitpunkt.md#frische-entwicklungsprobe) auf `01abd578b55` | 32 weitere | 9 / 8 | 22 |

Zusammen ergeben die zwei Stände von B2.1 22 zu 24 Siege mit sechs
Siegerwechseln. Seit B2 haben sich Starts und Spielcode beider Seiten
geändert. Die Differenz lässt sich daher keiner einzelnen Änderung
zuschreiben. Beim Versuch zum Einbauzeitpunkt spielte die zusätzliche
H-Variante immer genau wie H. Alle 96 Replays stimmten. Die Variante bleibt aus.

### Was die Einzelproben zeigen

15/159 bezeichnet Start 15, Befehlsindex 159. In zehn der 32 weiteren
Paare unterschieden sich die Befehle. Beim ersten Unterschied nahm H
[achtmal Grundgeld, Oldboy einmal](meister-einbauzeitpunkt.md#frische-entwicklungsprobe).
Das allein belegt keinen Fehler.

**15/159 · Entwickeln oder sparen.** Bei neun Credits und zwei Klicks
entwickelte Oldboy die installierte Agenda zweimal und wertete sie im
nächsten Zug. H nahm zweimal Grundgeld und begann erst im Folgezug mit
der Entwicklung. Oldboy gewann 7 zu 5, H verlor 0 zu 9. Ob der erste
Unterschied den Ausgang erklärt, ist offen. Bei derselben Art von Wahl
in 25/79 verloren beide 2 zu 7.

#### Ortsprobe 3/138

Mit derselben *Wall of Ice* [vor zwei verschiedenen Forts](meister-gegenwege.md#ortsprobe-3138)
verlor H 6 zu 7 bzw. 3 zu 8. Das ICE blieb beide Male inaktiv. Eine zweite
Kopie stoppte im Gegenlauf einen Run.

#### Finanzierung und Planwechsel in 3/213

Im Gegenlauf baute H zuerst ICE ein und verlor bei der späteren Wertung
von *Corporate War* alle elf Credits. Nach sofortigem Agendaeinbau blieben
bei der Wertung 24 Credits und ein Klick, nach Grundgeld 25 Credits und
kein Klick. Nur beim Direkteinbau blieb die Auszahlung in beiden
[geprüften Fortsetzungen](meister-einbauzeitpunkt.md#gegenfall-mit-zwei-agenden)
erreichbar. Bei 3/228 hätte ein Aufschub sofort die Partie gekostet.

## Zusammenarbeit mit First Blood

[First Blood](../deck-library/projekt-first-blood-phase-2.md#zuständigkeit-für-die-mehrzügige-planung)
beschreibt die eigene Liste, Siegwege, Partner, Ersatz und Engpässe.
Die aktuelle Verfügbarkeit, Reihenfolge, Finanzierung und Wahl liegen
bei den Bots. Das frühere FB-13 gehört zur Corp-Planung und zu Meister.
FB-12 gehört zur Runner-Planung.

### Vapor Ops als Referenzfall für die Vorschau

Die [Deckinformationen](../deck-library/first-blood-fb-14-deckwissen.md)
zu *Vapor Ops* und *Corporate War* liegen vor. Beide Bots übertrugen
Marker. H sah nur eine Option ohne Bewertung (`priority`). Die Vorschau
konnte Entwickeln berechnen, für Auszahlung und Übertragung meldete sie
`outside_forecast`. Mit zwei und drei Klicks je Verwendung Zulassung,
Vorschau, Vergleich und Vollzug trennen. Erst wenn H zwei Nutzungen
derselben Marker bewertet, lässt sich der Einfluss zusätzlichen
Deckwissens auf die Wahl messen.

### Prüfaufträge zu First Blood

1. Welche Quelle liefert die Information bereits und welcher Plan nutzt sie?
2. Trennen die Module Listenbestand, aktuell erreichbaren Ersatz und Kosten?
   Eine Wirkung aus mehreren Hinweisen nur einmal zählen.
3. Wo scheidet die zweite Verwendung der Marker erstmals aus?
4. Ändert ein isoliertes Deckmerkmal die Prognose auf fremden Familien
   oder auch die freie Wahl in derselben Stellung?
5. Wer hält Ziel und Reserve über den Runner-Zug und wer gibt sie frei?

## Strategischer Vorschlag zur Neubewertung

**Arbeitshypothese.** Der beste berechnete Zugschluss kann davon abhängen,
dass später alles wie vorgesehen gelingt. H könnte besser spielen, wenn
er auch prüft, welche Ziele nach verschiedenen Runner-Antworten erreichbar
bleiben. In 15/159 geht es etwa um den Wert eines früheren Wertungsfensters
gegenüber dem Schutz, den zusätzliche Credits tatsächlich ermöglichen.

### Zuerst den Engpass bestimmen

1. An denselben Entscheidungen Deckstrategie, konkretes Vorhaben,
   Alternativen, Vorschau und tatsächliche Wiederaufnahme gegenüberstellen.
2. Bei *Vapor Ops* den Aufbau im vorherigen Zug verfolgen. Fehlt ein
   Angebot oder verhindert eine Grenze der Vorschau den Vergleich?
3. In 15/159 für H nur die erste Wahl tauschen, danach beide Seiten frei
   spielen lassen. Mit 25/79 und dem [erfolgreichen Geldweg in 045/39](meister-einbauzeitpunkt.md#privater-versuch-mit-maestro-bot-h) gegenprüfen.
4. Für das frühere FB-13 dieselbe Folgestellung mit fortgeführtem Ziel
   und mit Neuberechnung aus zulässiger Sicht und Historie vergleichen.
   Auch steigenden Schutzbedarf bei weiterhin möglicher Wertung prüfen.
5. Bei *Remote Lab Deflection* und *Hidden Node Control* (je 0 von 10
   für beide Bots in B2.1) Deckpassung, gemeinsame Planung und H-spezifische
   Wahl trennen. Die kleinen Stichproben erklären die Ursache nicht.

### Nur die nachgewiesene Lücke schließen

6. Für ein Vorhaben Ziel, nächsten überprüfbaren Fortschritt, Ort, Frist
   und verantwortliches Modul bestimmen. Bestehende Kampagnen nutzen.
7. Pro erreichbarem Weg Klicks, gemeinsame Mittel, Schutz und Risiko bis
   zur Frist vergleichen. Sich ausschließende Wertungen getrennt rechnen.
   Ungeklärtes ausweisen. Vergangene Ausgaben geben keinen Bonus.
8. Nach der Runner-Antwort das Ziel fortsetzen, anpassen oder aufgeben.
   Gegenfälle sind eine verlorene Quelle, eine neue unmittelbare Gefahr
   und eine bessere Wertung. Genügt Neuberechnung, entfällt neuer Speicher.

### Den Nutzen isoliert messen

9. Eine einzelne abschaltbare Änderung an H im privaten Simulator prüfen.
   Gemeinsame Sachfehler an der Quelle beheben und mit beiden Bots
   gesondert prüfen. Den zusätzlichen Effekt von H getrennt ausweisen.
10. Erst bei wiederholbaren, sinnvollen Änderungen der Wahl frische Starts
    planen. Neues H, bisheriges H und Oldboy gegen denselben Runner auf
    identischen Starts frei spielen lassen. Die bekannten Starts bleiben
    Entwicklungsmaterial.

Vor der Messung Mindestgewinn gegenüber bisherigem H, Stichprobe,
Deckfamilien, Suchbudget und zulässige Mehrzeit festlegen. Zusätzliche
Siege und Niederlagen, Rückschritte je Familie, Punkte, Entscheidungszeit
einschließlich p95, Abbrüche, Replay und StateHash ausweisen.

**Unabhängige Prüfung je Etappe.** Erklärt ein früher Ausschluss den Fall?
Hilft die Änderung auch einem anderen Deck? Gehört eine wiederverwendbare
Auskunft bei gleicher Sicht und Frist in eine gemeinsame Funktion?
Bleiben Pflichten, Oldboys Auswahl und Sichtgrenzen gewahrt?
Für eine Übernahme reicht ein einzelner Siegerwechsel nicht aus.

## Alternativen und spätere Arbeiten

- **Angebote oder Gewichte ändern.** Der [frühere Agendaeinbau](meister-agendaangebote.md)
  brachte zwei weitere bewertete Angebote ohne geänderte Wahl. Der
  [Geldversuch](meister-geldzuege.md) brachte einen zusätzlichen Sieg
  und eine zusätzliche Niederlage. Beide Varianten bleiben aus.
- **Tiefer suchen.** Sinnvoll, wenn ein besserer Weg nachweislich an der
  Suchgrenze fehlt. Rechenkosten und verdrängte Wege mitmessen.
- **[Enemy](projekt-enemy.md).** Beobachtete Handlungen und ausgelassene
  Gelegenheiten könnten später helfen, gegnerische Absichten einzuschätzen.
  Die eigene Planung lässt sich heute schon ohne dieses Modell prüfen.
- **Runner.** Verfahren für Ziele und Gegenproben später aus Runner-Sicht
  prüfen. Seine Planung bleibt ein eigenes Vorhaben.

### Phase E · Lernen

Bei der [Stellungsprognose](meister-stellungsprognose.md) mit 200 Starts
schnitt auf fremden Deckfamilien das einfache Modell aus Punkten, Credits
und Zugnummer am besten ab. Früh trennte es die späteren Sieger schlecht.
Der Anteil an ICE mit gedrucktem Run-Ende brachte keinen belegten Zusatznutzen.
Der [Vergleich freier Handlungen](meister-gegenwege.md) lieferte zehn
gültige Paare aus vier Ursprüngen. Das Beibehalten der Vorauswahl brachte
je einen zusätzlichen Sieg und eine Niederlage.

Damit fehlt die Basis für Training. Für eine spätere [Lernstudie](corp-learning-plan.md#4-linear-trainieren-und-empfehlungen-ohne-eingriff-prüfen)
zuerst genug unabhängige Handlungsvergleiche sammeln und linear bewerten.
Ein neuronales Netz käme bei wiederkehrenden Fehlern dieser Bewertung
infrage. Angebote, zulässige Informationen und Suchgrenzen bleiben für
den Vergleich gleich.

## Auftrag für den neuen Chat

> Bewerte die Strategie von Projekt Meister ergebnisoffen. Welcher
> Engpass begrenzt Maestro Bot H derzeit am stärksten? Prüfe den Vorschlag
> zur mehrzügigen Planung gegen die einfachste plausible Alternative.
> Nenne den stärksten Gegenbeleg, die kleinste entscheidende Gegenprobe
> und das Ergebnis, bei dem du die Richtung ändern würdest. Empfiehl
> danach eine Reihenfolge. Zunächst geht es nur um die Bewertung.

Für die Neubewertung den aktuellen Git-Stand mit der oben genannten Basis
abgleichen. Die privaten Nachweise liegen im Messworktree unter
`docs/Berichte/Projekt-Meister/B2.1/`, besonders `Ergebnis.md`, `Fenster/`
und `Finanzierung-02da4c9b933/Nachpruefung.md`. Die früheren unabhängigen
Reviews liegen im Hauptcheckout unter
`docs/Berichte/Meister-und-First-Blood/Strategiereview-a83c3969fd/`.
Weicht ein Verlauf heute früher ab, die historische Wahl separat prüfen.
