# Fachliche Muster aus menschlichen Partien

Stand: 2026-11-29

Diese Seite ist die wiederverwendbare Vergleichsgrundlage für weitere
Spielstärkeverbesserungen. Sie übersetzt beobachtetes menschliches Spiel und
belegte KI-Entscheidungen in Begriffe, Entscheidungsmuster und prüfbare
Erwartungen. Neue Arbeiten beginnen beim passenden Muster und dessen Owner;
sie müssen nicht zuerst die gesamte historische Partiensammlung neu auswerten.

Der Katalog ist keine zusätzliche Entscheidungsschicht und kein Nachweis,
dass alle beschriebenen Fähigkeiten bereits implementiert sind. Den heutigen
Ausführungsvertrag bestimmen [Planvertrag](planning-architecture.md),
[Zug-/Kampagnenplanung](turn-campaign-planner.md) und die
[Corp-](corp-plan-contracts.md) beziehungsweise
[Runner-Owner](runner-plan-contracts.md). Dort vorhandene Regeln werden hier
angewendet und verlinkt. Offene Lernziele bleiben ausdrücklich solche.

## 1. Der fachliche Unterschied

Das beobachtete menschliche Spiel lässt sich als **Planung bis zur tatsächlichen
Verwertung** beschreiben: Vorhandene Mittel werden auf eine konkrete
Gewinnchance bezogen, in der nötigen Reihenfolge bereitgestellt und vor dem
Ende ihres Zeitfensters eingesetzt. Vorbereitung, Schutz, Finanzierung und
Abschluss gehören zu demselben Vorhaben.

Die KI besitzt bereits Deckstrategie, residente Pläne, Ressourcenbedarfe und
Zugplanung. Der belegte Unterschied lautet deshalb nicht „Mensch hat Strategie,
KI wählt nur Einzelaktionen“. In problematischen Fällen verlieren vorhandene
Teilpläne ihren Zusammenhang: Ein geschützter Ort erzeugt noch keine
Wertung, eine Geldquelle bedient keinen konkreten Verbraucher oder eine
dringende Aktion verdrängt ihre eigene bessere Vorbereitung.

Diese Beschreibung rekonstruiert beobachtbares Verhalten, keinen gemessenen
inneren Denkprozess. Neue Mensch-Corp-gegen-Runner-KI-Spiele vergleichen zudem
verschiedene Seiten. Für Aussagen über die Corp-KI führen die früheren
Corp-Vergleiche; für die Runner-KI ihre historischen actor-sicheren Zustände.
Andere Decks, Seeds und Laufzeitstände begründen keinen kontrollierten
menschlichen Spielstärkevorsprung bestimmter Höhe.

## 2. Begriffe für Umsetzung und Review

| Begriff | Fachliche Definition |
| --- | --- |
| Gewinnchance | Ein konkreter möglicher Fortschritt zur Siegbedingung, etwa eine wertbare Agenda oder ein fristgerechter Zugriff. Sie verlangt ein Ziel und einen Anlass in der aktuellen Lage. |
| Zeitfenster | Zeitraum, in dem diese Chance noch nutzbar ist. Es unterscheidet aktuelle Aktion, restlichen Zug, gegnerischen Zug und nächsten eigenen Zug. Eine öffentliche mögliche Siegfrist ist keine sichere Kenntnis einer verdeckten Agenda. |
| Verwertung | Der tatsächliche Ertrag des Vorhabens: Punkte, verhinderter gegnerischer Sieg, konkrete Einkommensnutzung, entfernte Infrastruktur oder benötigte neue Information. Ein Einbau oder eine große Bank ist allein noch keine Verwertung. |
| Engpass | Die Voraussetzung, die den nächsten sinnvollen Schritt verhindert: liquide Credits, rechtzeitig verfügbare Aktionen, Coverage, Handpuffer, Schutz oder ein legaler Platz. Ein unsicheres zukünftiges Ergebnis ist kein bekannter Zahlungsfehlbetrag. |
| Nutzbare Ressourcen | Mittel, die am erforderlichen Timingpunkt wirklich eingesetzt werden können. Credits auf einer Bank sind erst nach einer legalen Auszahlung liquide; deren Aktionskosten zählen mit. |
| Bedingte Folge | Ein geordneter Weg mit bekannten Kosten und ausdrücklich offenen Annahmen. Er reicht nur bis zur nächsten nicht belastbar projizierbaren Beobachtung oder gegnerischen Antwort. Er garantiert keine unbekannten ICE oder Karten. |
| Opportunitätskosten | Andere Chancen, Aktionen, Reserven oder Plätze, die der gewählte Weg verbraucht. Bereits bezahlte Programmkosten sind kein neuer Preis; ein bevorstehender notwendiger Ersatz kann einer sein. |
| Wechselgrund | Eine relevante neue Tatsache, ein erreichter Abschluss oder ein besserer zulässiger Gesamtweg. Eine höhere isolierte Aktionsbewertung allein genügt nicht. |

Die fachliche Prüfkette lautet:

```text
Deckstrategie
→ aktuelle Gewinnchance und Zeitfenster
→ Engpass und rechtzeitig nutzbare Ressourcen
→ geordnete Vorbereitung und tatsächlicher Verbraucher
→ aktuelle LegalAction und nächste Beobachtungsgrenze
→ Fortsetzung oder begründeter Wechsel
```

Das ist eine Beschreibung bestehender Planebenen, keine neue API und kein
Auftrag für zusätzliche globale Felder, einen zweiten Chooser oder ein
neuronales Netz. Ob ein Implementierungsdefizit bei Fakten, Quote, Owner,
Supportbindung oder Linienvergleich liegt, wird für den konkreten Fall bestimmt.

## 3. Zehn Entscheidungsmuster

### M1 – Vom möglichen Abschluss rückwärts planen

**Definition:** Der nächste Ertrag bestimmt, welche Vorbereitung vorher fertig
sein muss. Eine Agenda braucht einen konkreten Standort, einen finanzierbaren
Schutzweg und genug tatsächliche Advances vor ihrem geplanten Wertungszeitpunkt.
Ein Angriff braucht einen realen Zugriffszweck und passende Vorbereitung vor
seinem letzten Eintrittszeitpunkt.

**Menschliches Muster:** In der jüngsten Partie folgen nach der Aufbauphase
vier Folgen „unmarkiert installieren → einen Runner-Zug überstehen → dreimal
advancen und werten“. Der erste Score kommt erst in Corp-Zug 9. Das Vorbild
ist ein rechtzeitig nutzbarer Abschluss, kein pauschal schnellstmöglicher Score.

**KI-Symptom:** Standort, Agenda und Finanzierungswunsch existieren, aber ohne
gemeinsamen ausführbaren Anschluss; eine Agenda bleibt trotz verfügbarer Mittel
über weitere Züge unentwickelt.

**Owner und Abnahme:** `corp.score_agenda`, `corp.establish_scoring_remote`
und bestehende Zug-/Kampagnenplanung. Prüfen, ob eine zulässige Zielkette vor
dem relevanten gegnerischen Fenster zu einer Verwertung oder einer konkret
benannten Blockade führt. Keine künftige LegalAction erfinden.

**Grenze:** Unbekannter Schutz oder eine sichtbare terminale Zentralbedrohung
können den Aufschub oder den Abbruch rechtfertigen. Aus einem menschlichen
Sieg folgt nicht, dass das Fort gegen jeden Runner ausreichend geschützt war.

### M2 – Vorbereitung im Dienst desselben Ziels halten

**Definition:** Eine unterstützende Handlung übernimmt Zweck und notwendige
Dringlichkeit ihres tatsächlichen Verbrauchers. Das Ziel ist wichtig; die
unmittelbar sichtbare Hauptaktion muss deshalb nicht zuerst ausgeführt werden.

**Menschliches Muster:** Geld, ICE und Upgrades werden so bereitgestellt, dass
der anschließend genutzte Ort die Wertung tragen kann.

**KI-Symptom:** Ein sofortiger P2-Run gewinnt gegen eine sinnvolle Auszahlung
für genau diesen Run, weil sie nur als unabhängige P5-Bankentwicklung vorliegt.
Umgekehrt darf unabhängige Economy keinen bereits finanzierten letzten Run
verdrängen.

**Owner und Abnahme:** Verbraucher bei `runner.contest_remote` oder
`runner.pressure_central`, Support bei `runner.economy` und
`runner.credit_bank`; Corp analog im Score-/Defense-/Economy-Verbund.
Vergleichen: Sofort handeln, rechtzeitig vorbereiten und handeln, anderer
vollständiger Weg. Die relevante Verbesserung braucht eine gebundene Quote
oder einen belegten Nutzen, keinen pauschalen Prioritätsbonus für Geldkarten.

**Grenze:** Vorbereitung, die das letzte Angriffsfenster verbraucht, ist keine
Hilfe. Ein bezahlbarer Zusatzklick beweist noch keinen besseren vollständigen
Angriff. Diese Grenze trennt das frühere Short-Term-Contract-Problem vom
neuen Broker-Vergleich.

### M3 – Liquidität nach Zeitpunkt und Verbraucher bewerten

**Definition:** Wirtschaft wird danach bewertet, welche benötigte Ausgabe sie
wann ermöglicht. Allgemeine Credits, zweckgebundene Pools, gespeicherte Counter,
spätere Auszahlungen und bedingte Erträge sind unterschiedliche Mittel.

**Menschliches Muster:** In der jüngsten Partie werden normale Creditklicks,
Operationen, Rez-Einnahmen und Agendaerträge kombiniert. Kein einzelner
Kartentyp erklärt den Sieg.

**KI-Symptom:** Ein langfristig rentables Nachladen gewinnt noch vor einer
möglichen gegnerischen Siegrunde, während vorhandene Counter nicht rechtzeitig
in das konkrete Vorhaben fließen. Auch dauerhaftes Sparen auf eine abstrakte
Wunschreserve kann die Verwertung verdrängen.

**Owner und Abnahme:** Economy-/Bank-Owner veröffentlichen endliche Kosten,
Auszahlungsfenster und Verbraucherbindung. Prüfen, welche Auszahlung nach
Aktionskosten noch vor der Frist nutzbar ist. Die Rendite zusätzlicher
Ladungen zählt nur innerhalb eines begründeten verbleibenden Horizonts.

**Grenze:** Nicht jede verfügbare Bank ist sofort auszuzahlen. Ohne aktuellen
Verbraucher kann weiteres Laden besser sein; vor einem teuren Rerun kann
auch eine Auszahlung zu wenig bewirken. Kontostand und Siegchance sind keine
identischen Bewertungsgrößen.

### M4 – Vorhandene Karten vor spekulativem Ersatz prüfen

**Definition:** Ein Draw braucht einen benennbaren zusätzlichen Nutzen
gegenüber dem Verwenden, Finanzieren oder Bewahren der bereits verfügbaren
Optionen. Er ist kein Ersatz für eine unterlassene Bewertung der eigenen Hand.

**Menschliches Muster:** Du beschreibst einen bevorzugten Handpuffer von vier
bis fünf Karten und die Nutzung gezogener Optionen. Die neueste Partie enthält
trotzdem zwei normale Draws und Hände mit drei Karten. Das ist eine
situationsabhängige Arbeitsweise, kein Verbot zu ziehen und keine starre
Handgrößenvorgabe.

**KI-Symptom:** Ein abstrakter Suchauftrag läuft weiter, obwohl eine konkrete
Handkarte den Bedarf erfüllt; mehrfach geschützte gleiche Wirtschaftskarten
verdrängen beim Abwurf ein aktuelles Pfadwerkzeug.

**Owner und Abnahme:** `corp.hand_and_agenda_management`, Corp-Score/-Economy
sowie `runner.rig_and_coverage`, `runner.develop_board_and_hand` und
`runner.defense_and_recovery`. Draw gegen mindestens die relevante vorhandene
Handroute, Finanzierung und notwendigen Puffer vergleichen. Beim Abwurf zählt
die Funktion in der verbleibenden Hand einschließlich sinnvoller letzter Kopie.

**Grenze:** Fehlende Coverage, tatsächlicher Schadenspuffer oder fehlendes
Wertungsmaterial können einen Draw begründen. Der spätere gute oder schlechte
Draw darf nicht als damaliges sicheres Wissen gewertet werden.

### M5 – Aufbau an seiner rechtzeitig nutzbaren Schutzwirkung messen

**Definition:** Schutz entsteht durch eine gegen den relevanten Angriff
finanzierbare Wirkung. Installierte ICE-Zahl, Stärke oder ein vollständiges Rig
sind keine eigenständigen Erfolgsbedingungen.

**Menschliches Muster:** Ein Hauptfort wird schrittweise zum Wertungsort;
Zentralen erhalten unterschiedlich viel Schutz. Derselbe Slot wird bei Siren
zuerst für geschütztes BBS-Einkommen und später für die Agenda genutzt.

**KI-Symptom:** Ein weiteres zentrales ICE verdrängt den ersten nutzbaren
Wertungsort; für eine noch lange blockierte Agenda bleibt ein profitabler
geschützter Economy-Slot leer. Ein unfinanzierter ICE-Zuwachs kann den realen
Schutz sogar unverändert lassen.

**Owner und Abnahme:** `corp.defend_servers` besitzt Schutz und ICE-Allokation;
Score, Remote und Economy liefern ihre gebundenen Bedarfe. Wiederverwendung
des Forts gegen zusätzliche Installation, Slotfreigabe und Zentralverlust
vergleichen. Für den Runner verlangt Coverage eine relevante Zugangsfähigkeit
oder konkrete Vorbereitung, nicht Vollständigkeit um ihrer selbst willen.

**Grenze:** Zentrale Matchpoints und ein tatsächlich bevorstehender Score
können denselben Slot oder die Reserve vorrangig beanspruchen. Ein räumlich
geschützter BBS-Einbau allein garantiert weder Amortisation noch Überleben.

### M6 – Von ausreichendem Aufbau zur Verwertung wechseln

**Definition:** Ist der gewählte Weg ausreichend vorbereitet und finanziert,
muss die tatsächliche Nutzung gegen weiteren Ausbau antreten. Eine zusätzliche
Verbesserung braucht einen konkreten Vorteil gegenüber dem Ertrag, den sie
verzögert.

**Menschliches Muster:** Nach dem ersten Wertungsfenster wird das vorbereitete
Fort wiederholt benutzt. Es muss nicht vor jeder Agenda neu vervollständigt
werden.

**KI-Symptom:** Ein fertiges Ziel wird ignoriert, während dieselbe Agenda noch
ein anderes Fort aufbauen oder finanzieren lässt. Das ist von einer berechtigt
bevorzugten anderen, größeren oder tatsächlich terminalen Agenda zu trennen.

**Owner und Abnahme:** `corp.score_agenda` mit Defense-Quote und
Supportverbrauch. Der bestehende geschützte Last-Click-Test und die native
Fort→Rez→Score-Folge prüfen die bereits eng implementierte Zulassung vor
Matchpoint und das Zurückstellen blockierter Geschwisterziele derselben Agenda.

**Grenze:** Der jüngere menschliche 0:7-Vergleich mit Doppelte Buchführung
enthielt noch kein ausreichend geschütztes Fort. Dieses Muster erlaubt dort
keinen erzwungenen Agenda-Einbau. Größere Schutz- oder Wirtschaftsfragen sind
nicht durch den lokalen Fix erledigt.

### M7 – Angriffszweck, Restpfad und Ausgaben konsistent fortführen

**Definition:** Erkundung, Zugriffsertrag und Abwehr einer möglichen Siegfrist
sind unterschiedliche Zwecke. Runstart, Programmzahlung, Break, Fortsetzung,
Abbruch und Zugriff müssen denselben aktuellen Zweck und dieselben relevanten
Annahmen verwenden. Nach einer Aufdeckung werden sie gemeinsam revalidiert.

**Menschliches Muster:** Eine neue Agenda eröffnet nur ein begrenztes
gegnerisches Angriffsfenster. Ihre Marker sind dafür nicht die einzige
Information. Ein Infrastrukturangriff kann einen anderen sinnvollen Zweck haben.

**KI-Symptom:** Ein dringender Contest wird später als Erkundung mit anderem
Budget behandelt; oder unterschiedliche Pfadprüfungen begründen einen Abbruch
ohne nachvollziehbaren Unterschied der Voraussetzungen.

**Owner und Abnahme:** Run-Evaluator, `runner.contest_remote`,
`runner.pressure_central` und `runner.convert_run_window`. Den Plan durch eine
vollständige konkrete Folge bis zur nächsten echten Beobachtungsgrenze prüfen.
Bezahlte Präfixe, aktuelle Zahlungen und verbleibender Pfad dürfen nicht
doppelt berechnet werden. Der heutige [Runner-Ressourcenvertrag](runner-plan-contracts.md#3-runnercontest_remote)
trennt bekannte Kosten von aufgebbarer Zukunftsreserve und unbekanntem Risiko.

**Grenze:** Eine erfüllte Reservequote beweist allein keine passende Coverage
oder vollständige Erreichbarkeit. Nach neuer ICE kann ein Abbruch richtig sein.
Die neue D119-Probe beweist nur eine legale nächste Zahlung, keinen vollständigen
Zugang. Ihre Reservequote nennt sechs bekannte Restcredits; der unabhängige
Restpfadprüfer setzt nach derselben aktuellen Zahlung bei sechs verfügbaren
Credits sieben an und meldet einen Fehlbetrag von einem Credit. Vor einer
Korrektur müssen Abdeckung und Kostenaufschlüsselung dieser beiden Aussagen
abgeglichen werden. Eine Letztchance erlaubt weder unbezahlbare Kosten noch
sicheren tödlichen Schaden.

### M8 – Den Preis eines Angriffs und seinen Informationswert gemeinsam sehen

**Definition:** Angriffswert umfasst erreichbaren Zugriff, neue Information,
entfernte Infrastruktur, gegnerische Einnahmen und verbliebene Alternativen.
Ein Run-Erfolg im Regelstatus ist nicht identisch mit strategischem Ertrag.

**Menschliches Muster:** Salazar macht Begegnungen zu einer Einkommensquelle.
Verdeckte Agenden bleiben trotzdem angreifbar; eine geringere Angriffshäufigkeit
ist kein garantierter Bluffeffekt gegen andere Runner.

**KI-Symptom:** Wiederholte teure Erkundung erzeugt dieselbe Information und
finanziert den Gegner; umgekehrt bleibt ein günstiges HQ trotz sinnvoller
zusätzlicher Abdeckung ungenutzt.

**Owner und Abnahme:** Central-/Remote-Owner und Zugriffsgedächtnis. Neue
beziehungsweise bereits bekannte Karten, frische Root-Installationen,
kostengünstige Wiederholungen und konkrete Infrastrukturerträge unterscheiden.
Mehrfachruns anhand ihres zusätzlichen Nutzens bewerten, weder pauschal
auf einen Run begrenzen noch ihre Anzahl maximieren.

**Grenze:** Ein entlohnter Corp-Rez kann zugleich Schutzkapital binden und
Information liefern. Ein misslungener Run ist deshalb nicht automatisch
schlecht; ein erfolgreicher leerer Run nicht automatisch gut. Bruttoeinnahmen,
Netto-Credits und strategischer Vorteil bleiben getrennte Größen.

### M9 – Bedingte Erträge und kritische Schwellen mitplanen

**Definition:** Eine Wirkung, die von Liquidität oder einem anderen Grenzwert
am Ausführungszeitpunkt abhängt, wird nach allen vorherigen Ausgaben bewertet.
Der Ertrag einer Agenda kann gleichzeitig die nächste Gewinnchance finanzieren.

**Menschliches Muster:** In der jüngsten Partie wertet Corporate War erstmals
bei 17 Credits nach den Advances und erhöht die Bank um zwölf. Dieses Geld
steht für spätere Verteidigung und den nächsten Score zur Verfügung.

**KI-Symptom:** Eine scheinbar finanzierte Wertung unterschreitet ihre
Auszahlungsschwelle oder löscht die angenommene anschließende Rezreserve.

**Owner und Abnahme:** Kanonische Wirkungsfakten und `corp.score_agenda` mit
Economy-/Defense-Reservierung. Den tatsächlichen Betrag nach Install-, Advance-
und gegebenenfalls Verteidigungskosten durch die Schwellenfunktion rechnen.

**Grenze:** Bei einer bereits unmittelbar gewinnenden Agenda hat der Geldvorrat
nach dem Sieg keinen zusätzlichen Siegernutzen. Nichtterminaler Cashflow und
terminaler Score dürfen nicht nach derselben Nachspielreserve bewertet werden.

### M10 – An Fortschritt und relevanter neuer Information festmachen

**Definition:** Ein Vorhaben bleibt bestehen, solange sein Zweck und seine
Voraussetzungen gelten. Es wird nach Abschluss, relevanter Kosten- oder
Zieländerung, neuem Wissen oder einem höherwertigen dringenden Bedarf angepasst.
Vorbereitungsfortschritt wird dabei berücksichtigt, aber als versunkener Aufwand
nicht zum Zwang, einen nun schlechten Weg fortzusetzen.

**Menschliches Muster:** Der Aufbau geht in Nutzung über; eine freigewordene
Chance wird wiederholt verwertet. Geld nehmen oder eine Karte ziehen kann
dazwischen richtig sein, wenn es den tatsächlichen Engpass löst.

**KI-Symptom:** Mehrere Credits werden für ein Ziel beschafft, dann übernimmt
ohne ausgewiesenen Gesamtvergleich ein anderer Verbraucher; oder ein ungültiges
altes Ziel blockiert eine neue nützliche Folge.

**Owner und Abnahme:** Bestehender Parent-/Need-Lifecycle, Commitments und
[Replan-Trigger](turn-campaign-planner.md#83-zulässige-replan-trigger).
Prüfen, warum die Lage neu bewertet wurde und ob das frühere Vorhaben weiterhin
ausführbar wäre. Cash ist fungibel: Zweckwechsel ist erlaubt, wenn der bessere
vollständige Weg oder der weggefallene frühere Anlass belegt ist.

**Grenze:** Keine starre Folge trotz neuem gegnerischen ICE und kein vollständiger
Neuplan nur wegen jeder StateVersion-Erhöhung. Eine zufällig neu gezogene Karte
ist nicht automatisch eine neue langfristige Deckstrategie.

## 4. Evidence und heutiger Implementierungsstand

| Bezug | Belastbarer Lernpunkt | Stand und Grenze |
| --- | --- | --- |
| Siren/BBS, Vergleich vom 23.11., Spiel 8 D89/D102 | Geschützte Economy kann denselben späteren Wertungsort zeitweise nutzen. | Die Engine-Gegenproben und engeren BBS-Fixes sind belegt. Allgemeine Score- und Zentralabwägung bleibt eine andere Fähigkeit. |
| Siren-Folgezüge, Vergleich vom 24.11., Seed 8 D166/D175 | Der Anschluss nach dem gegnerischen Zug gehört zum Scorevorhaben. | Aktuelle Owner kennen gebundene Scorefortsetzung; umfassende allgemeine Mehrzugbewertung ist damit nicht vollständig abgenommen. |
| `match_16921a453bda0282` D154–156 | Dringlicher Runstart und nächste Zahlung benötigen denselben Zweck. | Enger Sequenzfix und Gegenfall für einen echten Informationsrun bestehen; aktuelle Terminalpolitik führt im Runner-Vertrag. |
| `match_a7e70fd6627eded4` D74 | Ein unfertiges Fort wird durch die Absicht zu scoren nicht sicher. | Gespeicherter negativer Checkpoint; kein erzwungener Agenda-Einbau. |
| Geschützter Checkpoint Paarung 475, G20 D355 | Auch vor Matchpoint kann letzter Klick → nächster eigener Score sinnvoll sein. | Eng implementierte Zulassung, Geschwisterziel-Bindung und native Fortfolge; kein pauschales Scoringgebot. |
| `match_757024a15fb8ef47` D44 | Ungebundene Auszahlung darf einen finanzierten letzten Zugriff nicht verdrängen. | Enger Fix für vorgefüllte endliche Quellen; nachladbare Banken besitzen einen eigenen Vertrag. |
| `match_941dab6aa9a05dd1` D187 | Aufgebbare Zukunftsreserve ist etwas anderes als ein echter bekannter Zahlungsfehlbetrag. | Gemeinsame Terminal-Ressourcenpolitik implementiert; 20 Credits bezahlen einen bereits mit mindestens 21 gequoteten Weg nicht. |
| `match_128f3f20b8ebb756`, Corp-Züge 8–15 | Vier unmarkierte Einbauten werden im Folgezug in 1+1+3+3 Punkte umgesetzt. | Beobachtetes menschliches Muster, keine kontrollierte Siegquotenmessung. |
| Dasselbe Match, D108 | Sechs gespeicherte Broker-Credits können vor dem Run rechtzeitig flüssig werden. | Engine bestätigt Auszahlung → Run mit 22 Credits und einer verbleibenden Aktion. Besserer vollständiger Zugriff und anderer Sieger sind nicht bewiesen. Offener Vergleich von vorbereiteter und sofortiger Angriffslinie. |
| Dasselbe Match, D119/D120 | Ressourcenfreigabe, unabhängige Erreichbarkeit und Bankhorizont müssen auseinandergehalten werden. | Reservequote: sechs bekannte Restcredits, Lücke null. Separater Prüfer: nach aktueller Zahlung sechs verfügbar, sieben erforderlich, `known_path_unpayable`. Nächste Zahlung ist legal; der ganze bessere Weg bleibt unbelegt. Nach Abbruch wächst die Bank für einen Mehrzughorizont. |

Die Bezüge erklären, woher ein Muster stammt. Für eine spätere Umsetzung ist
der fachliche Vertrag maßgeblich; eine einzelne historische Action-ID ist
kein ewiger Sollentscheid. Die örtlichen Berichte führen Detailbelege:
[Siren/Mensch–KI](../../Berichte/2026-11-23_NETGRID-Siren-Fortress-Mensch-und-KI.md),
[Wertungsfenster](../../Berichte/2026-11-24_NETGRID-Siren-Fortress-Wertungsfenster-und-Mensch-KI.md),
[Run und Fort](../../Berichte/2026-11-27_NETGRID-Runfortsetzung-und-Fortwertung.html),
[Terminalpolitik](../../Berichte/2026-11-28_NETGRID-Letztchancenregel-Architekturanalyse-match_941dab6aa9a05dd1.html)
und [jüngste Partie und Synthese](../../Berichte/2026-11-29_NETGRID-Mensch-KI-Verhaltensmuster.html).
Die Berichte bleiben lokal; die fachliche Definition dieser Seite bleibt auch
ohne ihre Rohdaten verständlich und verwendbar.

Für Bankauszahlung und Abwurf führen die aktuellen
[Checkpoint-Regressionen](../../../packages/ai/src/evaluation/decision-checkpoints/match-757024a15fb8ef47-runner-remediation.test.ts)
und [Keep-Score-Gegenfälle](../../../packages/ai/src/runtime/discard-keep-score.test.ts)
den ausführbaren Nachweis.

## 5. Einmal einschalten, bitte für eine folgende Verbesserung

1. Das betroffene Muster benennen. Festhalten, ob Daten, Quote, Zielbindung,
   Linienvergleich oder Ausführung den Zusammenhang verlieren.
2. Aus der aktuellen actor-sicheren Lage Ziel, Frist, Engpass, verfügbare Mittel,
   nächsten Verbraucher und Beobachtungsgrenze bestimmen. Keine spätere
   gegnerische Karte als damaliges Wissen verwenden.
3. Die relevante Alternative als tatsächliche legale Folge prüfen. Für M2/M3
   insbesondere „sofortiger Run“ gegen „rechtzeitige Auszahlung → gleicher Run“
   vergleichen. Eine reine Wallet-Erhöhung beweist keinen vollständig besseren Weg.
4. Im vorhandenen Owner beziehungsweise gebundenen Support korrigieren. Der
   Scheduler erhält keine Kartenheuristik und ein Choice-Resolver keine neue
   strategische Autorität.
5. Positivfall und fachlichen Gegenfall prüfen: Vorbereitung rechtzeitig/zu spät,
   Zahlung bezahlbar/unbezahlbar, geschütztes/ungeschütztes Ziel, neue/stale
   Information, verwertbares/unverwertbares Einkommen. Bei Folgen den Parent,
   Step, die Route und die StateVersion bis zur relevanten Grenze nachweisen.
6. Den erreichten Implementierungsumfang im zuständigen Ownervertrag pflegen.
   Historische Berichte müssen dafür nicht erneut vollständig gelesen werden.

Die nächste besonders aussagekräftige Frage ist M2/M3 am neuen Broker-Fall:
Welche Vorbereitung verbessert die aktuelle Angriffschance vor der Frist,
obwohl die unmittelbare bekannte Pfadquote schon ohne sie zugelassen ist?
Daneben ist bei M7 die unterschiedliche Begründung von Reserve- und
Restpfadprüfung zu erklären. Keiner dieser Analysebefunde ist bereits als
neuer Verhaltenspatch ausgegeben.

## 6. Woran Fortschritt gemessen wird

- Anteil vorbereiteter Ziele mit fristgerechter tatsächlicher Nutzung und
  vollständiger Folge; außerdem Verzögerung zwischen Einbau und Verwertung.
- Vorbereitungskosten je genutzter Chance, ungenutzte Counter am Fristende
  und wegen Auszahlung verpasste Handlungsfenster.
- Sichtbar begründete Wechsel statt ungeklärter Umwidmung; keine Belohnung für
  bloß möglichst wenige Planwechsel.
- Freiwillige Draws mit benötigter Rolle beziehungsweise nutzbarem Folgepfad;
  kein pauschales Ziel, die Drawzahl zu senken.
- Zusätzlicher Ertrag und neue Information je Run einschließlich gegnerischer
  Einnahmen und erhaltener Alternativen; nicht nur Run-Erfolgsquote.
- Finanzierter Schutz, vermiedene Zentralverluste und tatsächliche Agenda-
  Konversion; nicht nur ICE-Zahl, Kontostand oder unmarkierte Installationen.

Diese Werte werden bei einem späteren gepaarten Vergleich mit unveränderten
Decks, Gegner-KI und Seeds erhoben. Die neueste einzelne menschliche Partie
liefert Beobachtungen und Prüfstellungen, keine statistische Abnahme.
