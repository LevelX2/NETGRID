# Projekt Meister – Oldboy Bot und Maestro Bot

**Maestro soll besser entscheiden, wofür die Corporation ihre knappen
Klicks und Credits einsetzt.** Was kann sie noch rechtzeitig werten,
welchen Verlust muss sie verhindern und welcher andere Siegweg bleibt offen?

## Arbeitsstand

**Alle zehn Planmodule sind einzeln und gemeinsam technisch abgenommen.**
Das [Ergebnis der gemeinsamen Abnahme](#ergebnis-der-gemeinsamen-abnahme)
gilt für die geprüfte Fassung mit den Korrekturen zu Neubau und Pflichtabwurf.
Die [sechs Anforderungen aus TRQ 20](#sechs-anforderungen-aus-trq-20)
sind teilweise geprüft. Die Rückholung der Sirene bleibt offen.
Die [Rechenzeit der Planprüfung](#rechenzeit-der-planprüfung) sank durch
die Änderungen an Kartensichten, ICE und Agendaeinbau in neun nachgestellten
Entscheidungen zunächst um 7,8 %. Mit der neuen Fortbewertung ließ sich
der Gewinn dieser früheren Änderungen nicht zuverlässig beziffern.
Die [schlankere Einbauvorschau](#ergebnis-der-schlankeren-einbauvorschau)
sparte in 16 nachgestellten Entscheidungen 4.387 vollständige
Spielersichten. Die geprüften Entscheidungen, Bewertungen und Replays
blieben gleich. Die Auswahl benötigte insgesamt 5,8 % weniger Zeit,
in der umgekehrten Reihenfolge 9,6 %.
Die beiden weiteren [Ansätze](#konzept-für-schnellere-vorschauen) sind offen.
Die Arbeit an Syntax und Qualität der [KI-Hints](#was-kartenhinweise-deckanalyse-und-spielplanung-entscheiden)
ist für die Prüfung von Fortbau und Wertung zurückgestellt.
Darauf baut die [mehrzügige Siegplanung mit First Blood](#zusammenarbeit-mit-first-blood)
auf. Sie bestimmt,
welche Fortschritte die [Bewertungsmatrix](#bewertungsmatrix-nach-der-modulabnahme)
erfassen muss. Die [neue Reihenfolge](#umsetzungsplan-für-maestro) gilt
für die weitere Entwicklung. Der lokale [TRQ-Versuch](#vier-varianten-für-das-nächste-testspiel)
läuft davon unabhängig.

Die [Gegenprobe zum Korridor](#gemeinsame-gegenprobe-zum-korridor)
bestätigt die Korrektur der Suche nach einem freien ICE-Einbau.
Der [Vergleich nach zehn Einzelabnahmen](#vergleich-nach-zehn-einzelabnahmen)
zeigt zwei geänderte Einbauorte und offene Fragen zur Folgeentscheidung.
Nach einem [freien Geldklick](#sofortige-wertung-nach-freiem-einkommen)
erreicht die sofortige Wertung auch ohne Zeitdruck auf HQ den Vergleich.
Die [Nachstellung mit Neon Escrow](#fort-und-beschleunigung-bei-neon-escrow)
prüft Fortschutz, vorbereitete Beschleunigung und zwei bezahlbare Aktivierungen.
Bei [Golden Loop 5](#beschleunigung-beim-behalten-der-agenda) erkennt
Maestro die beschleunigte Wertung aus HQ und behält die Agenda.
Die [17 Credits für HQ bei 72](#alle-credits-für-den-schutz-von-hq)
verteuerten den Zugriff und erschwerten einen anschließenden Run auf
F&E. Ein Fehler im gespielten Fall ist nicht belegt. Bei bekannter
Agenda in HQ kann derselbe Rez einen Wertungstermin kosten.
Die [BBS-Korrekturen](#bbs-flüsterkampagne-nach-den-drei-korrekturen) sichern
die Verfügbarkeit der Quelle und die Auszahlung im Einbauzug. Bei der
Ortswahl bleibt der Preis für die verdrängte Quelle offen.
Die [fünf Fälle aus TRQ 12](#fünf-prüfstellungen-aus-trq-12) und die
[sechs aus TRQ 24](#sechs-prüfstellungen-aus-trq-24) sind nachgeprüft.
Die [vier Prüfstellungen aus TRQ 25](#vier-prüfstellungen-aus-trq-25)
ergänzen die Nachprüfung um Schutz, Kampagnen, Umleitung und
Wertung vor dem letzten Pflichtzug.

Auf die [Bestandsaufnahme](#bestandsaufnahme-der-zehn-module) folgten
[Hand und Agenden](#einzelabnahme-von-hand-und-agenden),
[Wirtschaft](#einzelabnahme-der-wirtschaft), [Wertung](#einzelabnahme-der-wertung),
[Verteidigung](#einzelabnahme-der-verteidigung), [Wertungsfort](#einzelabnahme-des-wertungsforts),
[Fallen und Bluff](#einzelabnahme-von-fallen-und-bluff),
[Bestrafung planen](#einzelabnahme-der-bestrafungsplanung),
[Bestrafung ausführen](#einzelabnahme-der-bestrafungsausführung),
[Virusdruck](#einzelabnahme-des-virusdrucks) und
[Zugabschluss](#einzelabnahme-des-zugabschlusses).

**Die bisherige Schlussprüfung bleibt pausiert.** Nach [Paar 53](#unterbrechungen-der-schlussprüfung)
liegen 51 von 1.280 vollständigen Paaren vor. Sie bleiben dem damaligen
Vergleich zugeordnet. Die Wirkung der Moduländerungen bleibt offen.
Es gibt keinen Auftrag zum Weiterrechnen oder zum Start einer neuen Serie.

**Entscheidung vom 31.12.2026.** Für Meister gilt das [erweiterte C](#verbindliches-zielbild-für-maestro).
Die Planmodule schlagen fachlich sinnvolle Wege vor und beurteilen, was
nach jedem Schritt noch erreichbar ist. Bei freier Wahl vergleicht Maestro
diese Wege im Zugplaner. Das Ziel ist die höchste erreichbare Spielstärke
bei vertretbarer Antwortzeit über verschiedene Decks und Spielweisen hinweg.

### Ergebnisse der bisherigen sechs Etappen

**Etappe 1 ist technisch geprüft.** Der [Vergleichsstand](#vergleichsstand-und-messungen-für-maestro) hält die Diagnose, die Grenzen der historischen Daten und den Aufwand fest.
Bei festen Enden änderten lokale Punkte und Ränge die Wahl von H nicht.
Eine andere Reihenfolge der Fortsetzungen änderte dagegen alle 15 erreichten Folgen.
In 004/22 sind die damalige Wahl und der abweichende Geldweg getrennt nachgeprüft.
Die [Grenzen für Spielstärke und Antwortzeit](#entscheidungen-vor-dem-spielvergleich) sind festgelegt. In der Entwicklung messen wir die Antwortzeiten ohne Zeitlimit.
**Etappe 2 ist umgesetzt.** Nach dem [Fortbeginn](#fortbau-und-freie-fortsetzung-in-etappe-2) erkennt H bei neun Startcredits den Nutzen von zweimal Grundgeld erneut.
Die reguläre Suche beginnt in dieser Stellung weiterhin vor HQ.

**Etappe 3 ist technisch geprüft.** Beide [Suchvarianten](#suchverfahren-und-risikoprobe-in-etappe-3)
finden in den Nachstellungen den Fortbau schon beim ersten Klick. Die gleichmäßige
Suche wurde im Zwischenvergleich mit H geprüft. Die gezielte
Vertiefung brachte bisher keinen zusätzlichen Spielvorteil.

**Zwischenschritt vor Etappe 4.** Die reguläre Suche bleibt H.
Bei freier Wahl kann Maestro jetzt einen sicheren, besser bewerteten
Weg behalten, wenn eine noch höher bewertete Alternative ausscheidet.
Die [Kontrollen](#auswahl-und-ausführung-im-zwischenschritt) trennen diese
Korrektur von der Aufzeichnung und der früheren Spielweise. Bei der
[Fortprobe](#was-der-frühe-fortbau-tatsächlich-bringt) erreichen die
beiden Verfahren verschiedene Wertungstermine. Die [Nachzählung](#nachzählung-auf-frischen-entwicklungsstarts)
über 64 vollständige Paare zeigt in fünf verschiedenen Starts eine
besser bewertete, zulässige Wahl, die wegen eines Gleichstands entfällt.
Im [Spielvergleich in Schritt 3](#zwischenvergleich-vor-der-ausweitung)
mit 192 Paaren erzielen beide Verfahren je 70 Corp-Siege in 184 gewerteten
Paaren. Die [Laufzeiten](#antwortzeiten-im-zwischenschritt) werden ohne
Zeitabbruch gemessen.

**[Schritt 4 des Zwischenschritts](#wahl-zwischen-besseren-agendaeinbauten).**
Mehrere bereits zugelassene, gleich bewertete Agendaeinbauten können
die schlechter bewertete Empfehlung verdrängen. Beim einzigen Treffer
in acht frischen Paaren wertete H *Theorembeweis* für drei Punkte.
In drei früheren Stellungen stahl der Runner die eingebaute Agenda.
Ein Spielstärkegewinn bleibt offen. Die [vier verlorenen Siege mit
Rent to Own War Engine](#vier-verlorene-siege-mit-rent-to-own-war-engine)
liegen außerhalb dieser Änderung.

**Etappe 4 ist für die erste Stichprobe ausgewertet.** In [acht freien
Partien mit H](#eingeplante-und-tatsächliche-abwehr-in-etappe-4) erreichte
der Runner 17 von 54 eindeutig eingeplanten ICE. Die Corp aktivierte
14 davon zum erwarteten Preis. Die drei Verzichte betreffen zwei Angriffe
mit unterschiedlichen Ursachen. In Start 1 verpasst Defense eine
[bezahlbare Kombination vor F&E](#warum-die-äußere-aktivierung-in-start-1-zählt).
Sie verhindert im Gegenlauf den siegbringenden Zugriff. Ein zweiter
unabhängiger Fall für denselben Fehler fehlt.
In Etappe 4 blieb die reguläre Spielweise gleich.

**Etappe 5 ist umgesetzt.** Die [Gegenproben in weiteren Deckfamilien](#gegenproben-in-weiteren-deckfamilien-in-etappe-5)
bestätigen einen gemeinsamen Finanzierungsfehler beider Bots.
Nach dem Übertragen von zwei Markern konnten zwei weitere Auszahlungen
die Wertung von *Konzernkrieg* von null auf 24 Credits verbessern.
Die Engine weist jetzt aus, wie oft die Quelle noch zahlen kann.
Die vorhandene Finanzierungssuche nutzt diesen Bestand.
Für die Reihenfolge der Suche und den Umgang mit bedingter ICE-Abwehr
ergeben die Gegenproben keine allgemeine Änderung. H bleibt die reguläre
Suche. Die Spielstärke ist offen.

**Etappe 6.** Die [Schlussprüfung](#unterbrechungen-der-schlussprüfung) stoppte bei Paar 53.
Die Korrektur der Runner-Reaktion ist am Fehlerzustand bestätigt.
Der Spielstärkenachweis steht aus.

**Heute im Spiel.** Oldboy Bot bleibt [Standard](controller-contract.md#corporation-ki), [Maestro Bot H](../../../packages/ai/src/runtime/maestro.ts) ist wählbar.
In `main` sind die früheren Einzelkorrekturen an den zehn Planmodulen, die Erweiterungen bis S/T und die [Werkstattkorrektur](#eine-offene-entscheidung-des-runners) enthalten.
Beide Bots nutzen seit `e0a91791bb` die [korrigierte Schutzrechnung](#strategisches-stellungswissen).
H kann vom Modulvorschlag abweichen und berücksichtigt bei der [offensiven Bewertung](#offensive-bewertung-als-gegenprobe)
seit `b480771973` unter anderem die [Folgen einer früheren Wertung](#entscheidung-24-im-gesamtkatalog).
Die bisherigen Vergleichsserien liegen vor diesen Änderungen. Ein allgemeiner Spielstärkevorteil von H bleibt offen.
Die Paketbuchstaben A bis T bezeichnen frühere Arbeitsschritte.
Das erweiterte C bezeichnet die Architekturentscheidung.

[Planmodule](#aufgaben-der-zehn-planmodule) · [Gesamtkatalog](#strategischer-gesamtkatalog-als-zentrales-arbeitsprinzip) · [Vergleich](#wie-der-gemeinsame-vergleich-entscheidet) · [Umsetzungsplan](#umsetzungsplan-für-maestro) ·
[Heutige freie Wahl](#wer-entscheidet-über-einen-freien-klick) · [Stand der Erweiterungen](#was-sich-seit-der-modulprüfung-geändert-hat) ·
[Kontrollstellungen](#kontrollstellungen) · [Offene Fragen](#offene-entscheidungen-und-prüfkriterien) · [Nachweise](#unterlagen-und-nachweise)

## Ziel und Grenzen

### Verbindliches Zielbild für Maestro

**Die Einheit des Vergleichs ist eine tatsächlich spielbare Strategie.**
Für jeden freien Einstieg zählt, was die Corp mit dem Wissen erreichen kann, das sie bei der jeweiligen Entscheidung hat.
Eine Antwort des Runners kann den weiteren Weg ändern. Die Corp darf ihre frühere Wahl dabei nicht nachträglich an das Ergebnis anpassen.

**Eine fachliche Berechnung, zwei Verwendungen.** Bei Oldboy darf das Modul
ausführbare Wege nach seiner bisherigen Logik vorziehen oder zurückstellen.
Für Maestro muss es auch zu einem Weg Auskunft geben, den es selbst nicht
empfiehlt oder den ein anderes Modul begonnen hat. Das gilt im aktuellen
Zustand und in einer zulässigen Vorschau. Ein leeres Wertungsfort kann etwa
die Aussicht auf eine frühe Wertung ändern, obwohl die Corp gerade
keine Agenda in HQ hat. Für einen unbekannten Nachzug bleibt diese Aussicht
bedingt. Den Nutzen gegenüber einem zusätzlichen Schutz von HQ beurteilt
Maestro im Zugplaner.

Die vorhandenen
[Projektionsdienste](turn-campaign-planner.md#14-modulare-projektionsschnittstelle)
und gemeinsamen Berechnungen bleiben nutzbar. Es braucht weder zwei
Fassungen jedes Moduls noch eine zweite Strategieauswahl. Wer nur eine
gebundene Aktion ausführt, liefert die Voraussetzungen und die Gründe
für einen Abbruch. Die freie Wahl trifft allein Maestro im Zugplaner.

| Zuständigkeit | Verbindliche Aufgabe |
| --- | --- |
| Rules Engine | Bestimmt Legalität, Kosten, Wirkungen und zulässige Projektionen. Nur aus aktuellen `LegalActions` abgeleitete Befehle gelangen zu `applyAction`. Die Engine prüft sie einschließlich Version, Zeitpunkt, Zielen, Kosten und Auswahlen erneut. |
| Gemeinsame Fachplanung | Beantwortet zwei Fragen. Welche sinnvollen Wege sind jetzt ausführbar? Was ist aus der konkreten Stellung noch erreichbar, auch wenn ein anderes Modul sie herbeigeführt hat? Fachfehler an der Quelle beheben und mit beiden Bots prüfen. |
| [First Blood](../deck-library/first-blood/first-blood.md#zuständigkeiten) | Beschreibt die eigene Deckliste, Siegwege, Partner, Ersatz und Engpässe. Das zuständige Planmodul prüft, welche Vorbereitung mit den tatsächlich verfügbaren Karten, Mitteln und Fristen noch nützt. |
| [Enemy](projekt-enemy.md#informationsgrenzen-und-übergabe) | Kann später aus zulässigen Beobachtungen der Corp die Zielwahl des Runners unter benannten Annahmen einschätzen. Defense beurteilt, ob ein Durchbruch möglich ist und was die Abwehr kostet. Die gegnerische Liste und verborgene Karten bleiben ausgeschlossen. |
| Maestro H im Zugplaner | Führt die Suche und den einzigen strategischen Vergleich bei freien Corp-Hauptentscheidungen. Darf eine Alternative außerhalb der ersten Modulempfehlung prüfen. Respektiert Pflichten, laufende Bindungen, Ressourcen und die Zuständigkeit für Reaktionen. |
| Ausführung | Bindet die gewählte Planinstanz, den aktuellen Schritt und die konkrete Route. [Maestros direkter Ausführer](../../../packages/ai/src/plans/maestro-action-module.ts) hat keine eigene Präferenz. Er kann nur den einen zulässigen Schritt vertreten. |
| Oldboy Bot | Behält seine [Vorauswahl](corp-plan-decisions.md). Gemeinsame Korrekturen können seine Angebote ändern. Seine Regeln für Vorrang und Auswahl bleiben erhalten. |

**Maestro plant aus der Strategie des eigenen Decks.** First Blood liefert
dafür die Grundlage. Auch wenn einzelne Auskünfte fehlen oder Enemy
keine Einschätzung liefert, muss Maestro anhand der belegten Möglichkeiten
entscheiden können. Offene Voraussetzungen bleiben erkennbar.
Die [bestehenden Profile und das Playbook](../deck-library/first-blood/first-blood.md#was-heute-genutzt-wird) gehören zum Ausgangsstand. Jeder weitere Hinweis braucht Quelle, Gültigkeitsbereich und Unsicherheit.
Die Fachplanung berücksichtigt jede Wirkung einmal. Beide Quellen dürfen weder Punkte vergeben noch Aktionen wählen oder Pflichten aufheben.

Für das ausgelieferte Verhalten gelten die [Corp-Planverträge](corp-plan-contracts.md#freie-pläne-gemeinsam-bewerten), der [Zugplanvertrag](turn-campaign-planner.md) und die [Sichtgrenzen](controller-contract.md).
Beide Bots arbeiten regelbasiert. „KI“ bleibt im Projekt neuronalen Netzen vorbehalten. [Proper Engine](../engine/proper-engine.md) optimiert die Regelengine als eigenes Vorhaben.
Ein späteres Lernverfahren kann Vorschläge oder Bewertungen verbessern. Es erhält keine Regel- oder Ausführungsautorität.

#### Abgewogenes Risiko und Bluff

**Maestro soll schon in der Eröffnung zwischen vertretbaren Strategien variieren können.** Ein zusätzliches Außenfort kann eine frühere Wertung ermöglichen. Ein ICE vor F&E oder HQ kann einen teuren Zugriff verhindern.
Ein etwas schwächer bewerteter Weg bleibt wählbar, wenn er eine konkrete Gegenchance bietet und der mögliche Nachteil begrenzt ist. Bei einem Bluff zählt auch, was die Vorbereitung kostet, wenn der Runner ihn ignoriert.
Die Bewertung bleibt für alle Spielstile gleich. Die Risikoneigung steuert, wie oft Maestro für eine Chance ein begrenztes Risiko eingeht. Schon das erste Profil **ausgewogen** soll mal das Fort bauen und mal die Zentrale sichern können. **Konservativ** und **risikofreudig** bleiben spätere Optionen derselben Planung.

### Aufgaben der zehn Planmodule

Die Tabelle legt die [Reihenfolge der Umstellung](#umstellung-aller-zehn-planmodule)
fest. Sie ändert keinen Vorrang im Spiel. Die Aufgaben beginnen mit der
Eröffnung und umfassen auch Bedarf ohne sofortige Aktion. Die [Modulübersicht](../../runbooks/corp-plan-module-review.md#module-und-leitfragen)
führt zu den Implementierungen. **Abgenommen** bezieht sich auf die
Einzelprüfung des Moduls. **Offen** bedeutet, dass die Umstellung für
das Modul noch aussteht. Vorhandene Funktionen und frühere Gegenproben
bleiben nutzbar. Die [gemeinsame Abnahme](#ergebnis-der-gemeinsamen-abnahme)
ergänzt die Einzelprüfungen um die Übergaben zwischen den Modulen.

| Modul und Stand | Was Maestro vom Modul braucht | Unterscheidende Gegenproben |
| --- | --- | --- |
| Hand und Agenden · `corp.hand_and_agenda_management` · [Abgenommen](#einzelabnahme-von-hand-und-agenden) `4581d8cc8b` | Handbestand, freie und gebundene Karten, Entlastung, zulässige Treffer, Pflichtziehen und HQ-Risiko auch für fremde Einstiege. Abwurf und Verwendung bleiben an die tatsächlichen Karten gebunden. | Gleiche Sicht bei anderer oberster Karte, Suchverzicht mit verfügbarer Operation, Einbau gegen Nachzug und die einzige finanzierte Siegkombination vor und nach dem Abwurf sind geprüft. |
| Wirtschaft · `corp.economy` · [Abgenommen](#einzelabnahme-der-wirtschaft) `1961f650a1` | Grundgeld, Operationen, aktive und künftige Quellen nach Kosten, Nettozufluss, Zweckbindung und Fälligkeit unterscheiden. Für jeden Auftrag Empfänger und Zahlungsweg erhalten. | Mit und ohne Pfändung bis zum Rez geprüft. Auch die verfügbare Summe neben verfallenden Credits, die Entnahme vor dem Agendaeinbau und die tatsächliche Anlage über eine gebundene Auswahl sind belegt. |
| Wertung · `corp.score_agenda` · [Abgenommen](#einzelabnahme-der-wertung) `c34ceee395` | Je Kopie und Ort Halten, Verwahrung, Einbau, Entwicklung und Wertung trennen. Frist, freie Mittel nach der Abwehr, Punkte und rechtzeitige Nutzung der Fähigkeit auch für fremde Wege bestimmen. | Zwei Agenden, zwei Forts, ein fehlender Klick oder Credit, Pfändung und entfallendes Aktivierungsziel sind geprüft. Die Fälle reichen bis zur Wertung, zum Diebstahl oder zur verpassten Frist. |
| Verteidigung · `corp.defend_servers` · [Abgenommen](#einzelabnahme-der-verteidigung) `a1aa8e6e91` | Allein für ICE-Zuteilung, Einbau, Schutz und Aktivierung zuständig. Bezahlbare Kombinationen und Verzicht mit gemeinsamem Preis, verbleibenden Zugriffen und Schutzverlust an anderen Orten ausweisen. | Dieselbe ICE-Kopie vor HQ, F&E und dem Fort, der sichtbare Brecher und ein Credit an der Wertungsfrist sind geprüft. Beide Angriffsreihenfolgen sowie der Verzicht bis zum Diebstahl in der gemeinsamen Wertungsstellung sind belegt. |
| Wertungsfort · `corp.establish_scoring_remote` · [Abgenommen](#einzelabnahme-des-wertungsforts) `ab2711b27d` | Neubau, Wiederverwendung und Austausch je Ort mit Belegung, Freigabe, Frist und Finanzierungsbedarf anbieten. Den Schutz bei der Verteidigung anfragen. | Vorbau, Reservierung, Finanzierung und tatsächliche Nutzung sind geprüft. Zwei vertauschte Forts, ein Upgrade, ein zusätzlicher Platz, die Belegung durch eine Falle und ein fehlender Credit beim Austausch trennen die Fälle. |
| Fallen und Bluff · `corp.ambush_and_bluff` · [Abgenommen](#einzelabnahme-von-fallen-und-bluff) `c49a8ffae5` | Vorbereitung, Wissen des Runners, Ort, Kosten und bedingte Wirkung je Quelle melden. Finanzierung und tatsächliche Zahlung trennen. | Letztes Wertungsfort, zweckgebundene Credits, Aufdeckung, Verzicht und erneuter Zugriff sind geprüft. Nach Entsorgung oder Austausch kann die Agenda den Ort nutzen. |
| Bestrafung planen · `corp.punish_campaign` · [Abgenommen](#einzelabnahme-der-bestrafungsplanung) `d122fb28dd` | Auslöser, Markierung, Trace, Zahlungsfolge, Klicks, Schaden und Prävention je Folge ausweisen. Gesicherte Siegwege von solchen trennen, die eine bestimmte Runner-Antwort voraussetzen. | Gleicher Einstieg, konkurrierende Verwendung, fehlende Mittel, Prävention und ein früherer Runner-Sieg sind geprüft. Die gewählte Folge erreicht den Ausführer mit den gebundenen Quellen und Zielen. |
| Bestrafung ausführen · `corp.execute_punish_sequence` · [Abgenommen](#einzelabnahme-der-bestrafungsausführung) `7019cc7ae7` | Die gebundene Folge schrittweise ausführen. Aktuelle Quelle, Kosten, Ziel, Auswahl und Gültigkeit an den auftraggebenden Plan zurückmelden. | Gebot, Zielreihenfolge und tatsächliche Zahlungen sind geprüft. Nach einer legalen Antwort bestätigt die Kampagne den zweiten Treffer oder gibt den Sieganspruch frei. Eine unpassende Pflichtauswahl stoppt ohne Zielwechsel. |
| Virusdruck · `corp.respond_to_virus_pressure` · [Abgenommen](#einzelabnahme-des-virusdrucks) `2e27434881` | Globale, lokale und gezielte Entfernung mit Aufschub vergleichen. Wirkung, Pflichtziehung, Aktionsschuld, Finanzierung und entgangene Wertung ausweisen. | Gleiche Markerzahl mit unterschiedlicher Wirkung, Erhaltung durch den Runner, Auswahl durch die Korp, Rettung bei null Klicks sowie rechtzeitige und zu teure Wertung sind geprüft. |
| Zugabschluss · `corp.complete_turn` · [Abgenommen](#einzelabnahme-des-zugabschlusses) `80beaebb25` | Freie Aktionen, Aktivierungen, Restklicks, Zahlungen und Abwürfe im aktuellen und im erreichten Zustand ausweisen. Die Ausführung an die bestätigte Wahl binden. | Restklicks, kostenlose Wertung und Zusatzaktion, Zahlung, Abwurf, Kartenwirkung, Einbauverzicht und Zugwechsel sind geprüft. Bei gemischter Hand prüft Maestro die konkrete Auswahl der Handplanung im erreichten Fenster. |

Die letzte Spalte nennt unterscheidende Gegenproben. Für die Vollständigkeit
zählt die [Abdeckung aller produktiven Wege](#umstellung-aller-zehn-planmodule)
einschließlich der Wege, die schon vor der Auswahl ausscheiden.

**Was den Vergleich erreichen muss.** Die zuständigen Pläne liefern über ihre [Projektionsdienste](turn-campaign-planner.md#14-modulare-projektionsschnittstelle) Ziel, Empfänger, Karte, Ort, Frist, Ausgangslage und Änderung, Mittel nach Quelle und Zeitpunkt, Abhängigkeiten, Ausschlüsse und Wissensstand.
Ein [Planangebot](../../../packages/ai/src/simulation/corp-plan-offer-contract.ts) kann mehrere Enden haben. Dieselbe Stellung kann durch verschiedene Pläne entstehen.

**Verbindliche [Grenze für Modulpunkte](turn-campaign-planner.md#fachgrößen-im-freien-vergleich-von-maestro).** H erhält fachliche Aussagen und Messgrößen mit Einheit. Nur die gemeinsame Bewertung rechnet diese in Vergleichswerte um.
Modulrang, lokale Punkte und `CampaignValueClaim.amount` zählen weder im freien Preis noch im Gleichstand.
Ein [bedingter Sieg durch Schaden](corp-plan-contracts.md#bedingter-sieg-durch-schaden-im-freien-vergleich) kann die Wahl zunächst nur bei nachgewiesener Überlegenheit ändern.

**Maßstab für die Weiterentwicklung.** Neue Kartenwirkungen gehören einmal an ihre fachliche Quelle. Bekannte Wirkungen müssen sich ohne Vorrangregel für das Kartenpaar vergleichen lassen.
Die Aufgaben sind verbindlich, die heutige Aufteilung bleibt überprüfbar. Reine Ausführer bewerten keine Strategie.

### Strategischer Gesamtkatalog als zentrales Arbeitsprinzip

**Jede auffällige Entscheidung dient dazu, Maestros Stellungswissen zu
prüfen und gezielt zu verbessern.** Ausgangspunkt sind der gewählte
Befehl und die stärkste damals legale Alternative. Für beide gelten
dieselbe Spielersicht, Version und Vorgeschichte einschließlich
Plangedächtnis. Die vollständige Partie hilft bei der Nachprüfung.
Später bekannt gewordene Karten und Absichten dürfen die damalige
Beurteilung nicht bestimmen.

Der Gesamtkatalog führt die Fragen für den Vergleich der erreichbaren
Folgestellungen. Je nach Entscheidung können einzelne Bereiche ohne
Einfluss sein. Für einen Bereich gibt es keinen pauschalen Punktebonus.

| Bereich | Prüffrage für die konkrete Wahl |
| --- | --- |
| 1. Spielzustand | Welche Aktion ist jetzt legal, welche Pflicht oder Bindung schränkt die Wahl ein? |
| 2. Eigene Deckstrategie | Welche Siegwege und benötigten Karten stehen aus dem eigenen Deck noch zur Verfügung? |
| 3. Handqualität | Was lässt sich aus der Hand verwerten, was bringt ein Nachzug und was bleibt in HQ gefährdet? |
| 4. Wirtschaft | Was ist nach Kosten und Reserven frei, wann wird ein bedingter Ertrag tatsächlich nutzbar? |
| 5. Agenden und Wertung | Wann sind wie viele Punkte an welchem Ort finanzierbar? Welche Fähigkeit wirkt ab der Wertung mit welchen Zielen, wie oft und wie viel früher als beim Warten? |
| 6. Forts und Infrastruktur | Was schützt der Aufbau heute? Welches Fort bleibt nach der Wertung für welches weitere Vorhaben nutzbar und wo fehlt das eingesetzte ICE? |
| 7. Verteidigung | Welche Durchbrüche und Folgeruns sind bezahlbar? Wie lange bleibt eine Schwäche vertretbar, welche Abwehr ist bis wann verfügbar und was kann vorher verloren gehen? |
| 8. Gegnerische Fähigkeiten | Welche sichtbaren Brecher und Vorbereitungen ermöglichen den Zugriff, was bleibt unbekannt? |
| 9. Gegnerische Absichten | Welche Antwort erzwingt die Drohung, welche kann der Runner auslassen? Wie gut stützen beobachtete Runs die Vermutung, dass er gerade dieses Ziel wählt? |
| 10. Informationslage und Täuschung | Was erfährt der Runner bei einem [HQ-Zugriff](#informationsgewinn-beim-zugriff-auf-hq) auch ohne Diebstahl? Wie verändert das seine nächste Wahl? Was kostet ein ergebnisloser Run beide Seiten? Was bleibt nach einem verdeckten Einbau in HQ gefährdet und was verrät der Einbau? |
| 11. Tempo und Initiative | Wie viele gegnerische Züge bleiben bis zur Wertung? Was ermöglicht der frühere Punktestand, welcher Folgeklick wird frei und welchen Aufbau müsste der Runner für eine Antwort aufgeben? |
| 12. Alternative Siegwege und besondere Gefahren | Kann eine Seite vorher gewinnen und bleibt die geplante Gegenaktion dann überhaupt möglich? |

Für jeden entscheidenden Wert die Kette bis zur Wahl verfolgen.

1. **Bedarf.** Welche Auskunft könnte die Reihenfolge der beiden Wege ändern?
2. **Kenntnis.** Was wusste die handelnde Seite zum Entscheidungszeitpunkt? Quelle, Karte, Ort und Zeitpunkt festhalten.
3. **Berechnung und Weitergabe.** Welches Modul berechnet den Wert, mit welcher Einheit und Frist, und erreicht er den Vergleich des richtigen Wegs?
4. **Wirkung.** Wo verändert er Angebot, Kosten, Risikogrenze, Punktwert oder Gleichstand? Dieselben Mittel und Effekte nur einmal anrechnen.
5. **Konsequenz.** Die erste belegte Lücke benennen und mit einem Gegenfall prüfen. Fehlende Angebote, fehlendes Wissen, abgebrochene Vorschau und falsche Gewichtung getrennt behandeln.

Beobachtete Tatsachen, berechnete Möglichkeiten, bedingte Prognosen und
strategisches Urteil getrennt ausweisen. Ein unbekannter Wert bleibt offen.
Er zählt weder als null noch als Beleg für Gleichwertigkeit. Den Befund
mit Wahl, Gegenweg, Beleg und verbleibender Unsicherheit bei den
[Stellungsprüfungen](#aktuelle-stellungsprüfungen) festhalten.
[Allgemeine Gewichte](#wann-lohnt-sich-eine-größere-serie) erst ändern,
wenn sich derselbe Bewertungsfehler an unabhängigen Stellungen bestätigt.

### Wie weit die Planung reicht

**Heutiger Stand.** Die [Deckstrategie](../../../packages/ai/src/strategic-intent-state.ts)
gibt die Richtung vor. [Kartenrollen und Kombinationen](corp-strategy-analysis.md#vom-deck-bis-zur-aktion)
helfen bei der Suche nach einem passenden Vorhaben. Ein fester Bonus
für eine einzelne Karte würde auch dann wirken, wenn die nötige Zeit
oder das Geld fehlt.

Einzelne [Kampagnen](turn-campaign-planner.md#4-fortsetzungswert-mehrzügiger-kampagnen)
überdauern den Runner-Zug. Die [unabhängige Suche](../../../packages/ai/src/plans/corp-position-search.ts)
von H hat für alle Anfänge zusammen normalerweise höchstens
`max(24, 4 × Vergleichsplätze)` Projektionen. Bei voller Hand ohne Agenda,
mindestens zwei bekannten ICE und mindestens drei Klicks steigt der Faktor
auf fünf, wenn Geldnehmen und Ziehen legal sind. Die übrigen Suchmodi
behalten ihre Grenze von 24 Projektionen. Je Weg sind
gewöhnlich vier Schritte möglich. Nach einem tatsächlichen Klickgewinn
durch eine Operation kann H einen fünften Schritt und die anschließende
kostenlose Wertung prüfen. Für installierte Agenden
schätzt die [Wertungsvorschau](../../../packages/ai/src/simulation/corp-score-windows.ts)
auch Termine in den nächsten beiden eigenen Zügen. Ob der Runner den
erwarteten Weg nimmt und ob die Corp den vorgesehenen Schutz bezahlt,
bleibt bis zum tatsächlichen Spiel offen.

## Was bisher erreicht wurde

In [80 Geldentscheidungen aus 24 früheren Partien](corp-learning-plan.md#1-die-verlorenen-wahlmöglichkeiten-lokalisieren)
erreichte beim ersten Klick jeweils nur ein Angebot den strategischen
Vergleich. Eine zweite Untersuchung auf `f7e29fad28` verfolgte in acht
C3-Entwicklungsstarts die Agenda vom legalen Einbau bis zum Vollzug.
In 171 von 348 Corp-Hauptentscheidungen war mindestens ein Einbau legal.

| Wie weit kam der beste verfügbare Einbau je Entscheidung? | Anzahl |
| --- | ---: |
| Alle Einbauten vor der Strategiewahl ausgeschieden | 155 |
| Im Portfolio, dann vor der Optionsliste ausgeschieden | 1 |
| Als Option erfasst, ohne abschließenden Wertvergleich und ohne Einbau | 5 |
| Im Wertvergleich unterlegen | 0 |
| Eingebaut | 10 |

Jede Entscheidung zählt einmal. Von den 155 frühen Ausschlüssen entfielen
102 auf geforderten Schutz, 21 auf den letzten Klick und 17 auf unbekannten
Schutz. Nicht jeder Ausschluss kostet eine Gelegenheit. In C3 7/4 hatte
HQ-Schutz Vorrang, in 7/5 folgte dieselbe Agenda im selben Fort.
Für eine Lockerung des Schutzvorrangs (D2) fehlt ein weiterer Fall, in
dem ein nachweislich geschützter Einbau tatsächlich entfällt.

Die **separate Kontrolle 38/121** gehört zu keinem der acht Starts.
Dort gewann Grundgeld mit −6 gegen den Einbau mit −14,5. Der erzwungene
Einbau brachte die Wertung einen Corp-Zug früher. Beide Wege gewannen
9 zu 0. Der [Entscheidungsbericht](corp-decision-diagnostics.md#mehrere-partien-auswerten)
verfolgt auch, ob ein zunächst abgewiesener Befehl über einen anderen
Plan doch zur Ausführung gelangt.

### Modulprüfung und Reviewauftrag

Die frühere [Modulprüfung](../../runbooks/corp-plan-module-review.md) führte zu Korrekturen und
gemeinsamen Berechnungen für HQ-Schutz und Finanzierung. Eine gemeinsame
Auskunft braucht dieselbe Sicht, Frist und Kostenbasis. Die Abwägung
zwischen den Fachwegen liegt bei freier Wahl von H im Zugplaner.

### Befund der 80 Starts

In B2 gewann die Corp auf 79 vollständigen Paaren 22-mal mit Oldboy und
21-mal mit H. Fünfmal wechselte der Sieger. Start 63 entfiel für beide
Bots, weil Oldboy die Grenze von 600 Befehlen erreichte.

### B2.1 nach der Modulprüfung

[80 neue Entwicklungsstarts](../../../scripts/meister-b21/README.md)
deckten 32 Paarungen mit fester Runner-Fassung ab. Nach Korrekturen an
der Vorschau und der Zielzuordnung wurden zwei Starts nachgeholt.

| Messung | Paare | Corp-Siege Oldboy / H | Gleiche Befehlsfolgen |
| --- | ---: | ---: | ---: |
| B2.1 auf `68e9fc74c6e` | 78 | 21 / 24 | 48 |
| 029 und 053 auf `a5c17788789` | 2 | 1 / 0 | 0 |
| Separater Einbauversuch auf `01abd578b55` | 32 weitere | 9 / 8 | 22 |

B2.1 ergab zusammen 22 zu 24 Siege mit sechs Siegerwechseln. Seit B2
änderten sich Starts und Spielcode beider Seiten. Die zusätzliche
Versuchsregel zum Einbauzeitpunkt änderte gegenüber H keinen Befehl und
blieb aus. Alle 96 Replays dieser Serie stimmten. Die Finanzierungsänderung
folgte erst danach.

### Finanzierung nach der Korrektur

Seit `c3da276756d` berücksichtigt der [Schutzvergleich](corp-plan-contracts.md#schutzreserve-bei-einem-planwechsel)
bezahlte Subroutinen, günstigere wirksame Abwehr und tatsächlich freie
Geldklicks. 051/308 bezeichnet Start 051, Befehlsindex 308.

| Stellung | Wahl beider Bots an der ursprünglichen Stelle | Warum |
| --- | --- | --- |
| 051/308 | Grundgeld, danach 14 Credits | Der andere Einbau hätte nur elf für den HQ-Schutz zu 13 Credits gelassen. |
| 072/185 | Elena Laskova entsorgen, sechs Credits behalten | Riddler genügt mit zwei Credits zur Aktivierung und zwei für die Subroutine. |
| 013/99 | Priority Requisition entwickeln | Eine aktive Crystal Wall reicht bereits aus. |

Sechs Einzelentscheidungen und sechs frei gespielte Partien bestätigten
ihr Replay. Kein Sieger wechselte. Nur 051 erreichte die Prüfstelle mit
identischer Vorgeschichte. Bei 072 und 013 wichen die freien Partien früher ab.

### Was die Gegenproben zeigen

#### Ortsprobe 3/138

Mit derselben *Wall of Ice* vor dem bestehenden Fort verlor H 6 zu 7,
vor einem neuen Fort 3 zu 8. Die untersuchte Kopie blieb beide Male
inaktiv. Eine zweite stoppte im Gegenlauf einen Run.

#### Finanzierung und Planwechsel in 3/213

Im Gegenlauf führte der Weg über ICE zur Wertung von *Corporate War* mit
elf Credits. Die Corp verlor ihr gesamtes Guthaben. Bei sofortigem Einbau
der Agenda blieben nach der Wertung 24 Credits und ein Klick, mit Grundgeld
zuerst 25 Credits und kein Klick. Ein Aufschub bei 3/228 verlor sofort
die Partie.

Bei 3/212 hatte die Corp die nötigen 15 Credits für *Corporate War*
in r1. Bei 3/213 konnte H die beiden Agenden damals nicht gemeinsam
vergleichen. Er baute *Filter* vor r2 ein, um *Corporate Downsizing* zu
schützen. Beim nächsten Klick legte er stattdessen *Corporate War*
hinter dieses ICE. Damit fehlte später ein Credit für die Auszahlung.

Die Nachrechnung trennte die Ansprüche beider Agenden. Direkteinbau und
Grundgeld erreichten denselben Höchstwert. Nur der Direkteinbau hielt
die Auszahlung in beiden geprüften Fortsetzungen offen. Eine daraus
abgeleitete Wechselregel hätte bei vier untersuchten Entscheidungen
mit 27 möglichen Zugenden nur 3/213 geändert. Das ist eine nachträgliche
Auswertung. Für die heutige Planung bleibt die Frage, ob die Corp ein
finanziertes Ziel tatsächlich nutzt oder die Mittel sinnvoll umwidmet.
Ein starrer Mindestbestand würde auch eine sofort siegbringende Wertung
verhindern.

## Fortsetzung mit Maestro

### Was die Neubewertung geändert hat

In zehn der 32 weiteren Paare unterschieden sich die Befehle. Beim ersten
Unterschied nahm H achtmal Grundgeld, Oldboy einmal. Die Gegenproben auf
`833e43510d` sprechen gegen eine pauschale Abwertung des Geldklicks.

| Gegenprobe | Tatsächlich beobachtete Folge |
| --- | --- |
| Fenster 15/159 und 15/160 | H nahm zweimal Geld und verlor 0 zu 9. Wurde nur bei 159 oder nur bei 160 die Entwicklung vorgegeben, wertete H *Data Fort Remapping* im Folgezug und gewann 7 zu 5. Beide Eingriffe haben denselben Ursprung. |
| Fenster 25/79 | Bei derselben Wahl zwischen Entwicklung und Geld verloren beide Bots 2 zu 7. |
| B2.1 004/22 | Im Gegenlauf gewann die Corp nach dem Geldklick durch Flatline. Sie lehnte zwei bezahlbare Aktivierungen ab. Das Geld bezahlte nach einem Diebstahl die Operationen. Die Schutzannahme der Vorschau erklärte den Sieg nicht. |
| B2.1 045/39 | Geld gewann 8 zu 0, sofortiger Einbau verlor 4 zu 10. Beide Wege werteten später dieselbe andere Agenda. |

Für jede Wahl sind Vorhersage, tatsächlicher Einsatz der veranschlagten
Mittel und Ergebnis getrennt zu prüfen.

### Wer entscheidet über einen freien Klick?

**Maestro H vergleicht bei einem freien Klick die legalen Aktionen der
Engine.** Oldboy wählt aus den Plänen nach Vorrang, Präferenz und Wert.
Für H ist diese Vorauswahl eine Empfehlung. Eine normale P3-Verteidigung
darf zum Beispiel weder eine Kampagne noch den freiwilligen Nachzug aus
dem Vergleich entfernen. Auch ein geplanter nächster Klick wird nach
der nächsten Beobachtung neu geprüft. Bindende Folgen, fällige Zahlungen,
gesicherte Endspiele und akute Verlustgefahr behalten ihren Schutz.

Der [Zugplaner](../../../packages/ai/src/plans/corp-turn-planner-shadow.ts)
nutzt die Fachmodule für Vorschläge, Kosten, Risiken und Zweckbindungen.
Fehlt ein Vorschlag, bindet [Maestros Ausführer](../../../packages/ai/src/plans/maestro-action-module.ts)
den Befehl für genau diesen Spielstand. Er vergibt keinen eigenen Bonus.
Kopien und Ziele bleiben unterscheidbar. Stimmen mehrere Pläne für
denselben ausführbaren Befehl, erhält er dadurch kein zusätzliches Gewicht.

**Bei der Diagnose drei Fragen unterscheiden.** Was war legal? Was lässt
sich mit dem Wissen der Corporation vorhersagen? Welche Zugenden sind
miteinander vergleichbar? Im privaten Entscheidungsprotokoll stehen die
legalen Aktionen und die Fachurteile unter `independentActions`. Die
`actionReviews` der strategischen Wahl ordnen diesen Aktionen ihre
Vergleichsplätze, belegten Wirkungen und Grenzen zu. Auch das Zugende wird
mit den verfallenden Klicks und dem Handlimit geprüft. Die Corporation
darf einen produktiven Zug nicht über einen vorzeitigen Abschluss umgehen.

Der [Vergleich](corp-plan-contracts.md#freie-pläne-gemeinsam-bewerten)
prüft vor der Kürzung, welche gemessenen Zugenden die Referenz zulässig
verbessern. Der [Zwischenschritt](#auswahl-und-ausführung-im-zwischenschritt)
zeigt, wann die Wahl dadurch von der reinen Preisspitze abweicht. Die unbekannte nächste
Karte, ein ungeklärter Verlust beim Austausch einer Einrichtung und ein
fehlender Nachweis der Wertungsfrist erhalten keinen erfundenen Preis.
Eine offene Alternative soll messbare Geschwister nicht blockieren. Bleibt
die Referenz selbst offen, ist ein Wechsel durch Punktvergleich unbelegt.

**Gegenprobe mit zwei Kampagnen.** Der [native Test](../../../packages/ai/src/simulation/meister-money-clicks.native.test.ts)
beginnt mit fünf Credits, drei Klicks und sechs Handkarten. Vor der Korrektur
ließ die P3-Finanzierung von F&E nur die Effizienzexperten durch. Nun sind
beide Kampagnen, vier ICE-Ziele, drei Orte für Stadtnetz Jerusalem,
Datenmaurer, Effizienzexperten, Geld und Ziehen im Vergleich. Das Zugende
würde alle drei Klicks aufgeben und eine Karte über dem Handlimit lassen.
Wichtig ist die Reihenfolge der Folgezüge. Effizienzexperten und der
Einbau vor F&E können die Plätze tauschen. Mit einem letzten Geldklick
ergeben beide neun Credits und dasselbe Brett. Eine Vorschau, die bei
gleichem Rang zuerst HQ belegt und F&E verwirft, unterschätzt die
Einnahme und auch die Kampagnen.

Mit sechs Credits für den Rez von „Fels ist stark“ bleiben bei dieser
Folge drei Credits übrig. Nach verdecktem Einbau der Braindance-Kampagne,
Effizienzexperten und demselben ICE bleiben zwei, nach Einbau, Rez und
einer Auszahlung der BBS-Flüsterkampagne sowie demselben ICE einer.
Die [Liquiditätsbewertung](../../../packages/ai/src/simulation/corp-linear-comparison.ts)
zählt höchstens zwei freie Credits. Darum liegen die ersten beiden
Wege hier gleichauf. Ob die verdeckte Kampagne mit ihrem späteren Ertrag
oder der zusätzliche freie Credit wertvoller ist, bleibt eine Frage
für die Bewertung. Ein Gleichstand in diesem Fall belegt keine gleiche
Spielstärke.

**Datenmaurer am dritten Klick.** Nach Effizienzexperten und „Fels ist
stark“ vor F&E wählt H bei erneuter Prüfung die Datenmaurer für ein neues
Fort. Der frühere Ausblick sah einen Geldklick vor. Der verdeckte Einbau
lässt acht Credits, null Klicks und drei Handkarten. Er erreicht wie
Geld und die beiden Kampagnen −3 Punkte. Die bisherige Empfehlung
bleibt in dieser Eröffnung bestehen. Der im Test erzwungene Rez kostet
einen weiteren Credit. Der Einbau allein verdient keinen Rabatt für
spätere ICE-Kosten.

**Beispiel Kartenziehen.** Die Handplanung kann aus dem bekannten
Restbestand abschätzen, ob Ziehen und eine bezahlbare Einnahme mehr
bringen als zwei Geldklicks. In einer Kontrollstellung mit sechs
bezahlbaren Kopien beträgt der bedingte Erwartungswert 22/7 Credits.
Oldboy nimmt Geld. H zieht bei zwei verschiedenen obersten Karten
mit derselben sichtbaren Ausgangslage. Erst danach unterscheiden sich
die Folgeentscheidungen. Die gezogene Operation bringt vier Credits,
im anderen Fall nimmt H einen Credit. Nach jedem ausgeführten Schritt
prüfen die Module die Angebote und Kosten erneut.

### Freier Nachzug im Handmodul

**Teilnachweis für Hand und Agenden.** Bei einem freien Grundnachzug
hat die Handplanung früher selbst geprüft, ob die erwartete Einnahme
zwei Geldklicks übertrifft. Dann konnte der Nachzug schon vor dem
Vergleich an die Stelle des Geldwegs treten. Gegen diese offene Referenz
konnte die Kampagne in den beiden neuen Kontrollfällen nicht gewinnen.

Jetzt meldet [Hand und Agenden](corp-plan-contracts.md#freier-nachzug-gegen-grundgeld)
den legalen Schritt und die Chancen und Risiken aus dem eigenen Restbestand.
Der Geldweg bleibt im Vergleich. Maestro berücksichtigt auch den bedingten
Mehrertrag einer konkurrierenden Kampagne. Erst die gezogene Karte
erlaubt die nächste Entscheidung. Oldboy behält seine Vorauswahl.

[Kontrollstellungen](../../../packages/ai/src/simulation/meister-stock.native.test.ts)
mit zwei freien Klicks und 13 Corp-Credits. Bei sechs Runner-Credits
kostet das Beseitigen der *Braindance-Kampagne* einen zusätzlichen
Geldklick. Bei gleichem Stellungswert bietet die Kampagne in der
Wirtschaftsrechnung einen bedingten Mehrertrag von einem Credit gegenüber
Grundgeld. Die Zahlen für den Nachzug gelten bei einer bezahlbaren
Soforteinnahme oder einem Geldklick bei einem Fehltreffer.

| Ertrag des Nachzugs mit Folgeklick | Maestro vor der Änderung | Maestro jetzt | Oldboy |
| --- | --- | --- | --- |
| 22/7 Credits | Ziehen | Ziehen | Grundgeld |
| 23/8 Credits | Ziehen | Kampagne | Grundgeld |
| 18/6 Credits | Ziehen | Kampagne bei Gleichstand | Grundgeld |

Für die beiden letzten Zeilen wurde der ausführbare Ausgangscode aus
`c5898b4562` mit denselben Teststellungen im Speicher geprüft. Bei
normaler und umgekehrter Angebotsreihenfolge blieb der Nachzug damals
die Empfehlung und die ausgeführte Wahl. Heute gewinnt jeweils die
Kampagne. Die Ausführung mit der Engine und das Replay bestätigen die
Aktionen. Die erste Zeile prüft zusätzlich zwei verschiedene oberste
Karten bei identischer Corp-Sicht.

Mit zwölf Runner-Credits entfällt in den letzten beiden Stellungen
der belegte Kampagnenvorteil. Maestro zieht. Die Fälle zeigen den
Einfluss der Alternative. Die Kampagne braucht mehrere Auszahlungen,
der Nachzug kann das Ziel verfehlen. Welche Wahl mehr Partien gewinnt,
ist offen. Die Zuständigkeiten für gezielte Agendasuche, Handentlastung
und Pflichtauswahlen bleiben bestehen.

**Folge für die Schlussprüfung.** Die 51 geprüften Paare bleiben ihrem
bisherigen Vergleich zugeordnet. Die neue Spielweise darf nicht in diese
Serie eingemischt werden. Vor einem eigenen Spielstärkenachweis zuerst
an Entwicklungsstellungen prüfen, wie oft sich der ausgeführte Befehl
ändert und welche Folgen bis zur nächsten relevanten Entscheidung
eintreten. Ergebnisse der pausierten Schlussprüfung bleiben unberührt.

### Finanzierung verdeckter Kampagnen

**Teilnachweis für Wirtschaft.** Die [Wirtschaft](corp-plan-contracts.md#6-corpeconomy)
meldet für die *Braindance-Kampagne* wie für andere endliche Kampagnen
mit automatischer Auszahlung die Kosten, Rückflüsse, nötigen Reserven
und den sichtbaren Aufwand zum Entsorgen. Die bisherige Empfehlung
für Oldboy entfällt als Eingabe für den freien Vergleich. Maestro
entscheidet selbst, ob der mögliche Mehrertrag bei gleichwertiger
Stellung und Abwehr den Ausschlag gibt.

Früher genügte bereits eine Lücke direkt nach dem Einbau, um den
Klickvorteil einer angreifbaren Kampagne zu verwerfen. Jetzt zählt,
ob Grundgeld in derselben vollständig durchgerechneten Fortsetzung
die Lücke schließt. Die Reserve und die Kosten der erwarteten Abwehr
müssen jeweils gedeckt bleiben. Die Kampagne muss dafür noch nichts
ausgezahlt haben.

**Zwei freie Klicks im Vergleich mit `2a82395eb1`.** Der bisherige
Code und die neue Fassung liefen auf denselben synthetischen Stellungen.
Die Folgeklicks wurden jeweils mit erhaltenem Plangedächtnis gewählt.

- [Elf Corp-Credits und fünf Runner-Credits](../../../packages/ai/src/simulation/meister-money-clicks.native.test.ts).
  Ein Geldklick reicht für sechs Credits Rez und sechs Credits Reserve.
  Maestro baut jetzt vor dem Geldklick ein. Vorher nahm er zuerst Geld
  und baute dann ein. In beiden Fällen endet die Klickfolge mit zwölf
  Credits und verdeckter Kampagne. Bei zehn Credits zu Beginn bleibt
  die Lücke nach dem Einbau zu groß. Maestro nimmt zweimal Geld.
- [Sechs Credits auf beiden Seiten](../../../packages/ai/src/simulation/meister-stock.native.test.ts).
  In F&E liegen sechs Einkommenskarten und zwei ICE. Die Reserve beträgt
  einen Credit. Bei 23/8 Credits erwartetem Ertrag für Nachzug und
  Folgeklick wechselt Maestro von Nachzug zu Einbau. Der zweite Klick
  bringt in beiden gespielten Folgen einen Credit. Am Ende hat die Corp
  sieben Credits und jetzt zwei statt vier Karten in HQ. Mit nur einem
  ICE in F&E (22/7 Credits) oder zwölf Runner-Credits bleibt es beim
  Nachzug. Oldboy beginnt in diesen Stellungen mit Geld.

**Spätes Fenster.** Die Kontrolle im zweiten Beispiel setzt das
[späte Angebot gegen einen menschlichen Runner](turn-campaign-planner.md)
voraus. Der gemeinsame Reaktionsplaner prüft dort die neue Lage. Zieht der Runner
vier Karten und behält seine sechs Credits, bleibt die Kampagne verdeckt.
Gibt er vier Credits für einen Einbau aus und zieht dreimal, aktiviert die
Corp die Kampagne im angebotenen späten Fenster. Ein Credit bleibt.
Beide Verläufe sind mit Engine und Replay geprüft. Für eine Simulation
ohne dieses Fenster folgt daraus keine Aktivierung. Der mögliche
Mehrertrag von einem Credit setzt vier Auszahlungen voraus. Ob der
Einbau häufiger zum Sieg führt als der Nachzug, bleibt offen.

### Wertungsfrist und fehlende Credits

**Teilnachweis für Wertung.** Das [Wertungsmodul](../../../packages/ai/src/corp/score/score-funding-windows.ts)
berechnet für eingebaute und in HQ gehaltene Agenden, wie viele Klicks
noch nötig sind, wann eine Wertung möglich ist und wie viele zusätzliche
freie Credits die Frist retten könnten. In HQ kommt der Einbau hinzu.
Eine Sperre im Einbauzug und die Zahl der noch möglichen Pflichtziehungen
begrenzen die Frist. Die Verteidigung liefert die Abwehrkosten. Maestro
entscheidet, wie viel der frühere Termin und die Liquidität wert sind.

Früher entfiel der Liquiditätspreis für eine eingebaute Agenda, wenn
die Vorschau das fehlende zweite Pflichtziehen als Hinderungsgrund
meldete oder eine Pfändung ausstand. Ob vorhandenes Geld die Wertung
noch ermöglichen würde, lässt sich gesondert berechnen.

**[Kontrollstellung](../../../packages/ai/src/simulation/meister-bound-agenda.native.test.ts).**
Die Corp hat drei Credits und einen Klick. Auf *Priorisierte Anforderung*
liegen zwei von fünf Markern. In F&E bleibt eine Karte. Beim Run auf das
Wertungsfort kostet der *Datenwall* einen Credit.

- Maestro und Oldboy nehmen Geld. Nach dem vorgegebenen Run aktiviert
  die Verteidigung den Datenwall. Nach dem letzten Pflichtziehen wählt
  Maestro dreimal Entwicklung und wertet für drei Punkte.
- Beim vorgegebenen Einbau der *Datenmaurer* bleiben nach derselben
  Abwehr zwei Credits. Selbst bei Verzicht auf die Aktivierung der
  Datenmaurer reichen sie nur für zwei Entwicklungen. Für die dritte
  fehlt bei einem freien Klick genau ein Credit.
- Mit einem Marker weniger fehlen vier Entwicklungen bei nur drei
  Klicks. Mehr Geld hilft hier nicht. Mit zwei Markern und zwei Karten
  in F&E kann die Corp dagegen im zweiten Folgezug werten. Werden
  die nächsten vier verdienten Credits einbehalten, fehlen in dieser Variante
  zwei Klicks. Ein bereits vorhandener zusätzlicher Credit genügt
  dennoch, weil dann alle drei Entwicklungen bezahlt sind.

Im Vergleich mit `4a4242b852` steigt in der ersten Stellung der Abstand
zwischen Geld und Einbau von 26 auf 29 Bewertungspunkte. Der gewählte
Befehl bleibt in allen vier Kontrollstellungen gleich. Das belegt eine
präzisere Bewertung. Ein Spielstärkegewinn ist offen.

### Was sich seit der Modulprüfung geändert hat

Die Übernahmen `1fbed6f033` und `f45db2cca7` enthalten A bis T
(letzter Teilstand `8e513008a0`). Die Buchstaben ordnen die Nachweise zu.

**Meister D-v3 ist seit dem 30.12.2026 lokal abgenommen.** Für den Stand
`37d95e8c6e` sind die sechs ursprünglichen Korp-Entscheidungen 3–5 und
9–11 jeweils mit ihrem vorherigen Plangedächtnis zugeordnet. In 3 und 9
beginnt H mit dem Schutz eines neuen Forts, in 11 legt H die Agenda
statt des Geldklicks hinein. In 4, 5 und 10 bleibt die erste Wahl erhalten.
Die beiden unabhängig geprüften Züge beginnen im jeweiligen Originalzustand.
Die archivierte und die neu erzeugte Eingabe führten über 18 Schritte zu
denselben Aktionen, Zufallszählern und Zustandsprüfsummen. Der private
Nachweis liegt unter `docs/Berichte/Projekt-Meister/Abnahme-D-v3/`.
Die [Testpflege](../better-tests/better-tests.md) darf die zugehörigen
Teilbereiche bearbeiten.

| Entscheidung | Umgesetzte Regel und wichtigste Grenze |
| --- | --- |
| Freies Geld, Ziehen und Kampagnen (A bis C) | H kann Grundgeld, einen [eigenständig begründeten Nachzug](../../../packages/ai/src/corp/hand-management/independent-draw.ts) und weitere Einbauten prüfen. Es zählen eigener Restbestand, Platz in HQ und öffentlich erkennbarer Zugriff. Erst das Ziehen zeigt die Karte. Beide Bots können eine Kampagne verdeckt installieren und die [Aktivierung gesondert beurteilen](corp-plan-contracts.md#aufbaupfad-für-bedingtes-zugbeginn-einkommen). |
| HQ entlasten oder ein Fort verstärken (D, E, S) | H prüft [Neubau und Ausbau](corp-plan-contracts.md#frühes-wertungsfort-und-freie-geldklicks) auch im Mittelspiel. Erst der nachgewiesene Transfer der richtigen Agenda hinter genau dieses ICE kann den Schutz der einzigen Agenda in HQ ersetzen. Bleibt eine zweite Agenda zurück, ist HQ dadurch nicht leer. |
| Einbauen, entwickeln oder halten (F bis L, T) | H prüft [jede Kopie und ihren Ort](corp-plan-contracts.md#einbau-am-letzten-klick) einschließlich letztem Klick, zweitem Fort und Halten in HQ. Der fehlende Klick nach dem Einbau sperrt die Agenda nicht pauschal. Für fünf Marker und drei freie Klicks im Folgezug müssten zwei Marker noch heute liegen. Für eine spätere Wertung braucht es einen eigenen Zeit-, Finanzierungs- und Schutznachweis. |
| Zwei Ziele oder der letzte Marker (M, O, P) | Bei [gleicher Frist](corp-plan-contracts.md#entwicklung-zweier-installierter-agenden) kann eine geschützte zweite Agenda mit der gefährdeten konkurrieren. Nur ein belegter Wertungsweg liefert den Fortschrittswert. Gemeinsame Kosten zählen einmal. Sich ausschließende Wertungen bleiben getrennt. Der letzte Marker muss die Wertung finanzierbar lassen. Ein kostenloser Rez zählt für den Schutz nur mit geeignetem, erreichbarem ICE. |
| Einnahme, verdeckte Suche oder anderer Einbau (N, Q, R) | Nach freier Einnahme prüft H am erreichten Stand neu. Gebundenes Geld bleibt beim Auftrag. Eine unbekannte Kartensuche oder ein unbelegter späterer Rez lässt die anderen messbaren Angebote bestehen. Bei einer bereits aktiven Region zählen die tatsächlichen Kosten und Folgen. |

### Kontrollstellungen

**Fünf Geldentscheidungen.** In der ursprünglichen Partie mit *Ivory
Bastion* gegen *R&D Express* folgten fünf Geldklicks. A vergrößerte
die Auswahl. Die fünf Geldklicks blieben zunächst bestehen. B-v3 änderte die
gemeinsame Beurteilung der Kampagne. C-v2 bestätigte an denselben
historischen Stellen die folgende erste Wahl mit dem Plangedächtnis
unmittelbar **vor** jeder Entscheidung.

| Entscheidung | Credits / Klicks | Legal / bei H im Vergleich | Erste Wahl |
| --- | --- | --- | --- |
| 12 und 13 | 9 / 2 und 10 / 1 | je 7 / 4 | Einen Credit nehmen |
| 16, 17 und 18 | 11 / 3, 12 / 2 und 13 / 1 | je 11 / 8 | Braindance-Kampagne verdeckt einbauen |

Die [synthetischen Kontrollen A bis E](../../../packages/ai/src/simulation/meister-money-clicks.native.test.ts)
bestätigen auch nach der neuen Terminrechnung für Wertungsforts die
erste Wahl beider Bots. Die Angebotszahlen in der Tabelle gehören zum
damaligen Stand. Heute bindet H in A und B sechs von sieben legalen
Aktionen an den Vergleich, in C bis E zehn von elf. Nur das Zugende
steht außerhalb. Fünf beziehungsweise neun Aktionen erhalten hier einen
Wert für ein gemessenes Zugende. Dazu kommt eine bedingte Schätzung
für das Ziehen. In B und E fehlt der Folgeklick zur sofortigen Nutzung
einer gezogenen Einnahme. Die Varianten starten unabhängig voneinander. Nach einem
Einbau bei 16 entsteht eine neue Stellung. Die alten Entscheidungen
17 und 18 gehören zum Verlauf mit Geldklicks.

Bei der Braindance-Kampagne zählt neben der späteren Auszahlung, was
der Runner für die Entsorgung aufwenden müsste. Ein verdeckter Einbau
kostet noch keine Rez-Credits. Bei der Investmentgesellschaft braucht
es einen belegten Weg für Einzahlungen und Rückfluss. Kartenwissen
liefert solche Eigenschaften. Ob die verfügbare Zeit, das Geld und der
Schutz reichen, entscheidet sich am Brett. Das [späte Aktivierungsfenster](../../../apps/server/src/meister-late-campaign.native.test.ts)
ist für schnellen, getakteten und manuellen Ablauf geprüft. Ein vorzeitiges
Zugende kann die Gelegenheit zum Rez nehmen.

**Zwei Fortstellungen.** Die folgenden Züge stammen aus freier Auswahl
mit fortgeführter Planung in den synthetischen Kontrollen. Die Endstände
bezeichnen das Guthaben nach dem dritten Klick.

| Ausgangslage | Oldboy | Maestro H |
| --- | --- | --- |
| Eröffnung mit fünf Credits | Feuerwall vor HQ, Forderungseinzug, Fels ist stark vor F&E. Neun Credits. | Feuerwall vor ein neues Fort, Priorisierte Anforderung dahinter, Forderungseinzug. Neun Credits. |
| Drei Credits, Zentralen bereits mit ICE | Effizienzexperten, Datenwall vor ein neues Fort, Priorisierte Anforderung hinein. Sechs Credits. | Datenwall vor ein neues Fort, Effizienzexperten, Priorisierte Anforderung hinein. Sechs Credits. |

H wählt damit die ursprünglich vorgeschlagene Folge *Feuerwall → Agenda
→ Forderungseinzug* selbst. Der Einbau vor der Operation und der Einbau
danach führen hier zu demselben Geldbestand. Der Test prüft die geschützte
Agenda und die Kosten. Die genaue Reihenfolge bleibt eine Beobachtung.

**Tesserakt-Fortbau.** Die früheren 1.700 Punkte entstanden durch
zweimaliges Anrechnen desselben Rangs von 850. Die reguläre Zugplanung
und der zusätzliche Vergleich von H haben verschiedene Maßstäbe. Aus
diesem Rang folgt kein Geldwert für H. Im kontrollierten Run hinter dem
Datenwall kostet die Aktivierung des Ausbaus die Corp zwei weitere
Credits. Die [Kontrolle](../../../packages/ai/src/simulation/meister-transfer.native.test.ts)
`D_tesseract_native` misst die folgenden Werte in Credits.

| Brecher | Run ohne / mit Ausbau | Laut Schutzrechnung verbleiben dem Runner ohne / mit Ausbau |
| --- | ---: | ---: |
| Zwerg | 1 / 2 | 7 / 6 |
| Korrosion | 0 / 0 | 8 / 8 |

Die [Schutzrechnung](../../../packages/ai/src/runtime/corp-score-protection-assessment.ts)
prüft für `end_the_run_unless_runner_pays` das Brechen zusammen mit den
übrigen nötigen Routinen und die Zahlung bei ungebrochener Routine.
Jeder Weg verbraucht seine Mittel einmal. Die Kontrolle gleicht für
beide Brecher fünf Startcredits plus drei Geldklicks mit der Ausführung
ab. Danach reicht die Zeit nur für einen Run.

In der separaten Gegenprobe mit zwei Klicks konkurrieren der belegte
HQ-Weg und ein modellierter F&E-Weg für einen Credit. Bei zwei Credits
erreicht Zwerg höchstens eines der beiden Ziele, Korrosion beide. Bei
drei Credits erreichen beide Brecher beide Ziele. Mit nur einem Klick
bleibt es bei einem Ziel.

Beim aktiven Ausbau und einem neuen Datenwall vor HQ erfüllt der für
einen Credit finanzierte ICE-Rez gegen Zwerg mit einem Credit das
Schutzziel. Gegen Zwerg mit zwei Credits sinkt das Restgeld, der Zugriff
bleibt möglich. Gegen Korrosion mit einem Credit verbessert sich der
Schutz nicht. Im tatsächlichen Run rezzen beide Bots in den ersten
beiden Fällen und verzichten im dritten. Die Kontrolle unterscheidet
den Wert des angebotenen Einbauwegs von einer freien Einbauentscheidung.

### Eine offene Entscheidung des Runners

Im Decklabor erreichten Oldboy und Runner 0.9 in Serie 43 das Limit von
2.000 Aktionen. Ab Aktion 393 blieb es beim 2 zu 5. Ein öffentliches
Ersatzteil in der *Werkstatt unter Gleis vier* ließ die Vorschau der
Corp an der späteren Wahl des Runners enden. In getrennten Stellungen
mit drei, zwei und einem Klick verlor H dadurch beide geschützten
Agendaangebote und nahm jeweils einen Credit. Eine fertige Agenda
werteten beide Bots weiterhin.

Seit `2bc4dafeaf` darf die Corp bei [zwei öffentlichen Antworten](planning-architecture.md#22-corp-owner)
die gemeinsam belegte Schutzwirkung nutzen. Die Runner-Wahl bleibt
offen. Ändert der Einbau der Hardware den Schutz oder fehlen Belege,
bleibt dieser unbekannt. Die [Werkstattprüfungen](../../../packages/ai/src/corp/score/agenda-workshop-window.native.test.ts)
bestätigen beide Einbauten im Vergleich von H und eine tatsächliche
Installation hinter dem Datenwall bei beiden Bots für alle drei Klickstände.

Derselbe Stand korrigierte die Runner-Planung nach *Kavitation* und
den Vergleich bezahlbarer Angriffe auf HQ und F&E. Im Nachspiel
gewann der Runner nach 856 Aktionen mit 7 zu 5 gegen Oldboy. Die offene
Werkstattwahl trat dabei nicht auf. Das Nachspiel belegt weder die Wirkung
dieser einzelnen Korrektur noch einen Vorteil von H.

## Offene Entscheidungen und Prüfkriterien

### Strategisches Stellungswissen

Der [Gesamtkatalog](#strategischer-gesamtkatalog-als-zentrales-arbeitsprinzip)
trennt die sichtbare Fähigkeit zum Angriff von der vermuteten Absicht.
Ein fehlender sichtbarer Brecher ist kein Beleg für Sicherheit.
Ob der Runner einen möglichen Angriff wählt, bleibt eine eigene Frage
für [Enemy](projekt-enemy.md).

1. **Durchbruch und Restmittel (V-07).** Die [Pfadauswahl](../../../packages/ai/src/runtime/corp-score-protection-assessment.ts)
   bevorzugt die Zugriffschance. Ein finanzierter Durchbruch ist kein
   Nachweis für den billigsten Durchbruch. Die [Kontrollen am Datenwall](#kontrollstellungen)
   prüfen die tatsächliche Belastung, weitere Runs, den [ICE-Einbau](../../../packages/ai/src/runtime/corp-funded-score-protection.ts)
   und die Rez-Wahl. Für die spätere Verwendung der Restmittel gilt
   der konkrete Weg einschließlich verbrauchter Quellen und Klicks.
   [Kosten eines erfolgreichen Runs](#was-ein-erfolgreicher-run-den-runner-kostet)
   zeigen die Grenze zwischen einmaliger Belastung und einem verhinderten Folgerun.
2. **Einbau und Aktivierung (W-12).** Der [Zugplaner](../../../packages/ai/src/plans/corp-turn-planner-shadow.ts)
   führt eine vertretene Aktion nur einmal. Das [allgemeine Angebot](../../../packages/ai/src/runtime/plan-first-live-runtime.ts)
   ergänzt fehlende Aktionen. In der Eröffnung stammt der Einbau der
   Datenmaurer zunächst aus dem allgemeinen Angebot und am letzten
   Klick aus der Verteidigung. Deshalb isoliert der Test die Herkunft
   im Preisvergleich. Er verwendet für dieselbe Karte am selben Ziel
   bei beiden Anbietern ausschließlich die native Folge des letzten
   Klicks. Im Livevergleich gibt es keine zwei Stimmen für diesen Einbau.
   Ohne Nachweis des Einbaus bleibt die offene Aktivierung eine Grenze.

**Braindance-Kampagne.** Die [Wirtschaftsplanung](../../../packages/ai/src/corp/economy/deferred-start-campaign.ts)
trennt die Kosten des Einbaus vom späteren Rez. Bei einem entgangenen
Geldklick kostet ein Trash vor dem Rez die Corp netto einen Credit,
unmittelbar nach dem Rez sieben. Bleibt die aktivierte Kampagne liegen,
ergeben drei Auszahlungen zu je zwei netto −1, vier Auszahlungen +1.
Die Kontrolle erzwingt den Rez und verfolgt die tatsächlichen Gutschriften.
Weder ein Zugriff noch das Liegenlassen verspricht eine Zahlung des Runners.

| Runner-Credits | Mindestaufwand für Zugriff und Trash im offenen Fort | Wahl von H bei zwölf Corp-Credits und einem Klick |
| ---: | --- | --- |
| 2 | Mit den sichtbaren Geldklicks nicht bezahlbar | Verdeckter Einbau |
| 4 | Drei Geldklicks und ein Run | Verdeckter Einbau |
| 5 | Zwei Geldklicks und ein Run | Verdeckter Einbau, Oldboy nimmt Geld |
| 12 | Ein Run | Geld |

Die Tabelle gilt für vier verfügbare Runner-Klicks und einen Credit je
Geldklick. Die [Gleichstandsentscheidung](../../../packages/ai/src/simulation/corp-plan-ranking.ts)
darf bei einem kostenfreien Einbau den zusätzlichen Klickaufwand für
eine mögliche Entsorgung berücksichtigen, wenn der spätere Rez finanziert
ist. Das ist eine Heuristik. Ob der Runner den Aufwand auf sich nimmt
und die Kampagne viermal auszahlt, bleibt offen.

In der Eröffnung mit fünf Corp-Credits führt die zusätzliche Möglichkeit
zu keinem Wechsel. Braindance und Effizienzexperten erreichen je +2.
Nach der Abwehrreserve für „Fels ist stark“ bleiben bei der Kampagne
zwei Credits, vier fehlen zum Rez. Die Gegenprobe mit einem tatsächlichen
Run auf F&E bestätigt den Verbrauch der sechs Credits. Auch die
Effizienzexperten sind keine freie Restgeldaktion für den wirtschaftlichen
Gleichstand.

### Aufbau ohne Agenda bewerten

[Entscheidung 8](#aufbau-ohne-agenda-in-entscheidung-8) ist der Prüffall für
den Restzug in [Etappe 2](#2-den-vorteil-im-restzug-erneut-prüfen).
Die frühere Reihenfolge einzelner Korrekturen entfällt. Der gespielte
HQ-Beginn und der synthetische Fortbeginn mit zweimal Grundgeld bleiben
getrennte Kontrollen. Vier weitere Wege beginnen mit Datenwall 2.0 vor HQ.

| ICE vor dem neuen Fort | Geld nehmen | Datenmaurer einbauen und aktivieren |
| --- | --- | --- |
| Endloser Korridor | Zehn Credits reichen für alle drei ICE. Das Fort bleibt frei. | Acht Credits reichen. Die Datenmaurer belegen den Platz für die nächste Agenda. |
| „Fels ist stark“ | Für die gemeinsame Aktivierung fehlen zwei Credits. | Der Rabatt schließt die Lücke. Die spätere Nutzung des Forts kann einen Austausch erfordern. |

Alle sechs Wege zunächst kontrolliert vorgeben, danach ab dem fraglichen Klick
frei entscheiden lassen. Preise, Stärke, Platz und Schutz nach Aktivierung,
Trash oder Austausch neu ermitteln. Die Vorschau kann vor dem noch legalen
Rez enden. Bis zur belegten Aktivierung keinen Rabatt ansetzen. Pass, Angriff
mit sichtbarem Brecher, bereits nutzbares Fort, gefährdete Agenda in HQ und
knapper F&E-Schutz liefern die Gegenfälle. Den ersten abweichenden Schritt erklären.

Dreimal Grundgeld erhöht den Bestand von neun auf zwölf Credits bei unverändertem Brett.
Daran die [Nachzugschätzung](#ziehen-und-platz-für-die-nächste-hand) prüfen.
Früheres Ziehen braucht eine belegte zusätzliche Nutzung vor dem Pflichtziehen.
Restbestand, Handlimit, HQ-Risiko, Zeit und Finanzierung gemeinsam prüfen.
Eine unbekannte oberste Karte darf erst nach der Beobachtung die Wahl ändern.
Bei Entscheidung 9 nachweislich null Zeitgewinn von einem ungeklärten Wert trennen.

## Umsetzungsplan für Maestro

**Schritt 1 ist abgeschlossen.** Zu den zehn [Einzelabnahmen](#umstellung-aller-zehn-planmodule)
kommt die [gemeinsame Prüfung](#ergebnis-der-gemeinsamen-abnahme).
Die frühere
[Prüfung mit festen Zugenden](#vergleichsstand-und-messungen-für-maestro)
zeigte, dass lokale Punkte und Ränge den Preis der vorgelegten Wege
nicht bestimmten. Sie ließ offen, welche Wege die Vorauswahl
ausschloss und ob unterwegs ein Ziel oder eine Fachauskunft verloren
ging. Deshalb beginnt die Prüfung bei der Entstehung der Alternativen.
Das [Erfolgskriterium für neue Decks](#erfolgskriterium-für-neue-decks)
verbindet die sechs Schritte.

| Reihenfolge | Ergebnis, bevor es weitergeht |
| --- | --- |
| 1. [Gemeinsame Abnahme](#gemeinsame-abnahme-aller-zehn-module) · [abgeschlossen](#ergebnis-der-gemeinsamen-abnahme) | Die zehn Module liefern auf demselben Stand die geprüften Alternativen und ihre Folgen, auch über Zugwechsel, bei konkurrierenden Plänen und nach neuer Information. Offene Werte bleiben gekennzeichnet. |
| 2. Syntax und Qualität der [KI-Hints](#was-kartenhinweise-deckanalyse-und-spielplanung-entscheiden) festlegen | Die vorhandenen Hinweise und ihre Verwendung sind erfasst. Für allgemeine Karteneigenschaften gibt es ein gemeinsames, prüfbares Vokabular. Die Hinweise bleiben beim Deckwechsel gleich. Mechanisch ableitbare Angaben kommen aus den Kartenregeln. |
| 3. An ausgewählten Kartenfamilien erproben | [Weltherrschaft, Projektberater und Silberstreif-Protokoll](#trq-12-als-beispiel-für-die-siegplanung) prüfen Beschleunigung und einen zweiten Anlauf. [Sirene, Erdferkel und Walls](#von-den-ki-hints-zur-deckstrategie-am-beispiel-der-sirene) prüfen Umleitung und dauerhaften Schutz. Die [Braindance-Kampagne](#zwei-braindance-kampagnen) prüft, wie lange eine Investition Erträge bringt. Für jede Familie ist belegt, wann ein Partner hilft und wann sein Vorteil entfällt. |
| 4. [First Blood mit der mehrzügigen Siegplanung verbinden](#vom-eigenen-deck-zum-nächsten-klick) | First Blood begründet aus der eigenen Liste mögliche Siegwege, Partner, Ersatz und Engpässe. Maestro prüft die verfügbaren Mittel und Fristen in der Partie. Er kann erklären, weshalb er einen Weg vorbereitet, fortsetzt, wechselt oder aufgibt. |
| 5. [Bewertungsmatrix vervollständigen](#bewertungsmatrix-nach-der-modulabnahme) | Die Folgen für den eigenen Abschluss und die gegnerische Sieggefahr sind für dieselben Angebote vergleichbar. Fehlende Merkmale zuerst mit Gewicht null erfassen. Dabei bleibt die Wahl gleich. Lücken benennen und jede Wirkung nur einmal zählen. |
| 6. [Gewichte mit Spielanalysen und Selbstspiel abstimmen](#strategische-bewertung-an-gegenfällen-prüfen) | Moderate Ausgangswerte über mehrere Deckfamilien und Gegenfälle prüfen. Die erste veränderte Entscheidung und ihre Folgen am Brett erklären. An unabhängigen Starts prüfen, ob sich die Verbesserung überträgt. |

**Suche und Ausführung getrennt prüfen.** Bei festen Gewichten feststellen,
welche spielbaren Wege die Suche erreicht und welche Folge Maestro
tatsächlich ausführt. Suchgrenze, neue Information, zulässige Neuplanung
und verlorene Bindung auseinanderhalten. Antwortzeiten mitmessen.
So bleibt bei einer Fehlentscheidung nachvollziehbar, ob Kartenwissen,
Deckanalyse, Planung, Suche, Bewertung oder Ausführung die Ursache war.
Ein [späteres Lernverfahren](#phase-e--lernen) kann auf diesen Befunden aufbauen.

Erst bei belegter Wirkung in Entwicklungsstellungen über [Umfang und Zweck eines Spielvergleichs](#wann-lohnt-sich-eine-größere-serie) entscheiden. Eine große Serie setzt einen eigenen Auftrag voraus.
Der [lokale Versuch A bis D](#vier-varianten-für-das-nächste-testspiel)
kann parallel weiterlaufen. Seine Gewichte bleiben vorläufig.
Er liefert Vergleichsstellungen für die spätere Abstimmung.

Die [bisherigen sechs Etappen](#bisherige-sechs-etappen) behalten ihre
Nummern als Verweise auf die damaligen Arbeiten. Ihre Befunde, Messverfahren
und Gegenproben bleiben nutzbar. Die Arbeitsfolge oben gilt ab jetzt.
Die [parallelen Fachfragen](#parallele-fachfragen-der-corp-bots) behalten
ihre eigenen Aufträge. Dieser Plan erteilt keine Freigabe zur Umsetzung,
Integration oder Simulation.

### Erfolgskriterium für neue Decks

**Maestro soll ein neu zusammengestelltes Corp-Deck aus unterstützten
Karten sinnvoll spielen können, ohne dass jemand für diese Liste eine
Spielanweisung hinterlegt.** Die drei Kartenfamilien aus Schritt 3
dienen der Entwicklung. Für den Nachweis neue Listen zurückhalten,
die bei der Auswahl der Hinweise und Gewichte unbenutzt bleiben.
Deckname, Listen-ID, redaktionelle Anleitung und eigens hinterlegte
Eröffnungen oder Kartenprioritäten dürfen die Lösung nicht vorgeben.

| Prüfung | Woran die Übertragung erkennbar ist |
| --- | --- |
| Liste verstehen | First Blood nennt einen durch die Karten belegten Siegweg, die dafür benötigten Funktionen und fehlende Voraussetzungen. Bei mehreren plausiblen Wegen bleibt die Wahl offen. Eine bloße Umbenennung ändert den Befund nicht. |
| Plan ausführen | Aus der jeweiligen Corp-Sicht lässt sich der Weg vom Deckbefund über konkrete Vorbereitungen bis zur ersten erreichbaren Wertung oder einem begründeten Planwechsel verfolgen. Maestro nutzt legale Angebote und kann die gewählte Folge rechtzeitig bezahlen. |
| Auf Veränderungen reagieren | Bei gleichen Kartenhinweisen einen wichtigen Partner in der Liste durch eine funktionale Alternative ersetzen und separat ohne Ersatz entfernen. Danach bei unveränderter Liste nur die Spielsituation ändern, etwa durch einen sichtbaren Brecher. Festhalten, welche Voraussetzung weiter gilt, welche entfällt und ob die Reaktion dazu passt. |

Für jede Prüfliste vorab festhalten, welche Entscheidungen den Plan
erkennen lassen und welche Gegenbeispiele ihn widerlegen würden.
Diese Erwartungen bleiben außerhalb der Bot-Eingabe. Wird eine Liste
für Nacharbeit verwendet, zählt sie künftig zur Entwicklung.
Eine einzelne gewonnene Partie genügt als Nachweis ebenso wenig wie
ein korrekt erkanntes Deckprofil ohne passende Spielzüge. Für Aussagen
zur Spielstärke gelten die [Voraussetzungen für einen neuen Spielvergleich](#voraussetzungen-für-einen-neuen-spielvergleich).
Die [Schlussgruppe](#umfang-und-trennung-der-schlussgruppe) bleibt unberührt.

### Bestandsaufnahme der zehn Module

**Ausgangsstand `bb7241f8a2`.** Die [Registrierung](../../../packages/ai/src/runtime/plan-first-live-runtime.ts)
ruft vier Kernmodule, fünf taktische Module und den Zugabschluss auf.
Die [Zuständigkeiten](../../../packages/ai/src/plans/corp-turn-planning-coverage.ts)
beschreiben mögliche Aktionsfamilien. Ob und für welchen Zweck eine
Aktion tatsächlich zur Wahl steht, ergibt sich erst aus den folgenden
Schritten. Die Zuordnung folgt den [Einstiegen im Prüfablauf](../../runbooks/corp-plan-module-review.md#module-und-leitfragen).

1. Im [Corp-Kontext](../../../packages/ai/src/runtime/plan-first/corp.ts)
   entstehen aus Sicht, aktuellen Angeboten, Vorgeschichte und Plänen
   die Fachauskünfte. Schon hier können Zwecke entfallen. Die Handinventur
   sieht die Ansprüche vor der Ziehzulassung und danach die verbleibenden
   Ansprüche samt Ausschlussgründen.
2. Der [Scheduler](../../../packages/ai/src/plans/plan-scheduler.ts)
   bildet Vorschläge, gleicht bestehende Pläne ab und prüft ausführbare
   Schritte. Der [Zugplaner](../../../packages/ai/src/plans/corp-turn-planner-shadow.ts)
   ergänzt spezialisierte Routen, fasst gleiche Bindungen zusammen
   und bestimmt je Aktion das ausführende Modul. Der Empfänger eines
   Unterstützungsauftrags kann ein anderer sein.
3. Oldboys Wahl dient im freien Fenster als Ausgangspunkt. Für Maestro
   kommen unter anderem separate Prüfungen von Einbauorten, ICE,
   Nachzug und Einkommen hinzu. Die [Angebote](../../../packages/ai/src/plans/corp-strategic-offers.ts)
   gehen über die [Strategieauswahl](../../../packages/ai/src/plans/corp-strategy-choice.ts)
   an den [Vergleich](../../../packages/ai/src/simulation/corp-plan-competition.ts).
   Die Ausführung bindet den aktuellen Schritt mit seiner konkreten
   Variante. [`corp.maestro_action`](../../../packages/ai/src/plans/maestro-action-module.ts)
   vertritt genau den gebundenen Befehl, ohne Fachurteil. Pflichtfenster
   und gebundene Auswahlen haben eigene Wege.

| Modul | Wo eine Möglichkeit entsteht oder ausscheidet | Was die Vorschau und die Ausführung davon brauchen |
| --- | --- | --- |
| Hand und Agenden | `agendaSearchSignals`, `buildCorpHandManagementSignals`, Archivfunktionen, Reaktionen und Auswahlbindungen. Vor dem Scheduler wirken Suchpräferenzen, Platzbedarf, Pflichtziehreserve und konkurrierende Verwendungen. `independentCorpDraw` erfasst gesondert den Grundnachzug. | Vor der Wahl auch den entgangenen Einsatz einer Karte und den bedingten Nutzen eines Treffers kennen. Nach Beobachtung neu planen. Abwurf, Rückführung und begrenzte Konversion an konkrete Karten und den Auftrag binden. |
| Wirtschaft | `buildCorpEconomySignals` und `economySignalCanPropose` bestimmen die Angebote und binden Quelle und Zweck. `independentEconomyInstall` prüft weitere Einbauten. `economyAlternative` beurteilt auch fremde Einstiege. `operationFundingTargets` ermittelt den Preis sichtbarer, noch unbezahlbarer Geldoperationen. | Empfänger und Nettozufluss vom Einstieg bis zur tatsächlichen Zahlung verfolgen. Verfall, Pfändung, Pflichtzahlung und Abwehr nur einmal berücksichtigen. Nach Einbau, Rez, Entnahme oder einer Auswahl die verfügbaren Mittel neu bestimmen. |
| Wertung | `discoverCorpDirectScoreProjects` und `reconcileCorpScoreProjects` behandeln Kopien, Ort, Frist und bestehende Bindungen. `contestedScoreFrame` öffnet einzelne Vergleiche erneut. `scoreObjective` beschreibt den Auftrag. `scoreAlternatives` ermittelt die Bedingungen im erreichten Runner-Fenster. | Nach freien Einnahmen am letzten Klick neu prüfen. Halten, Einbau und Fortschritt einer konkreten Kopie samt Abwehr und Folgekosten bis zur tatsächlichen Wertung oder zum Verlust verfolgen. |
| Verteidigung | `buildCorpDefenseProtectionSignals` und `corpDefensePlanningPortfolio` ordnen Einbauvarianten, feste Aufträge und Reserven. Die separate Prüfung einzelner ICE erschließt weitere Routen. `agendaDefenseOffers` liefert die gemeinsamen Abwehrkosten und Zugriffe je Variante. | `compareFundedDefense` bindet Wertung und Halten an denselben Schutz. Im Run prüfen `corpServerProtectionClaims` und `assessCorpExactIceRezAgainstScoreReserves` den verbleibenden Bedarf am tatsächlichen Brett. |
| Wertungsfort | `buildCorpScoringRemoteDiscovery` verbindet die Platzangabe der Engine mit Belegung, Schutz, Finanzierung und konkreten Wertungsvorhaben. Der Plan kann ohne ausführbaren eigenen Schritt fortbestehen. | `remoteResourceGaps` reicht den Bedarf weiter. Die Verteidigung baut das ICE. [Geprüft](#einzelabnahme-des-wertungsforts) sind die Bindung an das neue Fort, ihre Freigabe und Maestros Vergleich der tatsächlich erreichten Orte. |
| Fallen und Bluff | `buildCorpAmbushPlanSignals` meldet die Gründe für Ausschlüsse und die fehlenden Mittel je Ort. `corpSpecialDevelopmentAdmission` prüft Auftrag, Zweck, Duplikat und Finanzierbarkeit. | `prepareAmbushReview` verfolgt auch fremde Wege bis zur Freigabe des Orts. [Geprüft](#einzelabnahme-von-fallen-und-bluff) sind Vorbereitung, Einnahmen und die Bindung an jede neue Zugriffsentscheidung. |
| Bestrafung planen | `punishSignals` hält die Empfehlung und den Bedarf an Karten oder Geld. `independentPunishOrder` erschließt weitere aktuelle Befehle mit eigenem Auftrag. | `punishForAction` unterscheidet die Folgen desselben Einstiegs. `punishWindow` prüft die erreichte Stellung erneut. [Geprüft](#einzelabnahme-der-bestrafungsplanung) sind freie Mittel, Gebote, Prävention und die Übergabe der gewählten Folge. |
| Bestrafung ausführen | `punishSequenceModule` übernimmt nur aktuelle Befehle mit vollständiger Auskunft der Engine und offenem Auftrag der Kampagne. | `immediatePunishOrder` bindet das Gebot oder die bezahlte Zielwahl. [Geprüft](#einzelabnahme-der-bestrafungsausführung) sind die gewählte Kartenfähigkeit, beide Auswahlfenster und der neue Auftrag nach einer Runner-Antwort. |
| Virusdruck | `buildCorpVirusPressureSignals` liefert die Empfehlung und den Rettungsnachweis. `virusForAction` erfasst auch zurückgestellte Wege. `projectedVirusWindow` prüft die erreichte Lage erneut. | Die Engine belegt Wirkung und Frist. Die Wirtschaft finanziert die Entfernung, die Wertung nutzt die frei gewordene Gelegenheit. Der gemeinsame Vergleich berücksichtigt auch den Aufschub durch einen fremden Plan. |
| Zugabschluss | Die [Abschlussauskunft](../../../packages/ai/src/plans/corp-turn-completion.ts) liest alle gültigen Angebote. Die [Vorschau](../../../packages/ai/src/simulation/corp-projected-plan-check.ts) fragt die zuständigen Module an der erreichten Stellung erneut. | Das [Abschlussmodul](../../../packages/ai/src/plans/turn-completion-plan-module.ts) bindet Zugende, Prioritätspass und Verzicht auf Einbauaktionen getrennt. Nur das aktuelle Regelende erhält die Bestätigung. Über die folgende Abwurfwahl entscheidet die Handplanung. |

**Aufrufnachweis am Ausgangsstand.** In neun gezielt ausgewählten Fällen
aus sieben Dateien erschienen alle zehn Module mit mindestens einem
Vorschlag. Die Beobachtung im Speicher erfasste nach `discover`,
`materialize` und dem Abgleich der ausführenden Module jeweils das
Vorkommen, keine Häufigkeiten. Acht Fachmodule stellten in dieser
Auswahl selbst einen ausführbaren Schritt. Beim Wertungsfort erschien
der Bedarf. Bei der Bestrafung war die Kampagne der Empfänger und die
Folge der Ausführer. Die Wirtschaft lieferte auch Schritte für die
Wertung. Der direkte Ausführer erschien zusätzlich. Alle neun Fälle
bestanden. Das belegt die Aufrufwege, lässt die vollständige Abnahme
der einzelnen Module aber offen.

Die Fälle prüfen [verdeckte Zwillinge](../../../packages/ai/src/simulation/meister-stock.native.test.ts),
[letzten Credit und Pflichtziehen](../../../packages/ai/src/simulation/meister-bound-agenda.native.test.ts),
[gebundene Bestrafung](../../../packages/ai/src/simulation/corp-punish-alternatives.native.test.ts),
[drei Fallenorte](../../../packages/ai/src/simulation/corp-ambush-alternatives.native.test.ts),
[Zahlung und Zugende](../../../packages/ai/src/corp/virus-pressure/virus-rescue.native.test.ts),
[lokale Rettung](../../../packages/ai/src/corp/virus-pressure/local-purge-draw-horizon.native.test.ts)
und [Fortunterstützung](../../../packages/ai/src/evaluation/decision-checkpoints/match-9f8cecdd78b35d0e-remote-support-d78.test.ts).

### Einzelabnahme von Hand und Agenden

**Abgenommen auf `4581d8cc8b`.** Der [frühere Teilstand](#freier-nachzug-im-handmodul)
deckte den freien Grundnachzug gegen Geld ab. Beim [Abgleich der zehn
Module](#bestandsaufnahme-der-zehn-module) zeigte sich die erste Lücke
zwischen der Empfehlung der Agendasuche und der Auskunft zu anderen
legalen Wegen. Im Vergleich konnte eine Ziehoperation auch dann noch
vorkommen, wenn der Suchplan sie zurückgestellt hatte. Ob sie eine
vergleichbare Handrechnung erhielt, hing vom Anbieter und von einer
zweiten, engeren Erkennung der Ziehwirkung ab.

Jetzt fragt Maestro [Hand und Agenden](corp-plan-contracts.md#handauskunft-für-freie-entscheidungen)
zu jedem freien Vergleichskandidaten. Der [Zugplaner](turn-campaign-planner.md#74-handinventar-und-cleanup-projektion)
prüft den konkreten Befehl und die erreichten Stellungen. Oldboy behält
seine Vorrang- und Auswahlregeln. Die korrigierte Platzprüfung kann bei
beiden Bots die verfügbaren Vorschläge ändern. Auch die Korrektur beim
Abwurf gilt für beide Bots. Der aktuelle Ausführer behält die Verantwortung für
die gewählte Aktion und ihre gebundenen Auswahlen.

| Aufgabe | Beobachtung und Gegenprobe |
| --- | --- |
| [Freier Nachzug](../../../packages/ai/src/simulation/meister-stock.native.test.ts) | Gleiche Sicht, sechs Karten in F&E und unterschiedliche oberste Karte. Oldboy nimmt Geld. Maestro zieht in beiden Fällen mit gleicher Auskunft. Erst danach spielt er die tatsächlich gezogene Operation für drei bzw. vier Credits. Bei fehlendem Folgeklick, Platz, Geldreserve oder Pflichtziehung bleibt er beim Geld. |
| [Gezielte Suche und Verzicht](../../../packages/ai/src/simulation/corp-hand-search.native.test.ts) | Ohne Agenda in HQ oder mit einer zu langsamen Agenda finden beide Bots im Prüffall die rechtzeitige Agenda und werten sie nach dem kontrollierten Runner-Verzicht. Bei zwei oder drei Karten in F&E reicht die mögliche Siegwertung für die verkürzte Suchreserve. Auch bei 36 Karten ist genau eine passende Kopie vorhanden. Bei einer einzigen Karte nehmen beide Geld. Maestro sieht den direkten Nachzug mit Restbestand null, ohne ihn als nutzbaren Treffer zu bewerten. |
| [Andere Auftraggeber](../../../packages/ai/src/simulation/corp-agenda-search-counterfactual.native.test.ts) | Eine rechtzeitige Agenda wird bei beiden Bots eingebaut. Ein hinzugenommenes Suchangebot ändert das nicht. Bei sieben Credits führt die Verteidigung den Nachzug aus. Maestros Handrechnung bleibt mit und ohne das zusätzliche Suchangebot gleich. Nach vier Credits für die Zentralen und zwei für das Fort bleibt ein Credit für Fortschritt. Die Gegenprobe ändert nur den Suchfilter im Speicher. |
| [Operation mit Einkommen](../../../packages/ai/src/simulation/corp-hand-search.native.test.ts) | Nach einem früheren Nachzug empfiehlt die Agendasuche beiden Bots keinen weiteren Versuch. Für die legale *Tagschicht* erfährt Maestro trotzdem, dass er zwei Karten zieht, danach eine Karte mehr in HQ hat und einen Credit erhält. Der kontrolliert ausgeführte Gegenweg bestätigt die Rechnung. Bei regulärer Suche wählen beide Bots diese Operation und werten anschließend die gezogene Agenda. |
| [Halten und Entlasten](../../../packages/ai/src/simulation/meister-opening-hand.native.test.ts) | Sechs Karten bei Limit fünf. Zwei Einbauten und Geld enden mit vier Handkarten. Ersetzt ein Grundnachzug den Geldklick, bleiben fünf. Bei einer Operation für drei Karten bleiben sechs und ein Abwurf. Die Gegenprobe prüft die tatsächliche Klickfolge, vertauschte Angebote und die Ablehnung einer Rechnung mit falscher Zahlung. |
| [Abwurf und nächste Wertung](../../../packages/ai/src/corp/hand-management/meta-590-placement-retention.native.test.ts) | Vor dem letzten, kontrollierten Nachzug zählt *Systematischer Stellenabbau* bei sechs Credits als benötigte Karte. Beim echten Abwurf bleibt die Karte in HQ. Nach dem Runner-Verzicht führt die Corp sie aus und gewinnt. Bei fünf Credits geht sie ins Archiv. Getrennte Kontrollen variieren HQ-Schutz, Zugriffe und die Wiederaufnahme des Plans. |
| [Begrenzte Abwurfsuche](../../../packages/ai/src/runtime/corp-discard-choice-selection.test.ts) | In der konstruierten Hand mit zwölf Karten und sieben Abwürfen ging der einzige finanzierte Weg bereits bei der Begrenzung auf acht Teilgruppen verloren. Bei gezielt ungünstigem Einzelwert fiel der Sechs-Credit-Fall vor der Korrektur durch. Jetzt bleiben *Personalabbau* und *Systematischer Stellenabbau* zusammen verfügbar. Bei fünf Credits kann die Operation weg. Das gilt auch bei umgekehrter Optionsreihenfolge. Unmittelbarer Verlust über die Archive und konkrete Planbindungen haben Vorrang. |

**Gebundene Ausführung.** Die [begrenzte Entlastung](../../../packages/ai/src/runtime/plan-first-live-runtime.test.ts)
prüft den verbleibenden Überhang nach jedem Schritt und respektiert einen
Wertungsauftrag. Der [Gegenfall mit Ersatz](../../../packages/ai/src/corp/hand-management/overflow-replacement.native.test.ts)
verhindert einen unbegründeten Austausch. Die bestehenden Ausführer für
[Abwurf, Filter und Rückmischen](../../../packages/ai/src/runtime/selected-choices-for-decision.test.ts),
[Archivvorbereitung](../../../packages/ai/src/corp/hand-management/hand-archive-preparation.native.test.ts),
[Rückführung](../../../packages/ai/src/corp/hand-management/archives-recycling-deadline.native.test.ts),
[Handzahlung](../../../packages/ai/src/corp/hand-management/hq-retain-payment.native.test.ts),
[Reparatur](../../../packages/ai/src/corp/hand-management/repair-reactive-hand.native.test.ts)
und [Pflichtauswahl](../../../packages/ai/src/corp/hand-management/unique-cleanup.native.test.ts)
bleiben an ihre jeweiligen Fenster gebunden. Geprüft sind auch
[optionales Ziehen](../../../packages/ai/src/corp/hand-management/optional-start-defense-draw.native.test.ts),
[volle Pflichtziehmenge](../../../packages/ai/src/corp/hand-management/hand-mandatory-gross.native.test.ts)
und [fehlende oder veraltete Bindungen](../../../packages/ai/src/corp/hand-management/score-draw-choice-horizon.native.test.ts).
Eine gebundene Auswahl eröffnet keine zweite freie Strategiewahl.

**Prüfumfang.** 260 unterschiedliche gezielte Fälle aus 21 Dateien bestanden.
Wiederholungen und die Bestandsaufnahme zählen nicht zusätzlich. Die
Typprüfung der 29 geänderten TypeScript-Dateien und `corepack pnpm check:ai`
waren grün. Einen bereits auf `bb7241f8a2` nachgewiesenen Importkreis
zwischen Vorschau und Prüfung beseitigt `e5843dd6b2` durch die gemeinsame
[Pfadkennung](../../../packages/ai/src/runtime/maestro-review-prefix.ts).
Die [Vorschauprüfung](../../../packages/ai/src/simulation/meister-opening-risk.native.test.ts)
unterscheidet auch verschiedene Pfade mit gleicher Zustandsversion.

**Reichweite.** Die Gegenproben betreffen einzelne Stellungen und ihre
Folgeaktionen. Die Berechnung kennt keine Reihenfolge in F&E. Für eine
nur bedingt erreichbare Wertung gelten die ausgewiesenen Mittel und
Fristen. Eine Wirkung mit ungeklärtem Ersatz oder weiteren Auswahlen
erhält keinen pauschalen Ziehwert. Den Pflichtabwurf nach einem
Agendaeinbau behandelt die [gemeinsame Prüfung](#ergebnis-der-gemeinsamen-abnahme).

### Einzelabnahme der Wirtschaft

**Abgenommen auf `1961f650a1`.** Der [Teilnachweis für verdeckte Kampagnen](#finanzierung-verdeckter-kampagnen)
bleibt gültig. [Wirtschaft](corp-plan-contracts.md#wahl-der-geldquelle-und-des-finanzierungszwecks)
liefert Oldboy weiter die Empfehlung mit ihrem Finanzierungszweck.
Für Maestro beschreibt sie zusätzlich die wirtschaftliche Wirkung jedes
freien Einstiegs, auch wenn ein anderer Plan oder der direkte Ausführer
ihn anbietet. Der [Zugplaner](turn-campaign-planner.md#fachgrößen-im-freien-vergleich-von-maestro)
verfolgt die Mittel bis zur Verwendung. Die erste gemeinsame Abweichung
lag bereits beim Erzeugen der Angebote. Beide Bots rechneten bei einer
Operationsvorbereitung mit zweckgebundenen Credits. Die Korrektur gilt
auch bei der erneuten Prüfung des gewählten Schritts.

| Aufgabe | Beobachtung und Gegenprobe |
| --- | --- |
| [Verfügbarer Betrag](../../../packages/ai/src/corp/economy/funding-alternatives.native.test.ts) | *Staatsauftrag* stellt drei Credits für Einbau und Rez bereit. Bei einem freien Credit galt ein Geldklick zuvor als ausreichende Vorbereitung für *Forderungseinzug*. Bei vier freien Credits fehlte diese Vorbereitung. Jetzt scheidet der erste Weg aus. Im zweiten nehmen beide Bots Geld, spielen die Operation für fünf und behalten nach dem Verfall neun Credits. Eine fällige Pflichtzahlung hat weiter Vorrang. |
| [Mehrere Geldklicks](../../../packages/ai/src/corp/economy/funding-alternatives.native.test.ts) | Bei drei Credits und drei Klicks endete die Vorschau des Geldwegs mit sechs Credits. Jetzt nimmt Maestro in der Teststellung zweimal Grundgeld und spielt dann *Forderungseinzug*. Das Guthaben steigt von drei auf vier, fünf und schließlich neun Credits. Die Entnahme des letzten Credits einer *BBS-Flüsterkampagne* eröffnet denselben Weg. Maestro wählt Grundgeld und behält die Quelle. Beginnt die Corp mit drei Credits und wird ein Credit gepfändet, reichen dieselben Klicks nur bis fünf. |
| [Letzter Klick](../../../packages/ai/src/simulation/meister-install-window.native.test.ts) | Nach einer Entnahme prüft Maestro denselben Agendaeinbau wie nach Grundgeld. Von elf Credits sind sieben für den gemeinsamen Rez reserviert. Vier bleiben für die Entwicklung. Der Weg scheidet aus. Bei zwölf bleiben die nötigen fünf. Sowohl die direkte Entnahme eines Credits als auch eine vom Modul empfohlene Entnahme von zwei erreichen bei passendem Ausgangsbetrag den Vergleich derselben Kopie. |
| [Anlage und Zuteilung](../../../packages/ai/src/simulation/meister-money-clicks.native.test.ts) | Mit *Investmentgesellschaft* kann derselbe Geldklick einen Credit auszahlen oder zwei auf die Karte legen. Die Vorschau hält vor der Auswahl an. Auch die Verwendungsrechnung wartet jetzt auf die Gutschrift. Im Prüffall legt Maestro über denselben Plan zwei Credits an. Das Guthaben bleibt bei 25. Getrennte Kontrollen prüfen die Auszahlung und den Erhalt der Bindung. |
| [Finanzierung anderer Pläne](../../../packages/ai/src/corp/economy/funding-alternatives.native.test.ts) | Beide zulässigen ICE-Verkäufe liefern Erlös, verkaufte Position und verbleibenden Schutz für den konkreten Empfänger. Maestro bewertet beide Verkäufe bei der Finanzierung einer Agenda oder einer Falle. Eine mögliche spätere Zugriffswirkung bleibt offen. Bei Verteidigungsbedarf verkaufen beide Bots genau ein ICE. *Nachtschicht* deckt von drei Credits zwei, bei einer Pfändung nur einen. |

**Abwehr bis zur Zahlung.** Mit vier Credits und zwei Klicks erreichen
[beide Geldwege](../../../packages/ai/src/corp/economy/funding-alternatives.native.test.ts)
Maestros Vergleich. Grundgeld und *Forderungseinzug* ergeben neun Credits,
*Helix R-4* und *Forderungseinzug* elf. Beide Bots wählen die zweite
Folge. Auch mit einem *Rauschwall* vor F&E wählt Maestro *Helix R-4*.
Beim kontrollierten Run bezahlt die Corp auf beiden Wegen drei Credits
für den Rez. Auf dem vorgegebenen Grundgeldweg bleiben sechs, auf dem
gewählten Weg acht. Wird ein Credit gepfändet, reicht Grundgeld nicht
mehr. *Helix R-4* bringt das Guthaben auf sechs, die Operation auf zehn.
Nach dem Rez bleiben sieben. Die Zahlungen stimmen mit der Vorschau überein.
Beim [Planwechsel](../../../packages/ai/src/corp/defense/defense-protection-review.native.test.ts)
zählt eine schon wirksame günstigere Abwehr. Ein freier Geldklick
schließt nur die nach Abzügen noch erreichbare Lücke.

**Grenze der Bewertung.** Trotz der bekannten Restbeträge erhalten die
beiden Geldwege ohne Pfändung denselben Preis. Der allgemeine
[Liquiditätswert](../../../packages/ai/src/simulation/corp-linear-comparison.ts)
steigt nur bis zwei frei verfügbaren Credits. Ohne weiteren belegten
Bedarf entscheidet hier die bisherige Empfehlung. Für die spätere
Bewertungsprüfung bleibt die Frage, wann ein zusätzlicher Vorrat über
diese Grenze hinaus einen konkreten Vorteil bringt. Die Gewichte, die
Wahl bei Gleichstand und das Suchbudget bleiben unverändert.

**Weitere Quellen und gebundene Fenster.** Die Gegenproben unterscheiden
[wiederholbare und automatische Einnahmen](../../../packages/ai/src/corp/economy/repeatable-income.native.test.ts),
[bedingten Ertrag am Zuganfang](../../../packages/ai/src/corp/economy/conditional-start-income.native.test.ts)
und [Einkommen nach einem erfolglosen Run](../../../packages/ai/src/corp/economy/anika-pell.native.test.ts).
Bei [endlichem Vorrat](../../../packages/ai/src/corp/economy/hosted-credit-reserve.native.test.ts)
gehören Einbau, Rez, Aufladen, Reihenfolge und Auszahlungswahl zur
jeweiligen Quelle. [Veraltete Belege](../../../packages/ai/src/corp/economy/meta-565-hosted-bank-horizon.native.test.ts)
und bereits verbrauchte [Fortschrittsbelohnungen](../../../packages/ai/src/corp/score/normal-advance-score-planning.native.test.ts)
tragen keine weitere Zahlung. Beide Bots [reparieren](../../../packages/ai/src/runtime/maintenance-strategy.native.test.ts)
die gestörte Quelle. Die nächste Auszahlung erfordert ein neues Angebot.
Bei *Konzernbonus* erkennt Maestro den sofortigen Zusatzklick. Die
Engine liefert dafür keine vollständige Zugvorschau. Die vorgegebene
Aktivierung verbraucht einen Marker und erhöht nur die Klickzahl.
[Angebote vor der Pflichtziehung](../../../packages/ai/src/simulation/proteus-ai-board-member-plan.test.ts)
bleiben an ihre Reihenfolge gebunden.

**Prüfumfang.** 477 unterschiedliche gezielte Fälle aus 32 Dateien
bestanden, einschließlich der [Zahlungsfolge bis zur Wertung](../../../packages/ai/src/simulation/meister-rd-funding.native.test.ts)
bei geänderter verdeckter Reihenfolge in F&E. Die direkte Typprüfung der
20 geänderten TypeScript-Dateien und `corepack pnpm check:ai` bestanden.
Die kontrollierten Fortsetzungen mit Replay prüfen die Zahlungswege.
Antwortzeit und Spielstärke bleiben offen. Die Schlussprüfung bleibt pausiert.

### Einzelabnahme der Wertung

**Abgenommen auf `c34ceee395`.** Der [Teilnachweis für Frist und fehlende Credits](#wertungsfrist-und-fehlende-credits)
bleibt gültig. Die [Wertung](../../../packages/ai/src/corp/score/score-alternatives.ts)
unterscheidet die sichere Verwahrung vom finanzierten Weg zur Wertung.
Oldboy behält seine Empfehlung und die Vorränge für Sieg, Rettung und
gebundene Schritte. Maestro erhält zusätzlich für die freie Entscheidung
die Bedingungen jeder sichtbaren Agenda in HQ und im Fort. Das gilt auch
für Geld, ICE-Einbau und andere Schritte fremder Pläne. Der
[Zugplaner](turn-campaign-planner.md#fachgrößen-im-freien-vergleich-von-maestro)
vergleicht die erreichten Stellungen. Die Bewertungspreise, die Regeln
für einen Wechsel und das Suchbudget bleiben unverändert.

**Wo die Auskunft fehlte.** In der [Fristprobe](../../../packages/ai/src/simulation/meister-bound-agenda.native.test.ts)
lagen auf *Priorisierte Anforderung* zwei Marker. Nach der Abwehr blieben
zwei Credits, zwei Pflichtziehungen und vier Credits Pfändung. Die
allgemeine Vorschau meldete eine Wertung im zweiten Folgezug. Der
Einzelplan wies bereits aus, dass ein Credit fehlt. Beide verwenden jetzt
dieselben Fristen und Zahlungsbedingungen. Fehlt ein Entwicklungsklick,
hilft auch zusätzliches Geld nicht. Bei zwei installierten Agenden bleiben
beide Lücken sichtbar. Der [Liquiditätspreis](../../../packages/ai/src/simulation/corp-linear-comparison.ts)
für ein einzelnes installiertes Projekt wird dann nicht erhoben.

**Wie die Angebote den Vergleich erreichen.** Nach zwei freien Einnahmen
konnte der letzte Einbau schon vor der Prüfung des erreichten Zustands an
`no_continuation_rank` scheitern. Die [Vorschau](../../../packages/ai/src/simulation/corp-projected-plan-check.ts)
fragt den Wertungsplan erneut und vergleicht den Einbau mit dem Halten
nach genau derselben Folge. Die echte Wahl bleibt an das neue Angebot
gebunden. Eine Entnahme im letzten Klick kann jetzt selbst gegen den
Einbau antreten. In der [Gegenprobe](../../../packages/ai/src/simulation/meister-score-alternatives.native.test.ts)
entnimmt Maestro bei drei Credits die beiden Credits der
*BBS-Flüsterkampagne*. Bei fünf Credits baut er *Priorisierte Anforderung*
ein. Die zwei Credits bleiben auf der Kampagne. Nach einem Credit für
die Abwehr reichen die übrigen vier und ein künftiger Geldklick, um bis
zum Ende des zweiten Folgezuges fünf Marker zu setzen.

| Aufgabe | Nachweis und Grenze |
| --- | --- |
| [Verwahren und wieder aufnehmen](../../../packages/ai/src/corp/score/agenda-safekeeping.native.test.ts) | In der [Kontrollstellung](../../../packages/ai/src/simulation/meister-score-alternatives.native.test.ts) bringen beide Bots die Agenda bei gedecktem Schutz ins Fort. Bei drei Credits und zwei Credits Pfändung stimmen Befehl und Zustandsprüfsumme überein. Nach der Abwehr fehlen drei Credits für die Frist. Die weiteren Prüfungen decken den Übergang zur Wertung, fehlendes Rez-Geld und einen hinzugekommenen Brecher ab. |
| [Kopien und Orte](../../../packages/ai/src/simulation/meister-two-forts.native.test.ts) | Zwei Orte und auch zwei Exemplare derselben Agenda bleiben unterscheidbar. Nach dem Bau folgt nur die neu bestätigte Kopie. Der [letzte Klick](../../../packages/ai/src/simulation/meister-last-click.native.test.ts) führt bei vorgegebenem Runner-Verzicht bis zur Wertung. Eine andere Agenda erbt den Schutz des besetzten Forts nicht. |
| [Aufschub und Entwicklung](../../../packages/ai/src/simulation/meister-bound-agenda.native.test.ts) | Ein Marker kann den Termin retten oder das Geld für die gemeinsame Abwehr verbrauchen. Bei zwei Projekten muss der Fortschritt zum tatsächlich entwickelten Ziel gehören. Ein Geldklick vor dem echten Run und der Verzicht darauf unterscheiden Wertung und Fristverlust. |
| [Auszahlung und Reihenfolge](../../../packages/ai/src/simulation/meister-counter-funding.native.test.ts) | Für *Konzernkrieg* mit zwei fehlenden Markern braucht die Corp bei zwölf Credits zwei weitere Geldklicks, bei dreizehn einen. Dadurch wechselt der Termin vom zweiten zum ersten Folgezug. Beim Sieg entfällt die Restreserve. Beide Bots prüfen [zwei kostenlose Wertungen](../../../packages/ai/src/corp/score/score-credit-order.native.test.ts) in beiden Reihenfolgen mit den tatsächlich erreichbaren Endbeträgen. |
| [Fähigkeit zum richtigen Zeitpunkt](../../../packages/ai/src/simulation/meister-midgame.native.test.ts) | Ein wirksames ICE vor F&E kann bei gleichem Preis den Ausschlag geben. Nach vorgegebenem Runner-Verzicht entwickelt und wertet Maestro *Priorisierte Anforderung* und bindet die Aktivierung an das wirkliche Ziel. Ohne Ziel, mit passendem Brecher oder bereits reservierter Aktivierung entfällt der zusätzliche Vorteil. |

**Für die spätere Auswahlprüfung.** In der [Zwei-Agenda-Stellung](../../../packages/ai/src/simulation/meister-score-alternatives.native.test.ts)
mit zehn Credits und drei Klicks zieht Oldboy. Maestro baut *Priorisierte
Anforderung* sofort ein. Zwei Geldklicks sind ein kontrollierter Gegenweg.
Nach ihnen bleiben für *Konzernputsch* und *Priorisierte Anforderung*
jeweils sieben von zwölf Credits nach derselben Abwehr. Die Einzelvorschau
und der echte letzte Klick stimmen bei beiden Zeitplänen einschließlich
Zugriff überein. Die Einzelvorschau verwirft den gefährdeten Einbau gegen
Geld, weil die Wertung erst im zweiten Folgezug möglich ist. Im vollständigen
Vergleich gegen den [geschätzten Nachzug](../../../packages/ai/src/simulation/corp-hand-outlook.ts)
wählt Maestro den Einbau von *Priorisierte Anforderung*. Ein vorgegebener
Run bei Verzicht auf den Rez führt zum Diebstahl. Welche Wahl stärker ist,
bleibt offen.

In vier [Stellungen mit *Forderungseinzug*](../../../packages/ai/src/simulation/meister-development.native.test.ts)
bleiben alle zuvor gemessenen Haltewege und der gewählte Geldklick erhalten.
Drei weitere Reihenfolgen mit Einbau als letztem Schritt erreichen die
Suchgrenze. Der Vergleich weist diese Wege als offen aus. Die spätere
Suchprüfung kann sie mit den vollständig untersuchten Wegen vergleichen.

**Prüfumfang.** 389 unterschiedliche gezielte Fälle aus 32 Dateien,
die direkte Typprüfung der 19 bearbeiteten TypeScript-Dateien und
`corepack pnpm check:ai` bestanden. Für die Verteidigung bleiben die
[gemeinsame Abwehr](../../../packages/ai/src/simulation/meister-joint-defense.native.test.ts)
und dieselben Fortstellungen als Gegenproben erhalten.
Die Schlussprüfung bleibt pausiert.

### Einzelabnahme der Verteidigung

**Abgenommen auf `a1aa8e6e91`.** Die [Verteidigung](../../../packages/ai/src/corp/defense/defense-plan-module.ts)
empfiehlt Oldboy weiterhin einen Einbau und bedient feste Aufträge.
Maestro kann auch andere legale Orte derselben Karte vergleichen.
Die erste Lücke lag in der Auskunft nach dem Einbau. Sobald alle
Aktivierungen zusammen bezahlbar waren, fehlte der Vergleich mit dem
Verzicht. Das konnte die Wertung trotz ausreichender Abwehr verschieben.

[Defense](../../../packages/ai/src/corp/defense/corp-agenda-window-alternatives.ts)
liefert für dasselbe Zugende die Kosten je ICE, die Zugriffe je Ort und
das verbleibende Geld auch bei teilweiser oder ganz unterlassener
Aktivierung. Das gilt ebenso für die Zugenden anderer Pläne. Der
[Vergleich](../../../packages/ai/src/simulation/corp-funded-window.ts)
verknüpft damit die [Wertungstermine](../../../packages/ai/src/simulation/corp-score-windows.ts).
Selbst wenn gleich viele Punkte zugänglich bleiben, kann ein ICE den
Run verteuern. Deshalb gibt Maestro das Geld für eine bezahlbare Abwehr
in der Vorschau nur frei, wenn es eine geschützte Wertung im nächsten
Zug ermöglicht. Dabei darf sich
die Zugriffschance an keinem betroffenen Ort erhöhen. Die Preise und
das Suchbudget bleiben gleich. Im Run entscheiden beide Bots neu.

**Dieselbe Karte an drei Orten.** In der [Ortsprobe](../../../packages/ai/src/simulation/meister-defense-choices.native.test.ts)
kostet der Einbau von *Endloser Korridor* vor HQ, F&E oder dem Fort
je einen Credit. Bei fünf Credits und sichtbarer *Korrosion* wählt
Maestro über `corp.maestro_action` das Fort mit *Priorisierte Anforderung*.
Die Aktivierung für vier stoppt dort den Run. Vor HQ bliebe das Fort
offen, vor F&E wäre der Zugriff bereits verhindert. Mit vier Startcredits
verwirft Maestro den Einbau ins Fort. Bei vorgegebenem Einbau kann der
Runner die Agenda stehlen. Ein vorheriger Geldklick ermöglicht den Schutz.
Ohne den Brecher nimmt Maestro bei fünf Credits Geld. Oldboy setzt
ohne Brecher einen Marker, mit Brecher baut er *Datenmaurer* ein.
Gibt man beiden ohne Brecher denselben Einbau ins Fort vor, lassen sie
den Korridor inaktiv und stoppen den Run mit dem *Datenwall* für einen
Credit. Die frühere [Ortsprobe 3/138](#ortsprobe-3138) bleibt davon getrennt.

**Ein Credit entscheidet über die Frist.** Bei zwölf und dreizehn
Startcredits baut Maestro über `corp.defend_servers` den Korridor ins
Fort. Nach einem Credit für den Einbau, vier für den Korridor und fünf
für die *Feuerwall* vor HQ blieben zwei oder drei. Für die Wertung im
nächsten Zug braucht er drei. Bei zwölf verzichtet er auf die Feuerwall,
bei dreizehn aktiviert er sie. Das gilt auch bei umgekehrter Reihenfolge
der Angriffe. Nach dem Stopp im Fort reservierten beide Bots bisher einen
weiteren Credit für den inneren Datenwall. Jetzt entfällt diese Reserve,
wenn der aktive Schutz allein genügt. Bleibt das aktive ICE überwindbar,
halten beide das Geld für den nötigen Stopp zurück. Bei dreizehn erreicht
Maestro nach beiden abgewehrten Runs mit drei weiteren Markern die
Wertung und hat danach keinen Credit mehr. Die Angriffe und der Verzicht
des Runners auf das Brechen sind vorgegeben.

**Zwei Forts aus der [Wertungsprobe](../../../packages/ai/src/simulation/meister-score-alternatives.native.test.ts).**
Nach dem vorgegebenen Einbau von *Datenmaurer* kann ein Credit den
*Konzernputsch* im zweiten Fort schützen. Bei drei Credits zeigt der
Vergleich auch den Verzicht. Er ließe genug Geld für die erste Agenda,
aber beide Forts wären offen. Die Vorschau behält den Schutz im zweiten
Fort. Im Run sparen beide Bots für die erste Agenda. Der Runner stiehlt
den Konzernputsch. Die bezahlte Gegenprobe verhindert den Diebstahl.
Bei vier Credits aktivieren beide zuerst die Datenmaurer für einen Credit,
danach den Datenwall kostenlos. Drei Credits bleiben. Ob sich das Opfer
bei drei Credits lohnt, bleibt eine Frage für die spätere Bewertung.

**Halten in HQ.** Bei [neun Credits](../../../packages/ai/src/simulation/meister-joint-defense.native.test.ts)
kosten beide Zentralen zusammen zwölf. Die Prüfung eines leeren Forts
setzte bisher beide erneut an. Jetzt behält sie die fünf Credits für
F&E bei und erkennt den zusätzlichen Credit für das Fort. Beim
vorgegebenen Angriff nur auf das Fort bleiben tatsächlich acht Credits.

**Prüfumfang und Grenzen.** 444 gezielte Fälle aus 27 Dateien, die
direkte Typprüfung von 20 Dateien und `corepack pnpm check:ai` bestanden.
Die kontrollierten Abläufe prüfen Engine-Aktionen und Replay. Verdeckte
Karten und die Angebotsreihenfolge ändern den Vergleich in den Gegenproben
nicht. Eine veraltete Frist gibt kein Geld frei. Für mehr als sieben
inaktive ICE und unklare Zahlungen gelten die [Grenzen der Schutzvarianten](corp-plan-contracts.md#bezahlbare-schutzvarianten).
Antwortzeiten und Spielstärke bleiben offen.
Die Schlussprüfung bleibt pausiert.

### Einzelabnahme des Wertungsforts

**Abgenommen auf `ab2711b27d`.** Das [Wertungsfort](corp-plan-contracts.md#3-corpestablish_scoring_remote)
prüft den Platz, hält die Reservierung und meldet den fehlenden Schutz
oder die Finanzierungslücke. Die Verteidigung baut und aktiviert ICE.
Die Wirtschaft beschafft Credits. Die Wertung übernimmt eine konkrete
Agenda samt Ort und Termin. Ein eigener ausführbarer Schritt ist für
die Reservierung nicht erforderlich.

Zwei bisherige Antworten auf dieselbe Frage widersprachen sich. Ein
legaler Austausch galt dem Vorbau schon als freier Platz. In der Vorschau
konnte dagegen selbst ein Upgrade die Wiederverwendung ausschließen.
Die [Engine](../../../packages/engine/src/game/install/corp-root-placement.ts)
weist jetzt aus, ob der Agendaeinbau vorhandene Assets verdrängen würde.
Beide Bots nutzen diese Unterscheidung. Oldboy behält seine Regeln für
Vorrang und Auswahl.

Bei freier Wahl vergleicht Maestro nach der Eröffnung auch ohne Agenda
die [erreichbaren Forts](../../../packages/ai/src/simulation/corp-fort-opportunity.ts),
wenn das Deck einen Vorbau vorsieht. Das gilt auch für Zugenden, die
durch einen Geldklick oder eine Operation entstehen. Für jedes Fort
zählen die tatsächlich gebundenen Karten und die noch verfügbare Abwehr.
Höchstens eine frühere Nutzung geht in den Wert ein. Für einen Austausch
mit Agenda gelten die Frist und die Kosten **nach** dem Abgang des Assets.

Die [Gegenproben](../../../packages/ai/src/simulation/meister-scoring-remote.native.test.ts)
verwenden echte Engine-Angebote. Vorgegebene Schritte sind eigens bezeichnet.

| Frage | Befund |
| --- | --- |
| Welches Fort eignet sich? | Gegen die sichtbare *Korrosion* lässt der *Datenwall* den Runner durch. Das ICE *Endloser Korridor* stoppt den Run. Beide Bots wählen dieses Fort, auch nach Vertauschen von Ortskennungen und Angebotsfolge. *Stationsnetz Crystal Palace* bleibt beim Agendaeinbau liegen. Mit *Namatoki Plaza* belegt auch ein zusätzliches Asset noch nicht den letzten Platz. |
| Was bringt der Vorbau? | Mit 14 Credits und dem letzten Klick nach der Eröffnung baut Oldboy das ICE *Endloser Korridor* vor HQ. Maestro baut ein Fort. Die gemeinsame Abwehr kostet neun Credits. Fünf bleiben übrig. Eine andere verdeckte oberste Karte ändert die Wahl und die Rechnung von Maestro nicht. Nach einem vorgegebenen Zugverzicht des Runners und Pflichtziehen baut er *Priorisierte Anforderung* am tatsächlich entstandenen Ort ein. |
| Wann endet der Geldbedarf? | Mit drei Credits bauen beide Bots das Fort. Der Bau verbraucht das Kontingent für diesen Zug. Nach dem Zugwechsel fehlt Maestro ein Credit für die Aktivierung. Mit dem Geldklick endet die Anforderung. |
| Wann endet die Reservierung? | Nach dem *Forderungseinzug* belegt ein vorgegebener Einbau von *FALLE!* das vorgesehene Fort. Mit erhaltenem Plangedächtnis gibt Maestro den Ort frei und fordert Schutz für einen Neubau an. Auch ohne Fallenauftrag zählt ein nur durch Austausch nutzbarer Platz ohne Agenda als belegt. |
| Wann ist der Austausch tragfähig? | Mit 14 Credits zieht Oldboy für die Verteidigung. Maestro baut *Priorisierte Anforderung* im geschützten Fort ein und verdrängt die *Datenmaurer*. Ohne die Auskunft zum Austausch wählte er das zugängliche Fort. Der *Feuerwall* vor HQ kostet danach fünf statt drei Credits. Bei neun Credits und einem vorgegebenen Run auf das Fort aktiviert Maestro das ICE *Endloser Korridor* für vier. Die kontrollierte Folge mit drei und zwei Entwicklungen erreicht die Wertung. Bei acht Credits lässt dieselbe Abwehr nur vier übrig. Maestro erhält für diesen Ort keinen finanzierten Wertungstermin. In der Einzelprüfung wählte er das zugängliche Fort. Seit der [gemeinsamen Abnahme](#ergebnis-der-gemeinsamen-abnahme) teilen sich zwei offene Orte den höchsten Preis. Maestro zieht. |

**Grenzen.** Der geschützte Termin setzt die geprüften Reaktionen
und Pflichtziehungen voraus. Ob der offene Einbau bei acht Credits
besser ist als Halten, bleibt eine Spielstärkefrage. Zusätzliche
Auswahlen, Abgang mit Nachzug und ungeklärte Wirkungen erlauben keine
vorgezogene Zusage. Eine spätere Änderung des Gegners, der Belegung oder
der Mittel erfordert eine neue Prüfung.

**Prüfumfang.** 424 gezielte Fälle aus 31 Dateien, die direkte Typprüfung
von 39 Dateien und `corepack pnpm check:ai` bestanden. Die neue Auskunft
bleibt auf die Corp-Planung beschränkt. Im [F&E-Fall](../../../packages/ai/src/simulation/corp-strategy-choice-routes.native.test.ts)
entsprechen die 42 Aktionen bis zur Runner-Auswahl wieder dem Ausgangsstand.
Die [gemeinsame Abwehrprobe](../../../packages/ai/src/simulation/meister-joint-defense.native.test.ts)
belegt bei gleichem Preis die Grenze zwischen der Risikoauskunft einer
Aktion und dem Platznachweis der Zugvorschau.

### Einzelabnahme von Fallen und Bluff

**Abgenommen auf `c49a8ffae5`.** [Fallen und Bluff](corp-plan-contracts.md#9-corpambush_and_bluff)
prüft je Kopie und Ort, was die Vorbereitung kostet, welche Wirkung in HQ
entfällt und was der Runner über die Karte weiß. Oldboy behält seine Regeln
für Vorrang und Auswahl. Maestro erhält für den freien Vergleich die
[beobachtbaren Folgen](../../../packages/ai/src/corp/ambush/ambush-outlook.ts)
auch dann, wenn ein anderer Plan die Aktion anbietet oder eine Falle erst
im weiteren Zugverlauf ins Spiel kommt.

**Wo die bisherige Auswahl abwich.** Der Auftraggeber bestimmte, was
einen Preis bekam. So blieben selbst zwei ausgeführte ICE-Verkäufe zur
Finanzierung einer Falle ohne Vergleichswert. Umgekehrt konnte der
direkte Einbau derselben Falle wie ein gewöhnlicher Aufbau zählen.
Jetzt entscheidet der erreichte Zustand. Maestro vergleicht den sicheren
Erlös und den verbleibenden Schutz. Für eine vorbereitete Falle weist er
den Einsatz ohne Zugriff und die mögliche Wirkung bei Zugriff getrennt
aus. Die Zahlungsentscheidung bleibt an das tatsächliche Zugriffsfenster
gebunden. Ein späterer Falleneinbau verdrängt keinen messbaren Abschluss
mit demselben ersten Klick.

Die [Stellungen mit Engine und Replay](../../../packages/ai/src/simulation/corp-ambush-alternatives.native.test.ts)
trennen die Wahl der Corp von den vorgegebenen Runner-Antworten.

| Gegenprobe | Beobachtung |
| --- | --- |
| Zwei Kopien und zwei Orte | Beide Bots prüfen vier Einbauten. Nach der ersten Installation lehnt das Modul eine weitere Kopie ab. Maestro kann den legalen Direkteinbau weiterhin prüfen und sieht dessen bedingte Wirkung. |
| Letztes geeignetes Fort | Bei sieben Credits und zwei Klicks bauen beide Bots die Agenda am reservierten Ort ein. Maestro sieht auch den Weg über *Versiegelte Lieferung*. Ein sofortiger Austausch kostet den ersten Klick und die Karte. Im Runnerzug hätte die Falle keine Wirkung mehr. |
| Freie Mittel | Bei drei Credits installieren beide Bots *Abgekartetes Spiel!*, bei vier *FALLE!*. Mit [drei zweckgebundenen Credits](../../../packages/ai/src/corp/economy/funding-alternatives.native.test.ts) und einem freien nimmt Maestro Grundgeld. Mit zwei freien installiert er *Versiegelte Lieferung*. In beiden Fällen bleiben nach Verfall zwei Credits. |
| Wissen und Verzicht | Ein anderer verdeckter Nachzug lässt Einbau und Auskunft unverändert. Eine [Aufdeckung](../../../packages/ai/src/runtime/corp-ambush-plan-signals.test.ts) bleibt auch ohne gespeicherten Plan erkennbar. Ohne Run bleiben nach dem Einbau neun Credits, fünf Runner-Handkarten und ein belegtes Fort. |
| Zugriff und Freigabe | Beim vorgegebenen Run mit zweimaligem Rez-Verzicht zahlt Maestro zwei Credits. Die Corp behält sieben Credits, der Runner zwei Handkarten. Entsorgt der Runner die Falle, ist der Ort frei. Sonst verdrängt die nachgezogene Agenda die Falle dort beim Einbau, auch nach einem Zug ohne Run. |
| Zweiter Zugriff | Von drei Credits bleibt nach der ersten Zahlung einer übrig. Erst die Einnahme ermöglicht eine weitere Reaktion. Beide Bots binden beim erneuten Zugriff eine neue Zahlung an dieselbe Quelle. Der zweite vorgegebene Zugriff endet mit dem Sieg der Corp. |

**Grenzen.** Die Wahl, ob ein Bluff seinen Einsatz lohnt, bleibt eine
Spielstärkefrage. Der freie Vergleich unterstellt weder einen Run noch
eine bestimmte Zahlung. Die Wahrscheinlichkeit eines Zugriffs und neue
Gewichte für einen Bluff sind offen. Die Simulationsserie bleibt pausiert.

**Prüfumfang.** 377 verschiedene Fälle aus 26 Dateien, die direkte
Typprüfung von 21 Dateien und `corepack pnpm check:ai` bestanden.
Die [frühere Budgetprobe](../../../packages/ai/src/simulation/corp-strategy-choice-measured.native.test.ts)
setzte bereits auf `3bb83d7181` einen belegten Platz als frei voraus.
Sie prüft jetzt die Belegung. Die [Stellung mit freiem Fort](../../../packages/ai/src/simulation/meister-scoring-remote.native.test.ts)
prüft das gemeinsame Baubudget für Wiederverwendung und Neubau. Weitere
Fälle vergleichen die Aktivierung von *FALLE!* mit einer oder zwei
sicheren Einnahmequellen.

### Einzelabnahme der Bestrafungsplanung

**Abgenommen auf `d122fb28dd`.** Die [Kampagne](corp-plan-contracts.md#7-corppunish_campaign)
beantwortet zwei Fragen. Welche Folge empfiehlt Oldboy jetzt? Welche
Folgen sind aus derselben Sicht für Maestro erreichbar, und unter
welchen Bedingungen? Beide Bots verwenden dieselbe Auskunft der Engine.
Die Prioritäten bleiben erhalten. Korrigierte Kosten können schon jetzt
die erste Aktion beider Bots ändern.

**Erste Abweichungen.** Die Vorauswahl behielt zum selben Befehl eine
Empfehlung. Maestro verlor damit den Vergleich der Fortsetzungen.
Bei unterschiedlichem Vorrang konnte ein legaler Befehl zudem seinen
Auftraggeber verlieren. Die [Fachauskunft](../../../packages/ai/src/corp/punish/punish-outlook.ts)
zeigt jetzt die einzelnen Folgen mit Auslöser, Frist, Zahlungen und
öffentlichen Wirkungsgrenzen. Ein anderer ausführbarer Einstieg kann
einen eigenen Auftrag erhalten. Ein bereits belegter Sieg bleibt geschützt.
Nach einem fremden Schritt prüft Maestro am erreichten Brett erneut,
welche Quelle, Zeit und Mittel noch verfügbar sind.

Die [freien Entscheidungen](../../../packages/ai/src/simulation/corp-punish-alternatives.native.test.ts)
und die [Schritte bis zum Ergebnis](../../../packages/ai/src/corp/punish/punish-campaign.native.test.ts)
wurden mit der Engine und mit Replay geprüft. Vorgegebene Wahlen und
Runner-Antworten sind Gegenproben.

| Gegenprobe | Beobachtung |
| --- | --- |
| Ein Trace, vier Folgen | Bei zwei Klicks sieht Maestro für *Blutkatze* den Trace allein, je eine Folge mit vier oder drei Schaden und die Folge mit sieben Schaden. Der letzten fehlt ein Klick. Verwendet die Corp *Außendienstbudget* für Einkommen, entfallen beide Folgen mit dieser Kopie. Für die verbleibende Kombination fehlt nun ebenfalls ein Klick. |
| Freie Mittel und Gebot | Drei Credits aus *Staatsauftrag* dürfen nur Einbau und Rez bezahlen. Mit drei weiteren freien Credits reichen zwei Klicks für *Blutkatze* und *Verbrannte Erde* nicht. Bei drei verfügbaren Klicks beschafft die Corp zuerst den fehlenden Credit. Mit vier freien Credits beginnt sie direkt. Nach dem Gebot von eins und der vorgegebenen Antwort null gewinnt sie in beiden finanzierbaren Fällen. |
| Operationen und Ziele | Bei vier freien Credits nehmen beide Bots vor *Verbrannte Erde* und *Außendienstbudget* Grundgeld, bei fünf spielen sie direkt. Mit *Gwen Pyro, Medienstar* kosten die Operationen fünf und vier. Bei *Stromnetzüberlastung* finanziert ein freier Credit genau ein Ziel. Drei zweckgebundene Credits erhöhen X nicht. Der Aufschlag erhöht die Zahlung, die Zahl der Ziele bleibt gleich. |
| Nachzug und Konkurrenz | In der [Handprüfung](../../../packages/ai/src/evaluation/decision-checkpoints/manual-corp-punish-draw.test.ts) reicht das Geld bei neun freien Credits für keinen Treffer, bei zehn für die Folge mit drei Aktionen, bei elf auch für die kürzere. In Maestros Stellung konkurrieren sechs passende Karten unter 41 mit der Rückgabe der sichtbaren Ressource. Die Rückgabe kostet sechs Credits und die Karte kommt auf die Runner-Hand. |
| Vorrang und Auftrag | *Verbrannte Erde* erhält P3. Auch *Kontosperrung* erreicht Maestro mit eigener Ausführung unter P4. Die freie Wahl bleibt beim Schaden. Eine kontrollierte Wahl der zweiten Alternative entzieht dem Runner den Credit und lässt die Hand intakt. Elternplan und Ausführer halten dieselbe Quelle und nur den gewählten Auftrag. |
| Prävention und Wissen | Gegen drei Handkarten lässt *Leland, Konzernleibwächter* mit einem bezahlbaren Credit drei bis vier Schaden zu. Prävention rettet den Runner mit leerer Hand, Verzicht verliert die Partie. Ohne Credit ist der Sieg belegt. Eine ausgetauschte verdeckte Handkarte ändert bei gleicher Sicht weder die Angebote noch den ersten Befehl. |
| Vorbereitung und Zufall | Das Ersetzen der gleichen Markierungsquelle bleibt vom Aufbau in einem zweiten Fort unterscheidbar. Maestro erkennt den Austausch auch beim direkten Einbau. Bei fünf Trefferseiten eines sechsseitigen Würfels ist der Schaden nur möglich. Erst die Engine löst den Wurf auf. |
| Früherer Runner-Sieg | Bei erreichter Punkteschwelle gewinnt der Runner sofort, wenn die Corp die *WNS-Lizenz* entfernt. Auch der direkte Vergleich schließt diese Aktion aus. Einen Punkt darunter bleibt sie im Angebot. |

**Übergabe und Grenzen.** Der [Auftrag an die Ausführung](corp-plan-contracts.md#8-corpexecute_punish_sequence)
enthält die Quellen in Reihenfolge, die Kosten, zulässige öffentliche
Ziele und gegebenenfalls das Gebot. Nur der aktuell gebundene Schritt
ist ausführbar. Die [Ausführung](#einzelabnahme-der-bestrafungsausführung)
prüft die Bindung nach einer legalen Antwort. Die Suche fragt weiterhin höchstens
acht Folgen mit bis zu sechs Schritten an. Ein [bedingter Schadenssieg](corp-plan-contracts.md#bedingter-sieg-durch-schaden-im-freien-vergleich)
hat weiterhin keinen gemeinsamen Endpreis. Der kontrollierte Wechsel
belegt die Ausführung, die Spielstärkefrage bleibt offen.

**Prüfumfang.** 618 verschiedene Fälle aus 40 Dateien, die direkte
Typprüfung von 36 Dateien sowie `corepack pnpm check:ai` und
`corepack pnpm check:engine-source-structure` bestanden.

### Einzelabnahme der Bestrafungsausführung

**Abgenommen auf `7019cc7ae7`.** Die [Kampagne](#einzelabnahme-der-bestrafungsplanung)
wählt den Auftrag. Der [Ausführer](corp-plan-contracts.md#8-corpexecute_punish_sequence)
bindet die konkrete Kartenkopie mit ihrer Fähigkeit an den aktuellen
Befehl. Ein unmittelbar folgendes Gebot oder eine Zielwahl gehört zu
diesem Schritt. Spätere Schritte sind Prognosen. Nach einer Reaktion
des Runners prüft die Kampagne, was noch bezahlbar ist und welche
Wirkung es jetzt hätte. Oldboy und Maestro verwenden dieselbe Ausführung.

**Zwei Abweichungen wurden behoben.** Bei *Außendienstbudget* genügte
in der Vorauswahl die spielbare Karte. Vor der ersten Markierung war nur
der Geldmodus legal. Dadurch rückte die Karte in der Prognose an die
erste Stelle der Schadensfolge. Die Engine ließ den Geldmodus weiterhin
ausschließlich als Einnahme zu. Jetzt prüft bereits die Vorauswahl die
angebotene Fähigkeit. Bei *Stromnetzüberlastung* hatte die Kampagne den
Verlust berechnet, die allgemeine Fensterauflösung die Ziele später erneut
gewählt. Jetzt behält die Kampagne die bewerteten Positionen in Reihenfolge.
Die Auswahl übernimmt genau diese Ziele aus dem aktuellen Angebot.

| Gegenprobe | Ergebnis |
| --- | --- |
| [Trace und zwei Treffer](../../../packages/ai/src/simulation/corp-punish-alternatives.native.test.ts) | Im offenen Trace bieten beide Seiten null. Mit *Blutkatze* erhält der Runner eine Markierung. Beide Bots spielen wie angekündigt *Verbrannte Erde* für drei Credits und *Außendienstbudget* für zwei. Bei sieben Schaden gegen fünf Handkarten gewinnt die Corp mit einem verbleibenden Credit. Die Gebotswahl gehört zum Trace. Jeder Treffer erhält einen aktuellen Auftrag derselben Kampagne. |
| [Gebot und Zahlung](../../../packages/ai/src/runtime/corp-punish-route-forced-trace-real-engine.test.ts) | In den geprüften verdeckten Traces steht das Gebot fest, bevor der Runner antwortet. Die Abbuchung erfolgt beim Aufdecken. Die Tests unterscheiden die Regeln für Gleichstand. Ein gesperrtes Gebot darf kein anderes Gebot auslösen. |
| [Zielwahl](../../../packages/ai/src/runtime/corp-punish-route-power-grid-real-engine.test.ts) | Bei X gleich eins entfernen beide Bots die Hardware mit dem höheren sichtbaren Verlust, auch bei umgekehrter Reihenfolge. Bei X gleich zwei stimmt die Reihenfolge beider Ziele. Auch Maestros kontrollierte Wahl des kleineren X erreicht das Brett. Eine andere Quelle, ein gesperrtes oder ausgetauschtes Ziel und ein fehlender Auftrag stoppen die Pflichtauswahl. |
| Zwei Exemplare von *Außendienstbudget* | Vier Credits und zwei Klicks reichen für zweimal drei Schaden. Die verdeckte Antwort ändert weder die erste Wahl noch die Sicht der Corp. Bei Verzicht bleiben zwei Handkarten. Die zweite Kopie gewinnt für zwei Credits. Spielt der Runner *Identitätsspender*, bleiben vier Karten. Der zweite Treffer bleibt legal, verliert aber den Sieganspruch. Beide Bots entwickeln stattdessen die Agenda. |

**Was bereits stimmte.** Nach der tatsächlichen Schadensentscheidung
erlischt der bisherige Auftrag in beiden Varianten. Die Kampagne bewertet
die zweite Kopie mit den verbliebenen Mitteln und der sichtbaren Handgröße
neu. Dieses Verhalten brauchte keine Änderung an den Prioritäten. Auch die
[optionale Trace-Entscheidung](../../../packages/ai/src/runtime/incident-log.native.test.ts)
bleibt ein eigener Schritt. Für die spätere Bewertung bleibt der Wert
bedingten Schadens offen.

**Prüfumfang.** 224 verschiedene Fälle aus 19 Dateien, die direkte
Typprüfung von 24 Dateien und `corepack pnpm check:ai` bestanden.
Die Gegenproben mit vorgegebenen Runner-Antworten und kontrollierter
Auswahl prüfen den Vollzug und das deterministische Replay. Sie erlauben
keine Aussage über die Spielstärke.

### Einzelabnahme des Virusdrucks

**Abgenommen auf `2e27434881`.** [Virusdruck](corp-plan-contracts.md#5-corprespond_to_virus_pressure)
unterscheidet den Nutzen einer Bereinigung von der letzten Gelegenheit,
das Pflichtziehen zu sichern. Entscheidend ist, wie viele Karten danach
in F&E liegen und wie viele die Korp vor einer möglichen Rückgabe ziehen
muss. Bei zwei Karten in F&E und einem Klick bleibt die
Bereinigung von zwei Markern ohne Zieheffekt freiwillig (P5). Zwei
zusätzliche Pflichtziehungen machen sie zur Rettung (P2).
Eine belegte sofortige Siegwertung behält Vorrang.

**Was sich für beide Bots ändert.** Bei *Medienbereinigung auf die Schnelle*
konnte die bisherige Vorauswahl die einzige Rettung verwerfen.
In der Gegenprobe bleibt ein Klick. Die Korp muss drei Karten ziehen, in F&E liegt nur eine.
Mit *Viruscode-Cache* kann der Runner beide entscheidenden Marker
vor einer globalen Bereinigung schützen. Beide Bots spielen die
Operation, wählen die zwei wirksamen Marker und überstehen die Pflichtziehung.
Reicht die Auswahl nur für einen Teil der Lücke, erhält sie keinen
Rettungsvorrang. Der bezahlte Einsatz am Zugbeginn bleibt ein eigenes Fenster.

**Was Maestro zusätzlich vergleicht.** Oldboy behält seine Empfehlung
für freiwillige Maßnahmen. Die [Auskunft für Maestro](../../../packages/ai/src/corp/virus-pressure/virus-outlook.ts)
erfasst auch zurückgestellte Entfernungen und den Aufschub durch einen
anderen Plan. Bei einem Marker, der jede Runde einen Klick kostet, bereinigt
Oldboy die gemeinsamen Zähler und schuldet nach dem letzten Klick noch
zwei Aktionen. Maestro vergleicht diesen Weg mit einer bezahlten
Einzelentfernung und der Entwicklung von *Biowaffenentwicklung*. Er
entwickelt und wertet die Agenda für drei Punkte. Der Marker bleibt liegen.

Die [Gegenproben](../../../packages/ai/src/corp/virus-pressure/virus-rescue.native.test.ts)
verfolgen auch den umgekehrten Fall. Nach der Entwicklung fehlt ein
Credit für die Rettung. Selbst die anschließende Wertung deckt den
Ziehbedarf nicht. Nach einem Geldklick kann die Korp den entscheidenden
Marker noch bei null Klicks entfernen. Bei zwei gleich teuren Zielen
im selben Fort öffnet nur eine Entfernung die Wertung. *Einmal durchwischen*
verbraucht am gewählten Ort eine Karte aus F&E. Die Vorschau endet vor
der unbekannten Karte oder einer offenen Auswahl.

**Prüfstand und Grenze.** 167 gezielte Prüfungen in 19 Testdateien,
die Typprüfung der 26 betroffenen Dateien und die Strukturprüfungen für
KI und Engine sind bestanden. Die 38 Fälle zur Rettung vor dem Pflichtziehen
bestanden zusätzlich mit der im Speicher eingesetzten KI-Sicht aus
`84137f8a8c` einschließlich des öffentlichen Aktionszählers. Die Teststellungen
belegen die Bindung an die legale Aktion, die Folgewirkung und das Replay. Für reine Information
und weitere mögliche Umwandlungen der Marker gibt es keinen eigenen
gemeinsamen Preis. Die stärkere Spielweise bleibt offen.

### Einzelabnahme des Zugabschlusses

**Abgenommen auf `80beaebb25`.** Ein Zugende in der Vorschau beantwortet
die Frage, was der Runner bei dieser Fortsetzung vorfände. Ob die Korp
das Aktionsfenster jetzt schließen darf, entscheiden die aktuellen
Angebote und die [Abschlussbestätigung](turn-campaign-planner.md#75-zugabschluss).
Beide Bots brauchen dafür bei null Klicks die ausdrückliche Ablehnung
aller anderen Angebote durch die zuständigen Module. Ein offener
Restklick sperrt den regulären Abschluss weiterhin.

**Was Maestro zusätzlich erfährt.** Die [Abschlussauskunft](../../../packages/ai/src/plans/corp-turn-completion.ts)
zählt die legalen Angebote der erreichten Stellung vor der Auswahl
von Fortsetzungen. Sie zeigt die fällige Zahlung, zweckgebundene
Credits und den Handüberhang. So bleibt nach Grundgeld eine mögliche
Zusatzaktion aus *Bitte niemanden würgen* sichtbar, auch wenn die Suche
diese Aktivierung nicht fortsetzen kann. Dieser Weg erhält vorerst
keinen Endpreis. Nach dem echten Geldklick lösen beide Bots die
Zusatzaktion über die Wirtschaft ein. Bei der *Sicherheitsnetz-Optimierung*
stehen vier kostenlose Wertungsvarianten offen. Beide Bots werten vor
dem Zugende. Die freiwillige Aktivierung einer eingebauten Karte bleibt
gesondert bewertbar. Abwarten berücksichtigt nur die inaktive Karte.

**Welche Folgen belegt sind.**

- Bei sechs bekannten Nicht-Agenden im HQ und einem Limit von fünf
  prüft die [Engine](corp-agenda-risk-projection.md) nach dem letzten
  Geldklick alle sechs Abwürfe. Im geprüften Fall geht das gemeinsame
  Risiko in den Preis ein. Eine Agenda in der Hand lässt die Auswahl
  offen. Bei sieben Karten reicht Grundgeld ebenfalls nicht für diesen
  Nachweis. Nach einem ICE-Einbau vor F&E genügt ein Abwurf. Die Engine zieht
  den fälligen Credit genau einmal ab. Über offene Zahlungen entscheidet
  weiterhin das zuständige Planmodul. Den Abwurf selbst
  wählt die Handplanung am neuen Zustand.
- Der Kauf aus *Projekt Metaframe* und das Regelende heißen beide
  `end_turn`. Auch bei umgekehrter Angebotsreihenfolge bleibt der
  [Kauf bei der Verteidigung](corp-plan-contracts.md#wertungsgebundener-fortstärkekauf-am-zugende).
  Nur das Regelende erhält die Bestätigung. Sie erlischt auch dann, wenn
  die Engine im nächsten Zug die gleiche Aktionskennung ausgibt.
- Nach dem Einbau der *Datenmaurer* über *Edgerunner-Zeitarbeiter* bleiben
  beim Passen alle vier Klicks erhalten. Die Verteidigung meldete bei
  fehlender Finanzierung einen Bedarf. Die Planung behandelte ihn
  irrtümlich als ausführbaren Einbau. Beiden Bots fehlte dadurch ein
  zulässiger Schritt. Jetzt prüft die Planung, [welcher Einbau möglich ist](corp-plan-contracts.md#zugabschluss-und-auslaufende-einbauaktionen).
  Bei fünf Credits bauen beide den *Feuerwall* ein. Bei *Fels ist stark*
  fehlt ein Credit. In dieser Stellung lehnt die Verteidigung alle
  Einbauziele ab. Beide Bots geben die zwei gebundenen Aktionen auf
  und behalten die zwei regulären Klicks. Weder Pass noch Verzicht
  schließen den Zug.

**Nachweise und Grenze.** Die [neuen Gegenproben](../../../packages/ai/src/simulation/meister-turn-completion.native.test.ts)
prüfen auch die reale Auswahl, verdeckte Gegenkarten und Replay.
Die [Übergänge der Engine](../../../packages/ai/src/runtime/corp-turn-completion.native.test.ts)
decken bezahlte und unbezahlbare Pflichten sowie eine mögliche Reaktion
des Runners ab. In der [mehrzügigen Wertungsprobe](../../../packages/ai/src/simulation/meister-mixed-hq.native.test.ts)
entwickelt Maestro die Agenda zweimal, schließt den Zug und setzt
nach dem Runner-Zug und dem Pflichtziehen dasselbe Vorhaben fort.
Drei weitere Entwicklungen und die Wertung gelingen mit und ohne
Plangedächtnis. Die nächsten Schritte werden am neuen Angebot gebunden.

Auf `eeb72c3065` bestanden 253 gezielte Tests. Nach der parallelen
Aufteilung der Engine bestanden auf `80beaebb25` die 58 vom Abgleich
betroffenen Tests, die gezielte Typprüfung von 30 Dateien und die
Strukturprüfungen für KI und Engine.
Die Wirkung auf Spielstärke und Antwortzeiten ist offen.

### Umstellung aller zehn Planmodule

Für die [Bestandsaufnahme](#bestandsaufnahme-der-zehn-module) vom
[aktiven Aufruf](../../../packages/ai/src/runtime/plan-first-live-runtime.ts)
über [Kernmodule](../../../packages/ai/src/plans/corp-core-plan-modules.ts),
[taktische Module](../../../packages/ai/src/plans/corp-tactical-plan-modules.ts)
und [Zugabschluss](../../../packages/ai/src/plans/turn-completion-plan-module.ts) bis zur [Abdeckung der Aktionsfamilien](../../../packages/ai/src/plans/corp-turn-planning-coverage.ts)
gehen. Für jede produktive Aufgabe die Erzeuger und Nutzer der Auskunft,
die Filter vor dem Vergleich, die Vorschau und den Ausführer zuordnen.
Die Zuordnung im Code mit den tatsächlich aufgerufenen Wegen abgleichen.
Auch Hilfsfunktionen außerhalb der Moduldatei, Unterstützungsaufträge,
Reaktionen, Auswahlen und Bedürfnisse ohne eigene Aktion erfassen.
`corp.maestro_action` separat als Ausführer prüfen. Er ist kein elftes
Fachmodul und seine Bindung ersetzt keine fehlende Fachauskunft.

**Danach jeweils ein Modul vollständig bearbeiten.** Die
[Arbeitstabelle](#aufgaben-der-zehn-planmodule) beginnt mit den drei
Teilständen. Die Handplanung liefert den ersten durchgehenden Fall vom
Nachzug bis zur Verwendung oder zum Abwurf. Wirtschaft und Wertung
nutzen dieselben Stellungen für Zahlungs- und Fristfragen. Verteidigung
und Wertungsfort teilen die Abwehrstellung mit der Wertung. Fallen,
Bestrafung, Virusdruck und Zugabschluss folgen mit den dort genannten
Abhängigkeiten. Hängt die Abnahme von einem späteren Modul ab, bleibt
die Übergabe bei beiden offen. Am nächsten Modul weiterarbeiten und
die gemeinsame Gegenprobe nachholen, sobald beide Seiten bereit sind.

Für jeden fachlich unterschiedlichen Weg gelten dieselben Aufgaben.

1. **Vor der Vorauswahl beginnen.** Aus Sicht der Corp die legalen
   Einstiege, Ziele und zulässigen Varianten ermitteln. Je Weg den
   ersten Ausschluss samt Grund verfolgen. Echte Pflichten, fehlende
   Finanzierung, fehlendes Wissen, Modulpräferenz und Suchgrenze getrennt
   behandeln. Ein zeitweise unbezahlbares Ziel kann einen ausführbaren
   Vorbereitungsweg haben. Den späteren Bedarf ohne vorweggenommene
   Aktionsbindung beschreiben.
2. **Beide Verwendungen trennen.** Gemeinsame Fakten an der zuständigen
   Quelle berechnen. Oldboys Vorrang und Empfehlung erhalten. Für Maestro
   zu jedem freien Weg Ziel, Empfänger, Ort, Frist, Ausgangswert und
   Änderung mit Einheit, Quelle, Kostenfolge, Bindungen, Konflikten und
   Gewissheit liefern. Eine Empfehlung darf Referenz und Suchreihenfolge
   beeinflussen. Auch zurückgestellte Wege bleiben für Maestro zugänglich.
   Die Empfehlung selbst trägt nichts zum Wert einer Alternative bei.
3. **Auch fremde Wege beurteilen.** Nach einer zulässigen Projektion
   und nach dem echten Schritt aus der jeweiligen Sicht neu ermitteln,
   was noch möglich ist. Auch Wege ohne Modulempfehlung brauchen
   dieselbe fachliche Prüfung. Für mehrzügige Vorhaben
   Ziel, verbleibende Mittel und Verfallsgrund mitführen. Bei einer
   [Beobachtungsgrenze](turn-campaign-planner.md#72-grenzaktion-statt-scheinfortsetzung)
   die Bedingung festhalten und erst nach der Beobachtung neu entscheiden.
4. **Bis zur Verwendung verfolgen.** Die Auskunft muss nachweisbar den
   freien Vergleich oder die zuständige gebundene Entscheidung erreichen.
   Die gewählte Planinstanz, ihren Schritt, die konkrete Aktion und die
   tatsächliche Folge prüfen. Der Anschluss an die bestehenden Nutzer
   gehört zur Umstellung. Dazu kann eine Änderung im Zugplaner nötig
   sein. Bessere Auskünfte können bereits die Wahl ändern.

**Die erste Abweichung entscheidet über die Zuständigkeit.** Fehlt etwa
eine Geldquelle in der Auskunft oder geht ihr Zahlungszeitpunkt auf
dem Weg zum Vergleich verloren, gehört die Korrektur zur Umstellung.
Erhält der Vergleich die vollständige Auskunft und gewichtet die frühere
Zahlung ungünstig, bleibt der Fall für die Bewertung erhalten. Erreicht
die Suche eine angebotene Fortsetzung wegen ihrer Besuchsgrenze nicht
oder weicht die Ausführung trotz gültiger Übergabe ab, den Fall für
Schritt 4 festhalten. Keine dieser Lücken mit zusätzlichen Modulpunkten
oder einer Sonderregel für die Stellung ausgleichen.

**Einzelabnahme.** Für jede erfasste Aufgabe am aktuellen Stand belegen,
welcher Weg bereits vertragsgemäß arbeitet, welcher angepasst wurde und
wo noch ein Nachweis fehlt. Fachlich gleiche Fälle dürfen denselben
Beleg nutzen. Pro unterschiedlichem Entscheidungsgrund einen passenden
[Fall und Gegenfall](../../runbooks/corp-plan-module-review.md#konkrete-gegenproben-je-modul)
vom Angebot bis zur Folge prüfen. Eine begründete fachliche Grenze ist
zulässig. Solange eine nötige Auskunft ungenutzt bleibt, eine Empfehlung
einen freien Weg sperrt oder eine Lücke ungeklärt ist, bleibt die Aufgabe
offen. Bei reiner Ausführung Gültigkeit und Wegfall der Bindung nachweisen.

Je Modul in der Arbeitstabelle Stand, abgedeckte Aufgaben, Beleg und
verbleibende Lücken nachführen. Zum Beleg gehören die geprüfte Fassung,
die erste Abweichung oder bestätigte Gleichheit bei beiden Bots, die
Folgewirkung und die Gegenprobe. Die drei ursprünglichen Teilstände und
frühere Modulprüfungen zählen nur für die tatsächlich belegten Wege.
Erst wenn alle Aufgaben zugeordnet und alle nötigen Übergaben belegt
sind, das Modul als abgenommen führen.

### Gemeinsame Abnahme aller zehn Module

**[Technisch abgenommen](#ergebnis-der-gemeinsamen-abnahme).** Der
[erste Prüflauf](#gemeinsame-prüfung-auf-main) ergab vier offene Übergaben.
Die [Nachprüfung](#nachprüfung-der-vier-übergaben) bestätigt ihre Korrektur.
Der abschließende Vergleich erweiterte die Auskunft über zurückgestellte
Einbauorte und den noch ausstehenden Abwurf.
Für unveränderte Pfade bleiben die Belege gültig. Die noch offenen
strategischen Preise für Quellenverlust, Fortnutzung und Risiko gehören
in die Siegplanung und den anschließenden Vergleich.

**Die gemeinsame Abnahme sichert die Alternativen für die
[mehrzügige Siegplanung](#zusammenarbeit-mit-first-blood).** Alle Fälle auf demselben
Entwicklungsstand prüfen. Sicht, Vorgeschichte, Plangedächtnis und
Zufallsstand festhalten. Jeweils nur die untersuchte Voraussetzung
ändern. Den [Vergleichsstand nach sieben Modulen](#vergleichsstand-nach-sieben-modulen)
an denselben fünf Fallgruppen erneut prüfen.
Die [Schlussgruppe](#umfang-und-trennung-der-schlussgruppe)
bleibt unberührt.

- **Angebote und Einfluss der Vorauswahl.** Von den aktuellen
  `LegalActions` aus die fachlich verschiedenen Wege vor und nach den
  Filtern mit den besuchten, ausgelassenen und bewerteten Wegen abgleichen.
  Nur Empfehlung, Rang oder sachlich bedeutungslose Reihenfolge variieren.
  Beim freien Einstieg darf dadurch kein Weg fachlich verschwinden.
  Bei festen Enden, Bindungen, Fakten und Referenz müssen Preis, Rangfolge
  und Wahl gleich bleiben. Eine echte Kosten- oder Friständerung muss
  dagegen am richtigen Weg ankommen. Mehrere Bindungen desselben Befehls
  erhalten keine zusätzlichen Stimmen.
- **Konkurrierende Zwecke.** Nachzug, Einkommen, Agenda und Abwehr am
  selben letzten Klick vergleichen. Ein Fort kann nicht zugleich frei
  und durch eine Falle belegt sein. In [004/22](#was-die-corp-in-00422-wissen-konnte)
  prüfen, ob nach der Abwehr noch genug Geld für die Bestrafung bleibt. Jeweils
  auch die umgekehrte Reihenfolge oder den Wegfall der Voraussetzung
  prüfen. Credits, Klicks, ICE und Wirkungen jeweils nur einmal anrechnen.
- **Ausführung und Wissen.** Oldboy und Maestro getrennt entscheiden
  lassen. Bei unveränderten Fakten Oldboys bisherige Auswahl belegen,
  gemeinsame Sachkorrekturen für beide ausweisen. Freie Wahl und
  vorgegebenen Gegenweg bis zum selben fachlichen Ereignis verfolgen.
  Bei gleicher Sicht und gleichem Zufallsstand müssen Änderungen an
  unbekannten Karten die Auskünfte und die Wahl unverändert lassen.
  Nur aktuelle, gültig gebundene Aktionen an `applyAction` geben.
  Veraltete Angebote, weggefallene Ziele und Pflichtfenster prüfen.
  Mit und ohne zusätzliche Diagnose müssen Wahl und Zufallsverbrauch
  übereinstimmen. Eine Vorschau darf den echten Spielzustand und dessen
  Zufallsstand nicht verändern. Replay und StateHash müssen für die
  ausgespielten Folgen stimmen.

Bei einer Lücke zuerst die zuständige Auskunft oder Übergabe korrigieren
und die betroffenen Nachweise erneuern. Für den Abschluss zählt,
dass die Entscheidung auf vollständigen, belastbaren Angaben beruht.
Ein Wechsel der Aktion oder ein Spielstärkegewinn ist dafür kein
Erfordernis. Die [Fragen des Gesamtkatalogs](#strategischer-gesamtkatalog-als-zentrales-arbeitsprinzip)
gelten danach weiter für die Bewertung.

#### Sechs Anforderungen aus TRQ 20

**Prüfgrundlage für Maestro.** In `match_9a2d1abb2eccd526` spielte
*TRQ 20 – Poison Pill – Olivia / Misleading* gegen *R&D Express*.
Der Runner gewann 9:0 bei zwölf erfolgreichen Runs. Von 63 regulären
Corp-Klicks gingen 41 an Grundgeld, 20 an Installationen und zwei an
die Entwicklung von Fallen. Die Corp zog 21 Pflichtkarten, spielte keine
Operation und installierte keine Agenda. Die Zahlen beschreiben diese
Partie. Eine Zielquote für bestimmte Aktionen lässt sich daraus nicht ableiten.

Die 132 aufgezeichneten KI-Entscheidungen und die Gegenproben mit der Engine
belegen die damalige Auswahl und die Ausführbarkeit einzelner Folgen.
**Die Nachprüfung ist teilweise abgeschlossen.** Insbesondere den
[freien Nachzug](#freier-nachzug-im-handmodul) und den riskanten
Agendaeinbau erneut prüfen. Eine zugelassene Alternative, eine geänderte
Wahl und ein besseres Spielergebnis sind drei getrennte Nachweise.

1. **Auch ohne laufenden Suchauftrag ziehen können.** Bei 30 hatte die
   Corp neun Credits, drei Klicks, zwei Handkarten, keine Agenda und
   34 Karten in F&E. Die Engine erlaubte drei Nachzüge bis zum Handlimit
   von fünf. Maestro nahm dreimal Geld. In der gesamten Partie schied
   der Grundnachzug 34-mal mangels konkreten Planbedarfs und 29-mal
   wegen der erwarteten Handbelegung aus. Das Handmodul muss bei
   freier Wahl schon den ersten Nachzug neben Grundgeld anbieten.
   Neben Soforteinnahmen zählen erreichbare Siegwege, fehlende Komponenten
   im bekannten Restbestand, nutzbare Folgeaktionen, Handplatz, HQ-Risiko
   und die Reserve für den Pflichtzug. Nach jeder aufgedeckten Karte neu
   planen. **Gegenproben.** Bei gleicher Sicht die unbekannte oberste
   Karte wechseln. Erst nach dem Ziehen darf ihr Inhalt die Wahl ändern.
   Eine ausgeschöpfte Kartenfamilie, eine volle Hand mit und ohne
   rechtzeitige Entlastung und drohenden Deckverlust getrennt prüfen.

2. **Aus erreichbaren Karten neue Pläne bilden.** In 56 von 57
   Entscheidungen mit spielbaren *Externen Sicherungen* fehlte ein
   anfordernder Plan. Bei 75 blieb sie im Angebot. Bei 128
   bestätigte die Engine die Folge aus Rückholung der *Sirene*, Einbau
   samt Rez in Fort 2 und *Banpei* als drittem ICE. Von 19 Credits blieben
   14 vor Umleitung und weiteren Rezkosten. Die Kartenhinweise beschreiben
   allgemeine Fähigkeiten und Bedingungen. First Blood verbindet sie
   mit den Partnern im Deck. Maestro muss aus dem aktuellen Archiv,
   den legalen Auswahlzielen und dem bedrohten Fort selbst einen
   [Umleitungsplan](#von-den-ki-hints-zur-deckstrategie-am-beispiel-der-sirene)
   entwickeln können. **Gegenproben.** Ohne gültiges Ziel entfällt die
   Rückholung dieses Partners. Mit einem Klick weniger bleibt der
   Zweischritt prüfbar. Ohne freien Credit für die Umleitung oder bei
   direktem Angriff auf die Sirene darf er keinen Schutz für HQ zusagen.

3. **Den Zweck eines weiteren Forts benennen.** Bei 26 und 54 den Neubau
   gegen Verstärkung und Wiederverwendung prüfen. Bei 54 waren Fort 2
   und 3 noch unbelegt. Dasselbe ICE konnte für einen Credit mehr vor
   eines dieser Forts oder vor F&E. Der Neubau gewann bei gleichem Wert
   über den freien Credit. Maestro muss für jedes Ziel den zusätzlichen
   Schutz gegen das sichtbare Rig, den finanzierbaren Rez, die mögliche
   Belegung und die nächste Verwendung vergleichen. **Gegenproben.**
   Einen belegten Standort, einen zweiten unabhängigen Zweck und einen
   durch den gesparten Credit erst bezahlbaren Rez einzeln variieren.
   Ein weiteres Fort kann sinnvoll sein. Eine fehlende Schutzschätzung
   darf keinen Gleichstand der Schutzwirkung begründen.

4. **Vom Fortbau zur Wertung übergehen.** Bei 104, 109, 114 und 119
   verteilte Maestro jeweils ein zweites ICE auf die Forts 1 bis 4.
   Bei 114 und 119 bestätigte die Engine jeweils *Hauptquartier-Verlegung*
   in Fort 2 und zwei Entwicklungen. Sechs beziehungsweise sieben Credits
   blieben. *Haunting Inquisition* war gerezzt, *Keeper* für vier Credits
   bezahlbar. Die Wertungsplanung muss diesen Versuch samt verbleibenden
   zwei Entwicklungen und Runner-Antwort mit weiterem Ausbau und Verbleib
   im HQ bis zum frühesten Wertungstermin vergleichen. **Gegenproben.**
   Schutzkosten, verfügbare Klicks und sichtbare Durchbruchskosten einzeln
   ändern. Ein legaler riskanter Versuch bleibt als solcher erkennbar.
   Ein Run dazwischen kann die Wertung verhindern.

5. **Den bleibenden Nutzen eines Rez berücksichtigen.** Bei 49, 70 und
   126 schied der Rez des *Datenwalls* vor F&E wegen unbekannten
   Ressourcentauschs aus. Bei 126 waren 19 Credits vorhanden, der Rez
   kostete einen. Verteidigung muss Rez und Verzicht mit aktuellem
   Mehrfachzugriff, verfügbaren Icebreaker-Guthaben, Kosten des nächsten
   Runs und konkurrierenden Ausgaben vergleichen. **Gegenproben.**
   Erschöpfte und volle Guthaben, dauerhaft kostenlose Passage und
   einen dadurch verlorenen eigenen Wertungstermin gegenüberstellen.
   Ungeklärte Kosten offen ausweisen. Ein sicherer Stopp ist nicht belegt.

6. **Eine drohende Niederlage vor dem Zugende neu berechnen.** Bei 128
   galt von 23 legalen Aktionen nur Grundgeld als produktiv.
   Nach Geld, *Banpei* vor HQ und Geld lagen bei sechs Runner-Punkten
   zwei Agenden unter vier HQ-Karten. Drei verschiedene Zugriffe trafen
   damit bei erfolgreichem Durchbruch sicher eine siegbringende Agenda.
   Maestro muss die Gefahr vor jeder Handänderung und für die resultierende
   Stellung prüfen. Die Engine erlaubte bei 128 auch, je eine Agenda in
   Fort 2 und Fort 1 einzubauen und *Banpei* vor Fort 2 zu legen. Es blieben
   17 Credits. Diese Verteilung,
   die Umleitung aus Fall 2 und die direkte HQ-Abwehr bis zur nächsten
   Runner-Antwort vergleichen. **Gegenproben.** Bei zwei Zugriffen auf
   vier Karten oder nur einer Agenda unter vier entfällt die Garantie.
   Bei sicher gestopptem Run entfällt der Zugriff. Bei Verlagerung die
   neuen Angriffsziele mitbewerten. Keine der Alternativen beweist einen Sieg.

**Lokale Teilabnahme vom 02.01.2027.** Die Lieferung auf Basis
`ad60141a67` ändert die Fortrechnung, die Begründung einer Rez-Ablehnung
und die Priorität beim Schutz der Zentralen. 23 gezielte Prüfungen am
zusammengeführten Stand bestanden, darunter der inzwischen auf 17
gemessene Angebote korrigierte Vergleich im Mittelspiel. Die Prüfung
der Quellstruktur, der Erreichbarkeit und der Karten-IDs war unauffällig.
Die Entwicklungsstellungen prüfen einzelne Aussagen. Nur die drei
Rez-Fenster wurden zusätzlich aus der Originalpartie neu entschieden.

- **Nachzug und Wertungsversuch (1 und 4).** Bei zwei Handkarten und
  34 Karten in F&E erreichen Nachzug und Grundgeld den Vergleich. Sechs
  Agenden und 16 ICE bleiben im Deck. Beide Wege erhalten −9, Maestro
  und Oldboy nehmen Geld. Der Wechsel der unbekannten obersten Karte
  ändert die Wahl nicht. Offen bleibt der Nutzen einer gezogenen
  Siegkomponente ohne bereits belegte Anschlusswertung. Beim
  Wertungsversuch bleiben sechs bzw. sieben Credits. Akute HQ-Gefahr
  verdrängt den Einbau bereits bei der Priorisierung. Ohne sie wird er
  verglichen, im Gegenfall gewinnt der Schutz von F&E.
- **Rückholung (2) bleibt offen.** Die kontrollierte Folge über die
  Sirene ist mit 14 Restcredits ausführbar. In der freien Wahl fehlt
  der anfordernde Plan. Die Prognose muss die konkrete Archivkarte
  durch Auswahl und Einbau binden und den Preis je Umleitung sowie
  direkten Angriff und Verlust der Sirene vor dem nächsten HQ-Run
  gemeinsam bewerten.
- **Fortreserve (3).** Bei Bedarf für die zweite Agenda und ohne
  zurückgehaltenes ICE zählt die Wahrscheinlichkeit zweier Agendazüge
  ohne Zurücklegen. Sie bleibt berechenbar, auch wenn die Schutzwirkung
  von *Homewrecker* und *Rex* als Ersatz unbekannt ist. Dadurch entfällt
  ein falscher Gleichstand. Die Geldwahl im Kontrollfall bleibt gleich.
- **Datenwall (5).** Bei 49 und 70 erkennt die Verteidigung jetzt den
  kostenlosen Durchbruch trotz kostenpflichtigem Rez. Bei 126 mit
  mehreren ICE bleibt der Ressourcentausch ungeklärt. Maestro verzichtet
  in allen drei Originalstellungen weiter auf den Rez. In der separaten
  Gegenprobe verbraucht der erste Run den letzten wiederkehrenden Credit
  und der zweite einen normalen Credit.
- **HQ-Risiko (6).** Bei sicherem Zugang erhält eine unvermeidliche
  siegbringende Punktemenge Vorrang vor einem möglichen Treffer. Zwei
  Agenden unter vier HQ-Karten bei drei verschiedenen Zugriffen belegen
  den Fall. Bei einem Interface oder einer Agenda weniger oder einem
  gestoppten Run entfällt die Garantie. Die kontrollierte Verlagerung
  beider Agenden schafft zwei neue Angriffsziele. Der umfassende
  Vergleich mit der Rückholung aus Fall 2 bleibt offen.

**Fortbau und Wertung (02.01.2027).** Maestro vergleicht auch nach der
Eröffnung ein freies Fort für eine konkrete HQ-Agenda. Maßgeblich sind
die gemeinsame Rez-Rechnung, der Wertungstermin und das Zugriffsrisiko
nach einem Sparzug des Runners. Für denselben Platz zählt höchstens eine
Nutzung. Mit dem Einbau übernimmt die Wertungsrechnung. Bei unverändertem
Punkterisiko kann ein zweiter kostenpflichtiger Durchbruch den Ausschlag
gegenüber Geldnehmen geben. Verbrauchte Brecherguthaben bleiben verbraucht.

In 13 zugeordneten Niederlagen gab es 94 Züge mit Agenda in HQ und einem
leeren Fort mit ICE, aber nur acht Einbauten. Häufigste historische
Preislücke war der Agendaeinbau (606 Kartenentscheidungen ohne Projektpreis).
In TRQ 20 blockierte zusätzlich ein Trace mit Runsperre am HQ den Vergleich
der Alternativen. Für die Obergrenze des Zugriffs darf dieser Trace scheitern.
In den nachgestellten Corp-Sichten wählt Maestro bei 104 und 114 die Agenda
in Fort 2, bei 119 in Fort 1 und bei 109 zunächst Geld. Alle drei Einbauten
bleiben angreifbar. In TRQ 12 bleiben 40 (F&E) und 84 (Archiv) unverändert.
Eine eigene Engine-Prüfung mit aussetzendem Runner zeigt Fortbau, Einbau und
Wertung. Die Archiv-Rückholung bleibt offen. Die Externen Sicherungen hatten
in 56 von 57 Entscheidungen keinen anfordernden Plan.

**Gemeinsames Abnahmekriterium.** Für jede Stellung vom damaligen
Wissensstand aus festhalten, welche legale Folge das zuständige Modul
anbietet, welche Schritte die Engine bestätigt und welche Alternativen
Maestro tatsächlich vergleicht. Für jeden ausgeschiedenen Weg die erste
entscheidende Stelle und den sachlichen Grund belegen. Bei 30 und 128
meldete die Abdeckung jeweils 100 Prozent, obwohl nur Grundgeld als
produktiv galt. Ein fehlender anfordernder Plan allein rechtfertigt den
Ausschluss eines eigenständigen Wegs nicht. Zuerst Lücken im Angebot und
in den Folgeaktionen schließen. Erst danach die Bewertung anhand derselben
Stellungen und Gegenproben abstimmen. Die Anforderungen gelten auch bei
anderen Karten mit gleicher Funktion und bei neuen Decks.

#### Schutz bis zur Wertung in TRQ 18

In `match_110eb09b79038ca6` verlor Maestro 0:7. Zwei Agenden waren
sofort frei erreichbar. Beim KI-Finanzvorstand reichte *Hilfe von innen*
gegen die einzige Zwickmühle. [Defense](corp-agenda-risk-projection.md#belastbarkeit-eines-wertungsforts)
prüft jetzt, ob der Schutz bis zur Wertung hält, wenn der Runner
das erste ICE überspringt. Maestro kennt die verdeckte Runner-Hand nicht.

Für neun Entscheidungen wurden die gespeicherte Corp-Sicht und der
Planstand mit einer nachgestellten Engine-Vorschau und abgeglichenen
legalen Aktionen geprüft. Die [kontrollierten Fortsetzungen](../../../packages/ai/src/simulation/meister-fort-protection.native.test.ts)
beginnen jeweils an der genannten Stellung.

- **3 und 5.** Statt der offenen Virus-Brutstätte kommt der Datenwall 2.0
  vor HQ. Die Agenda bleibt bis Zugende in HQ. Ist sie bereits eingebaut,
  hat in 5 der entscheidende Schutz von F&E weiterhin Vorrang.
- **9 und 10.** Statt der offenen ICE-Transmutation nimmt Maestro Geld.
  Liegt sie bereits aus, legt er das Hunderudel davor. Im direkten Run
  aktiviert er es für seine letzten fünf Credits und stoppt den Runner.
  Für den gleichzeitigen Schutz von F&E fehlen zwei Credits.
- **29 und 30.** Coyote kommt außen vor die Zwickmühle. In der freien
  Folge ab 29 baut Maestro die Agenda noch im selben Zug ein. Coyote
  kann die Umgehung verbrauchen. Seine Subroutine beendet keinen Run.
- **33 und 35.** Die zweite Zwickmühle gewinnt gegen Geld und Entwicklung.
  Nach dem Einbau in 35 reichen sieben Credits für beide Aktivierungen
  und drei Entwicklungen. Ein zusätzlicher Rez auf F&E könnte die Wertung
  verzögern. Im kontrollierten Run aktiviert Maestro beide ICE, stoppt
  den Runner und wertet nach dessen Zugende. Mit sichtbarem Codeknacker
  oder zu wenig Geld gewinnt der Geldklick. Bei **37** bleibt der Verzicht
  auf den wirkungslosen Einzel-Rez richtig.
- **Gegenprobe mit zwei ICE-Typen.** Bei zwölf Credits und einem
  zusätzlichen Datenwall 2.0 in HQ bevorzugt Maestro die Kombination
  aus Wall und Code Gate. Mit sichtbarer *Korrosion* entfällt der Vorteil.

Die Stellungen belegen die jeweilige Entscheidung und die geprüften
Folgen. Wie oft Maestro gegen unterschiedliche Runner tatsächlich wertet,
bleibt offen.

#### Fort und Beschleunigung bei Neon Escrow

In `match_e1bb9a7071f45d8c` gewann R&D Express 8:4. Für 24 einzelne
Entscheidungen wurden die Corp-Sicht, der vorherige Planstand sowie die
legalen Aktionen und Kosten abgeglichen. Gegenüber der Nachstellung auf
`b98eb3ed84` ändern sich zehn erste Aktionen. Schon die Ausgangsfassung
weicht bei 38, 78 und 104 vom gespielten Zug ab. Die Stellungen sind
unabhängig voneinander. Eine geänderte 57 führt also nicht zur alten 59.

- **Fortschutz.** Bei 59 bleibt die zweite Agenda in HQ, bei 77 auch
  *Feindliche Übernahme*. Bei 103 nimmt Maestro zunächst Geld, bei 104
  legt er den Datenwall 2.0 vor F&E. Bei 16 und 37 bleibt der geschützte
  Einbau von *Personalabbau* erhalten. In der Gegenprobe mit demselben
  Wall und Code Gate kippt die Wahl durch sichtbare Brecher und Guthaben.
  Maßgeblich ist der [bezahlbare Weg durchs Fort](corp-agenda-risk-projection.md#belastbarkeit-eines-wertungsforts).
- **Vorbereitung.** Bei 31 und 57 entwickelt Maestro *Scheinoperationen*.
  Bei 89 kommt *Niederlassung Chicago* ins Fort, bei 122 und 127
  *Scheinoperationen* anstelle von Nachtschicht bzw. BBS-Flüsterkampagne.
  Die [Vorbereitung](corp-plan-contracts.md#deckstrategie-für-finanzierte-wertungsforts-und-markentransfer)
  stützt sich auf Kartenfunktionen, erreichbare Termine und den bekannten
  Restbestand. In der Gegenprobe zu Chicago genügen sechs Credits und drei
  Folgeklicks. Mit fünf Credits oder zwei Klicks entfällt der Vorschuss.
- **Rez bei 119.** Mit 26 Credits aktiviert Maestro die Zwickmühle vor
  F&E. Im nachgestellten Run genügen sechs Credits für sie und *Keeper*.
  Von 13 Runner-Credits bleiben sieben. Mit fünf Corp-Credits spart
  Maestro für *Keeper*, dem Runner bleiben neun. Der zusätzliche Preis
  garantiert keinen Stopp.

**Kontrollierte Fortsetzungen.** Der Runner passt, die nächste Pflichtkarte
ist vorgegeben. Ab 57 bleibt *Projekt Zürich* zunächst in HQ. Mit zwei
vorbereiteten Marken, Teamumstrukturierung und Transfer gelingt die Wertung
im Folgezug. Ab 89 nutzt Maestro Chicago für *Feindliche Übernahme*. Im
Original kam dort der Transaktionsfälscher. Ab 127 entwickelt er zweimal
und wertet nach dem passenden Nachzug mit Teamumstrukturierung und
Transaktionsfälscher. Die vorbereiteten Marken braucht diese Folge nicht.
Engine, Replay und Zustandsvergleich bestätigen die geprüften Abläufe.
Von 58 gezielten Prüfungen bestehen 55, darunter alle neun neuen Fälle.
Die drei Abweichungen zur zweiten F&E-Priorität mit Codeknacker bei
drei oder vier Credits treten bereits auf dem unveränderten Ausgangsstand auf.

**Offen.** Bei 133 behält HQ Vorrang. Bei 105 und 134 liegen mehrere
Alternativen gemeinsam vorn. Die Gleichstandsregel behält den schwächeren
Agendaeinbau bei, in 134 verdrängt er weiterhin die BBS-Flüsterkampagne.
Bei 135 fehlt der Entwicklung ein bewertetes Projekt. Vor weiterem
Feintuning Angebot, Preis und endgültige Auswahl getrennt prüfen. Neue
Partien sollen Gegenbeispiele und bisher ungenutzte Decks liefern.
Eine gelernte Bewertung lässt sich daran später im direkten Vergleich
prüfen. Die Nachstellungen allein belegen keine höhere Siegquote.

#### Drei Prüfstellungen aus Golden Loop

Die [Partie gegen R&D Express](#golden-loop-gegen-rd-express) mit den
folgenden Gegenproben auf dem gemeinsamen Stand aller zehn Module
wiederholen. Je Fall die erste Abweichung zur aufgezeichneten Planung,
die bewerteten Alternativen und die ausgeführte Folge festhalten.

1. **Sofortige Wertung · [geprüft und korrigiert](#sofortige-wertung-nach-freiem-einkommen).**
   Bei [Entscheidungen 74 und 80](#ein-credit-zur-sofortigen-wertung)
   prüfen, ob eine sichtbare Agenda vor der nächsten Runner-Aktion
   vollständig wertbar ist. Geldklick, Einbau, Entwicklung und kostenlose
   Wertung in beiden Stellungen bis zum Punkt nachweisen. Den Druck auf
   HQ getrennt variieren. Die Folge muss bei gedeckten Kosten und Klicks
   auch ohne diesen Druck in den Vergleich gelangen. Mit einem Klick
   weniger oder einem zusätzlich benötigten Marker darf die gleiche
   Folge keinen Punkt versprechen.
2. **Agenda in HQ behalten · [geprüft und korrigiert](#beschleunigung-beim-behalten-der-agenda).**
   Bei Entscheidung 5 für dieselbe Kopie den frühesten Termin im Fort
   und in HQ mit und ohne *Systematischen Stellenabbau* vergleichen.
   Bei sonst gleicher Stellung sechs und fünf verfügbare Credits im
   Folgezug prüfen. Einbau, Operation, Zielwahl und Entwicklung müssen
   zusammen bezahlbar sein. Das Risiko bis zum Folgezug für beide Orte
   getrennt ausweisen.
3. **Gesamtes Guthaben für HQ · [geprüft, Wahl beibehalten](#alle-credits-für-den-schutz-von-hq).**
   Bei Entscheidung 72 blieben Rez und Verzicht mit demselben
   sichtbaren Ausgangspunkt vergleichbar. Die Gegenproben trennen
   den Preis für den Zugang, Programmverluste, spätere Runs und eigene
   Wertungen. Bei der weiteren Bewertung den Fall mit bereits bekannter
   Agenda in HQ gesondert betrachten. Die Verteidigung berücksichtigt
   bislang nur die gebundene Wertungsreserve installierter Agenden.

Für die Abnahme zählt, dass die geprüften Wege mit ihren Bedingungen
und Kosten vergleichbar sind. Bei der späteren Bewertung prüfen, ob ein
anderer Preis auch die Entscheidungen in den Gegenfällen verbessert.

#### Vier Prüfstellungen aus TRQ 25

Die [Partie mit Gletscher und Erdferkel](#trq-25-mit-gletscher-und-erdferkel)
ergänzt die Wiederholung der gemeinsamen Abnahme. Die folgenden
Gegenproben sind Prüfaufträge. Die bereits ausgeführten Engine-Proben
stehen beim jeweiligen Befund. Alle Varianten vom bezeichneten
Entscheidungsstand aus der damaligen Corp-Sicht beginnen. Die erste
Abweichung zwischen legaler Folge, Modulvorschlag, Zulassung, besuchter
Fortsetzung, Bewertung und Ausführung festhalten.

| Prüfstellung | Gegenproben und Abnahmekriterium |
| --- | --- |
| 1 · [Wirksamer Schutz](#schutz-vom-gletscher-bis-zum-hq-finale) bei 49, 70, 77, 147 und [HQ-Finale](#erdferkel-und-hilfe-von-innen) bei 161 und 184–193 | Beim *Gletscher* null gegen einen verfügbaren Agendapunkt prüfen und den Punkteverlust ausweisen. Bei HQ jeweils nur eine Bedingung ändern. *Hilfe von innen* an oder aus, nur *Erdferkel*, nur äußeres ICE, beide zusammen, innerer *Rasierdraht* aktiv oder erst zu bezahlen. Bei 186 vier gegen drei Credits, danach einen weiteren Wall-Brecher zulassen, der kein Worm ist. Vorab-Rez und Reaktion auf einen Worm getrennt verfolgen. Für HQ und Fort 3 Zugang, möglichen zweiten Run und Restbudget nach jedem Fenster ausweisen. |
| 2 · [Braindance](#zwei-braindance-kampagnen) bei 68, 70, 75, 76 und 117 | Keine, eine oder beide Kampagnen bezahlen. Drei, vier und sechs tatsächliche Auszahlungen, frühen Trash und bewusstes Stehenlassen unterscheiden. Dieselbe Reserve nur einmal binden. Bei unbekannter Haltbarkeit die Annahme ausweisen und den nächsten sicheren Auszahlungszeitpunkt prüfen. |
| 3 · [Sirene](#sirene-und-die-wahl-des-forts) bei 3 und 117 | Soforteinbau, Aufschub mit ICE-Aufbau und bei 117 Fort 3 vergleichen. Reservierung für die Agenda einzeln variieren. Ungeschütztes Ziel, unbezahlbares ICE und wirksame Abwehr unter dem sichtbaren Rig unterscheiden. Direktangriff, Umleitung mit einem oder null freien Credits und erneute Nutzung nach überstandenem Run prüfen. |
| 4 · [Wertung vor dem Nachzug](#projektberater-vor-dem-letzten-pflichtzug) bei 100, 106, 111, 161 und 167 | Drei gegen zwei Klicks, 13 gegen 12 verfügbare Credits, mit und ohne *Projektberater*. Neues gegen bestehendes Fort sowie bei *ICE-Transmutation* die tatsächliche ICE-Auswahl prüfen. Für den *KI-Finanzvorstand* null gegen eine verbleibende Karte in F&E und die nächste freie Aktion vergleichen. Bei 115 und 171 den Verlust der Folge durch Abwurf ausweisen. |

Für die [offenen Übergaben](#was-vor-der-freigabe-fehlt) betreffen
Beschleunigung und Frist vor allem Punkt 3, Fortbelegung, benutzbare
Quellen und Abwurf Punkt 4. Bei Punkt 2 den tatsächlich erreichbaren
Schutz nach dem Aufbau mitprüfen. Die fehlende Fortsetzung beim
übersprungenen ICE und die angenommene Laufzeit der Kampagnen separat
verfolgen. Die Partie belegt keinen weiteren Fall der Auszahlung von
*Personalabbau* aus Punkt 1.

#### Sechs Prüfstellungen aus TRQ 24

Die [Partie mit Personalabbau und Datenmaurern](#trq-24-mit-personalabbau-und-datenmaurern)
verbindet Wertung, Wirtschaft, Handplanung, Verteidigung und Fortwahl.
Die sechs Entscheidungen auf demselben Stand aus der damaligen Corp-Sicht
wiederholen. Jeweils die erste Abweichung zwischen legaler Folge,
Modulauskunft, Zulassung, besuchter Fortsetzung, Bewertung und Ausführung
festhalten. Die [Ergebnisse](#personalabbau-und-fortbelegung) unterscheiden
die Zahlungszeitpunkte, den fortbestehenden Schutz und die Belegung.

| Entscheidung | Gegenprobe und erwartete Unterscheidung |
| --- | --- |
| [69](#vier-sofortige-wertungen-mit-personalabbau) | Sechs gegen fünf freie Credits bei drei Klicks. Nur sechs finanzieren die vollständige Folge vor der Auszahlung. Separat einen Klick streichen. |
| [75](#vier-sofortige-wertungen-mit-personalabbau) | Bei acht Credits keine, eine oder beide übrigen Agenden zurückmischen. Neben dem Geld auch die verbleibenden Punkte in HQ und das geänderte Risiko in F&E ausweisen. |
| [81](#vier-sofortige-wertungen-mit-personalabbau) | Bei zehn Credits den Schutzbedarf vor und nach der Wertung vergleichen. Dann Chicago vor dem Zug entfernen. Ohne andere Beschleunigung reichen drei Klicks ab HQ nicht. |
| [87](#vier-sofortige-wertungen-mit-personalabbau) | Vor dem freiwilligen Nachzug den sofortigen Abschluss mit Behalten oder Rückmischen der *Meeresarkologie* vergleichen. Nach dem Ziehen bei 88 fehlen für dieselbe Folge bereits die nötigen drei Klicks. |
| [30](#datenmaurer-bei-gleichstand-und-bei-fehlender-bewertung) | Freies Fort 1 und Neubau mit demselben Rez-Zeitpunkt vergleichen. Dann nur die Finanzierbarkeit des Walls ändern. Bei unveränderter Stellung die Angebotsreihenfolge tauschen. |
| [88](#datenmaurer-bei-gleichstand-und-bei-fehlender-bewertung) | Fort 2 einmal für eine tatsächlich erreichbare Wertung benötigen und einmal freigeben. Neubau und Einbau hinter ICE jeweils mit sofortigem und spätem Rez bis zum Abwurf und zur ersten Nutzung vergleichen. |

Für die Abnahme müssen die Folgen auch dann vergleichbar bleiben, wenn
ein anderes Modul sie bevorzugt. Weder das Rückmischen aller Agenden
noch ein bestimmter Einbauort ist als Sollzug vorgegeben. Bei den
HQ-Alternativen zusätzlich den [Informationsgewinn des Runners](#informationsgewinn-beim-zugriff-auf-hq)
getrennt vom Punktverlust erfassen.

#### Fünf Prüfstellungen aus TRQ 12

Die [Partie mit Weltherrschaft](#trq-12-gegen-rd-express) ergänzt die
gemeinsame Abnahme um eine Frage. Erkennt Maestro, wie lange ein Fort den
Runner mit den sichtbaren Mitteln aufhält und was die Corp in dieser Zeit
für die eigene Wertung erreichen kann? Den bisherigen Stand zeigt der
[Variantenvergleich](#vier-varianten-für-das-nächste-testspiel).
Zuerst die freie Entscheidung auf dem gemeinsamen Stand wiederholen.
Dann pro Durchlauf nur die genannte Bedingung ändern.

1. **Früher Fortbau · [38–40](#kristallwall-vor-dem-ersten-fort).**
   Den Kristallwall vor F&E und vor einem neuen Fort bis zum nächsten
   möglichen Agendaeinbau vergleichen. Einmal *Corrosion* einsatzbereit
   ergänzen und mit vollständig ausgerüstetem Runner wiederholen.
   Separat die unmittelbare Sieggefahr über die Zentralen
   beseitigen. Bei echter Sieggefahr den bezahlbaren Angriffsweg belegen.
   Für beide Orte ausweisen, wann der Runner reagieren muss und wie viele
   Entwicklungen bei einem Angriff oder einem Verzicht möglich bleiben.
2. **Vollständige Zugfolge · [49–51](#zwei-ice-und-eine-agenda).**
   Beide geprüften Einbaureihenfolgen mit gleichem Endzustand bis zum
   Vergleich verfolgen. Die erste Stelle zeigen, an der eine Fortsetzung
   wegfällt. Als Kontrollen die ICE-Reihenfolge im Fort umkehren, nur
   zwei Corp-Klicks geben oder das Runner-Guthaben von vier auf fünf
   erhöhen. Geänderte Schutzwirkung, fehlende Aktion und sofort bezahlbarer
   Durchbruch müssen unterscheidbar bleiben.
3. **Abwurfrisiko · [68 und 87–90](#sechs-punkte-im-archiv).**
   Für die gesamte verbleibende Hand und das gesamte Archiv die Punkte
   eines bezahlbaren Runs und möglicher Folgeangriffe vergleichen.
   Einmal die erste Agenda im Archiv durch eine punktlose Karte ersetzen.
   Separat den Zugang durch wirksames ICE sperren oder den
   Mehrfachzugriff auf HQ erhöhen.
   Auch prüfen, wann der Einbau vor dem Abwurf eine Handkarte einspart.
4. **Projektberater behalten · [97–110](#projektberater-und-wertungsfrist).**
   Mit drei, zwei und einem verfügbaren Exemplar für dieselbe Agenda
   früheste Wertung, Finanzierung, Rez-Reserve und dazwischenliegende
   Runner-Züge bestimmen. Getrennt das Geld für die nächste Operation
   verknappen und das Archiv für einen siegbringenden Zugriff öffnen.
   Auch den Verzicht auf freiwilliges Ziehen vor dem Abwurf vergleichen.
5. **Letzter möglicher Beginn · [123–130](#der-letzte-klick-für-den-einbau).**
   Mit zwei, drei und vier verbleibenden Pflichtzügen bei Entscheidung
   124 den frühesten Abschluss mit und ohne sofortigen Einbau berechnen.
   Bei drei Zügen bleibt genau die sofort begonnene Folge rechtzeitig,
   bei zwei keine der beiden, bei vier auch ein Beginn im Folgezug.
   Die zusätzliche Karte darf keine Beschleunigung liefern.
   Zuerst ohne Eingriff des Runners prüfen, dann mit einem Angriff und
   den tatsächlich benötigten Rez-Kosten.

Für jeden Fall Angebot, besuchte Fortsetzung, fehlende oder vorhandene
Bewertung und freie Wahl getrennt festhalten. Die historischen Zahlen
dienen dem Vergleich. Ob ein früherer Wertungsversuch das Risiko
rechtfertigt, bleibt bei vollständigen Angeboten eine Bewertungsfrage.

#### Zusätzliche Prüfungen für modulübergreifende Zugfolgen

**Die [drei BBS-Korrekturen](#bbs-flüsterkampagne-nach-den-drei-korrekturen)
sind auf dem [gemeinsamen Stand](#bestätigte-übergaben) bestätigt.** Auf `fc25771371`
fehlte eine legale Auszahlung, nach dem Austausch zählte eine unmögliche
Entnahme und bei Gleichstand ging der gemessene Rez verloren. Die
folgenden Fragen gelten auch für andere Karten mit denselben
Abhängigkeiten.

1. **Was fällt vor dem Vergleich weg?** Bei der [ersten Auszahlung](#die-erste-auszahlung-im-einbauzug)
   zwei und drei Klicks vergleichen. Ist ein Weg regeltechnisch unmöglich,
   fehlt eine Voraussetzung oder rät das Modul wegen des erwarteten
   Ertrags ab? Auch bei gleichem Sofortertrag müssen Handplatz,
   Restguthaben und mögliche Entfernung für Maestro erkennbar bleiben.
2. **Welche Angaben fehlen beim Wechsel des Moduls?** Denselben Einbau
   über Wirtschaft, Handplanung und direkte Aktion untersuchen. Für
   dieselbe Karte am selben Ort müssen nach dem Einbau die erreichbaren
   Aktivierungen und Auszahlungen mit ihren Kosten ermittelbar sein.
   Prüfen, ob ein Schritt fehlt, verworfen wurde oder das Suchbudget
   erschöpft war. Die Auszahlung bleibt eine freie Wahl.
3. **Wann entscheidet die lokale Empfehlung?** Beim [Austausch der
   Kampagne](#einbauort-und-verlust-einer-einnahmequelle) den Ortsbonus
   bis zur Wahl verfolgen. Neubau und Austausch getrennt halten, solange
   sie unterschiedliche Quellen erhalten. Den Restvorrat und die
   Wirksamkeit des ICE einzeln variieren. Festhalten, ob ein fehlender
   Vergleichswert die Vorauswahl bestehen lässt.
4. **Welche Voraussetzung entfällt?** In der [Zwei-Klick-Probe](#auszahlung-nach-dem-austausch)
   nach jedem Schritt prüfen, ob die konkrete Quelle noch verfügbar ist.
   Auch eine andere als die gerade gespielte Karte kann wegfallen.
   Die Entnahme vor und nach dem Austausch sowie nach einem separaten
   Einbau prüfen. Nur vor dem Austausch und nach separatem Einbau darf
   die Suche die Auszahlung anrechnen.
5. **Stimmt die Prognose mit der Ausführung überein?** Vorhergesagte
   Schritte bis zur nächsten neuen Information mit den jeweiligen
   `LegalActions` und dem Engine-Ergebnis abgleichen. Erste Abweichung,
   Klicks, freie Credits, Handgröße und Kartenguthaben festhalten.
   Eine schon bei der Planung absehbar unmögliche Folge bleibt ein
   Fehler, selbst wenn die Neuplanung einen legalen Zug findet.

#### Prüfplan für Agendaeinbau nach dem ICE

**Die [Gegenprobe zum Korridor](#gemeinsame-gegenprobe-zum-korridor)
bestätigt die Übergabe auf `51efa2103a`.** Bei Änderungen an dieser
Übergabe prüfen, ob Maestro nach einem ICE-Einbau die jetzt möglichen
Agendawege vergleicht. Die Folge muss auch dann auffindbar sein, wenn
sich mit dem Geldbestand der zuständige Plan ändert. Die freie Wahl
zwischen Fort, HQ und anderen Zielen bleibt bei Maestro.

1. **Ausgangsstand sichern.** Auf demselben Stand aller zehn Module die
   Creditreihe von vier bis zehn bei zwei Klicks wiederholen. Danach
   getrennt einen und drei Klicks, den Neubau und den Wegfall des
   sichtbaren Brechers prüfen. Jeweils nur eine Voraussetzung ändern.
   Freie Wahl, vorgegebenen ersten Einbau und Entscheidung im erreichten
   Zustand getrennt ausweisen. Bei der Neuplanung das verwendete
   Plangedächtnis angeben.
2. **Ersten Verlust lokalisieren.** Für jede Kopie und jeden Ort die
   legalen Aktionen, den Schutzbedarf, den Finanzierungsauftrag, die
   Bindung an die Agenda und die tatsächlich geprüften Fortsetzungen
   gegenüberstellen. Festhalten, ob ein Weg an einer Regel, am fehlenden
   Auftrag, am Rang, am Suchbudget oder erst am Preis scheitert. Angebote
   umkehren und in einer getrennten Diagnose nur die Zuordnung des
   Geldauftrags entfernen. Die Stellung und die verfügbare Summe bleiben
   dabei gleich.
3. **Übergabe prüfen und bei bestätigter Lücke korrigieren.** Nach dem
   Einbau das konkrete Fort über das eingebaute ICE bestimmen, auch bei
   `new_remote`. Die Verteidigung meldet den erreichten Schutz und die
   Kosten. Die Wertung prüft die jetzt legalen Agendaeinbauten samt
   Verwahrung und frühestem Wertungstermin. Der Zugplaner muss diese
   Auskunft auch bei einem freien ICE-Einbau einholen können. Feste
   Aufträge bleiben an ihre Karte und ihr Ziel gebunden. Suchbudget und
   Bewertungsgewichte für diesen Vergleich beibehalten.
4. **Gegenproben ausführen.** Vorhandenes und neu gebautes Fort, mehrere
   Agendakopien und einen inzwischen belegten Platz unterscheiden.
   Eine bereits installierte Agenda entwickeln, zwei ICE nacheinander
   bezahlen und die kostenlose Wertung nach dem letzten Klick prüfen.
   Prognose und tatsächliche Ausführung bis zum Run und bei vorgegebenen
   Runner-Antworten bis zur Wertung mit Replay und StateHash abgleichen.

**Abnahmekriterium.** Bei sieben bis neun Credits muss der geschützte
Einbau neben dem HQ-Schutz im Vergleich ankommen. Bei vier Credits darf
der Einbau im bestehenden Fort keinen bezahlbaren Stopp vortäuschen.
Bei fünf, sechs und zehn Credits die bereits erreichten Folgen erhalten.
Bleibt ein Weg nach mehr Geld oder einem zusätzlichen Klick aus, die
erste fachliche Änderung oder Suchgrenze belegen. Eine offene Suche
getrennt von einer unmöglichen Folge ausweisen. Die neue Wahl und die
erste Abweichung neben dem Ausgangsstand dokumentieren.

### Strategische Bewertung an Gegenfällen prüfen

**Eine auffällige Partie liefert eine Frage.** Für eine Änderung der
Bewertung muss sich erklären lassen, unter welchen Bedingungen die
bevorzugte Strategie ihren Vorteil verliert. Die
[Prüfstellungen aus Manhunt Pressure Bureau gegen R&D Express](#manhunt-pressure-bureau-gegen-rd-express)
dienen schon bei der gemeinsamen Modulabnahme dazu, fehlende Auskünfte
zu finden. Aus den [Siegwegen des Decks](#zusammenarbeit-mit-first-blood)
ergibt sich anschließend, welche Folgen die
[Bewertungsmatrix](#bewertungsmatrix-nach-der-modulabnahme) unterscheiden muss.

1. **Die erste Abweichung finden.** Vom legalen Einstieg bis zum
   ausgeführten Schritt verfolgen, welche Fortsetzungen das Modul
   anbietet, welche eine Pflicht ausschließt, welche die Suche erreicht
   und für welche ein belastbarer Preis vorliegt. Eine verlorene
   Fortsetzung, ein unbegründeter Vorrang oder ein fehlender Wert
   gehören an die jeweils verantwortliche Stelle. Eine Gewichtungsfrage
   bleibt, wenn dieselben vollständig beschriebenen Wege im
   [gemeinsamen Vergleich](#wie-der-gemeinsame-vergleich-entscheidet)
   in eine fragwürdige Reihenfolge geraten.
2. **Den Gegenfall vor der Änderung bestimmen.** Mit dem
   [Gesamtkatalog](#strategischer-gesamtkatalog-als-zentrales-arbeitsprinzip)
   die entscheidende Größe benennen. Je Variante nur eine Voraussetzung
   ändern. Ein weiteres Fort kann bei drei freien Plätzen wenig bringen,
   bei drei belegten Plätzen aber die erste rechtzeitige Wertung
   ermöglichen. Festhalten, welche Auskunft sich ändern muss und wann
   die bisherige Wahl sinnvoll bleibt. So lässt sich auch eine zu starke
   Korrektur erkennen.
3. **Folgen vergleichen.** Aus derselben Ausgangslage zunächst nur den
   Einstieg vorgeben. Danach beide Seiten mit ihrem jeweiligen Wissen
   frei entscheiden lassen. Gezielte Antworten wie einen sofortigen
   Run gesondert kennzeichnen. Bis zur gleichen Frist prüfen, ob der
   erwartete Nutzen eintritt. Dazu gehören die erste erreichbare Wertung,
   die freien Mittel nach der Abwehr, die Kosten eines Zugriffs für den
   Runner und die noch nutzbaren Alternativen. Bei einem Planwechsel
   die neue Information oder die verlorene Voraussetzung benennen.
4. **Übertragbarkeit prüfen.** Allgemeine Gewichte erst ändern, wenn
   derselbe Fehler in unabhängigen Partien verschiedener Deckfamilien
   auftritt. Bei festen Angeboten und Zugenden die alte und neue
   Bewertung vergleichen. Dann prüfen, ob Suche und Ausführung die
   Änderung bis aufs Brett bringen. Auch unveränderte Wahlen und
   Verschlechterungen festhalten. Alle Varianten eines Ursprungs bleiben
   zusammen in der Entwicklung. Für den
   [Spielstärkevergleich](#voraussetzungen-für-einen-neuen-spielvergleich)
   unabhängige Starts zurückhalten und Siegerwechsel in beide Richtungen
   zählen.

Einzelne bessere Züge belegen noch keinen Gewinn an Spielstärke.
Für eine [gelernte Bewertung](#phase-e--lernen) sind später besonders
die Fälle interessant, in denen vollständig beschriebene Alternativen
wiederholt falsch eingeordnet werden. Dafür zählt, was die andere Wahl
aus derselben Stellung bewirkt. Der spätere Sieger allein verrät das
nicht.

#### Bewertungsmatrix nach der Modulabnahme

**Zuerst soll Maestro die spielerisch wichtigen Unterschiede erkennen.
Danach stimmen wir ab, wie stark sie seine Wahl beeinflussen.** Die
[gemeinsame Abnahme aller zehn Module](#gemeinsame-abnahme-aller-zehn-module)
liefert dafür ausführbare Alternativen und Gegenfälle auf demselben Stand.
Diesen Stand mit seinen bisherigen Gewichten als Referenz behalten.
Für die Matrix zuerst die [Siegplanung](#zusammenarbeit-mit-first-blood)
konkretisieren. Pro Alternative festhalten, wie sich der früheste finanzierbare
Abschluss, die Zahl der Runner-Züge bis dahin und der verbleibende Ersatzweg
ändern. Ein gesparter Klick, ein behaltener Berater und der dadurch frühere
Sieg können denselben Vorteil beschreiben. Die folgenden Schritte übersetzen
diese Unterschiede in die gemeinsame Bewertung.

**1. Bestand und Lücken erfassen.** Die zwölf Bereiche des
[Gesamtkatalogs](#strategischer-gesamtkatalog-als-zentrales-arbeitsprinzip)
in beobachtbare Merkmale übersetzen. Für jede erreichbare Folgestellung
zum gleichen Zeitpunkt eine Spalte vorsehen, für jedes Merkmal eine Zeile.
Für jede Zeile vier Fragen beantworten.

| Frage | Festzuhalten |
| --- | --- |
| Welchen Unterschied erfasst das Merkmal? | Spielzweck, Geltungsbereich, Frist und ein Gegenfall, in dem der Vorteil entfällt oder sich umkehrt |
| Woher stammt der Wert? | Damalige Sicht, Quelle, zuständiges Modul, Berechnung und verbleibende Unsicherheit |
| Wie groß ist der Unterschied? | Einheit, Wertebereich, Richtung, sinnvolle Grenzen und beobachtete Differenz zwischen den Alternativen |
| Wo wirkt er bereits? | Einfluss auf Vorauswahl, Suche, Bewertung und Gleichstand, bisheriges Gewicht, tatsächlicher Punktebeitrag und Überschneidungen |

Beim frühen Fortbau etwa die fehlende Brecherart, die billigste sichtbare
Vorbereitung des Runners, die danach verbleibenden Klicks und den frühesten
finanzierbaren Wertungszug nebeneinanderstellen. Dazu gehört, welcher
Schutz vor HQ oder F&E beim Einsatz desselben ICE im Fort entfällt. Ein neues
Fort, der Schutz einer Agenda und die dadurch frühere Wertung können
dieselbe Wirkung beschreiben. Diese Wirkung nur einmal anrechnen.

**2. Fehlende Merkmale zunächst mit Gewicht null erfassen.** Neue Werte
für alle vergleichbaren Wege berechnen und in der privaten Diagnose
gegenüberstellen. Vorteil, Nachteil und Gleichwertigkeit beziehen sich
auf bekannte Werte. *Unbekannt* und *nicht anwendbar* getrennt ausweisen.
Ein Gewicht von null bedeutet nur, dass ein gemessener Unterschied noch
keine Punkte beiträgt. Bei fehlendem Wissen die offene Voraussetzung nennen.

Mit und ohne Erfassung müssen bei gleicher Ausgangslage dieselben Wege
zur Wahl stehen und Rangfolge, Gleichstände, Befehl und Zufallsverbrauch
übereinstimmen. Gemeinsame Fakten pro Stellung wiederverwenden und den
Mehraufwand in der Suche messen. An den
[fünf Prüfstellungen aus TRQ 12](#fünf-prüfstellungen-aus-trq-12) und
den [F&E-Entscheidungen 84 und 114](#zwei-prüfstellungen-zum-dauerhaften-nutzen-von-ice) sowie
weiteren Deckfamilien prüfen, ob sich die erwarteten Unterschiede und
Gegenfälle in den Werten zeigen. Bleiben spielerisch verschiedene Wege
ununterscheidbar, zuerst die fehlende Auskunft oder Vorschau klären.
Für den nächsten Schritt genügt eine belastbare Abdeckung der wesentlichen
Entscheidungen. Verbleibende Lücken mit ihrer möglichen Wirkung benennen.

**3. Eine ausgewogene Ausgangsgewichtung erproben.** Ein eingetretenes
Spielende steht fest. Für einen als unvermeidbar bewerteten Ausgang
müssen die möglichen Antworten geprüft sein. Bei bedingten Chancen
getrennt ausweisen, ob ein Angriff bezahlbar ist, was er bei Erfolg
einbringen kann und was über die Angriffswahl bekannt ist. Ein sicherer
Siegzugriff im Archiv, eine bestimmte Karte unter fünf in HQ und mehrere
benötigte Treffer in F&E verlangen unterschiedliche Annahmen. Die
[bestehende Rechnung für F&E](#verhältnismäßigkeit-des-fe-schutzes)
gilt nur unter den dort belegten Bedingungen.

Für strategische Vorteile zunächst moderate, für kleine Fortschritte
geringe Beiträge erproben. Maßstab ist die Punktedifferenz über den
relevanten Wertebereich. Für jede Variante angeben, wie viele Klicks oder
Credits einen Nachteil ausgleichen würden oder wie viel früher die Corp
dafür werten müsste.
Ein kleines Gewicht kann bei großen Messwerten oder vielen gleichgerichteten
Merkmalen trotzdem die Wahl bestimmen.

**Erste Gegenprobe zur Sieggefahr.** Die
[Ausgangsskala](corp-linear-evaluation.md#wie-sich-die-gewichte-prüfen-lassen)
setzt für einen möglichen gegnerischen Siegzugriff im Grundfall einmal
−238 an. Zugleich kann der Beitrag eines eigenen möglichen Siegs im
nächsten Zug von 52 auf 13 sinken. Beide Wirkungen einzeln und zusammen
prüfen. Bei [TRQ 12, Entscheidung 40](#kristallwall-vor-dem-ersten-fort)
ergibt allein die Änderung des ersten Betrags bei festgehaltenen Wegen
und sonst gleichen Beiträgen folgende Nachrechnung.

| Betrag des Abzugs | Kristallwall vor F&E | Vor HQ | Vor neuem Fort |
| ---: | ---: | ---: | ---: |
| 238 | 219,4 | 42,7 | −18,6 |
| 100 | 81,4 | 42,7 | −18,6 |
| 50 | 31,4 | 42,7 | −18,6 |
| 0 | −18,6 | 42,7 | −18,6 |

Sinkt der Betrag unter rund 61,3, führt unter diesen drei Orten HQ
vor F&E. Selbst ohne Abzug bleibt das neue Fort hinter HQ. Daher zusätzlich
prüfen, welchen Zeitgewinn das Fort ermöglicht, wie lange er anhält und
ob er die eigene Wertung vorzieht. Die Tabelle zeigt die Empfindlichkeit
der historischen Rangfolge. Sie legt kein neues Gewicht fest und sagt
keine freie Entscheidung nach erneuter Suche voraus.

**4. Gewichte schrittweise verfeinern.** Für jede fragliche Gewichtung
den Umschlagpunkt und vorab festgelegte Gegenfälle vergleichen. Nach der
Rechnung an festen Wegen die [beiden Einsatzstellen](corp-linear-evaluation.md#dasselbe-gewicht-kann-an-zwei-stellen-entscheiden)
getrennt prüfen. Referenz, Änderung nur in der Suche, nur im gemeinsamen
Vergleich und an beiden Stellen aus derselben Stellung ausführen.
Festhalten, welche Fortsetzung zuerst wechselt, welche Aktion tatsächlich
folgt und wo die Änderung schadet. Eine allgemeine Anpassung braucht
denselben Befund in unabhängigen Deckfamilien.

Erst danach kommen [größere Spielvergleiche](#voraussetzungen-für-einen-neuen-spielvergleich)
und gegebenenfalls eine [automatisierte Optimierung](#phase-e--lernen)
in Betracht. Entwicklungsfälle und ihre Varianten zusammenhalten.
Die unabhängigen Kontrollpartien bleiben auch bei automatischer
Feinjustierung von der Auswahl der Gewichte ausgeschlossen.

##### Zwei Prüfstellungen zum dauerhaften Nutzen von ICE

In `match_a9af214c0212a941` spielte Maestro *TRQ 12 – The World Would
Swing If I Were King*. Die [Variante D](#vier-varianten-für-das-nächste-testspiel)
ist bei **84 und 114** belegt. Beide Entscheidungen dienen der
Bewertungsmatrix nach der Modulabnahme. Die Engine bestätigte jeweils
den alternativen Einbau vor F&E. Die private Strategieauswahl führte
ihn als bewertete Alternative. Die unten genannten Run-Kosten stammen
aus der damaligen [Diagnose](../../../packages/ai/src/simulation/corp-run-economy-review.ts)
(`runEconomy`, Modus `observation`). Sie beschreiben mögliche Angriffe
mit dem damals sichtbaren Rig. Die Diagnose allein verändert keine Wahl.

**Gespielter Verlauf.** Alle zehn Runs auf F&E gelangen. *Codeknacker*
brauchte gegen *Zwickmühle* zwei Stärkepunkte und brach die Subroutine
kostenlos. Neunmal bezahlte *Ganz, ganz leise* beide Stärkepunkte.
Beim Doppelangriff im selben Zug verbrauchte der erste Run
(Ereignis 193) beide wiederkehrenden Credits. Beim zweiten (203)
kamen zwei Credits aus dem normalen Vorrat. Karl de Veres brachte
beim ersten F&E-Zugriff (91) zusätzlich einen Credit. Brecherkosten,
Einkommen nach Erfolg, Klick und Kosten beim Zugriff getrennt erfassen.

| Entscheidung und Einbauort | Eigene Credits des Runners für den ersten / zweiten F&E-Run im selben Zug | Wert der untersuchten Zugenden |
| --- | ---: | ---: |
| 84 · *Kristallwall* vor dem Archiv, gespielt | 0 / 2 | −327 |
| 84 · *Kristallwall* vor F&E | 3 / 5 | −327 |
| 114 · einen Credit nehmen, gespielt | 0 / 2 | −3 |
| 114 · *Shock.r* vor F&E | 3 / 6 | −3 |

**84 · Wo nützt der Kristallwall mehr?** Nach fünf erfolgreichen
F&E-Runs hatte die Corp 37 Credits und drei Klicks. Vor dem Archiv war
der Einbau kostenlos, vor F&E kostete er einen Credit. Für den Rez
waren jeweils vier Credits nötig. Die verglichenen Zugenden enthalten
nach dem Einbau zwei Geldklicks. Vor F&E sank die modellierte
Punktexposition von 8,10 auf 7,65 und der mögliche Höchstverlust von
15 auf 12. Die [lineare Bewertung](../../../packages/ai/src/simulation/corp-linear-comparison.ts)
begrenzte beide Expositionen auf die sieben noch zum Runner-Sieg
fehlenden Punkte. Beide Wege erhielten −91 für die Exposition, −238
für die Sieggefahr und +2 für verfügbare Mittel. Der Vergleich bei
Gleichstand meldete Archiv gegen F&E als `not_comparable`. Ein
geringerer gemeinsamer Abzug allein ändert den Abstand von null nicht.

**Gegenproben zu 84.** An denselben Zugenden Rohwerte, Begrenzung,
Punktebeiträge und Gleichstand getrennt vergleichen. Die Grenze nur
diagnostisch weglassen. Bei unveränderten übrigen Beiträgen ergibt das
0,45 × 13 = 5,85 Punkte zugunsten von F&E. Für zwei F&E-Runs im selben
Zug ergeben sich aus der Tabelle acht statt zwei eigene Runner-Credits.
Bleibt der Wall nach dem ersten Run aktiv, zahlt die Corp die vier
Rezcredits nur einmal. In einer eigenen Variante den Zusatzaufwand
mit passenden wiederkehrenden Mitteln vollständig abdecken. Bleiben
auch Folgeaktionen unverändert, entfällt dieser Geldvorteil. Separat
einen unmittelbar siegbringenden Archivzugriff vorgeben, den der Wall
verhindert. Dann muss der Archivschutz Vorrang erhalten.

**114 · Was bringt der 42. Credit?** Nach neun erfolgreichen F&E-Runs
hatte Maestro noch einen Klick und 41 Credits. *Shock.r* vor F&E
hätte nach dem Einbau 40 Credits gelassen. Ein späterer Rez hätte
einen weiteren Credit gekostet. Beim Vergleich der Änderungen trug jeweils nur der
Klick −3 bei. Der Gleichstand ließ den Geldklick bestehen. Erst danach
installierte der Runner zwei F&E-Interfaces und stahl bei einem Run
zwei *Weltherrschaften* zum 9:0 (Ereignisse 277 und 279). Diese
Installationen und die Reihenfolge in F&E waren bei 114 unbekannt.
Der zusätzliche Preis belegt keinen verhinderten Sieg.

**Gegenproben zu 114.** Zuerst bei 41 Credits prüfen, welchen konkreten
Abschluss oder welche Abwehr der Geldklick zusätzlich ermöglicht. Dann
die Mittel so variieren, dass erst dieser Credit eine gebundene Zahlung
deckt. Separat den Rez unbezahlbar machen oder dem Runner eine
kostenlose Antwort geben. Jeweils Zugang, Kosten und danach verbleibende
Aktionen ausweisen. Als Vergleich für begründeten HQ-Schutz bei **57**
*Wirrwarr* vor HQ und F&E beibehalten. Damals führte HQ mit −90,76
gegen −110,40 wegen der geringeren bewerteten Gesamtexposition.

**Was ein Rez über den ersten Zugriff hinaus bewirkt.** Einbauort,
Rezentscheidung und spätere Nutzung getrennt prüfen. Für dieselbe Frist
ermitteln, was sich mit und ohne das zusätzliche ICE ändert.
Dabei die [zweite Schutzschicht](#zweite-p2-schutzschicht-vor-fe)
und [Folgeangriffe auf eine andere Zentrale](#alle-credits-für-den-schutz-von-hq)
einbeziehen.

- **Corp.** Einbau und tatsächlichen Rez jeweils einmal bezahlen.
  Bleibt das ICE aktiv, fällt beim nächsten Angriff nur der Preis
  weiterer Aktivierungen an. Nach einem Diebstahl prüfen, ob der nächste Einbau hinter
  demselben ICE gegenüber einem Neuaufbau Zeit oder Geld spart. Fehlende Klicks, Zusatzkosten für weitere Schichten,
  verdrängte Karten und anderweitig benötigte Reserven berücksichtigen.
  Sofortiges Rezzen mit Abwarten bis zum nächsten legalen Rezfenster
  vergleichen. Ist der Schutz dann gleich gut finanzierbar, kann das
  Zurückhalten von Geld und Information wertvoller sein.
- **Runner.** Pro Begegnung normale und zweckgebundene Credits getrennt
  fortschreiben. Was beim ersten ICE verbraucht wurde, fehlt vor dem
  zweiten ICE und beim nächsten Run bis zur tatsächlichen Auffüllung.
  Einen zweiten Run im selben Zug mit einem Run nach der Auffüllung
  vergleichen. Verbrauchte Reserven nur insoweit zusätzlich bewerten,
  wie sie eine spätere Zahlung, einen Verzicht oder Zeitverlust bewirken.
- **Fort 1 als Gegenprobe.** Bei **98** hätte der *Kristallwall* für
  vier Credits die Umgehung durch *Hilfe von innen* verbraucht.
  Beim Weiterlaufen hätte *Datenwall 2.0* für zwei Credits nur einen
  Stärkepunkt von *Korrosion* verlangt. Nach dem äußeren Verzicht
  wäre bei **100** auch ein aktivierter *Datenwall 2.0* übersprungen
  worden.
  Im [HQ-Finale von TRQ 25](#erdferkel-und-hilfe-von-innen) hätte
  *Erdferkel* den passenden Brecher gesperrt.
  Für Fort 1 nach dem Diebstahl mit und ohne zeitnahe Wiederbelegung
  prüfen. Bleiben beide ICE aktiv und kommt eine dritte Schicht hinzu,
  muss beim nächsten Run nur noch deren Rez finanziert werden. Beim
  Aufschub bleiben bis dahin sechs Credits frei. Vergleichen, welche
  Verwendung dieser Mittel den nächsten Schutz oder die Wertung ändert.

**Prüfziel.** Die Matrix soll den Unterschied zwischen Stopp, teurerem
Zugriff und unverändertem Zugang auch über mehrere Angriffe ausweisen.
Die beobachtete Run-Häufigkeit begründet die Gegenprobe. Künftige Runs
und eine erneute Belegung bleiben bedingt. Zuerst mit Gewicht null
erfassen, dann gegen die vorhandenen Beiträge für Risiko, Geld und
Wertungszeit abgleichen. Bereits erfasste Folgen nur einmal zählen.
Die Varianten sind offene Prüfaufträge. Die Partie allein begründet
keinen pauschalen Bonus für gerezztes ICE.
Bei der [Sirene](#von-den-ki-hints-zur-deckstrategie-am-beispiel-der-sirene)
zusätzlich prüfen, wie der Schutz eines Forts die Zugriffskosten an
anderen Orten beeinflusst.

### Voraussetzungen für einen neuen Spielvergleich

Vor einer großen Serie an Entwicklungsstellungen zeigen, wie oft sich
der ausgeführte Befehl ändert und welche Folgen bis zur nächsten
relevanten Entscheidung eintreten. Solange die Gegenproben keine spielerische
Wirkung zeigen, zuerst den Grund klären.
Kandidat, Referenz, gemeinsame Grundlagen, unabhängige Starts, Fallzahl
und Auswertung vorab festlegen. Die [vereinbarten Spielstärke- und
Zeitgrenzen](#entscheidungen-vor-dem-spielvergleich) bleiben bestehen.

Die [pausierte Etappe 6](#unterbrechungen-der-schlussprüfung) vergleicht
zwei frühere Auswahlverfahren mit demselben damaligen Modulstand.
Sie kann den Beitrag der Umstellung nicht messen. Die 51 geprüften
Paare bleiben erhalten, ohne Zwischenauswertung oder Vermischung mit
einer neuen Fassung. Über ihren weiteren Einsatz im ursprünglichen
Vergleich ist gesondert zu entscheiden.

### Wie der gemeinsame Vergleich entscheidet

| Schritt | Entscheidungskriterium im Zielbild |
| --- | --- |
| Freie Wahl feststellen | Nur im freien Hauptfenster von H vergleichen. Pflichten, gesicherte Abschlüsse, akute Verlustgefahr und harte Bindungen vorab klären. Die normale Vorauswahl darf die Suche lenken, aber keine freie Alternative sperren. |
| Einen gemeinsamen Horizont wählen | Den eigenen Zug konkret bis zur ersten [Beobachtungsgrenze](turn-campaign-planner.md#72-grenzaktion-statt-scheinfortsetzung) verfolgen. Für längere Vorhaben die Aussicht bis zum nächsten relevanten Ereignis abschätzen, etwa bis zur Wertung nach dem Runner-Zug. Für beide Wege dieselbe Frist und dieselben Annahmen verwenden. |
| Eigene und fremde Wahl trennen | Das beste selbst wählbare Ende kann einen Einstieg vertreten. Für jede frühere Wahl die dort möglichen Antworten berücksichtigen. Nachzug, Zugriff und fremde Wahl über zulässige Szenarien oder Bandbreiten abbilden. Hinter einer Beobachtungsgrenze weder eine Route noch eine neue Planinstanz vorwegnehmen. |
| Wirkungen verrechnen | Maßstab ist der erwartete Beitrag zum Sieg. Nach gesicherten Ergebnissen die erreichte Stellung und die Änderung der verbleibenden Chancen gegenüber derselben Ausgangslage bewerten. Nur gemeinsam finanzierbare Folgen verbinden. Eine bereits realisierte Wirkung entfällt im Fortsetzungswert. |
| Unsicherheit ausweisen | Gesichert, bedingt, nachweislich unmöglich, unbekannt und aus Budgetgründen ausgelassen unterscheiden. Eine unbekannte Wirkung hat keinen belegten Zahlenwert. Fehlt der Vergleichswert der Referenz, lässt sich ein Wechsel nicht mit Punkten rechtfertigen. Ohne belastbare Häufigkeiten zeigen, bei welcher Antwort die Wahl kippt. |
| [Risiko abwägen](#abgewogenes-risiko-und-bluff) | Vollständig bewertete Wege auf [zulässige Mischung](turn-campaign-planner.md#112-randomisierung) prüfen. Sie müssen dieselben Pflichten und Bindungen erfüllen, im ungünstigsten Fall dieselbe belegte Mindestabsicherung erreichen und beim erwarteten Nutzen den vorab festgelegten Höchstabstand zum besten Weg einhalten. Klare Überlegenheit, ein gesicherter Abschluss oder eine offene entscheidende Größe schließen die Mischung aus. |
| Spielstil anwenden | Erst jetzt bestimmt das Profil die Gewichte anhand von Chance, möglichem Schaden und Abstand zum besten Weg. Die Punktwerte bleiben unverändert. Für verschiedene Strategien mit unterschiedlichen legalen ersten Aktionen ohne offene Auswahl ist die [gewichtete Zugplanauswahl](controller-contract.md#gewichtete-zugplanauswahl) vorgesehen. Doppelte Angebote ändern die Gewichte nicht. Ein einzelner Weg benötigt keine Ziehung. |
| Neu entscheiden | Nur den aktuellen Schritt an die Engine binden. Bei einer neuen Beobachtung die zulässige Sicht, Angebote und Kosten neu aufbauen. Eine fachliche Auswahl bleibt beim zuständigen Plan. Ein Resolver darf nur die gebundenen Werte vervollständigen. |

Die [gemeinsamen Dienste](planning-architecture.md#23-gemeinsame-resolver-und-services) arbeiten über die zuständigen Fachpläne. Der Vergleich bleibt im bestehenden Zugplaner.
Erweiterungen mit der jeweiligen Etappe im [Fachvertrag](corp-plan-contracts.md) und in der [Zugplanung](turn-campaign-planner.md) festhalten.

## Bisherige sechs Etappen

Die folgenden Prüfaufträge und Ergebnisse beschreiben den bisherigen
Entwicklungsweg. Für neue Arbeiten gilt der [Umsetzungsplan](#umsetzungsplan-für-maestro).
Auf die technischen Prüfungen der Etappen 1 bis 3 folgten der
[Zwischenschritt vor Etappe 4](#zwischenschritt-vor-etappe-4) und der
[Abgleich der Abwehr](#eingeplante-und-tatsächliche-abwehr-in-etappe-4).
Die Nachzählung und der spätere Spielvergleich verwenden getrennte Starts.

### 1. Vergleichsstand, Bewertungsgrenze und Aufwand festhalten

- Bisheriges H, beide Suchvarianten und Oldboy an einen gemeinsamen Stand von Engine und Planmodulen binden. Commit, Konfiguration, Deckdaten und Runner-Fassung festhalten. Rückgaben zu Gratis-Rez oder Schlaghund können die gemeinsame Fachrechnung ändern. BT-096 ist ein Testabgleich. Nach relevanten Übernahmen alle betroffenen Varianten auf derselben neuen Basis prüfen. Keine Paare über verschiedene Stände bilden.
- **First Blood und Enemy von Anfang an berücksichtigen.** Für jeden möglichen Hinweis die offene Fachfrage, den Empfänger, die zulässige Sicht, den Zeitpunkt und den Grund für den Verfall festhalten. Fakten und Vermutungen trennen und mit vorhandenem Wissen abgleichen. Alle sechs Etappen bleiben ohne zusätzliche Daten aus beiden Projekten durchführbar.
- **Risikoneigung vor dem Versuch festlegen.** Den bisherigen Stand einschließlich bestehender Zufallswahlen als Referenz sichern. Für das ausgewogene Profil an Entwicklungsstellungen begründen, welcher Nachteil tragbar ist, welche Mindestabsicherung gilt und wie die Gewichte daraus folgen. Ab der Eröffnung geeignete Gelegenheiten und Ausschlussgründe zunächst ohne zusätzliche Ziehung erfassen.
- Für [004/22](#was-die-neubewertung-geändert-hat) zunächst nur analysieren, was vor und nach dem Zugriff bekannt war. Mit der [privaten Diagnose](corp-decision-diagnostics.md#oldboy-und-maestro-getrennt-beobachten) Bindung, Prognose und tatsächliche Ausgaben bis zum Spielende vergleichen. Sichtfolge, Zufallsstand und Plangedächtnis sichern. Fehlende Originaldaten ausweisen und eine neue Kontrollstellung getrennt führen.
- Für Entscheidung 8 den gespielten HQ-Beginn auf Build 14224, die [Nachstellungen mit 45 und 46 Karten](#warum-der-vorteil-im-restzug-verloren-geht) und die nur im Speicher erprobten Änderungen trennen. Alle 17 Aktionen von der Zulassung bis zum Preis oder zum ersten Ausschluss zuordnen. In bestehenden Partien verlorene Vorteile und fehlende Aufzeichnungen getrennt zählen.
- **[Punktegrenze](turn-campaign-planner.md#fachgrößen-im-freien-vergleich-von-maestro).** Bei festen Enden, Referenz, Bindungen und Fachgrößen allein Modulwerte, `CampaignValueClaim.amount` und Ränge variieren. Preis, Vergleichbarkeit, Rangfolge und Wahl müssen gleich bleiben. Separat zeigen, was eine andere Suchreihenfolge auslässt. Als Gegenprobe mit einem Credit eine reale Zahlungsgrenze überschreiten.
- [Engine-Schritte je Pfad](../../../packages/ai/src/runtime/maestro-forecast.ts), Fachabfragen, [Nachrichten an den Server](../../../apps/server/src/ai-decision-worker.ts) und die gesamte Antwortzeit auf dem Zielrechner messen. Bei getrennten Abfragen der Tiefen eins bis vier können zehn Aktionsanwendungen anfallen. Das ist ein Rechenbeispiel. Die eingestellte Wartezeit getrennt ausweisen.
- **Abnahme und Zuständigkeit.** Mit und ohne Diagnose stimmen Wahl, Bindung und Replay überein. Für Mindestgewinn und Abbruch gelten die [Entscheidungen des Projektinhabers](#entscheidungen-vor-dem-spielvergleich). Fallzahlen und [deterministische Arbeitsbudgets](turn-campaign-planner.md#113-performancebudget) vor dem Vergleich festhalten. Die Wanduhr steuert in der Entwicklung weder Abbruch noch Wahl. Für Einzelbetrieb und parallele Last gilt die [Zeitabnahme](#zeitabnahme-am-integrierten-stand).

**Dauerhafte Abnahme in den [regulären Paketprüfungen](../../../packages/ai/AGENTS.md).** An reproduzierbaren Stellungen die Punktegrenze und Zuordnung aller 17 Aktionen ab [Etappe 1](#vergleichsstand-und-messungen-für-maestro), die vertauschte Angebotsfolge in Etappe 2 und 3 sowie die Sichtgrenze vor F&E in Etappe 4 sichern.
Nur die jeweils zulässige Corp-Sicht verwenden. [Veraltete und ungültige Befehle](../../runbooks/testing.md) müssen scheitern. Bei falscher Bindung, Sichtverletzung oder Abweichung im Replay einschließlich StateHash stoppen.

### 2. Den Vorteil im Restzug erneut prüfen

**Umgesetzt und [an den sechs Wegen geprüft](#fortbau-und-freie-fortsetzung-in-etappe-2).** Der folgende Prüfauftrag bleibt der Maßstab bei späteren Änderungen.

- Der erste Umbau gilt [Entscheidung 8](#aufbau-ohne-agenda-in-entscheidung-8). Zwischen dem Fortbau und der nächsten freien Wahl liegen weder Nachzug noch Runner-Antwort. Die Erklärung lässt sich damit ohne neue Annahmen über den Gegner prüfen.
- Aus den [Kampagnenbeiträgen](../../../packages/ai/src/plans/turn-planning-contracts.ts) Ziel, Abhängigkeiten und Konflikte nutzen. Die fehlenden Fachauskünfte für jede erreichte Stellung ergänzen, auch wenn ein anderes Modul sie herbeigeführt hat. Keine zweite vollständige Rückgabe je Modul einführen.
- **First Blood.** An Entscheidung 8 prüfen, für welche Agenden der eigenen Liste der freie Platz einen früheren Wertungstermin ermöglicht. Wertung und Wirtschaft prüfen Verfügbarkeit, Frist und Finanzierung aus Sicht der Corp. Die verdeckte Nachzugsreihenfolge bleibt unbekannt. Eine schon im Fortvergleich erfasste frühere Wertung zählt nur einmal.
- An den [sechs Aufbauwegen](#aufbau-ohne-agenda-bewerten) zuerst dieselben Enden mit alter und neuer Fachrechnung vergleichen. Den Wechsel von `new_remote` zum tatsächlichen Fort über die Karten der [Einbauprüfung](../../../packages/ai/src/plans/corp-installation-review.ts) belegen. Wertungsfort, Wertung, Defense und Wirtschaft bestimmen aus der neuen Stellung erneut den frühesten finanzierbaren Termin.
- [Bereits vorhandene und neu gewonnene Möglichkeiten](turn-campaign-planner.md#4-fortsetzungswert-mehrzügiger-kampagnen) unterscheiden. Bei elf Credits kann der freie Platz eine frühere Wertung ermöglichen. Beim nächsten Klick zählt, ob Finanzieren, Belegen oder Austauschen diese Möglichkeit erhält oder vernichtet. Den [Bau](../../../packages/ai/src/simulation/corp-fort-opportunity.ts) nur einmal anrechnen. Die bedingten `3 × 4/45` der Nachstellung sind kein dauerhafter Bonus.
- Im [Zugplaner](../../../packages/ai/src/plans/corp-turn-planner-shadow.ts) die noch passende Prognose und eine konkurrierende Empfehlung beim nächsten **freien** Vergleich beide prüfen. Für die freie Prognose Ziel, erwarteten Vorteil, Voraussetzungen und Alternativen merken. Keine künftige Aktionskennung übernehmen. Bei gebundenem Fortschritt gelten die [Regeln für Neuplanung](turn-campaign-planner.md#8-revalidierung-und-neuplanung).
- Die [lineare Bewertung](../../../packages/ai/src/simulation/corp-linear-comparison.ts) und [Gleichstandsregeln](../../../packages/ai/src/simulation/corp-plan-ranking.ts) an denselben Enden prüfen. Ersetzt eine belegte Folge eine bisherige Hilfsregel, deren Einfluss für diesen Vergleich entfernen. Allgemeine Gewichte erst nach wiederholtem Befund in unabhängigen Deckfamilien ändern.
- **Trennprobe.** Bei festen Wegen nur die Fachrechnung wechseln. Bei festen Bewertungen nur die Fortsetzung neu prüfen. Erst dann beides verbinden. So lässt sich trennen, ob ein Vorteil falsch berechnet wurde oder der passende Vorschlag den Vergleich verfehlte.
- **Abnahme.** Bei acht, neun und zehn Startcredits auch die Angebotsreihenfolge umkehren. Die gleiche Gelegenheit muss auch dann erkennbar sein, wenn ein anderer Plan das Fort gebaut hat. Ein Wechsel braucht eine bessere Folge, eine geänderte Voraussetzung oder eine Pflicht. Der [HQ-Gegenfall](#warum-der-vorteil-im-restzug-verloren-geht) schließt pauschalen Prognosevorrang aus. Gleiche Wirkung darf gleich bewertet bleiben.

### 3. Zwei Suchverfahren bei gleicher Antwortzeit vergleichen

[Umsetzung, Reichweite und Messungen](#suchverfahren-und-risikoprobe-in-etappe-3) liegen für Entwicklungsstellungen vor.
Die beiden Versuche bleiben getrennt von der Risikoprobe und von der regulären Suche.

- Den [Vergleich der Einstiege](../../../packages/ai/src/plans/corp-strategy-choice.ts) und die [Folgesuche](../../../packages/ai/src/plans/corp-position-search.ts) getrennt prüfen. Identische Engine-Übergänge bei belegtem Aufwand innerhalb derselben Sicht, Version und Bindung wiederverwenden. Verschiedene Ziele, Empfänger, Kostenfolgen und Ausführungsrechte erhalten. Mehrere Angebote für denselben Befehl geben ihm keine zusätzlichen Stimmen.
- Zuerst pro [geschützter Gruppe](turn-campaign-planner.md#26-sichere-beschneidung-und-geschützte-fronten) mindestens einen Weg bis zu einem Ende oder einer benannten Grenze untersuchen. Auch andersartige legale Einstiege außerhalb der führenden Empfehlung einbeziehen. Erst danach gezielt vertiefen, wo eine offene Wirkung die Wahl noch ändern kann.
- Zusammenführen oder als unterlegen verwerfen nur mit [fachlichem Nachweis](turn-campaign-planner.md#27-äquivalenzgruppierung). Gleicher Rang genügt dafür nicht. Kürzungen wegen Budget getrennt von belegten Ausschlüssen erklären. Bei gleichem Eingang, Seed und Budget dürfen Rechnerlast und Verarbeitungsreihenfolge die Wahl nicht verändern.
- **Frühe Gegenprobe.** Eine Suche vertieft gezielt die Vorschläge der Module, die einfachere verteilt ihr Budget möglichst gleichmäßig über die zulässigen Einstiege. Bei vergleichbarer Antwortzeit nur die Auswahl der zu vertiefenden Wege variieren. Beide nutzen dieselben Fachauskünfte, Engine-Projektionen, Pflichten, Bewertungen und Ausführungswege. Die neue Mischung bleibt hier aus. Spätere Zusatzhinweise für beide gleich halten und getrennt prüfen, ob sie Angebot, Suchtiefe oder Bewertung ändern.
- **Abnahme.** In Entscheidung 8 alle 17 Aktionen und die 15 messbaren Anfänge im bisherigen Rahmen von 64 Projektionen erhalten. Geldfolge und weiteren Fortweg getrennt prüfen. Auf zusätzlichen Entwicklungsstellungen die erreichten Wertungstermine, verhinderten Zugriffe und verbleibenden Mittel bis zum selben Ereignis vergleichen. Verdrängte Alternativen und Gesamtaufwand ausweisen. Weder mehr Enden noch ein höherer eigener Punktwert belegen allein die bessere Suche.
- **Risikoneigung getrennt prüfen.** In einer freien Eröffnung ein neues Außenfort mit Schutz vor F&E oder HQ vergleichen. Auch der knapp zweitplatzierte Weg muss bei belegter Gegenchance und erfüllten Grenzen wählbar sein. Als Gegenprobe mit einer zusätzlichen Agenda eine Schutzpflicht auslösen oder mit einem Credit weniger die Finanzierung verhindern. Der nun unvertretbare Weg muss unabhängig vom Spielstil ausscheiden.

### Zwischenschritt vor Etappe 4

**Wie oft entgeht Maestro eine bessere, zulässige Wahl und woran liegt es?** Zuerst Auswahl, Aufzeichnung und Vergleichsstand sichern. Dann auf frischen Entwicklungsstarts nachzählen und parallel den Fortbau prüfen. Nach dem [Zwischenvergleich](#zwischenvergleich-vor-der-ausweitung) die häufigste belegte Ursache bearbeiten, erneut messen und erst dann über Etappe 4 und 5 entscheiden. Eine höhere Wechselquote ist kein Ziel.

#### Was die Nachzählung im Archiv zeigt

Claudes `Pruefung-Etappe-1-bis-3.md` vom 31.12.2026 nennt zum Stand `b75dc91a8c` für H acht auswertbare Partien mit fünf Corp-Decks. `Zaehlung-Entscheidungen.mts` protokolliert einzelne Fenster. Die Zahlen zu diesen acht Partien stammen aus dem Bericht. Die eigene Nachzählung im [älteren B2.1-Archiv](#b21-nach-der-modulprüfung) hat eine breitere Grundlage. Die beiden Spielstände getrennt auswerten.

| Corp-Hauptentscheidungen ohne Zugende | Claude · H, 8 Partien | Nachzählung · H auf `68e9fc74c6e`, 78 Partien |
| --- | ---: | ---: |
| Gleichstand `tie` | 130 (28,0 %) | 280 (8,3 %) |
| Sperre `priority` | 100 (21,6 %) | 1.119 (33,0 %) |
| Offene Referenz `conditional_reference` | 67 (14,4 %) | 2 (0,06 %) |
| **Diese drei Gruppen zusammen** | **297 von 464 (64,0 %)** | **1.401 von 3.390 (41,3 %)** |
| Wechsel `change` | 96 (20,7 %) | 63 (1,9 %) |
| Bestätigung `reference` | 33 (7,1 %) | 52 (1,5 %) |
| Übrige | 38 (8,2 %) | 1.874 (55,3 %) |

**Zählweg.** Im [geprüften Archiv](#wie-oft-ein-vorsprung-im-restzug-verschwindet) bleiben nach Abzug von 1.049 Zugenden aus 4.439 Hauptfenstern die 3.390 Entscheidungen der rechten Spalte. 029 und 053 gehören zum getrennten Nachlauf. Pro Fenster zuerst `decision.competition.reason`, sonst `decision.block` zählen. Fehlende Angaben bleiben unter „Übrige“. Die drei Gruppen überschneiden sich hier nicht. Die acht Corp- und vier Runnerlisten ergeben 32 Paarungen. Je Corp-Liste beträgt der gemeinsame Anteil 33,4 bis 49,9 %. Bei gleichem Gewicht je Partie liegt er im Mittel bei 43,2 %.

**Die Summe misst keine Entscheidungen „ohne eigenes Urteil“.** Bei allen 280 Gleichständen lag die Referenz mit vorn. In 235 Fällen war der Vergleich vollständig. Von 1.119 Sperren betrafen 613 die Klasse P3. Die damalige Vorauswahl konnte schon wegen dieser Klasse sperren.

In 422 von 829 Fenstern mit Vergleich fehlte die Preiszeile der Referenz. 420 enthielten überhaupt keine Preise, darunter 165 mit `incomplete` und 109 mit `open_reference`. Nur bei den beiden Fällen mit `conditional_reference` lagen Preise für andere Wege vor. Das heutige H prüft [freie Einstiege anders](#wer-entscheidet-über-einen-freien-klick). Wie oft es eine bessere Wahl verpasst, bleibt offen.

#### Schritt 1 · Auswahl, Aufzeichnung und Referenz sichern

**Zulässige Wege erhalten.** Den [Dreiervergleich](#was-das-konzeptreview-nach-etappe-3-gezeigt-hat) mit getrennten Befehlen, zwei Bindungen desselben Befehls und zwei Enden derselben Bindung prüfen. Bleiben Referenz, Kenntnisstand, Pflichten und Bewertung der besseren sicheren Folge unverändert, darf ein unabhängig ausgeschlossener Spitzenweg sie nicht verdrängen. Die Zulässigkeit vor dem endgültigen Kürzen nach Preis klären. Neue gemeinsame Gefahr, unklare Referenz, gesicherte Rettung aus HQ und unmittelbare Niederlage als Gegenfälle prüfen. Den Fehler dort beheben, wo die zulässige Folge verloren geht. Eine automatische Wahl von Platz zwei wäre bei gemeinsamer Gefahr falsch. Eine gebundene Kontrollstellung gezielt prüfen, ohne auf einen Zufallstreffer in Partien zu warten. Claudes sechs Ablehnungen unter 815 Entscheidungen belegen für sich noch keine Verdrängung.

**Abbrüche aufklären.** Claude meldet drei Abbrüche bei 18 Läufen. Vor jeder Serie die beiden betroffenen Starts mit ursprünglichen Deckständen, Seeds, hartem Runner und jeweiliger Aktionsgrenze nachstellen. [Vergleich](../../../packages/ai/src/simulation/corp-plan-competition.ts), [Erklärung](../../../packages/ai/src/simulation/corp-plan-comparison-explanation.ts), [Aufzeichnung](../../../packages/ai/src/simulation/corp-strategy-recorder.ts) und tatsächlichen Engine-Befehl nebeneinander prüfen. `corp_strategy:execution` bündelt mehrere Prüfungen. Die genaue Ursache je Start ist offen.

- *Neon Escrow gegen Deep Market Engine*, `reach-1-1`, H. Wechsel von Platz 2 auf 3, Preise nur für 0 und 3. Der Vergleich kennt für einen Schutznachzug unter anderem `scoreOverSearch` und `measuredSearch`. Die Aufzeichnung prüft bei `change` ohne Referenzzeile als Ausnahme nur `beatsHeldDraw`. Den konkreten fachlichen Nachweis prüfen. Ein bloßer Punktevorsprung gegenüber einer offenen Referenz reicht nie.
- *Tycho ICE Stack gegen Redline Riot*, `claude-reach-5`, H und `uniform`. Wechsel des ICE von HQ zu F&E bei P3. Echte Pflicht, freie Neubewertung, Zentralenschutz und einen möglichen HQ-Transfer auseinanderhalten. Ziel, Anbieter, Plan, Schritt und Ausführungsrecht der gewählten Bindung bis zum Vollzug abgleichen. P3 allein entscheidet die Vergleichbarkeit nicht.

**Abnahme.** Einen unzulässigen Wechsel in der Wahl verhindern oder einen gültigen Nachweis durchgängig anerkennen. Gegenproben mit fehlendem Nachweis und falscher Bindung müssen scheitern. Der [Simulator](../../../packages/ai/src/simulation/ai-game-simulator.ts) verlangt für `corpOrderTrial` die Aufzeichnung. Die betroffenen Starts jeweils mit und ohne zusätzliche Entscheidungsdetails prüfen, H außerdem mit der regulären Wahl vergleichen. Wahl, Gedächtnis, Befehle, Zufallsfolge, Replay und StateHash müssen je Verfahren übereinstimmen. Bei technischem Fehler den betroffenen Vergleich stoppen, beide Seiten des Paars erhalten und nach Korrektur auf gemeinsamem Stand erneut prüfen. Kein stiller Ausschluss oder Ersatzstart.

**„Bisheriges H“ für den Spielvergleich.** Maßstab für den Gesamtgewinn ist die [Spielweise vor Etappe 2](#vergleichsstand-und-messungen-für-maestro) auf `04dd51e527`. Etappe 1 änderte die Wahl nicht. Das spielbare H und der heutige Simulatorwert `reference` enthalten bereits die neue Fortbewertung. Sie dienen der Diagnose des reinen Suchunterschieds. Für den Hauptvergleich nur die frühere Entscheidungslogik als eigene Simulatorvariante abbilden. Engine, Karten, gemeinsame Fachkorrekturen, Planmodule und Runner bleiben für beide gleich. Unterschiede zur alten Fassung offenlegen. An festen Eingaben die frühere Wahl samt Bindung und Fortsetzung nachweisen. Entscheidung 8 muss den Unterschied in der Bewertung des Restzugs zeigen. Ohne diesen Nachweis bleibt der Gesamtvergleich offen.

#### Schritt 2 · Die Häufigkeit auf dem aktuellen Stand ermitteln

Den heutigen H-Stand vor Änderungen an der Wahl sichern. Als erster Block bieten sich acht Corp-Listen aus mehreren Deckfamilien gegen vier Runnerlisten mit je zwei neuen Starts pro Paarung an. Das ergibt 64 gepaarte Entwicklungsstarts für H und `uniform`. Claudes 31 % Gleichstand, 28 % Vorrang und 12 % offene Referenz für `uniform` stammen nur aus fünf Partien mit 259 Entscheidungen. Listen, Startfolge, Aktionsgrenze und Umgang mit Abbrüchen vorab festlegen. Falls eine nötige Korrektur die Wahl ändert, die Stände getrennt ausweisen. Weder die Starts der Schlussprüfung noch die der späteren Zwischenserie verwenden.

**Nenner offenlegen.** Je Verfahren alle Corp-Hauptfenster ohne `end_turn` wie oben zählen. Zusätzlich die tatsächlich freien Vergleiche mit mindestens zwei verschiedenen ausführbaren Befehlen ausweisen. `kind`, Sperre, Vergleichsgrund und `independentComparison` getrennt prüfen. Claudes `free` gibt nur dieses eine Merkmal wieder. Den Wechsel von Platz, Bindung und ausgeführtem Befehl getrennt zählen. Konkurrierende Kennungen im selben Fenster zusätzlich ausweisen. Fehlende Diagnose, abgebrochene und am Aktionslimit beendete Läufe sichtbar halten.

**Je Gruppe die häufigste Ursache bestimmen.** Die konkreten [Aktionsprüfungen](#wer-entscheidet-über-einen-freien-klick), Bindungen und erreichten Enden heranziehen. Die Kurzzeile des Zählskripts allein reicht dafür nicht.

| Gruppe | Erste Unterscheidung | Aussagekräftige Gegenprobe |
| --- | --- | --- |
| `tie` | Gleiche Wirkung oder nur gleicher Zahlenwert? Führt die Referenz mit, oder bleiben mehrere bessere Befehle gleichauf? | Ab derselben Sicht bis zur gemeinsamen Frist prüfen, ob sich Wertung, Zugriff oder verfügbare Mittel unterscheiden. Gleichwertige Wege dürfen gleichauf bleiben. |
| `priority` | Welche konkrete Pflicht, Verlustgefahr oder Bindung erzwingt die Sperre? Welche freie Alternative fehlt allein wegen der Vorauswahl? | Nur den Grund für die Pflicht ändern. Die Sperre muss mit ihm entfallen, eine weiter bestehende Pflicht erhalten bleiben. |
| `conditional_reference` | Für alle Vergleiche die Preiszeile der Referenz und gesonderte bedingte Nachweise suchen. Informationsgrenze, Suchbudget, fehlende Projektion und fehlende Bewertung trennen. | Bei erreichtem Zugende Abwehr, gemeinsam freie Mittel und Bewertbarkeit prüfen. Die von Claude gemeldeten 14 von 26 Fällen mit Zugende sind ein Prüfhinweis. Ein Zugende allein garantiert keinen belastbaren Preis. |

**Reichweite feststellen.** Häufigkeiten pro Entscheidung, Partie und Deckfamilie sowie die Zahl unabhängiger Starts berichten. Auch die übrigen Gründe auf häufige Lücken prüfen. Bis zur ersten Abweichung müssen Sicht, Vorgeschichte, Bindung, Zufallsstand und Gedächtnis übereinstimmen. Ursache der ersten Abweichung festhalten. Danach nur noch vergleichbare Spielereignisse gegenüberstellen. Die vier von Claude beobachteten auseinanderlaufenden Paare zeigen mögliche Reichweite. Ein anderer Befehl belegt keinen Vorteil.

**Vier parallele Gegenproben zum Fortbau.** In der Nachstellung mit 45 Karten in F&E H und `uniform` ab ihren frei erreichten Eröffnungsenden mit zunächst unbekanntem Pflichtnachzug *Konzernputsch* prüfen. Jeweils im ersten Runner-Zug passen, im zweiten entweder passen oder das inzwischen mit der Agenda belegte Fort angreifen. Die Corp wählt Einbau und Aktivierung frei. Ohne Einbau die Ursache klären und eine erzwungene Kontrolle getrennt führen. Bis zum Ende des zweiten folgenden Corp-Zuges Wertungstermin, Punkte, Zugriff, Abwehrkosten und Restmittel vergleichen. Verdeckte Nachzüge vor der Beobachtung vertauschen. Die Wahl muss gleich bleiben. Gleicher Termin bei Pässen und ein Vorteil erst unter Angriff sprechen für finanzierbaren Schutz. Entscheidung 8 bleibt eine Kontrollstellung. Die Serie kann unabhängig vom Ausgang dieser vier Gegenproben beginnen, sofern die technischen Voraussetzungen erfüllt sind.

Bei 64 Besuchen zusätzlich nur die gemeinsame Bevorzugung der Geldfolge variieren. An einem zweiten Fall mit zwei konkurrierenden Projekten verdrängte Folgen prüfen. Nach einem Geldklick das neu finanzierbare Angebot mit einer frischen Fachanfrage aus derselben Stellung vergleichen. So lässt sich ein Ausschluss vor der Fachprüfung von fehlender Auskunft und der späteren Verteilung der Sucharbeit trennen.

#### Zwischenvergleich vor der Ausweitung

**Ergebnis des festen Blocks.** 192 Paare mit 384 replaygeprüften
Partien endeten ohne technischen Fehler. Acht Paare entfielen wegen
der Aktionsgrenze aus der Siegwertung. Beide Verfahren gewinnen
70 von 184 gewerteten Paaren (38,04 %). Zwölf Siegerwechsel gehen
in jede Richtung. Die Differenz ist null, das gepaarte 95-%-Scoreintervall
reicht von −5,51 bis +5,51 Prozentpunkten. Keine vereinbarte Verlustgrenze
löst einen Stopp aus. Ein Vorteil oder Gleichwertigkeit ist nicht belegt.
Bei Rent to Own War Engine stehen 18 gegen 14 Siege, ohne Gegenwechsel
zugunsten von uniform. Das Einzelintervall von −35,85 bis −0,57 Punkten
überschreitet die Stoppschwelle von −5 an seiner oberen Grenze nicht.
Die [Einzelprüfung](#vier-verlorene-siege-mit-rent-to-own-war-engine)
trennt die erste abweichende Wahl vom späteren Spielausgang.

Die privaten Belege liegen unter
`docs/Berichte/Projekt-Meister/Zwischenschritt-6fd05a79e7/Zwischenvergleich-3/`.
Im Simulator unter drei parallelen Prozessen liegen Median/P95/P99
bei 0,391/7,281/22,168 Sekunden für pre_stage_2 und
0,427/8,580/26,336 Sekunden für uniform. Diese Zeiten sind keine
Serverantwortzeiten. Der Block verwendet den integrierten Stand
`81944fcb15` und dieselben 192 Starts. Alte Ergebnisse wurden nicht
beigemischt. Der Block liegt vor der nachfolgenden Korrektur.

**Fortschritt bei Fehlern erhalten.** Auf ausdrücklichen Nutzerauftrag
vom 31.12.2026 lösen technische Fehler und deren Korrekturen keinen
vollständigen Neustart des Vergleichs aus. Abgeschlossene Paare samt
Quellstand und Prüfnachweisen erhalten. Zuerst das betroffene Paar mit
beiden Armen und denselben Seeds nachstellen. Weitere Paare nur bei
konkret belegter Betroffenheit erneut prüfen. Unterschiedliche Stände
und Wiederholungen in der Auswertung sichtbar binden und jeden Start
nur einmal zählen. Erfordert ein Befund einen vollständigen Neustart,
die konkrete Ursache und den Umfang vorlegen und die ausdrückliche
Zustimmung des Projektinhabers abwarten. Keine eigenständige Rücksetzung
der gesamten Serie aus Vorsicht.

**Schritt 3 · Grobe Rückschritte erkennen.** Die [Abnahme und die ersten Unterschiede](#auswahl-und-ausführung-im-zwischenschritt) gegen die festgelegte Referenz sowie die [Zeitmessungen](#antwortzeiten-im-zwischenschritt) liegen vor. Mit festem Suchbudget tritt `uniform` einschließlich der Neubewertung aus Etappe 2 gegen H vor Etappe 2 (`pre_stage_2`) an. Die 192 frischen Entwicklungsstarts folgen dem [Richtwert von rund 200 Paaren](#wann-lohnt-sich-eine-größere-serie). Bei geringer Reichweite zunächst den fehlenden Einfluss klären.

Die [Spielstärkegrenzen](#entscheidungen-vor-dem-spielvergleich) gelten unverändert. Bei technischen Fehlern, Sicht- oder Replayabweichungen den betroffenen Vergleich sofort anhalten. Bei belegtem Rückgang über die Verlustgrenze den Ausbau stoppen. Der Zwischenvergleich kann Rückgänge insbesondere je Deckfamilie übersehen. Auch bei einem tatsächlichen Vorteil von genau drei Prozentpunkten kann die gemessene Differenz in der Schlussprüfung unter der geforderten Schwelle bleiben. Über Änderungen der Grenzen entscheidet der Projektinhaber. Die Schlussgruppe bleibt unberührt.

**Schritt 4 · Eine Ursache beheben und nachmessen.** Die
[Auswahl unter besseren Agendaeinbauten](#wahl-zwischen-besseren-agendaeinbauten)
ist korrigiert und nachgemessen. Die Änderung betrifft sechs der zehn
zulässigen Fälle aus der Nachzählung. Der gesonderte Vergleich bei einem
Transfer aus HQ bleibt erhalten.

**Schritt 5 · Umfang entscheiden.** Die Nachmessung spricht dafür, vor
einer Ausweitung zunächst die angenommene und tatsächlich erreichte
Abwehr bei offenem Wertungsversuch zu unterscheiden. Drei sofortige
Diebstähle bei bekanntem Risiko belegen für sich keinen Fehler beim Rez.
Danach ist die verlorene Geldfolge aus 091 der erste Prüffall für die
Verteilung der Suche über mehrere Deckfamilien. Für eine pauschale
Bevorzugung von Grundgeld, nützlichen Forts oder der bisherigen
Fortsetzung reicht der Befund nicht. Die [Abwehrprüfung](#eingeplante-und-tatsächliche-abwehr-in-etappe-4)
und die [Gegenproben zur Suchverteilung](#zwei-verschiedene-fortsetzungen-der-kampagne)
liegen inzwischen vor.

#### Wahl zwischen besseren Agendaeinbauten

**Ursache.** In sechs der zehn Fälle mit zulässigem Vorsprung aus der
[Nachzählung](#nachzählung-auf-frischen-entwicklungsstarts) hatte die
Wechselprüfung den offenen Einbau bereits zugelassen. Bei zwei oder mehr
gleich guten Befehlen sortierte der Zugplaner diese anschließend wegen
fehlender Deckung oder höherer Exposition wieder aus. Bei nur einem
führenden Befehl bestand diese zweite Hürde nicht. Vier andere Fälle
haben eine andere Ursache. Dort schließt ein Angebot zum Transfer aus HQ
den allgemeinen Vergleich der Zugenden aus.

**Korrektur.** Der [Zugplaner](../../../packages/ai/src/simulation/corp-plan-ranking.ts)
nutzt bei ausschließlich solchen Einbauten das vorliegende Urteil über
die Zulässigkeit. Die [Regeln für gleiche Zugwerte](corp-plan-contracts.md#freie-wahl-bei-gleichen-zugwerten)
entscheiden zwischen den finanzierten Zugenden. Das Wertungsmodul bleibt
für die konkrete Agenda und den Einbau zuständig. Die Herkunft der
beiden Risikobelege ist in der [Diagnose](corp-decision-diagnostics.md)
beschrieben. Neue Suchwege, Gewichte und Zufallsziehungen entfallen.
Die historische Wahl `pre_stage_2` bleibt erhalten.

**Feste Stellungen.** Die Wiederholung der Rangfolge mit denselben
Preisen und Befehlen ändert genau sechs der 30 Gleichstände mit
Vorsprung. Alle 20 Sperren gegen einen Wechsel bleiben wirksam. In
`uniform` 007/324 übersteigt der Zeitgewinn von 10 die Mehrkosten
von 7,8. In 007/294 reichen 10 bei Kosten von 12 nicht. Bei H 028/119
bleiben nach *Datenfort-Rückgewinnung* 19 statt 17 Credits frei.
In H 014/5 und in 007/162, 179, 197 und 324 entscheidet zuletzt die
gebundene Aktion. Im Archiv des 192er-Blocks ändert sich die Rangfolge
für `uniform` bei 12 von 10.112 Entscheidungen in sieben Starts. Die
77 früheren Gleichstände über der Empfehlung enthalten 23 mit mindestens
einer zulässigen Alternative. Spätere Stellungen derselben Partie sind
Einzelproben. Nach der ersten Änderung ist ihr Erreichen offen.

**Gespielte Fortsetzungen.** Pro betroffenem Start wurde nur der erste
Wechsel mit identischer Eingabe, Plangedächtnis und Zufallsstand frei
weitergespielt. In 014/5 stiehlt der Runner *KI-Sicherheitsdirektoren*
und die Corp wertet das zweite Exemplar. Beide Verläufe stehen nach dem
nächsten Corp-Zug bei 1 zu 1. In 028/119 stiehlt der Runner
*Datenfort-Rückgewinnung* und in 007/162 *Datenfort-Neukartierung*.
Am Beginn des nächsten Corp-Zugs hat der Runner jeweils zwei Punkte
mehr als im bisherigen Verlauf.

Die [Gegenprobe zu 014/5](../../../packages/ai/src/simulation/meister-contested-tie.native.test.ts)
prüft heute zwei Varianten ohne beschleunigte Wertung aus HQ.
Mit *Fetch 4.0.1* vor F&E rechtfertigt die frühere Wertung ein höheres
Zugriffsrisiko. Nach dem gewählten Einbau kann der Runner die Agenda
stehlen oder passen und der Corp die Wertung ermöglichen.
Mit *Filter* vor F&E und einer vorgegebenen Einnahme vor dem letzten
Klick bleiben beide Kopien in HQ. In dieser Stellung prüft Maestro
beide Einbauten ohne zusätzliches Zugriffsrisiko. Die Tests für die
Risikogrenzen verwenden die Preise dieser zweiten Stellung.

**Acht frische Entwicklungspaare.** Je eine Partie pro Corp-Liste und
Verfahren, vier Runnerlisten, unveränderte Suche je Verfahren, 600 Aktionen
als Grenze. Alle 16 Partien endeten regulär mit gültigem Replay. Keine
fehlenden Entscheidungen oder Aktionsprüfungen. Wie bei der Nachzählung
zählen nur Corp-Hauptfenster ohne ausgeführtes Zugende.

| Messgröße | H | `uniform` |
|---|---:|---:|
| Entscheidungen insgesamt / freie Vergleiche | 421 / 353 | 400 / 326 |
| Merkmal `independentComparison` | 348 | 317 |
| Wechsel des Platzes / der Bindung / des Befehls / ausgeführte andere Aktion | 49 / 49 / 49 / 49 | 43 / 43 / 43 / 43 |
| Durch die Korrektur veränderte Entscheidungen | 1 | 0 |
| Aufgezeichnete Suchbesuche | 10.781 | 9.686 |
| Median / P95 / P99 in Sekunden | 0,338 / 4,016 / 13,634 | 0,279 / 4,319 / 12,324 |

Die Zeiten gelten für die Simulation unter wechselnder Last. Sie messen
keinen isolierten Geschwindigkeitsunterschied. Im **neuen** Start 007/181
hat H mit 70 Besuchen vor und nach der Korrektur identische Preise.
*Theorembeweis* in Fort 2 erhält −509,5 gegenüber −521 für *Stadtnetz
London* in HQ. Nach zwei Entwicklungen, zwei Runs auf das Fort und drei
weiteren Entwicklungen wertet H die Agenda bei 202. Der Stand wechselt
von 0 zu 2 auf 3 zu 2. Beim Kontrolllauf auf `81944fcb15` stiehlt der
Runner stattdessen *Unregistriertes Labor* in Fort 1. Die Corp verliert
beide Partien, zuvor 2 zu 7, jetzt 4 zu 7. Das ist eine nachgewiesene
Verbesserung des Punktestands in dieser Partie.

**Fortsetzung der Nachmessung.** Bei 005/263 war die Reihenfolge der
automatischen Auszahlungen von *Braindance-Kampagne* und
*Investmentgesellschaft* ungeklärt. Auf dem Ausgangsstand und nach der
Auswahlkorrektur waren alle 263 vorherigen Schritte sowie der nächste
Eingang identisch. Der [Löser](../../../packages/ai/src/runtime/corp-start-of-turn-order-choice.ts)
bindet jetzt auch die zweite Quelle. Beide Reihenfolgen führen von 14
auf 17 Credits und nach dem Pflichtziehen zum selben Zustand. Nur Paar 005
wurde mit den gleichen Seeds wiederholt. Sein H-Verlauf blieb vollständig
gleich. Als der Quellvergleich bei 008 die zwischenzeitliche Änderung
erkannte, waren beide Mitschnitte bereits geschrieben. Prüfsummen,
Startvorgaben, gemeinsame Vorgeschichte und Replays sind geprüft.
Nur Liste 005 enthält das betroffene Auszahlungsprofil. Die privaten
Nachweise mit getrennter Quellbindung liegen im Hauptcheckout unter
`docs/Berichte/Projekt-Meister/Zwischenschritt-6fd05a79e7/Schritt4/`.

#### Vier verlorene Siege mit Rent to Own War Engine

**Keine der vier Partien erreicht den korrigierten Fehler.** In den
24 Spielen dieser Corp-Liste mit `uniform` ändert die neue Rangfolge
keine der 1.224 aufgezeichneten Entscheidungen. Auch in 147/15 bleiben
alle höher bewerteten Alternativen gesperrt. Die Exposition steigt
von 1,8 auf 3. Beide Verfahren spielen dort dieselbe Aktion.

Für die vier Siegerwechsel wurden beide Befehlsfolgen mit der Engine
bis zum ursprünglichen Endzustand geprüft. Die folgende Tabelle nennt
die erste tatsächlich andere Aktion und die Endpunkte aus Corp-Sicht.
Eine dritte Probe mit H nach Etappe 2 trennt den Einfluss der erneuten
Bewertung vom Wechsel auf `uniform`. Sie endet jeweils bei dieser Aktion.
Die gegnerischen Karten und späteren Zugriffe waren für die Corp bei
der Wahl nur im Umfang ihrer damaligen Spielsicht bekannt.

| Paar / Aktion | H vor Etappe 2 | `uniform` | H nach Etappe 2 |
|---|---|---|---|
| 051/88 · R&D Express | Grundgeld, 9 zu 4 | *Feindliche Übernahme* in Fort 1, 2 zu 7 | Einbau |
| 091/20 · Bit-Denial Lock | *BBS-Flüsterkampagne* ins neue Fort, 7 zu 5 | *Geisterinquisition* vor dem Archiv, 2 zu 10 | Kampagne |
| 131/3 · Ice Destruction Runner | *Rauschwall* vor neuem Fort, 9 zu 3 | *Datenwall* vor F&E, 6 zu 9 | *Rauschwall* |
| 147/83 · R&D Express | *Wahrheitsoptimierung* in Fort 1, 8 zu 6 | *Kugel und Kette* vor dem Archiv, 6 zu 7 | *Wahrheitsoptimierung* |

- **051.** Nach demselben *Rauschwall* in 87 unterscheiden sich
  die gespeicherten Alternativen. H nach Etappe 2 hat bei 88 exakt
  das Gedächtnis der früheren Fassung. Für den Geldweg wurde ein freier
  Credit erwartet. Die erneute Prüfung ergibt null freie Credits. Die
  Fortsetzungsprüfung meldet `effect_changed`. Drei Wege liegen bei 240,
  darunter die Empfehlung. Beide Verfahren spielen danach *Nachtschicht*.
  Mit Einbau bleiben neun, mit Grundgeld zehn Credits. Auf den Einbau
  folgen im nächsten Runner-Zug Diebstähle von *Konzernkrieg* aus HQ
  und *Feindliche Übernahme* aus Fort 1. Das frühere H hält die
  Geldfortsetzung trotz der veränderten Wirkung. Dieser Gegenfall
  rechtfertigt keine pauschale Bindung an die alte Folge.
- **091.** H erreicht bei 15 Besuchen der Kampagne den Einbau, das Rez
  und zwei Nutzungen. Es spielt alle vier Schritte und endet mit sechs
  Credits. `uniform` erreicht bei fünf Besuchen für die Kampagne nur
  −3 statt −2. Vor dem Archiv plant es anschließend zweimal Grundgeld
  für vier Credits. Es zieht bei 21 stattdessen eine Karte und endet mit
  drei. Beim nächsten Run auf F&E aktiviert H *Datenwall*, `uniform`
  verzichtet. Beide werten *Personalabbau*. Die ersten sechs Punkte
  des Runners gegen `uniform` kommen aus F&E. Eine fehlende Geldfolge
  in der Suche und die anschließende Neuplanung sind getrennte Befunde.
- **131.** Bei gleicher Eingabe, gleichem Gedächtnis und je vier
  Besuchen pro verglichenem Einstieg erreicht die Suche unterschiedliche
  Zugenden. H schützt nach dem Fort HQ und F&E. `uniform` baut nach
  dem Schutz von F&E *Filter* und *Personalabbau* in Fort 1 und wertet
  bei 22, H erst bei 33. Bei 6 zu 3 verliert `uniform` zweimal
  *Konzernkrieg* aus Fort 2. Die Eröffnung hat ihr frühes Ziel erreicht.
- **147.** H misst für die Installation von *Wahrheitsoptimierung*
  auch zweimal Grundgeld und erhält −16,6. `uniform` misst bei fünf
  statt sechs Besuchen nur zwei Enden, das beste bei −20,5. Der
  Archivbau erreicht −16,6. Beide nehmen anschließend zweimal Geld
  und enden mit acht Credits. `uniform` führt später 6 zu 1. Erst
  der gemeinsame F&E-Zugriff auf *Personalabbau* und *Tycho-Erweiterung*
  bringt dem Runner die letzten sechs Punkte.

Bei 091, 131 und 147 stimmen auch Plangedächtnis und Zufallsstand
aller drei Verfahren vor der ersten abweichenden Aktion überein. Das
belegt andere Suchergebnisse unter gleichen Voraussetzungen. Die
Gewinnwirkung eines einzelnen alternativen Klicks bleibt in allen vier
Fällen offen. Es gibt keine Sonderregel für diese Deckliste.

#### Auswahl und Ausführung im Zwischenschritt

**Kann ein unzulässiger Weg einen besseren sicheren verdrängen?** Beim
Ausgangsstand `6fd05a79e7` war das möglich. Der
[neue Vergleich](corp-plan-contracts.md#freie-pläne-gemeinsam-bewerten)
prüft unabhängig bessere Folgen vor der Kürzung nach Preis. Die reguläre
freie Wahl von H und die beiden Suchvarianten erhalten diese Korrektur.
Der [Dreiervergleich](../../../packages/ai/src/simulation/meister-eligible-paths.native.test.ts)
prüft verschiedene Befehle, zwei Bindungen desselben Befehls sowie zwei
Enden einer Bindung. Beim letzten Fall ist die Stellung nach
*Effizienzexperten* nativ, die beiden Preise für Grundgeld und
*Forderungseinzug* sind gezielt vorgegeben. Die Referenz bleibt fest.
Eine geteilte Gefahr kann einen Wechsel weiterhin verhindern.

Im [Einbaufall](../../../packages/ai/src/simulation/meister-exposure.native.test.ts)
erreicht *Forderungseinzug* rund −2,167 und Grundgeld −2.
Beide brauchen zwölf Credits für den gemeinsamen Schutz. Der maximale
Zugriff beträgt jeweils fünf Punkte. Die erwartete Exposition sinkt von
fünf auf 13/3. *Konzernputsch* im zweiten Fort erreicht einen höheren
Wert und braucht elf Credits Abwehr. Bei 13 Credits fehlen ihm drei für
die Wertungsfrist. H nimmt Grundgeld. Bei 17 Credits gelingt der Einbau
mit späterer Wertung. Die offenen Referenzen, der geschützte Transfer
aus HQ und die Abwehr einer unmittelbaren Niederlage bleiben gesondert geprüft.

**Warum drei Mitschnitte abbrachen.** Die ursprünglichen Starts mit den
beiden Aktionsgrenzen reproduzieren den Fehler. Bei *Neon Escrow* bestätigt
`measuredSearch` für HQ die Wahl von Platz 3 statt 2. Die Aufzeichnung
kannte nur einen Teil der zulässigen Nachweise. Bei *Tycho ICE Stack*
gehört der mögliche Transfer aus HQ zu einer anderen Alternative. Das
tatsächlich gewählte ICE vor F&E hat eine eigenständige Bindung. Ein
P3-Rang belegt keine Sperre. Der [Mitschnitt](corp-decision-diagnostics.md#suchvergleich-mit-der-freien-aktionswahl)
prüft den konkreten Wechsel und den Vollzug auch ohne zusätzliche Details.
Die Erklärung verwendet den Auftrag, der das ICE wirklich bereitgestellt
hat. [Gegenproben](../../../packages/ai/src/simulation/meister-recorder.native.test.ts)
mit fehlendem Nachweis oder abweichender Bindung scheitern.

| Kontrollstart gegen harten Runner | Verfahren | Befehle | Corp-Hauptfenster mit Zugende | StateHash |
| --- | --- | ---: | ---: | --- |
| Neon Escrow gegen Deep Market Engine | H | 121 | 33 | `fnv1a:5187b814` |
| Tycho ICE Stack gegen Redline Riot | H | 56 | 16 | `fnv1a:fa498bc8` |
| Tycho ICE Stack gegen Redline Riot | `uniform` | 56 | 16 | `fnv1a:ee46f9de` |
| Neon Escrow gegen Deep Market Engine | `uniform` | 130 | 31 | `fnv1a:4738f689` |

Je Verfahren stimmen Aufzeichnung mit und ohne Details sowie bei H
zusätzlich die reguläre Wahl überein. Alle zehn Läufe bestätigen Befehle,
Gedächtnis, Zufallsfolge, Replay und Hashfolge. Alle 96 Fenster sind
erklärbar. Der vierte Fall zeigt eine **geänderte Wahl**. Vor der Korrektur
blieb bei Aktion 3 *Forderungseinzug* vorn. Jetzt scheiden fünf
riskantere Wege aus. Platz 6 und 8 vertreten denselben Befehl für
*Datenwall* am neuen Fort. Er erreicht −243 gegenüber −260 der Referenz.
Beide Stände getrennt auswerten. Der Sieger dieser Einzelpartie ist kein
Nachweis für die Spielstärke.

**Weiterer Abbruch vor dem Vergleich.** Beim ersten frischen Start der
Reichweitenprobe scheiterten in Zustand 56 alle vier Verfahren und die
reguläre H-Wahl. Für vier Rücknahmeziele von *Cowboy-Sysop* erkannte die
[gemeinsame Prüfung](corp-plan-contracts.md#vertikale-implementierung-von-ambush-und-bluff)
die fachlich zuständigen Module nicht an. Auf derselben Eingabe mit dem
ursprünglichen Gedächtnis wählen alle fünf Wege nach der Korrektur
gewöhnliches Grundgeld. Der Zufallszähler bleibt bei 146. Replay und
Zustand stimmen mit `fnv1a:0b445c46` überein. Das gespeicherte Vorhaben
unterscheidet sich bereits. Die beiden vollständigen Paare mit denselben
Starts laufen nach der Korrektur bis zum Ergebnis und bestehen das Replay.

**Ein freier Vergleich am letzten Klick.** In Start 038 der Nachzählung
wählt `uniform` bei 48 *KI-Sicherheitsdirektoren* im neuen Fort anstelle
von *Geisterinquisition* vor HQ. Die Preiszeilen beider Wege und die
Risikoprüfung erlauben den Wechsel. Trotz P3 gibt es keine Sperre.
Die [Aufzeichnung](corp-decision-diagnostics.md#einen-vergleich-lesen)
hatte den eigenständigen Agenda-Vergleich ohne Angaben zur mehrstufigen
Suche übersehen. Sie prüft nun dessen Aktionsbindung und Risikonachweis
auch ohne Zusatzdetails. Beim Wiederholen der 56 Befehle stimmen beide
Verfahren jeweils mit ihrer ursprünglichen Ausführung und mit dem
Replay überein. Alle 17 Fenster von `uniform` sind erklärbar. Die
[Gegenproben](../../../packages/ai/src/simulation/meister-recorder.native.test.ts)
weisen einen fehlenden Risikonachweis und einen fremden Aufruf zurück.

**Wann unterscheiden sich die Verfahren erstmals?** In den beiden
Reichweitenproben gegen `pre_stage_2` unterscheidet sich bei Aktion 3
bzw. 34 zuerst die gespeicherte Liste möglicher Fortsetzungen. In beiden
Fällen bleiben der aktuelle Befehl und die Bindung gleich. Bei `uniform`
kommt ein ICE-Einbau vor HQ bzw. ein Grundgeldklick als Alternative
hinzu. Das belegt die Wiederholung mit allen vorherigen Eingaben und
Speicherständen. Danach bleiben sogar die Zustandsfolgen bis zum
Spielende gleich. Eine andere Platznummer im Suchprotokoll und auch
eine geänderte Prognose allein belegen keinen Einfluss auf die Partie.

**Acht weitere Entwicklungsstarts.** Je eine frische Partie pro Corp-Liste
gegen dieselbe Runnerliste, jeweils für `pre_stage_2` und `uniform`.
Alle 16 Partien enden mit Ergebnis und gültigem Replay. Beim ersten
Unterschied sind Vorgeschichte, Eingabe, Zufallsstand und bisheriges
Gedächtnis gleich. In sieben Paaren ändert sich zunächst nur der
gespeicherte Plan. Zweimal ändert sich allein die Reihenfolge der
Alternativen, zweimal auch ihre Mehrfachnennung. In zwei weiteren Fällen
kommen neue Alternativen hinzu. Einmal ändern sich der vorgesehene Schritt
und die erwarteten freien Mittel. Im achten Fall wechselt die Bindung.

- **004, Aktion 3.** *Zwickmühle* vor F&E statt HQ wählen alle drei
  Varianten. Die Gegenprobe mit dem heutigen H bestätigt den früheren
  Plan mit zweimal Grundgeld und identischem Folgegedächtnis. `uniform`
  prüft zwei Bindungen für denselben Befehl und wählt die mit einer
  Operation und Grundgeld als Fortsetzung. Beim zweiten Klick nehmen
  beide Geld. Bei Aktion 5 spielt das frühere H *Forderungseinzug*,
  `uniform` nimmt wieder Geld. Beide Partien gewinnt der Runner.
- **003, Aktion 32.** *Shock.r* vor HQ mit derselben Bindung. Unter
  `uniform` stehen die neun gespeicherten Alternativen in anderer
  Reihenfolge. Die [erneute Prüfung](../../../packages/ai/src/plans/corp-free-forecast.ts)
  nutzt diese Reihenfolge nicht. Nach Aktion 33 ist das Gedächtnis
  wieder gleich. Erst bei 137 ändert sich der Spielverlauf. Der spätere
  Siegerwechsel lässt sich der Reihenfolge bei 32 nicht zurechnen.

In den sechs anderen Paaren bleiben alle Zustandsfolgen gleich. Die
zwei ersten und die acht zusätzlichen Paare belegen einen Einfluss auf
die Partie in zwei Fällen. Sie erlauben keine Schätzung des Vorteils
über die unterschiedlichen Runnerlisten hinweg.

**Welches H ist der Maßstab?** `reference` enthält die Fortbewertung aus
Etappe 2 und die heutige Auswahl. `pre_stage_2` bildet nur im Simulator
die frühere Wahl nach. Der Abgleich mit den im Speicher aus `04dd51e527`
geladenen Quellen prüft die freie Eröffnung, den vorgegebenen Fortbeginn
und die auf Grundgeld begrenzte Vorschau mit 45 und 46 Karten in F&E.
Bei allen 18 Entscheidungen stimmen gewählte Bindung, Prognose, Vollzug,
Replay und StateHash überein. Alle 224 verglichenen Einstiegspreise sind
gleich. Die gemeinsame aktuelle Schutzrechnung verändert einzelne
Kostenbelege. Bei zwei ungewählten Alternativen nach dem HQ-Beginn vertritt
ein anderer Weg den Preis −6 für *Endloser Korridor* vor dem neuen Fort.
Dort blieben früher zehn und jetzt acht Credits. Nach dem vorgegebenen
Fortbeginn spielt das frühere H *Endloser Korridor* vor HQ und baut
*Datenmaurer* ein. Das heutige H wählt zweimal Grundgeld. Den Unterschied
entscheidet der Wert des früheren Termins von `3 × 4/45` bzw. `3 × 4/46`.

#### Nachzählung auf frischen Entwicklungsstarts

**Messstand.** Die [Nachzählung](../../../scripts/meister-zwischen/design.mts)
verwendet acht Corp- und vier Runnerlisten aus der Entwicklung. Für
jede Paarung wurden vorab zwei Starts festgelegt. Beide Seiten eines
Paars verwenden dieselben Listen, Seeds und denselben harten Runner.
H (`reference`) und `uniform` enthalten die Fortbewertung aus Etappe 2
und die korrigierte Auswahl. Die Reihenfolge wechselt. Am Limit von 600
Aktionen zählt der belegte Verlauf bis dahin, ohne einen Sieger zu
unterstellen. Die anfänglichen Speicherabbrüche und der Fehler bei der
Rücknahme ins HQ sind in der privaten Ablage getrennt nachgewiesen.
Die betroffenen Starts wurden nach Korrektur mit denselben Vorgaben wiederholt.

Die [Auswertung](../../../scripts/meister-auswertung.mts) zählt pro
Verfahren jedes Corp-Hauptfenster ohne ausgeführtes Zugende. Vorrang
hat der Vergleichsgrund, sonst die Sperre. Ein freier Vergleich erfordert
mindestens zwei verschiedene ausführbare Befehle mit Bindung in den
Aktionsprüfungen, einen Vergleich und keine Sperre. Ein Eintrag
`independentComparison` allein genügt dafür nicht. Ein Preis ist erst
mit der zugehörigen Bindung und dem ausgewerteten Ende aussagekräftig.
Der [Vergleich der Eingaben](../../../scripts/meister-zwischen/pair.mts)
endet beim ersten Unterschied mit identischer Vorgeschichte. Danach
zählen nur noch Häufigkeiten pro Verfahren und vergleichbare Ereignisse.

Die privaten Messdaten, Nachstellungen und Wiederholungsbefehle liegen
im Hauptcheckout in `docs/Berichte/Projekt-Meister/Zwischenschritt-6fd05a79e7/`.

**64 vollständige Paare, 128 Partien mit gültigem Replay.** Keine Partie
erreichte die Aktionsgrenze. Nach dem Aufzeichnungsfehler in 038 wurden
beide Seiten erneut geprüft. Bei den betroffenen früheren Paaren 014 und
023 stimmen vor und nach der Korrektur alle Befehle, Speicherstände und
Vergleichsdaten bis auf die Messdauer überein. 35 unveränderte und 29
neu geprüfte Paare ergeben 64 verschiedene Starts. Die folgenden
Häufigkeiten beschreiben die heutige Wahl, einschließlich der Korrektur
aus Schritt 1. Zum Vergleich mit H **vor** Etappe 2 dienen bisher nur
die gesonderten [Reichweitenproben](#auswahl-und-ausführung-im-zwischenschritt).

| Hauptentscheidungen der Corp | H | `uniform` |
| --- | ---: | ---: |
| Ohne ausgeführtes Zugende | 3.016 | 2.777 |
| Davon freie Vergleiche | 2.411 (79,9 %) | 2.180 (78,5 %) |
| Gleichstand | 794 (26,3 %) | 771 (27,8 %) |
| Sperre wegen Vorrang | 596 (19,8 %) | 589 (21,2 %) |
| Offene Referenz | 549 (18,2 %) | 450 (16,2 %) |
| **Gleichstand, Vorrang oder offene Referenz** | **1.939 (64,3 %)** | **1.810 (65,2 %)** |
| Wechsel | 470 | 449 |
| Bestätigung der Referenz | 249 | 202 |
| Nur ein bekannter Wert | 275 | 219 |
| Übrige Gründe | 83 | 97 |

Bei gleichem Gewicht je Partie beträgt der gemeinsame Anteil 64,3 bzw.
63,6 %. Über die acht Corp-Listen reicht er von 49,1 bis 75,2 % bei H
und von 39,6 bis 77,3 % bei `uniform`. Pro Liste liegen acht Starts vor.
Lange Partien und wiederholte Entscheidungen im selben Spiel sind keine
unabhängigen Beobachtungen. Die drei Gründe überschneiden sich in diesen
Daten nicht. Ihr gemeinsamer Anteil misst keine Fehlerquote.

**Reichweite und Vollzug.** Bis zur ersten Abweichung einschließlich
der gemeinsamen Eingabe sind 142 Hauptentscheidungen vergleichbar.
47-mal unterscheidet sich zunächst das Gedächtnis, dreimal die Bindung
bei gleichem Befehl und 14-mal der Befehl. In 39 Paaren ändert sich
irgendwann der Spielverlauf, in fünf der Sieger. Davon gewinnt zweimal
die Corp mit `uniform` und dreimal mit H. Die Nachzählung ist keine
Spielstärkeprüfung.

| Änderung gegenüber der vorgeschlagenen Referenz | H | `uniform` |
| --- | ---: | ---: |
| Anderer Platz | 470 | 449 |
| Andere Bindung | 470 | 449 |
| Anderer Befehl des Planers | 470 | 446 |
| Andere von der Engine ausgeführte Aktion | 472 | 448 |

Bei 013/70, 032/20 und 045/4 wechselt `uniform` die Bindung für denselben
Befehl. Je acht freie Vergleiche münden in eine Auslosung durch die
Engine. Zweimal ändert sich dadurch das Ziel, bei 036/3 und 042/3.
Alle direkten Ausführungen stimmen mit der gewählten Bindung überein.
Für jedes Fenster liegen die Entscheidung und ihre Aktionsprüfungen vor.
Bei 44 bzw. 62 freien Vergleichen fehlt das Kennzeichen
`independentComparison`. 302 bzw. 241 freie Vergleiche tragen die
Ausführungsklasse `priority`. 31 bzw. 18 davon wechseln den Platz.

**Wirkung der Auswahl aus Schritt 1.** Beide Verfahren weisen je
18 Wechsel mit ausgeschlossenen Kandidaten aus. In sechs bzw. sieben
dieser Fälle liegt der ausgeschlossene Wert sogar über dem gewählten.
Das betrifft vier bzw. sieben Starts. Diese Zählung allein beweist
keine Änderung gegenüber der alten Auswahl. Dafür dient der direkte
Vergleich bei *Neon Escrow*.

**Was ein Gleichstand kostet.** In 785 von 794 bzw. 750 von 771 Fällen
führt die Referenz mit. Über alle Gleichstände stimmen bei 146 bzw. 116
die gemessenen Wertungsaussichten, Zugriffe und Mittel überein. Bei 648
bzw. 654 unterscheiden sich schon die Mittel. Gleiche Messgrößen belegen
keine vollständige Gleichwertigkeit.

Bei neun bzw. 21 Gleichständen liegen mehrere verschiedene Befehle
über der Referenz. Die [Wechselprüfung](../../../packages/ai/src/simulation/corp-plan-ranking.ts)
schließt in fünf bzw. 15 Fällen sämtliche Spitzenwege wegen höherer
Gefahr oder eines ungesicherten Transfers aus HQ aus. In **vier bzw.
sechs Entscheidungen** bestehen dagegen höher bewertete Wege diese
Prüfung und die Wahl bleibt auf der Referenz. Zusammen betrifft das
fünf verschiedene Starts mit fünf Corp-Listen. H ist bei 014/5, 028/119
sowie 061/3 und 061/4 betroffen. Bei `uniform` gehören vier Fälle zu 007,
je einer zu 061 und 064. Die [Gegenprobe mit zwei Exemplaren](#gegenproben-an-tatsächlich-erreichten-entscheidungen)
belegt den Mechanismus. Er tritt auch bei verschiedenen Einbauorten und
bei unterschiedlichen Befehlen auf. Hier liegt die erste wiederholt
nachgewiesene Lücke für Schritt 4 **des Zwischenschritts**. Die
[Nachmessung](#wahl-zwischen-besseren-agendaeinbauten) trennt die beiden
Ursachen und die Wirkung auf dem Brett.

**Vorrang.** Dringende, konkret gebundene Wertungsaufträge erklären 313 bzw. 312 Sperren,
akute Verlustgefahr an HQ, F&E oder Archiv 270 bzw. 264 und gebundene P1-Folgen
des Moduls `corp.execute_punish_sequence` je 13. Von den Sperren betreffen
225 bzw. 224 P3. In 064/159 bei H steht neben dem P2-Schutz vor HQ ein
P4-Einbau zum Schutz eines Wertungsforts. In allen anderen gesperrten
Vergleichen bleibt nur ein Befehl übrig. Die Rangklasse allein reicht
weder zum Sperren noch zum Freigeben.

**Offene Referenz.** Bei 932 bzw. 788 freien Vergleichen hat der
Referenzplatz keine Preiszeile, bei 337 bzw. 299 fehlt jeder Preis.
Für 53 bzw. 56 liegen eigene bedingte Werte vor. Die 46 bzw. 39
tatsächlichen Wechsel ohne Referenzpreis haben jeweils einen gesonderten
Nachweis. In 051/96 bei `uniform` hat derselbe Befehl als Geldweg einen
Preis, als gebundener Schutzweg aber das Suchlimit erreicht. Der Preis
des Geldwegs darf die fehlende Zeile nicht ersetzen.

Von den 549 bzw. 450 Fällen mit `conditional_reference` erreichen 383
bzw. 318 ein Zugende. Bei 352 bzw. 300 davon steht bei zu vielen Karten
im HQ die Auflösung noch aus. Die gemeinsame Abwehr ist hier offen.
Bei 137 bzw. 120 der gesamten Gruppe stoppt die Informationsgrenze.
Eine Budgetkürzung ist bei H in dieser Gruppe nie, bei `uniform` elfmal
vermerkt, davon zehnmal zusammen mit der offenen Auflösung. Beim
ebenfalls häufigen `single_known` fehlt der Referenzpreis jedes Mal.
Auch dort ist die offene Auflösung die häufigste einzelne Ursache
(138 bzw. 117). Die [Abwurfproben](#gegenproben-an-tatsächlich-erreichten-entscheidungen)
zeigen eine messbare Lücke. Ein entgangener besserer Weg folgt daraus
noch nicht.

Auch Alternativen bleiben ohne Preis. Bei 1.625 bzw. 1.382 Entscheidungen
fehlt für mindestens einen Einbau oder eine Entwicklung die
[Projektbewertung](../../../packages/ai/src/plans/corp-strategic-offers.ts).
Bei 62 bzw. 63 freien Vergleichen ist mindestens eine weitere legale
Aktion ohne ausführbare Bindung. Diese Häufigkeiten zählen offene Fragen
zu Alternativen. Sie belegen weder eine bessere Fortsetzung noch einen
Grund für eine pauschale Änderung der Planmodule.

#### Gegenproben an tatsächlich erreichten Entscheidungen

Die Nummern beziehen sich auf die [Nachzählung](#nachzählung-auf-frischen-entwicklungsstarts)
mit dem heutigen H. Die Alternativen wurden ab der jeweiligen Eingabe
mit gleichem Gedächtnis und Zufallsstand nachgestellt. Alle Befehle
stammen aus der Engine. Die vorgegebenen Wege haben ein gültiges Replay.

**Wann verdeckt ein Gleichstand eine bessere zulässige Wahl?**

- **001/125.** Grundgeld und die kostenlose Aktivierung von *Bizarre
  Verschlüsselung* gefolgt von Grundgeld erreichen jeweils −2.
  Am Beginn des Runner-Zugs stimmen Punkte, Zugriff und Mittel überein.
  Von sechs Credits sind nach vier für die Abwehr zwei frei.
  Die aktivierte Karte unterscheidet die Stellungen weiterhin.
- **014/78.** Die zehn Einbauten von *Geisterinquisition* und der
  Geldklick erreichen alle −3. Beim gleichen Zugriff bleiben je nach
  Einbauort vier oder fünf Credits, bei Grundgeld sechs. H nimmt Geld.
  Ein gleicher Preis beweist keine gleiche Wirkung.
- **003/301, hier `uniform`.** Vier verschiedene Befehle erreichen
  −119 statt −120. Jeder erhöht den maximalen Zugriff von sieben auf elf
  Punkte bei gleicher Exposition von 3,2. Der mögliche sofortige Verlust
  bleibt. Die [Wechselprüfung](../../../packages/ai/src/simulation/corp-plan-ranking.ts)
  lehnt die vier Wege einzeln ab.
- **014/5.** Beide Exemplare von *KI-Sicherheitsdirektoren* im neuen Fort
  erhalten 5,5 statt −3 für *Straßensperre* vor HQ. Beide bestehen die
  Wechselprüfung. In der isolierten Rangfolge genügt es, einen der beiden
  Preise wegzulassen, damit der andere gewinnt. Mit beiden bleibt die
  deutlich schlechter bewertete Referenz vorn. Die übrigen Preise und
  alle geprüften Risiken bleiben gleich.

**Welche Folgen hat 014/5?** Bei einem Pass kann die Corp jedes der
beiden Exemplare im nächsten Zug dreimal entwickeln und für einen Punkt
werten. Fünf Credits bleiben. Nach dem HQ-Bau reichen die drei Klicks
für den Einbau und zwei Entwicklungen. Sechs Credits bleiben. Greift
der Runner das neue ungeschützte Fort sofort an, stiehlt er in beiden
Fällen die Agenda. Die Auswahl verliert also eine zulässige Möglichkeit
mit früherem Termin. Die Wahl der stärkeren Spielweise bleibt offen.
Ein Gleichstand ist weder eine zusätzliche Stimme für identische
Karten noch ein Grund, die Risikoprüfung auszulassen.

**Eine Auslosung trotz verschiedener Restzüge.** Bei 042/3 ist
*Datenwall* vor HQ oder F&E im
[unmittelbaren Schutzvergleich](../../../packages/ai/src/corp/defense/corp-central-defense-allocation.ts)
nah genug für das bestehende Losverfahren. Beide Einbauten kosten einen
Klick und null Credits. Für den Restzug ergibt H dagegen −261,67 vor HQ
und −40 vor F&E. Die erwartete Exposition steigt beim Wechsel von rund
1,74 auf drei Punkte. H behält wegen der höheren Gefahr HQ bei,
`uniform` wegen eines Gleichstands mehrerer Alternativen. In beiden
Fällen zieht die Engine mit Zähler 147 F&E. Die Ausführung und das Replay
stimmen überein. Das Los bezieht sich auf den lokalen Einbauschritt.
Eine Gleichwertigkeit der vollständigen Folgen ist damit nicht belegt.
Diese bereits bestehende Zufallswahl getrennt von der späteren
Risikoneigung auswerten.

**Wann die Sperre fällt.** In 003/19 hat *Personalabbau* noch keine
Marke. Mit den ursprünglichen fünf und mit genau drei Credits bleibt
nur der P3-Weg über die sofortige Wertung im Vergleich. Dreimal
Entwickeln und Werten ist legal. Mit zwei Credits bleiben sowohl das
Entwickeln als auch Grundgeld legal. Für die Wertung in diesem Zug
fehlt aber ein Credit. Es gibt jetzt neun Bindungen ohne Sperre.
Die Corp wählt Grundgeld, weiterhin mit P3. Die erste Entwicklung
bleibt ohne Projektpreis. Vor dem Vergleich wurde das ursprüngliche
Gedächtnis wiederhergestellt und nur der Creditbestand variiert.

Die [Gegenprobe vor F&E](../../../packages/ai/src/simulation/meister-rd-rez.native.test.ts)
lässt bei gleichem Decoder und eingebautem *Endloser Korridor* den
*Kortexscanner* als legalen Einbau bestehen. Bei drei Credits des
Runners hat er P2 und sperrt die freie Wahl. Bei vier entfällt diese
Sperre. Beide Fälle sprechen gegen eine pauschale Freigabe nach Rang.

**Warum beim damaligen Vergleich ein Zugende ohne Preis blieb.** Nach dreimal Grundgeld in 001/123
und einmal Grundgeld in 014/118 liegen sechs Karten bei einem Handlimit
von fünf im HQ. Die damalige Vorschau endete vor der eigenen Abwurfwahl. Die
[Engine](../../../packages/engine/src/game/view/corp-discard-risk-window.ts)
prüfte eine gemeinsame Abwurffolge damals nur nach Einbau oder Entwicklung
einer Agenda. Heute erfasst die [Vorschau](#einzelabnahme-des-zugabschlusses)
auch den letzten Geldklick unter den dort genannten Bedingungen.
Nach jedem der sechs einzeln ausgeführten Abwürfe ist die Abwehr messbar.

| Stellung | Credits vor Abwehr | Gemeinsame Abwehr | Frei | Zugriff |
| --- | ---: | ---: | ---: | --- |
| 001/123 | 7 | 4 | 3 | Bei Abwurf von *Projekt Babylon* wandert die Agenda aus HQ ins Archiv. Ein Punkt genügt dem Runner. |
| 014/118 | 14 | 8 | 6 | Keine Agenda auf der Hand. Alle Abwürfe ergeben für das nächste Fenster dasselbe gemessene Risiko über F&E. |

In 001/123 hat H im tatsächlichen Restzug *Großer Hund* vor dem Archiv
eingebaut. Dreimal Grundgeld ist die damals geprüfte Prognose. In
014/118 spielt H den Geldklick und wirft danach ab. Der gemeinsame
Abwehrbedarf belegt weder einen gemeinsamen Wert aller abgegebenen Karten
noch eine bessere Alternative. Ohne Messung darf `free` vor dem Abwurf
nicht als Rest nach Abwehr gelten.

#### Was der frühe Fortbau tatsächlich bringt

Die [native Fortprobe](../../../packages/ai/src/simulation/meister-remote-followup.native.test.ts)
verwendet die synthetische 45er-Stellung. In der ursprünglichen Partie
begann die Corp vor HQ. Die folgenden Verläufe wurden nachgestellt.
Der nächste Pflichtnachzug *Konzernputsch* ist bei der Eröffnung unbekannt.
Der Tausch mit einer anderen verdeckten Karte lässt alle Eröffnungswahlen
einschließlich der Bindung unverändert. Der Runner passt einmal. Im
zweiten Zug passt er erneut oder greift das inzwischen belegte Fort an.
Die Corp wählt in den vier Hauptproben selbst. Der Vergleich endet nach
dem zweiten folgenden Corp-Zug.

| Wahl | Zweiter Runner-Zug | Einbau der Agenda | Aktivierung für den Angriff | Wertung | Credits am Ende |
| --- | --- | --- | ---: | ---: | ---: |
| H | Pass | Zweiter Folgezug | 0 | keine | 10 |
| H | Angriff vorgesehen, noch keine Agenda im Fort | Zweiter Folgezug | 0 | keine | 10 |
| `uniform` | Pass | Erster Folgezug | 0 | 2 Punkte | 6 |
| `uniform` | Angriff | Erster Folgezug | 2 | 2 Punkte | 4 |

H beginnt mit acht Credits und aktiven *Datenmaurern*. Für den Austausch
fehlt zunächst die Projektbewertung. Nach einmal Grundgeld verliert der
bepreiste Einbau im Vergleich. H nimmt nochmal Geld und installiert
*Fels ist stark*. Beide H-Verläufe sind bis zum Endzustand identisch.
Es gab dort keine ausgeführte Angriffsprobe. `uniform` beginnt mit elf
Credits, entwickelt zweimal und dann dreimal. *Datenwall 2.0* hält beim
Angriff den Runner auf. Die Agenda bleibt bis zur Wertung geschützt.

**Zwei getrennte Kontrollen.** Wird H nur der erste Einbau vorgegeben,
wertet es bis zur Frist weder bei Pässen noch unter Angriff. Es bleiben
acht bzw. sieben Credits. Werden zusätzlich alle fünf Entwicklungen
versucht, gelingt die Wertung bei Pässen mit drei Credits Rest. Mit dem
Austausch der *Datenmaurer* entfällt ihr Rabatt.
Die Aktivierung von *Endloser Korridor* kostet vier Credits. Für die letzte
Entwicklung fehlt genau ein Credit. In dieser Stellung unterscheiden sich
somit sowohl die freie Fortsetzung als auch die Finanzierbarkeit des Schutzes.

**Was der Vorrang der Geldfolge bewirkt.** Eine private Gegenprobe entfernt
im Speicher nur das Vorziehen von Grundgeld in der gemeinsamen Reihenfolge.
Mit Vorrang erreicht die gleichmäßige Suche den Fortweg mit zweimal
Grundgeld bei Besuch 35 von 64. Ohne Vorrang entfallen 13 besuchte Wege
und 13 andere kommen hinzu. Der Fortweg erreicht nur −9 und der erste
Klick geht an HQ. Die gezielte Suche tauscht 14 Wege aus und erreicht
die entscheidende Folge bei Besuch 60 noch. Die Bewertung ist dieselbe.

Bei den [zwei Projekten](#suchverfahren-und-risikoprobe-in-etappe-3)
bleiben im ersten Vergleich dieselben 42 Aktionsfolgen bei 45 Besuchen
erreichbar. Im nächsten
Corp-Zug mit dem gespeicherten H-Plan greift dieser Vorrang gar nicht.
Bei 18 Befehlen beträgt das reguläre Budget 72. Die gezielte Suche findet
zweimal Entwicklung und dann Grundgeld für acht bei Besuch 59, die
gleichmäßige bei Besuch 71. Eine zusätzliche Kürzung auf 64 trennt die
Verfahren. Nur die gezielte Suche erreicht den Gleichstand mit Grundgeld.
Die verschiedenen ersten Klicks führen bei den geprüften Pässen zum selben
Wertungstermin. Ein zusätzlicher Spielvorteil bleibt offen.

**Nach einem Geldklick.** Bei null statt neun Startcredits finanziert
ein Geldklick den Einbau von *Datenwall 2.0*, *Endloser Korridor* oder
*Fels ist stark* vor F&E und das Aktivieren von *Falsche Fährten*.
Die bisherige Sortierung lässt alle vier Fortsetzungen vor der
Fachprüfung ohne Rang. Eine frische Anfrage nach dem tatsächlichen
Geldklick liefert für alle vier einen Preis. Die drei Einbauten erreichen
−6, die Aktivierung −5 wie das vorn liegende Grundgeld. Das belegt eine
Lücke in der Suche, hier aber keinen verlorenen besseren Zug. Die
zusätzlichen Varianten mit 12 und 16 Credits bei zwei Projekten ergeben
keine neu legalen Befehle nach Grundgeld.

#### Antwortzeiten im Zwischenschritt

Der [Serverversuch](../../../apps/server/src/meister-decision-cost.native.test.ts)
misst am warmen lokalen Worker vom Erstellen der KI-Eingabe bis zur
Rückgabe der Wahl mit Gedächtnis. Die künstliche Wartezeit entfällt.
Jede Stellung wurde sechsmal allein und sechsmal gleichzeitig mit der
anderen Stellung ihres Blocks gemessen. Die Reihenfolge wechselt.
Die Tabelle nennt Median und Maximum in Millisekunden. Bei sechs
Messungen fällt das 95. Perzentil mit dem Maximum zusammen.

| Stellung | Verfahren | Einzeln | Zwei Partien |
| --- | --- | ---: | ---: |
| Zwei Kampagnen | H | 868 / 938 | 883 / 958 |
| Zwei Kampagnen | `uniform` | 849 / 915 | 879 / 895 |
| Zwei Agenden am letzten Klick | H | 239 / 252 | 363 / 477 |
| Zwei Agenden am letzten Klick | `uniform` | 253 / 369 | 363 / 387 |
| Entwicklungsstart 001, Aktion 191, 20 Bindungen | `uniform` | 2.759 / 3.046 | 8.640 / 9.725 |
| Entwicklungsstart 002, Aktion 173, 27 Bindungen | `uniform` | 11.151 / 11.790 | 12.444 / 13.017 |

Die letzten beiden Zeilen sind **gezielte Belastungsproben**. Aus den
ersten beiden vollständigen Kandidatenpartien der ersten Nachzählung
wurde jeweils die im Simulator langsamste Corp-Hauptentscheidung gewählt.
Die Vorgeschichte wurde bis zu diesem Punkt einschließlich Zufallsstand
und Gedächtnis wiederhergestellt. Eingabe, gewählte Bindung, Befehl,
Folgegedächtnis und Replay mussten mit dem ursprünglichen Verlauf
übereinstimmen. Die Nachzählung ruhte beim Messen dieser Zeiten.
Die langen Wartezeiten sind damit reproduzierbar. Ihre Häufigkeit im
Spielbetrieb ist unbekannt. Aus diesen sechs Zeilen kein gemeinsames
Perzentil für den Spielbetrieb berechnen. Die parallel gemessenen
Simulationszeiten enthalten eine andere Last und einen anderen Anteil
der Arbeit. Die [Entscheidung über die Grenzen](#entscheidungen-vor-dem-spielvergleich)
liegt beim Projektinhaber.

**Festlegung vor Schritt 3.** Der [Versuchsplan](../../../scripts/meister-zwischen/design.mts) umfasst 192 frische Paare mit
sechs Starts je Kombination der acht Corp- und vier Runnerlisten. Das
ergibt 24 pro Corp-Liste. Beide Seiten verwenden denselben harten Runner,
dieselben Deckstände und Seeds sowie die Grenze von 600 Befehlen. Erreicht
ein Arm die Grenze, den Verlauf beider Seiten sichern und das Paar aus
der Siegwertung herausnehmen. Keinen Ersatzstart ergänzen. Das
[Suchbudget](../../../packages/ai/src/plans/corp-position-search.ts)
für freie Vergleiche beträgt `max(24, 4 × n)`, im besonderen
Handvergleich `max(24, 5 × n)`. Beim früheren H zählt `n` die
Vergleichsplätze, bei `uniform` die verschiedenen Befehle. Je Paarung
beginnt jedes Verfahren dreimal. Startnummern und Seeds sind von der
Nachzählung und den Reichweitenproben getrennt.

Die Siegwertung erfolgt einmal nach Abschluss des festen Blocks.
Ein zusätzlicher Corp-Sieg mit `uniform` zählt +1, ein verlorener −1,
ein gleiches Ergebnis 0. Der Mittelwert dieser Paardifferenzen ergibt
die Differenz der Siegquoten. Das zweiseitige 95-%-Scoreintervall
berücksichtigt die Paarung. Für jeden geprüften Unterschied wird der
Anteil der Siegerwechsel unter dieser Annahme aus den drei Häufigkeiten
geschätzt. Gesamtwert, beide Wechselrichtungen und alle acht Corp- sowie
vier Runnerlisten getrennt ausweisen. Die Listen bilden die verfügbaren
Entwicklungsgruppen mit je 24 bzw. 48 Starts. Die Intervalle gelten je
Gruppe für diese Deckauswahl. Andere Deckfamilien bleiben ungeprüft.

**Technischer Stopp im Zwischenvergleich.** Bei der Fortsetzung am
31.12.2026 scheitert Start 028 (`standard_corp_shadoe_tag_bag` gegen
`standard_runner_ice_destruction_runner`) im ersten Arm `uniform`.
Die ICE-Aufzeichnung erwartet einen Ergebnisbeleg und meldet
`corp_ice_destination:missing_result`. Der Starter hält neue Starts an.
Plan, Seeds, Fortschritt und Fehler liegen privat in
`docs/Berichte/Projekt-Meister/Zwischenschritt-6fd05a79e7/Zwischenvergleich-2/`.
Die Siegwertung steht aus. Der folgende gezielte Korrekturauftrag
wurde mit Astra hoch ausgeführt und umfasste nur den technischen Fehler.

#### Technische Korrektur für Paar 28

Bei Index und StateVersion 4 empfiehlt die Verteidigung dieselbe ICE-Kopie
vor HQ, der gemeinsame Vergleich wählt F&E. Bei `uniform` übernimmt
die Diagnose den tatsächlich gewählten Zweig und überschreibt damit
den Beleg der ursprünglichen Empfehlung. Die Engine hatte den gültigen
Befehl bereits angenommen, als die Aufzeichnung das fehlende Ergebnis
meldete. `pre_stage_2` behält den Beleg und lief schon vorher durch.

Die Probe bewahrt nun den ersten Verteidigungsbeleg unabhängig vom
ausgeführten Zweig. Der Aufzeichner prüft Ergebnis, ausstellenden
Vergleich und aktuelle Bindung. Empfehlung und strategische Wahl
erhalten getrennte Fortsetzungsbelege. Der Wechsel nach F&E wird für
die Empfehlung als `other_plan` ausgewiesen. Fehlende und fremde
Belege bleiben Fehler. Auswahl und Bewertung wurden dafür nicht geändert.

Der private Nachweis liegt unter
`docs/Berichte/Projekt-Meister/Zwischenschritt-6fd05a79e7/Fehler028/`.
Jeweils `uniform`, `pre_stage_2` und heutiges H (`reference`) laufen
mit und ohne Zusatzdetails mit 186 Befehlen, gültigem Replay und Endhash
`fnv1a:1ea2ff67` durch. Je Verfahren stimmen die Journale einschließlich
Eingaben, Bindungen, Zufall und Gedächtnis überein. Bei `pre_stage_2`
gilt dies zusätzlich vor und nach dem Fix.

Alle 14 gezielten Prüfungen bestehen, einschließlich der zwei neuen
synthetischen Eröffnungen mit Wechsel nach F&E beziehungsweise Beibehaltung
von HQ. Sie prüfen den tatsächlichen Einbau und die unabhängigen Belege.
Ein entfernter Empfehlungsbeleg und ein fremder Ergebnisbeleg werden
weiterhin zurückgewiesen. Die gezielte strikte Typprüfung und
`git diff --check` sind unauffällig.

Die 27 alten Paare und ihre 54 Mitschnitte bleiben unter dem ursprünglichen
Plan gültig. Der korrigierte Quellstand hat einen anderen Hash.
Die alte Ablage enthält keine vollständigen Rohproben des ICE-Vergleichs.
Die Lesbarkeitsprüfung belegt daher keine rückwirkende Neuabnahme dieser
Proben. Vor einer Fortsetzung muss der Übergang zwischen den Ständen
gebunden und geprüft werden. Keine automatische Vermischung der Pläne
und keine Fortsetzung der Serie im Korrekturauftrag.

### 4. Vorhergesagte Abwehr mit der tatsächlichen Aktivierung vergleichen

Die [erste Messung und die beiden Kontrollstellungen](#eingeplante-und-tatsächliche-abwehr-in-etappe-4) liegen vor. [Messverfahren und Zählgrenzen](corp-decision-diagnostics.md#eingeplante-aktivierung-und-reaktion-im-run) gelten für die private Diagnose.

**Zuerst messen, wie verlässlich Maestro seine Abwehr einplant.** Für jede erwartete Aktivierung ICE, Fort, Kosten und Frist festhalten. Die Erwartung mit der nächsten passenden Reaktion von [Defense](../../../packages/ai/src/corp/defense/defense-plan-module.ts) abgleichen. Auch Deckfamilien ohne Schadensplan einbeziehen. Wiederholte Prognosen für dieselbe Gelegenheit nur einmal zählen. Eine bloße Finanzreserve enthält noch keine Zusage, das ICE zu aktivieren.

- Zwei Anteile ausweisen. Wie oft erreichte der Runner das betreffende ICE? Wie oft aktivierte die Corp es bei tatsächlich bestehender Gelegenheit? Geänderte Sicht, entfallene Legalität, fehlendes Geld, neue Priorität und unerklärte Abweichung trennen. Ausgaben und tatsächlichen Zugriff gesondert erfassen. Ein ausgebliebener Angriff belegt weder einen Prognosefehler noch eine erfolgreiche Aktivierung.
- **Abnahme.** Am ersten Unterschied klären, was die Corp zum jeweiligen Zeitpunkt wusste. Nur bei wiederkehrender, entscheidungsrelevanter Abweichung die zuständige Vorschau oder Reaktion ändern und erneut messen. Einen verhinderten Zugriff an einer kontrollierten Gegenprobe belegen.
- **[004/22](#was-die-corp-in-00422-wissen-konnte) bleibt Kontrollfall.** Grundgeld bringt den fünften Credit. Abwehr vor F&E für einen und vor HQ für drei Credits konkurriert mit den fünf Credits für *Trojanisches Pferd*, *Verbrannte Erde* und *Vergeltungsschlag*. Bei 25 muss die Wahl vor F&E unabhängig vom späteren Diebstahl bleiben. Bei 32 darf Defense das bei 30 beobachtete Ergebnis berücksichtigen. Keine Doppelverwendung der Mittel. Den vorgegebenen Geldweg von der freien Wahl trennen.
- **Den zweiten Siegweg zurückstellen.** Ohne Diebstahl könnte Entwicklung früher werten. Damit ist offen, ob Grundgeld unter jeder Antwort mindestens gleich gut ist. Erst bei weiteren relevanten Fällen den [bedingten Sieg durch Schaden](corp-plan-contracts.md#bedingter-sieg-durch-schaden-im-freien-vergleich) nach dem bestehenden Vertrag prüfen. Diebstahl, vorherigen Runner-Sieg, vereitelten Tag und Prävention unterscheiden. Bei fortbestehendem Tag und ohne Zusatzwirkungen reichen vier und danach zwei Fleischschaden gegen fünf Handkarten. Bei sechs Handkarten überlebt der Runner. Ein verhinderter Schadenspunkt genügt auch bei fünf Karten zum Überleben.

### 5. Häufige Ursachen in anderen Deckfamilien prüfen

**Ergebnis.** Die [Übertragungsprüfung](#gegenproben-in-weiteren-deckfamilien-in-etappe-5)
trennt fehlende Suchbesuche, eine gebundene Folgeaktion und die
tatsächlich fehlende Auskunft über wiederholte Auszahlungen. Nur für
den letzten Punkt war eine Verhaltensänderung begründet.

Für Etappe 5 waren die Nachzählung und die Wirkung der ersten Korrektur maßgeblich. Je Ursache eine andere Deckfamilie und einen Gegenfall mit genau einer geänderten Voraussetzung prüfen. Gibt es keinen übertragbaren Fehler, endet die Prüfung dort. Je nach Befund kommen diese [Modulproben](../../runbooks/corp-plan-module-review.md#konkrete-gegenproben-je-modul) infrage.

- **Fehlende Bewertung.** Bei [Scheinoperationen und Konzernkrieg](#scheinoperationen-und-konzernkrieg) Zulassung, Engine-Projektion, Bindung und Reihenfolge der Zahlungen auseinanderhalten. Bei der [Werkstatt unter Gleis vier](#eine-offene-entscheidung-des-runners) nur eine unter allen offenen Antworten gemeinsame Schutzwirkung ansetzen.
- **Vorrang und Bindung.** Falle gegen freien Wertungsplatz, Virusbereinigung gegen Pflichtziehen oder Zugabschluss gegen ausstehende Aktivierung oder Abwurfwahl prüfen. Für reine Ausführung genügen gültige Bindung und deren Wegfall.
- **Verlorene Fortsetzung.** Vorschlag, erneute Fachauskunft und Ausführung getrennt prüfen. Bleiben Ziel, Frist, Empfänger und Finanzierung nachvollziehbar? Braucht eine weitere Kombination bekannter Wirkungen eine eigene strategische Vorrangregel, die Ausweitung stoppen und die erste Lücke schließen. Die zehn Planmodule behalten ihre [Aufgaben](#aufgaben-der-zehn-planmodule).

### 6. Ist der ausgewählte Maestro stärker als H vor Etappe 2?

Diese Prüfung ist [pausiert](#unterbrechungen-der-schlussprüfung).
Ihre Zeitmessungen und die Auswahl der Starts gelten für den damaligen Stand.

[Vorbereitung und Fallzahlrechnung](#vorbereitung-der-schlussprüfung-in-etappe-6)
legen die beiden Fassungen, die Auswahl der Familien und die
Auswertung fest. Die [Zeitabnahme](#zeitabnahme-am-integrierten-stand)
ist bestanden. Die [technische Vorbereitung](#technischer-stand-der-schlussprüfung)
und der Start der Serie sind getrennte Schritte.

**Eine Hauptfrage, ein vorab festgelegter Kandidat.** Auf zurückgehaltenen Deckfamilien beider Seiten mit mehreren Runner-Spielweisen frische Starts paaren. Pro Paar dieselben Listen, Seeds, Runner-Fassung und [gemeinsamen Grundlagen](#was-für-einen-vergleich-gleich-bleiben-muss) verwenden. Entwicklung, Zwischenvergleich und Schlussprüfung bleiben getrennt. Kandidat, Referenz, Zeitbudget, Fallzahlen insgesamt und je Familie sowie Auswertung vor dem ersten Start festlegen. Kein Nachjustieren an der Schlussgruppe.

- **Entscheidung.** Die gepaarte Differenz der Siegquoten mit 95-%-Intervall, Siegerwechsel in beiden Richtungen, Rückschritte je Familie, Endgründe, Ausfälle und Antwortzeiten mit Median, 95. und 99. Perzentil berichten. Die [festgelegten Grenzen](#entscheidungen-vor-dem-spielvergleich) gelten. Ein unklarer Unterschied belegt keine Gleichwertigkeit. Ohne nachgewiesenen Vorteil innerhalb der Grenzen bleibt das derzeit spielbare H im Einsatz. Vor einer Übernahme müssen Simulator und Server bei denselben Eingaben in Wahl, Bindung und Replay übereinstimmen.
- **Erst nach positivem Spielstärkenachweis** zusätzliche Vergleiche auf neuen Daten ansetzen. Oldboy, die andere Suchverteilung und der Beitrag einzelner Modulleistungen sind eigene Fragen. Ein Gleichstand von `uniform` und `guided` spricht allenfalls für die einfachere Verteilung weiterer Besuche. Vor einem Verzicht auf Modulvorschläge nur deren Herkunft oder Vorrang variieren. Fachauskünfte, Bindungen und Ausführungsrechte gleich halten und bei vergleichbarer Antwortzeit nach vorab vereinbarter Toleranz prüfen. Nur die tatsächlich geprüfte Leistung beurteilen. Oldboys Planung bleibt erhalten.
- **Bluff und Profile.** Die [Eröffnungsprobe](#getrennte-prüfung-der-risikoneigung) bleibt ein technischer Test. Keine weiteren stellungsspezifischen Mischregeln ergänzen. Erst nach belegtem Spielstärkegewinn Falle und Agenda für den Runner gleich aussehen lassen und Angriff und Verzicht prüfen. Das ausgewogene Profil gegen dieselbe Planung ohne Mischung messen. Kosten, Erträge, vermeidbare Verluste und Häufigkeiten über Seeds erfassen. Vorschau ohne Ziehung, bei zulässiger Mischung genau eine [Engine-Wahl](controller-contract.md#gewichtete-zugplanauswahl) je Gelegenheit in `ai_turn_plan_selection`. Ein weiterer Klick allein löst keine neue Ziehung aus. Gleicher Seed und Zähler müssen bei gleichen Eingaben Wahl, Bindung, `RandomDrawRecord`, Replay und StateHash reproduzieren. Der Zufallsstrom für Karteneffekte bleibt unabhängig.
- **First Blood und Enemy.** Die [vorgesehenen Fachfragen und Sichtgrenzen](#ausgewogene-risikoneigung-und-zusätzliche-hinweise) gelten von Anfang an. Die damalige Vorgabe, zusätzliche Hinweise erst nach positivem Hauptnachweis zu vergleichen, gilt für diesen Spielstärkeversuch. Für die eigene Deckstrategie gilt inzwischen der [Umsetzungsplan](#umsetzungsplan-für-maestro). Eigene Karten und Zahlungspartner getrennt von Vermutungen über Angriffsziele behandeln. Fehlende, veraltete oder doppelte Hinweise dürfen keinen zusätzlichen Wert erzeugen. Bei gleichem Stil und Budget erste geänderte Wahl, Folgewirkung, Siege und Aufwand ausweisen.

### Offensive Bewertung als Gegenprobe

**Bei den offensiven Gegenproben zählt die früheste tragfähige Wertung.** Sie verkürzt die Zeit zum Eingreifen, bringt die Corp näher an ihr Siegziel
und kann eine Fähigkeit schon vor dem nächsten Run verfügbar machen. Verglichen wird mit dem besten anderen Weg, auch mit Abwarten.
Bei gleichem Termin kann ein freier Klick für den nächsten Aufbau den Ausschlag geben. Ein zusätzlicher Marker allein belegt keinen Zeitgewinn.
In diesen Gegenproben bleibt die Auswahl deterministisch. Für die [Risikoneigung](#abgewogenes-risiko-und-bluff) sind ab Etappe 1 eigene Prüfungen vorgesehen.

#### Wo eine Verbesserung ansetzen kann

Die [lineare Bewertung](../../../packages/ai/src/simulation/corp-linear-comparison.ts)
honoriert frühe Wertung bereits. Für eine installierte Drei-Punkte-Agenda
ohne direkten Sieg setzt sie vor dem Abschlag für das Zugriffsrisiko
23 Bewertungspunkte im nächsten eigenen Zug an (14 + 3 × 3), im
übernächsten 9 (6 + 3). Auch das Halten in HQ kann Wert haben. Die
[Risikoprüfung](../../../packages/ai/src/simulation/corp-plan-ranking.ts)
kann einen rechnerisch führenden Weg noch ausschließen. Bei
[akuter Zentralgefahr](corp-plan-contracts.md#frühes-wertungsfort-und-freie-geldklicks)
prüft H die Fortwege zunächst getrennt. Nur die unten beschriebene
Abwägung für einen finanzierten Sieg kann hier die allgemeine P2-Pflicht
für F&E zurückstellen. Die Rechenbeispiele sind keine Messwerte aus
Entscheidung 24.

#### Geprüfter Umfang des ersten Schritts

* **Angebot und Wahl.** In [Entscheidung 24](#entscheidung-24-im-gesamtkatalog)
  sind historische Belege und das heutige Kontrollpaar getrennt. Die
  Schutzpflicht greift vor dem freien Vergleich. H kann die erreichten
  Zugenden jetzt auch unter dieser Pflicht privat beziffern. Wo die
  Suche begrenzt ist, gilt das Ergebnis nur für die gemessenen Wege.
* **Zeit und Risiko.** Bei gleicher Ausgangskasse und fünf nötigen
  Entwicklungen bedeuten null und ein vorhandener Marker jeweils noch
  zwei Runner-Züge. Im Wertungszug bleiben ein bzw. zwei Klicks übrig.
  Zwei Marker verkürzen die Frist auf einen Runner-Zug. H weist für
  ein einzelnes Projekt Restmittel, Punkte bis zum Sieg, HQ-Bestand
  und die erreichbaren Angriffe aus. Ohne eigenen Sieg im nächsten Zug
  gibt eine unbekannte oder zu späte Antwort auf F&E keinen zusätzlichen
  Spielraum.
* **Erste wirksame Änderung.** In einer eigenen Kontrollstellung mit
  fünf Credits, einem Klick und zwei Markern auf Priorisierte Anforderung
  führt der [Gleichstand](corp-plan-contracts.md#aktivierung-durch-die-nächste-wertung)
  zum Kortexscanner vor F&E. Der Geldklick ließe vor der Wertung keinen
  Einbauklick mehr. Nach dem Einbau bleiben vier Credits. Bei vorgegebenem
  Verzicht des Runners entwickelt H nach dem Pflichtziehen dreimal,
  wertet für drei Punkte und aktiviert den Scanner kostenlos. Ein Credit
  bleibt. Der anschließende F&E-Run scheitert. In der Gegenprobe mit
  vorgegebenem Geldklick wertet H zum selben Termin und behält drei
  Credits. Der Scanner ist noch in HQ. Korrosion überwindet „Fels ist
  stark“ für fünf Credits und der Runner greift auf F&E zu. Beide Folgen
  sind bis zu diesem Unterschied mit Replay und Zustands-Hash belegt.
  Ein sichtbarer passender Brecher, eine zu späte Wertung oder eine
  schon finanzierte Aktivierung verhindern diesen Wechselgrund.
  Eine andere Agenda ohne diesen Effekt erhält ihn ebenfalls nicht.
* **Geltungsgrenzen.** Bei Zielen an mehreren Forts wird die Wahl
  bis zur tatsächlichen Wertung offengehalten. Einnahmen aus wiederkehrenden
  Fähigkeiten, andere wertvolle HQ-Ziele, die spätere Wiederverwendung
  eines Forts und weitere Abwehrwege nach dem nächsten Pflichtziehen
  bleiben offen. Für 15/160 und 045/39 weicht der heutige Hash
  des Befehls einschließlich Eingabe und Ergebnis bereits an Index 2
  beim Pflichtziehen ab. Beide Prüfungen endeten dort. Ihre früheren
  Ergebnisse bleiben Gegenbeispiele und liefern keinen aktuellen
  Leistungsvergleich.

#### Verhältnismäßigkeit des F&E-Schutzes

Seit `c58acd9a31` darf Maestro H eine allgemeine P2-Pflicht für F&E
zugunsten eines geschützten Siegs im nächsten eigenen Zug zurückstellen. Das gilt nur
für [diese begrenzte Abwägung](corp-plan-contracts.md#frühes-wertungsfort-und-freie-geldklicks).
Die einzige Agenda in HQ und den Forts muss aus HQ ins Fort wechseln. Der Runner darf im Modell ausschließlich durch mehrere
Karten bei **einem** direkten F&E-Run gewinnen können. Die Prüfung
umfasst sein öffentlich bekanntes Budget einschließlich Vorbereitung.
Sie kennt weder die Reihenfolge in F&E noch die Runner-Hand.

**Welchen Preis hat das Wagnis?** H zählt im eigenen Restbestand,
wie viele gleich große Kartenauswahlen genug gedruckte Punkte liefern.
Der Anteil gilt unter der Annahme gleichverteilter Auswahl bei
erfolgreichem Zugriff. Er beziffert weder die Bereitschaft zum Run noch
die Wahrscheinlichkeit eines tatsächlichen Diebstahls oder Siegs. H
multipliziert den bisherigen Verlustabzug von 238 nur im belegten
Siegfenster mit diesem Anteil. Der bereits reduzierte Zeitgewinn muss
allein diesen Preis übersteigen. Zusätzlich muss die gesamte Bewertung
besser werden und die mittlere Punktexposition darf nicht steigen.
Die Gewichtung ist eine prüfbare Heuristik.

**Gegenproben mit der Engine.** Die [Teststellung `rdRaceStart`](../../../packages/ai/src/simulation/meister-score-race.native.test.ts)
beginnt bei 4 zu 2 mit der Tycho-Erweiterung in HQ. Sie ist eine
Abwandlung der Mittelspielstellung ohne installierten Kurzzeitvertrag.
Die folgende Grenze von acht Credits gilt für einfache Geldklicks.

| Veränderung | Beobachtung |
| --- | --- |
| Sieben Runner-Credits, vier Drei-Punkte-Agenden unter 42 Karten | 6 von 861 Paaren reichen für fünf Punkte. Der Abzug sinkt auf 1,66 gegenüber 13 Punkten Zeitgewinn. H baut den Kortexscanner vor ein neues Fort, installiert die Agenda und entwickelt sie einmal. Oldboy schützt F&E. |
| Kontrollierter Run auf das neue Fort | H aktiviert den Scanner für sieben Credits und behält fünf. Der Run scheitert. Nach Ende des Runnerzugs und Pflichtziehen entwickelt H dreimal und gewinnt mit der Wertung. |
| Nur die verdeckte Reihenfolge ändert sich | H trifft dieselbe erste Wahl zu denselben Preisen. Bei zwei passenden Agenden oben durchbricht der Runner den F&E-Schutz für fünf Credits und gewinnt durch beide Diebstähle. |
| Acht Runner-Credits | Zwei Geldklicks und zwei bezahlbare Runs sind möglich. Eine einzelne Paarquote genügt nicht mehr. H schützt F&E. |
| Vier Drei-Punkte-Agenden unter zwölf Karten | 6 von 66 Paaren kosten 21,64 Bewertungspunkte. Der Zeitgewinn reicht nicht mehr. H schützt F&E. |
| Eine einzelne Agenda in HQ genügt zum Runner-Sieg | H schützt HQ. Die Ausnahme für F&E greift nicht. |

Der zweite Klick braucht eine eigene Prüfung. Ohne sie verdrängte die
Suche nach weiterem ICE den Agendaeinbau. H prüft am gerade gebauten
Fort erneut die Entwicklung, die Kosten und das verbleibende Zeitfenster.
Ohne vorausgegangenen Fortplan gibt es keine gebundene Fortsetzung.
Im freien Vergleich verdrängt die Tycho-Erweiterung mit einer Entwicklung
jetzt die unbewertete P2-Suche. Sie gewinnt bei gleichem gemessenem
Risiko sieben Bewertungspunkte gegenüber dem besten anderen Zugende
und erreicht das nächste Wertungsfenster. Die konkrete Nachziehkarte
bleibt unbekannt.
Replay und Zustands-Hash sichern beide kontrollierten Spielausgänge.
Die Ergebnisse belegen keine Verbesserung der Gewinnquote. Die
[Gegenproben zur Folgeabwehr](#folgeabwehr-vor-dem-zweiten-runner-zug)
zeigen, warum die Ausnahme auf den Sieg im nächsten Zug begrenzt bleibt.

#### Prüffragen zur offensiven Bewertung

1. **Den Weg bis zur Entscheidung sichtbar machen.** Die
   [Gegenprobe](#entscheidung-24-im-gesamtkatalog) mit und ohne F&E-Schnittstelle
   ausführen. Für den Schutz von F&E bei Verbleib der Agenda in HQ,
   den Ausbau des vorhandenen Forts und den Neubau jeweils das beste
   belegte Zugende ermitteln. Im privaten
   [Vergleich](../../../packages/ai/src/plans/corp-strategy-choice.ts)
   Angebot, Suchgrenze, `protectedFortReview`, Punktvergleich und
   abschließende Risikoprüfung auseinanderhalten. Für jeden Weg muss
   die erste Grenze oder der entscheidende Wert benennbar sein. Fehlt
   das frühere Plangedächtnis, bleibt die heutige Wahl im Original offen.
   Ein eigenes synthetisches Paar kann die Ursache isolieren.

2. **Den Zeitgewinn je Agenda und Fort messen.** Die
   [Wertungsvorschau](../../../packages/ai/src/simulation/corp-score-windows.ts)
   für installierte Agenden mit der Rechnung für Halten in HQ abgleichen.
   Bei gleichem Anfangsbudget Termin, Punkte bis zum Sieg, verbleibende
   Runner-Züge sowie freie Klicks und Credits nach Entwicklung und Schutz
   ausweisen. In [Entscheidung 24](#entscheidung-24-im-gesamtkatalog)
   reichen erst zwei heutige Marker für die Wertung im nächsten Zug.
   Bei null und einem Marker muss die Vorschau denselben späteren
   Termin und die unterschiedlichen Restmittel ausweisen.

3. **Den Nutzen der Agenda ab der Wertung nachweisen.** Zuerst die
   Priorisierte Anforderung über die vorhandene
   [Reserverechnung](../../../packages/ai/src/corp/score/score-reserve-restoration.ts)
   und die [Zielwahl der Verteidigung](../../../packages/ai/src/corp/defense/scored-agenda-free-rez-defense-target.ts)
   verfolgen. Welcher sonst bezahlte Rez entfällt? Welchen Zugriff
   verhindert er rechtzeitig? In Stellung 24 kommen etwa der Feuerwall
   oder der Datenwall infrage, falls sie dann noch verdeckt und zulässig
   sind. Mit einem, zwei und keinem gültigen
   Ziel sowie mit einem schon aktivierten ICE prüfen.
   Höchstens einen Rez anrechnen. Die Ersparnis finanziert keine frühere
   Entwicklung und zählt neben einer bereits aufgelösten Reserve kein
   zweites Mal. Für wiederkehrende Fähigkeiten später die bis zum
   gemeinsamen Vergleichszeitpunkt zusätzlich nutzbaren Auslösungen prüfen.

4. **HQ und Außenfort gemeinsam beurteilen.** Vor und nach dem Einbau
   Punkte im Zugriff, andere wertvolle Ziele und Kosten für beide Seiten
   ermitteln. Die letzte Agenda aus HQ zu entfernen senkt dort das
   Diebstahlrisiko. Hinter einem überwindbaren Datenwall kann dieselbe
   Agenda leichter erreichbar sein. Mit einer zweiten Agenda in HQ und
   mit einem bezahlbaren Brecher gegen das stärkere ICE gegenprüfen.
   Für die Weiternutzung des Forts ein konkretes Folgevorhaben und
   eingesparte Schritte verlangen. Einen Run auf HQ, einen Angriff auf das
   Außenfort und den ungestörten Aufbau des Runners vergleichen.
   Nur der Aufwand für den jeweiligen Weg ist berechenbar. Ob HQ als
   Köder wirkt, bleibt eine Hypothese für [Enemy](projekt-enemy.md).

5. **Das Risiko für F&E zeitlich begrenzen.** Für jeden Aufbau die
   bezahlbaren Runs bis zur nächsten eigenen Eingriffsmöglichkeit,
   den maximalen Punkteverlust und den mittleren Verlust bei erfolgreichem
   Zugriff getrennt ausweisen, soweit aus Corp-Sicht berechenbar. Die
   Verteidigung benennt die nächste wirksame Maßnahme samt Kosten und
   Frist. Im ersten Versuch muss sie vor dem zweiten Runner-Zug möglich
   sein. Nach jedem Run und Pflichtziehen neu prüfen. Besteht die Lücke
   fort, darf der Plan die Frist nicht erneut verschieben. Beim Neubau
   mit Forderungseinzug in Stellung 24 bleiben nach Rez und Entwicklung
   fünf Credits (17 − 7 − 5). Das belegt kein weiteres ICE für F&E.
   Mit und ohne finanzierbare Folgeabwehr sowie gegen einen vor der
   Wertung möglichen Runner-Sieg prüfen.

6. **Erklärt die frühere Nutzbarkeit einer Fähigkeit die Wahl?** Bei gleichem Risiko und Wert prüfen, ob sie eine konkrete Folge ermöglicht. Entfällt das Ziel oder steckt der Vorteil schon im Preis, rechtfertigt sie keinen zusätzlichen Wechsel. Änderungen an H laufen ausschließlich über den [Umsetzungsplan](#umsetzungsplan-für-maestro).

   Bei höherem Risiko die frühere finanzierte Wertung den gebundenen Mitteln und gefährdeten Punkten gegenüberstellen. Ohne belegte Folgeabwehr, bei höherem Höchstverlust oder neuer Sieggefahr für den Runner bleibt die Variante zunächst auf die Analyse beschränkt.
   Für P2 ist die [Abwägung beim unmittelbaren Sieg](#verhältnismäßigkeit-des-fe-schutzes) umgesetzt.
   Eine Ausweitung auf weitere Runner-Züge setzt eine dort belegte Folgeabwehr voraus.

7. **Die Prognose am weiteren Spiel prüfen.** Für beide Wege den
   erwarteten und erreichten Wertungszug, Punkte, tatsächlich genutzte
   Fähigkeit, Verluste bis zur Abwehr und den Einsatz der reservierten
   Mittel vergleichen. Auch ausbleibende Wechsel erklären. Die
   [Gegenfälle 15/160 und 045/39](#was-die-neubewertung-geändert-hat)
   zeigen, warum die Prüfung in beide Richtungen nötig ist. Früheres
   Entwickeln half bei 15/160, sofortiger Einbau schadete bei 045/39.
   Bei doppelter Anrechnung, verfehlter Schutzfrist oder einem Vorteil
   allein durch unterstelltes Verhalten des Runners die Änderung
   zurückstellen. Für allgemeine Gewichte
   und Spielstärke gelten die [Kriterien für größere Serien](#wann-lohnt-sich-eine-größere-serie).

### Nächste Gegenproben

Die Tabelle ordnet Kontrollfälle den früheren Etappen zu. Die [Abwehrprüfung](#eingeplante-und-tatsächliche-abwehr-in-etappe-4)
und die [Gegenproben zur Fortsetzung](#bindung-offene-antworten-und-abwehr) halten ihren jeweiligen Prüfstand fest.

| Zugehörige Etappe | Vergleich und Gegenfall | Woran die Entscheidung hängt |
| --- | --- | --- |
| 2 und 3 · [Aufbau ohne Agenda](#aufbau-ohne-agenda-bewerten) | In Entscheidung 8 die sechs Wege und ihre freie Fortsetzung vergleichen. Die unterschiedlichen Suchverfahren an denselben Fortsetzungen prüfen. | Welcher Vorteil bleibt beim nächsten Klick und nach einem bezahlbaren Angriff erhalten? Wann rechtfertigt eine neue Lage den Planwechsel? |
| 1 und 4 · Verwendung des Geldes | Bei 15/160 und 004/22 erwartete Abwehr gegen tatsächliche Rez-Wahl und Ausgaben prüfen. Bei 004 trennen, ob ein Diebstahl ausbleibt, eine Gegenaktion ermöglicht oder sofort das Spiel beendet. | Nur eine noch mögliche Gegenaktion darf als zweiter Siegweg gelten. Schutz und Gegenaktion dürfen dieselben Credits nicht zugleich ausgeben. |
| 5 · Fortsetzung über den Runner-Zug | Für ein bekanntes Wertungsziel die Absicht vor dem Run und die neue Lage danach vergleichen. Bei 047/269–270 den Folgeklick, bei 069/39 das Risiko und bei 077/156 den erfolgreichen Entwicklungsweg kontrollieren. | Ging das Ziel verloren, machte eine neue Information den Wechsel sinnvoll oder endete die Vorschau zu früh? Nur der erste Fall spricht für zusätzliches Gedächtnis, der letzte für eine gezielt tiefere Suche. |
| Ergänzende Beobachtung bei einem Spiel gegen einen Menschen | Bei der ersten freien Wahl zwischen HQ und [Wertungsfort](#wertungsfort-oder-hq-schützen) die mögliche Frist vor dem Run festhalten. Danach Ausgaben, neue Informationen und tatsächliche Wertung vergleichen. | Welcher Angriff oder Nachzug ändert die Rechnung? Bei einem leeren Fort zusätzlich den Preis der Abwehr dem sichtbaren Erfolgseffekt gegenüberstellen. |

### Wann lohnt sich eine größere Serie?

Die [gemeinsame Abnahme](#ergebnis-der-gemeinsamen-abnahme) liegt vor.
Vor einer Serie die [Voraussetzungen für einen neuen Spielvergleich](#voraussetzungen-für-einen-neuen-spielvergleich)
prüfen. Die Einzelstellungen bleiben als Gegenproben erhalten.

1. **Einzelstellung.** Den ersten Unterschied an derselben Sicht, Version,
   Vorgeschichte und Bindung belegen. Pro Gegenprobe nur die fragliche Wahl
   ändern. Danach beide Seiten frei spielen lassen, soweit der Versuch das
   vorsieht. Ein abweichender früherer Zug trennt die neue Partie vom historischen Fall.
2. **Bewertung.** Nur an gemeinsam messbaren Angeboten prüfen, ob der falsche
   Weg gewinnt. Gemeinsame Sachfehler für beide Bots an der Quelle korrigieren.
   Vor einer allgemeinen Gewichtsänderung denselben Mechanismus an mehreren
   unabhängigen Ursprüngen aus verschiedenen Deckfamilien belegen.
3. **Zwischenvergleich.** Die Zahl gültiger Paare und die Siegerwechsel in
   beiden Richtungen zählen. Bei unabhängigen Paaren, kleinem Unterschied und
   Wechselanteil `q` beträgt die angenäherte halbe Breite eines 95-%-Intervalls
   für die Differenz der Siegquoten `1,96 × √(q / Paare)`. Bei 200 Paaren sind
   das rund 3,5 Prozentpunkte mit [5 Wechseln aus 79 Paaren](#befund-der-80-starts)
   und 5,4 bei 15 % Wechseln. B2 verglich andere Bots und liefert nur ein Rechenbeispiel.
4. **Schlussprüfung.** Um einen tatsächlichen Vorteil von drei Prozentpunkten
   gegenüber null mit rund 80 % Teststärke bei zweiseitig 5 % Fehlerniveau
   zu erkennen, ergeben dieselben Annahmen grob 550 bis 1.300 Paare.
   Das ist keine feste Vorgabe und kein Nachweis eines Mindestvorteils von drei
   Punkten. Die tatsächliche Planung muss Wiederholungen in Deckfamilien,
   Ausfälle und den vorab bestimmten Mindestgewinn berücksichtigen.
   Die [Lernstudie](corp-learning-plan.md#5-spielstärke-unabhängig-prüfen) hat eigene Voraussetzungen.

Im unabhängigen Review die stärkste Gegenerklärung prüfen. Zusätzliche Siege,
Niederlagen, Endgründe und Ausfälle getrennt ausweisen. Ein einzelner
Siegerwechsel genügt nicht. Bei *Remote Lab Deflection* und *Hidden Node Control*
(je 0 von 10 für beide Bots in B2.1) bleiben Deckpassung und gemeinsame Aufbaufehler mögliche Erklärungen.


## Zusammenarbeit mit First Blood

**Ziel nach der gemeinsamen Modulabnahme.** Maestro soll schon vor dem
ersten freien Klick wissen, wie sein Deck gewinnen kann. Im Zugplaner
vergleicht er fortlaufend, welche dieser Möglichkeiten noch rechtzeitig
und mit vertretbarem Risiko erreichbar sind. Die
[heutigen Profile und das Playbook](../deck-library/first-blood/first-blood.md#was-heute-genutzt-wird),
das [strategische Gedächtnis und die bisherigen Kampagnen](#wie-weit-die-planung-reicht)
bilden den Ausgangspunkt. Die folgende durchgängige Planung ist vorgesehen.
Das frühere FB-13 gehört zur Corp-Planung und zu Meister, FB-12 zur Runner-Planung.

### Was Kartenhinweise, Deckanalyse und Spielplanung entscheiden

**KI-Hints enthalten ausschließlich allgemeine Eigenschaften der Karte.**
Für dieselbe Kartenfassung bleiben sie beim Wechsel der Deckliste gleich.
Das gemeinsame Vokabular beschreibt mögliche Beiträge, Abhängigkeiten
und Risiken. Regeln, Kosten und legale Aktionen liefert die Engine.
Erst die Deckanalyse darf daraus Empfehlungen für eine bestimmte Liste
ableiten. Ob Maestro eine Karte behält, ein Fort reserviert oder Geld
ausgibt, entscheidet sich in der Partie.

| Ebene | Beispiel aus [TRQ 12](#trq-12-als-beispiel-für-die-siegplanung) |
| --- | --- |
| KI-Hints | *Projektberater* beschleunigt die Entwicklung. Der Hinweis gilt auch in einem Deck ohne *Weltherrschaft*. |
| First Blood | Aus Siegziel, passenden Karten und Kopien ergeben sich mögliche Abschlüsse, Ersatz, Engpässe und Finanzierungsbedarf. Drei Berater können eine bereits installierte *Weltherrschaft* in drei Klicks für 36 Credits zur Wertung bringen. Das *Silberstreif-Protokoll* kann nach einem Diebstahl einen weiteren Versuch finanzieren. |
| Maestro | Welche dieser Wege sind mit den bekannten Karten, dem verfügbaren Geld und der verbleibenden Zeit erreichbar? Vor einem Abwurf prüft Maestro, ob dadurch ein Abschluss verloren geht und welche Alternative bleibt. |
| [Bewertungsmatrix](#bewertungsmatrix-nach-der-modulabnahme) | Wie ändern sich frühester Wertungstermin, Finanzierungslücke und Zahl der gegnerischen Reaktionsfenster? Den Zeitgewinn nur einmal zählen. Die Rollenbezeichnung gibt keinen festen Kartenbonus. |

**Gegenprobe für die Übergabe.** Zuerst bei unveränderten Kartenhinweisen
die unterstützten Agenden in der Liste austauschen. First Blood muss
neu begründen, wofür und wie dringend die Berater gebraucht werden.
Dann dieselbe Liste behalten und in der Partie nur das verfügbare Geld
von 36 auf 35 Credits senken. Ohne weitere Geldquelle oder Rabatt
entfällt der beschriebene Abschluss in drei Klicks. Die Deckstrategie
bleibt eine mögliche Grundlage für einen späteren Versuch.

### Vom eigenen Deck zum nächsten Klick

1. **Vor Spielbeginn** ermittelt [First Blood](../deck-library/first-blood/first-blood.md#zuständigkeiten)
   aus der eigenen Liste und dem Regelkontext Siegbedingungen,
   Schlüsselkomponenten, Kombinationen, Ersatz und Engpässe. Bereits
   vorhandene Auskünfte wiederverwenden. Kopien in der Liste belegen
   weder die nächste Ziehung noch eine gegnerische Antwort.
2. **Aus der aktuellen Stellung** entwickelt Maestro mehrere aussichtsreiche
   Wege. Je Weg hält er Ziel, nächsten notwendigen Schritt, spätesten Beginn,
   frühesten finanzierbaren Abschluss und die dazwischenliegenden Runner-Züge
   fest. Für fehlende Partner unterscheidet er bekannte Verfügbarkeit und
   bedingten Nachzug. Gezieltes Ziehen für einen Partner lohnt nur, wenn
   noch eine Kopie erreichbar ist und sie rechtzeitig eingesetzt werden kann.
   Für jede Einnahme prüft Maestro, wie viele Klicks sie kostet, wann sie
   eintrifft und ob die [Quelle bis dahin erhalten bleibt](#auszahlung-nach-dem-austausch).
   Für die Verteidigung gebundene Credits fehlen bei der Beschleunigung.
3. **Bei der freien Entscheidung** liefern die zehn Module auch Wege,
   die dem bisherigen Plan widersprechen. Maestro vergleicht Fortsetzung,
   Vorbereitung, Abwehr und Wechsel anhand ihrer Folgen für die Siegwege.
   Der Plan lenkt die fachlichen Fragen. Er darf keine Alternative aus
   der Suche entfernen oder einen pauschalen Bonus für eine Karte auslösen.
4. **Über den Zugwechsel** merkt sich Maestro die Absicht und ihre
   Voraussetzungen. Nach einem Nachzug, einer Zahlung, einem neuen
   ICE-Brecher oder einem Diebstahl prüft er die betroffenen Annahmen erneut.
   Bleibt der Weg aussichtsreich, kann er ihn trotz eines kurzfristig besseren
   Geldklicks fortsetzen. Entfällt der Schutz oder verstreicht die Frist,
   vergleicht er die verbleibenden Wege neu. Bestehende Ausführungsbindungen
   und die erneute Legalitätsprüfung der Engine bleiben maßgeblich.

### TRQ 12 als Beispiel für die Siegplanung

Die [Standardliste](../../../data/decks/standard-deck-catalog-1.0.0.json)
enthält sechs *Weltherrschaften*, drei *Projektberater* und drei
*Silberstreif-Protokolle*. Eine gewertete *Weltherrschaft* mit zwölf
Markern bringt hier sieben Punkte und gewinnt. Daraus ergeben sich drei
mögliche Pläne für dieselbe Agenda.

| Plan | Was Maestro rechtzeitig klären muss | Wann neu vergleichen? |
| --- | --- | --- |
| Frühes Fort nutzen | Welches ICE hält das sichtbare Rig auf? Wie viele Marker lassen sich in diesem Zeitfenster finanzieren? Welcher Schutz fehlt dann vor HQ oder F&E? | Der passende Brecher kommt ins Spiel oder der Runner kann nach einem Geldklick durchbrechen. |
| Geschützten Einbau vorbereiten und beschleunigen | Welche Berater lassen sich nach Einbau und Rez bezahlen? Wie viele Runner-Züge spart die Beschleunigung gegenüber gewöhnlicher Entwicklung? | Ein Nachzug erzwingt einen Abwurf, eine Zahlung verbraucht die Reserve oder der letzte mögliche Beginn rückt näher. |
| Nach Diebstahl erneut ansetzen | Ist die Partie noch offen? Bleiben eine weitere Agenda, ein nutzbares Fort, Zeit und eine finanzierbare Entwicklung? | Das [Silberstreif-Protokoll](../../../packages/cards/src/specs/originalset-v1/onr_v1_303_silver-lining-recovery-protocol.card-spec.ts) kann im folgenden Corp-Zug je gestohlenem Entwicklungsmarker drei Credits bringen. Bei vier Markern sind das zwölf, bei den unentwickelten Archivagenden null. |

**Schlüsselentscheidung [97](#projektberater-und-wertungsfrist).**
Mit zwei Agenden, allen drei Beratern, drei Klicks und 32 Credits war die
Kombination bereits in HQ. Ein weiterer Berater war in F&E ausgeschlossen.
Vor dem freiwilligen Nachzug bei 97 und erneut bei 106 den möglichen
Schutzgewinn für HQ mit dem drohenden Abwurf bei 101 bzw. 110 vergleichen.
Dazu den Nachzug mit Geldnehmen und einem sofortigen Einbau vergleichen.
Für jede Folge bis zum frühesten Abschluss rechnen. Ein Berater kostet
zwölf Credits und einen Klick für vier Marker. Beide Abwurfgruppen meldeten
`corp_discard_retained_score_support:0`. Offen ist, ob der Zeitgewinn schon
in der Vorschau fehlte, beim Übergang zur Handplanung verloren ging oder
im Vergleich zu wenig zählte.

| Berater eingesetzt | Startguthaben | Früheste geprüfte Wertung ab sofortigem Einbau | Runner-Züge dazwischen |
| ---: | ---: | ---: | ---: |
| 3 | 36 | Im zweiten eigenen Zug | 1 |
| 2 | 32 | Im dritten eigenen Zug | 2 |
| 1 | 32 | Im vierten eigenen Zug | 3 |

Die [Engine-Gegenproben](#vier-varianten-für-das-nächste-testspiel)
zählen den aktuellen Zug mit und unterstellen einen passiven Runner.
Die erste Zeile verändert auch das Guthaben. Bei 32 Credits bleiben nach
zwei Beratern acht. Für den dritten fehlen vier, noch vor jedem Rez.
Der Vergleich von zwei mit einem Berater bei gleichem Guthaben zeigt
einen Zug Unterschied. Ob ein bestimmter Abwurf den Sieg verzögert,
hängt von der erreichbaren Finanzierung und dem Schutz ab.

**Nachweis vor der Gewichtung.** Die [fünf Prüfstellungen](#fünf-prüfstellungen-aus-trq-12)
aus damaliger Corp-Sicht durchgehen. Bei 38–40 den Nutzen des ersten Forts
mit und ohne passenden Brecher zeigen. Bei 49–51 die beiden ICE-Reihenfolgen
mit dem tatsächlichen Geldbedarf des Runners verbinden. Bei 68 und 87–90
das gemeinsame Diebstahlrisiko in HQ und Archiv samt möglichem zweiten
Versuch prüfen. Bei 97–110 die veränderte Frist schon vor dem Ziehen
ausweisen. Bei 123–130 muss die Planung erkennen, dass bei drei verbleibenden
Pflichtzügen der Geldklick bei 124 selbst gegen einen passiven Runner die
letzte Chance kostet. Gegen einen direkten Angriff bleibt der Einbau
gefährdet. Zu jedem Planwechsel die geänderte Voraussetzung nennen und
an einer anderen Deckfamilie prüfen, ob dieselbe Rechnung auch dort trägt.

### Von den KI-Hints zur Deckstrategie am Beispiel der Sirene

**KI-Hinweise sollen schon bei der Ermittlung der Deckstrategie helfen.**
[First Blood](../deck-library/first-blood/first-blood.md#kartenfakten)
verwendet heute Kartenregeln und strukturierte Hinweise. Der nächste
Schritt ist, aus dem Zusammenspiel mehrerer Karten einen begründeten
Plan für den eigenen Siegweg abzuleiten. Bei der *Sirene* lautet die
Frage, ob sich ein eigenes Umleitungsfort lohnt, das wiederholt Angriffe
von den Zentralen oder dem Wertungsfort fernhält.

#### Was die Sirene heute erkennen lässt

Die Kartendefinition `onr_proteus_074_siren.card-spec.ts` trennt
Spielregeln und strategische Hinweise.

- Die Engine liefert den verpflichtenden Rez beim Einbau für drei
  Credits, die Umleitung zu Runbeginn für einen Credit auf das eigene
  Fort, soweit möglich, und die Trashkosten von null. Nach einem
  direkten Zugriff kann der Runner die *Sirene* kostenlos entfernen.
- Die Planungshinweise ordnen die Karte dem Aufbau eines Wertungsforts
  (`build_scoring_remote`) und der Strategie `corp.remote_scoring` zu.
  Die Rolle `defensive_tool` ist als `remote_run_control` mit hoher
  Sicherheit eingeordnet. Der Hint-Compiler leitet aus der Umleitungsfähigkeit unter
  anderem Run-Umleitung (`run.corp_redirect`) und die Rolle als Köder
  (`remote.bait`) ab.
  Die Einstufung `remote_root_value: low` für den Kartenwert im Fort
  ist getrennt von ihrem Nutzen für andere Forts zu prüfen.

Die Einbauplanung in `start-run-redirect-install.ts` liest diese niedrige
Einstufung nicht direkt. Sie prüft die Bedrohung
einer Zentrale, den Einbau, das Geld für eine Umleitung und bestehende
Reserven. Belegte oder für Wertung reservierte Plätze können hier
ausscheiden. Für den Schutz des Zielforts zählt in `server-exposure.ts`
nur, ob mindestens ein ICE aktiv ist.
Kein ICE und mehrere finanzierbare, noch inaktive ICE ergeben jeweils
null Schutzbeitrag. Ein schwaches und drei starke aktive ICE ergeben
jeweils 1.000. Das ist eine lokale Rechengröße der Fortwahl. Aus ihr
lässt sich kein allgemeines Gewicht für die Bewertungsmatrix ableiten.

#### Wie First Blood und Maestro die Hinweise nutzen sollen

1. **Karte beschreiben.** Als allgemeine, maschinenlesbare Hinweise
   prüfen, welche anderen Ziele eine Karte schützt, wovon ihr
   Fortbestand abhängt, ob Vorbereitung sinnvoll ist und wodurch
   wiederholte Nutzung an Wert gewinnt. Bei der *Sirene* entscheiden
   die Kosten eines direkten Runs und die mögliche weitere Umleitung
   über den Nutzen zusätzlicher ICE-Schichten. Nur strategische
   Deutungen in `planningAnnotations` ergänzen. Mechanisch ableitbare
   Bedingungen einmal aus der [Kartenspezifikation](../central-card-specification-and-registry-target-state-2026-08-09.md)
   gewinnen. Eine feste Mindestzahl an ICE wäre dafür ungeeignet.
2. **Strategie aus der Liste ableiten.** In der [Standardliste](../../../data/decks/standard-deck-catalog-1.0.0.json)
   *TRQ 25 – The Toughest-Walls Fortress – 1/15* stehen zwei *Sirenen*,
   zehn Walls unter 13 ICE, ein *Erdferkel* und drei *Überlegene
   Netzbarrieren*. First Blood soll daraus prüfen, ob wiederholte
   Umleitung hinter Walls den Agendaweg unterstützt. *Erdferkel* kann
   dort Worms sperren. Der Stärkebonus der Agenda setzt ihre Wertung
   voraus. Kopien, verfügbare Ersatzkarten, Finanzierung, Konkurrenz
   um ICE und Fortplätze sowie fehlende Partner bestimmen, wie gut die
   Liste diesen Plan trägt. Die [Einordnung der Siegwege](../deck-library/first-blood/first-blood.md#siegwege)
   soll die Belege und offenen Voraussetzungen nennen. Hohe Sicherheit
   bei der Kartenrolle allein begründet noch keine Hauptstrategie.
3. **Den Plan in der Partie prüfen.** Maestro vergleicht Soforteinbau,
   vorherigen ICE-Aufbau, ein eigenes Umleitungsfort, direkte Verstärkung
   des bedrohten Ziels und Verzicht. Die Planmodule liefern dazu die
   ausführbaren Folgen. Ein freier Platz hinter wirksamer Abwehr kann
   für die *Sirene* oder die nächste Agenda wertvoll sein. Beim
   Wechsel des sichtbaren Rigs, nach einer Zahlung oder einem Angriff
   den Bedarf neu prüfen. Auch ein einmaliger Einsatz kann genügen,
   wenn er den entscheidenden Wertungszug sichert.
4. **Folgen bewerten.** In der [Bewertungsmatrix](#bewertungsmatrix-nach-der-modulabnahme)
   bis zur gleichen Wertungsfrist den direkten Angriff auf die *Sirene*,
   den umgeleiteten Run und einen Folgeangriff getrennt betrachten.
   Nach jedem Schritt festhalten, welche Zugriffe entfallen oder teurer
   werden, welche Credits und Klicks beiden Seiten bleiben, ob die
   *Sirene* noch nutzbar ist und welche eigene Wertung sich verschiebt.
   Den [Nutzen des aktiven ICE](#zwei-prüfstellungen-zum-dauerhaften-nutzen-von-ice)
   nur einmal anrechnen. Die strategische Rolle selbst gibt keine
   Zusatzpunkte.

**Prüfauftrag für die Übergabe.** Zuerst bei gleicher Liste die
vorhandenen und die ergänzten Hinweise vergleichen. Festhalten, welche
zusätzliche Beziehung First Blood erkennt und welche Frage Maestro
deshalb vor dem ersten Einbau prüft. Danach in getrennten Listenvarianten
die *Sirenen* durch Karten ohne Umleitung ersetzen oder den passenden
Schutz verringern. Im ersten Fall entfällt dieser Weg, im zweiten kann
er trotz derselben Kartenrolle schwächer werden. Das Ergebnis muss bei
gleichem Inhalt und Regelkontext unabhängig vom Decknamen bleiben.

An [TRQ 25, Entscheidungen 3 und 117](#sirene-und-die-wahl-des-forts)
den Übergang von der Liste zur konkreten Wahl prüfen. Bei 3 fehlte
das vorbereitete Fort. Bei 117 stand Fort 3 hinter einer bezahlbaren
*Toughonium™-Mauer* zur Verfügung, war aber für die spätere Agenda
vorgesehen. Jeweils nur eine Voraussetzung ändern, etwa die Reservierung,
den sichtbaren Brecher oder das Geld für eine zweite Umleitung.
Ausweisen, ob die Alternative angeboten, bis zur nächsten Nutzung
verfolgt und im Vergleich unterscheidbar wird. Die neuen Merkmale
zunächst mit Gewicht null erfassen. Diese Gegenproben stehen noch aus.

<a id="vapor-ops-als-referenzfall-für-die-vorschau"></a>

### Scheinoperationen und Konzernkrieg

In der [Prüfung des Deckwissens](../deck-library/first-blood/nachweise.md#vapor-ops) sah H nur eine Option (`priority`). Beide Bots übertrugen Marker. Die Vorschau berechnete Entwickeln, meldete aber für Auszahlung und Übertragung `outside_forecast`. Den [Vorrat](../../../packages/ai/src/corp/score/corp-counter-bank-score-plan.ts), die [konkrete Agenda](../../../packages/ai/src/plans/corp-opponent-campaign-continuity.ts), die Zulassung und die Engine-Projektion einzeln prüfen, bevor die Bewertung verglichen wird.

**Regelprobe in Etappe 5.** Ein Klick, ein Marker auf [Konzernkrieg](../../../packages/cards/src/specs/originalset-v1/onr_v1_196_corporate-war.card-spec.ts), aktive [Scheinoperationen](../../../packages/cards/src/specs/originalset-v1/onr_v1_347_vapor-ops.card-spec.ts), keine Zusatzwirkungen. Die Wertung beendet die Partie nicht. Die Wertung erfordert zwei weitere Marker. Sie bringt ab zwölf Credits weitere zwölf, sonst verliert die Corp alle Credits. Die [Auszahlung nach dem letzten Klick](../../../packages/engine/src/game/turn/corp-main-actions.ts) bleibt möglich, sofern ein Marker übrig ist.

| Startcredits und Marker auf Scheinoperationen | Einen auszahlen, dann übertragen und werten | Erst übertragen und werten, dann Rest auszahlen |
| --- | --- | --- |
| 11 und 3 | Bei zwölf Credits werten, danach 24 | Alle elf verlieren, danach 1 |
| 10 und 3 | Alle elf verlieren, danach 0 | Alle zehn verlieren, danach 1 |
| 11 und 2 | Ein Marker fehlt zur sofortigen Wertung | Alle elf verlieren, kein Restmarker, danach 0 |

Die Bots wählen bei elf Credits und drei Markern einen dritten Weg.
Sie übertragen zwei, zahlen den übrigen Marker **vor** der Wertung aus
und enden bei 24 Credits. Bei zehn Credits und **vier** Markern waren
dafür zwei Auszahlungen nötig. Erst dieser [erweiterte Versuch](#mehrere-auszahlungen-vor-der-wertung)
zeigt die fehlende Information.

### Prüfaufträge zu First Blood

- Ein Credit Unterschied prüft die Reihenfolge, ein Marker die Erreichbarkeit. Die Tabelle vergleicht nur diese beiden Wege. Bei freier Wahl bleibt auch Abwarten möglich.
- Quelle, Fort, Zielmenge und Empfänger vom Aufbau bis zur Verwendung verfolgen. Frist, Verfügbarkeit und Kosten je Schritt belegen. Kein Marker darf zugleich ausgezahlt und übertragen werden.
- Auch bei zwei und drei Klicks war die Übertragung im geprüften Aufbau der einzige zugelassene Einstieg. Erst bei zwei bewerteten Nutzungen desselben Vorrats lässt sich die Wirkung zusätzlichen Deckwissens messen.
- Ziel und Reserve über den Runner-Zug verfolgen. Die Wirkung auf Prognose und tatsächliche Wahl getrennt auf unbekannten Deckfamilien prüfen.

## Alternativen und spätere Arbeiten

**D1a, früherer Agendaeinbau.** Die ursprünglichen elf Kontrollen auf
`f7e29fad28` und beide Versuchsreihen auf `38e3c6c963` stimmten in allen
1.881 Befehlen überein. Bei 38/120 wählten beide Seiten des Vergleichs
dasselbe ICE. Die zusätzliche Agenda in r1 unterlag mit −17,5 Punkten.
Der oben beschriebene [Fall 38/121](#was-bisher-erreicht-wurde) gehört
zu diesem gemeinsamen Verlauf.

Die spätere Gegenprobe auf `bd400d054f` zeigt einen anderen Effekt.
Bis einschließlich 38/119
stimmten die Befehle überein. Bei 38/120 erhöhte ein neuer Weg über
Grundgeld, ICE und Agenda den besten Wert des Geldklicks von −9 auf +4.
Durch den Gleichstand blieb es bei der ICE-Vorauswahl. Ohne die Variante wechselte H
zum anderen ICE. Die zusätzliche Agenda selbst unterlag. Ab der ersten
Abweichung sind gleich nummerierte Entscheidungen getrennt auszuwerten.
Der Befund zu 38/131 in dieser Probe gilt nur für den Variantenverlauf.

Die [native D1a-Prüfung](../../../packages/ai/src/simulation/corp-earlier-agenda.native.test.ts)
stellt beide Entscheidungen mit jeweils drei Klicks gezielt her. Im freien
Spiel erhält r1 inzwischen schon vor dem Agendaeinbau zusätzliches ICE.
Die erste Stellung vergleicht dieselben Angebote mit und ohne frühen
Einbau. Alle bisherigen Wege und ihre Preise bleiben erhalten. Nur der
Geldklick gewinnt durch den zusätzlichen Weg über ICE und Agenda.
In der zweiten Stellung schützt dasselbe ICE bereits r2. Die KI installiert
die Agenda dort. Der Einbau in r1 bleibt mit einem Zugriff bewertet.
Beide Prüfungen spielen den gewählten Befehl über die Engine und prüfen
das Replay.

**C3, geplanter Nachzug.** Auf `644be6a61c` endeten 79 von 80 Starts
regulär. H änderte 59-mal die Vorauswahl. Bei 19 der 24 Wechsel von einer
Operation zu Grundgeld sprach allein die niedrigere geschätzte
Punktexposition für Geld. Diese Fälle verteilten sich auf neun Starts,
davon fünf mit *Remote Lab Deflection*. Die Variante `plannedHqDraw`
ließ unter engen Bedingungen die Operation stehen. Bei 18/4 folgte der
erwartete Nachzug und die Corp gewann statt zu verlieren. Bei 79/4 nahm
die Corp danach Grundgeld, schützte HQ schlechter und verlor statt zu
gewinnen. Es blieb bei 27 Corp-Siegen. In acht weiteren Paaren griff die
Variante nie ein. Beide Versuchsschalter bleiben im Spiel aus.

**Für künftige Vergleiche** auch einen ausgebliebenen Wechsel erfassen.
Bei gleichem Anfang die erreichbaren Zugenden vergleichen. Nach jedem
Schritt prüfen, ob der erwartete Nachzug, die eingeplante Aktivierung
oder die Wertung tatsächlich folgte und wofür die Corp das reservierte
Geld verwendete. Eine verbesserte Prognose und ein besseres Spielergebnis
sind getrennte Befunde.

### Gegner und Runner

- [Enemy](projekt-enemy.md#abschluss-je-seite-und-frage) prüft Vorhersagen zunächst nur privat. Für die Übergabe in EN-06
  muss der Hinweis gegenüber dem heutigen Wissen und einer einfachen Zählung helfen.
  Den Empfänger, zwei ausführbare Alternativen und die Folgen einer Fehleinschätzung benennen.
  Vergleichspartien mit veränderter Wahl und eine Aktivierung benötigen einen eigenen Auftrag.
- Verfahren für Ziele, Finanzierungsprüfung und Gegenproben sind auf den
  Runner übertragbar. Seine Prioritäten und Merkmale brauchen eine eigene
  Bewertung aus Runner-Sicht.

### Phase E · Lernen

**Kann man den Sieger vorhersagen?** E5 bis E7 auf `644be6a61c`
umfassten 200 Starts mit Oldboy und 52.123 Aktionen. Ein Start erreichte
das Limit, 64 gewann die Corp und 135 der Runner. Die Replays aller
200 Starts stimmten. In der Schlussgruppe mit fremden Deckfamilien
zählten 230 freie erste Hauptentscheidungen aus 37 Partien.

| Prognose für die Corp | Brier-Fehler in der Schlussgruppe, kleiner ist besser |
| --- | ---: |
| Punkte, Credits und Zugnummer | 0,1448 |
| Erweiterte lineare Regression | 0,1651 |
| Entscheidungsbäume | 0,1638 |
| Lineare Regression mit dem Anteil von ICE mit gedrucktem Run-Ende | 0,1688 |

Früh im Spiel trennte selbst das einfache Modell die späteren Sieger
schlecht (AUC 0,5651). Das zusätzliche Listenmerkmal aus First Blood
verbesserte den Fehler in der Validierung um 0,0027. Das blieb unter
der vorab geforderten Verbesserung von 0,005. In der Schlussgruppe stieg
der Fehler um 0,0037. Das gepaarte 95-%-Intervall für den Vorteil
(−0,0085 bis +0,0008) schließt null ein. Bei nur drei fremden Corp-Listen
bleibt der Nutzen offen. Mehr Seeds derselben Listen liefern keine
zusätzlichen Ausprägungen des Merkmals.

**Welche Handlung hilft der Corp?** Dafür braucht es Gegenwege aus
derselben Entscheidung. Zehn von zwölf angesetzten Paaren waren gültig,
aus nur vier Ursprüngen. Die Vorauswahl brachte je einen zusätzlichen
Sieg und eine Niederlage. Nur der zusätzliche Sieg lag in Reichweite
der untersuchten Änderung von höchstens ±12 pro Angebot. Die
[verworfene Variante in Start 5](#frühere-versuche-nachprüfen) zeigt,
warum die gesamte bisherige Sichtfolge beider Seiten übereinstimmen muss.
Die Zahl der Stellungen oder Varianten sagt allein wenig darüber aus,
wie viele unabhängige Entscheidungen sich durch eine neue Bewertung
überhaupt ändern könnten.

Die [Trainingsgrenzen](corp-learning-plan.md#4-linear-trainieren-und-empfehlungen-ohne-eingriff-prüfen)
von mindestens 40 informativen Ursprüngen, je zehn Gewinnen und Verlusten
sowie zwei Familien je Seite sind verfehlt. Varianten derselben Partie
zusammenhalten, Deckfamilien beider Seiten trennen und die Schlussgruppe
erst nach der Modellwahl auswerten.
Ein neuronales Netz kommt bei wiederkehrenden Fehlern einer linearen
Bewertung derselben Angebote infrage. Fehlende Handlungswege müssen
zuvor den Vergleich erreichen.

## Unterlagen und Nachweise

Diese Seite führt die Entscheidungen des Projekts Meister. Bei jeder
Änderung den geprüften Stand, die erste abweichende Wahl, den Gegenfall
und die verbleibende Grenze aktualisieren. Eine Lieferung gilt nach
lokaler Prüfung als Ergebnis. Neue Vergleichsserien getrennt von älteren
Messungen ausweisen.

| Unterlage | Zweck und Aufbewahrung |
| --- | --- |
| [Modulprüfung](../../runbooks/corp-plan-module-review.md) | Wiederverwendbare Prüffragen, Zuständigkeiten und Gegenfälle aller zehn Module. Bei Änderungen der Modulgrenzen anpassen. |
| [Corp-Planvertrag](corp-plan-contracts.md), [Zugplanung](turn-campaign-planner.md) und [Diagnose](corp-decision-diagnostics.md) | Maßgebliche Regeln für Angebot, Bindung, Neuplanung und Entscheidungsbericht. |
| [Strategiefälle](corp-strategy-analysis.md) und [lineare Bewertung](corp-linear-evaluation.md) | Die Planverträge und die Diagnose verwenden die Vergleichsfälle, Ausschlussregeln und Formeln. |
| [Lernverfahren](corp-learning-plan.md) und [Modellversuche](learned-evaluation.md) | Messkriterien und Referenzversuche für die G2- und Trainingsanleitungen. |
| [B2.1 und Einbauzeitpunkt](../../../scripts/meister-b21/README.md) | Der Fensterversuch nutzt die [Simulationseinstellungen](../../../scripts/meister-c3/development.mts) und den [Eingriff in die freie Wahl](../../../scripts/meister-gegenwege/instrument.mts). Die lokalen Gegenproben verwenden zusätzlich den [Paarvergleich](../../../scripts/meister-gegenwege/paired.mts). |

**Private Vergleichsdaten** im Hauptcheckout unter `docs/Berichte/Projekt-Meister/`
dienen der Nachprüfung. Nach Abschluss der jeweiligen Gegenprobe den
Bedarf gemäß [Aufbewahrungsregeln](../../decisions/documentation-retention.md#berichte)
neu bewerten. Serienberichte und zentrale Evidence-Registry gesondert schützen.

- `B2.1-68e9fc74c6e/Nachweise.zip` mit `Nachweise.sha256` sichert die
  ursprünglichen Berichtspfade, Paarungen und Entscheidungen einschließlich
  der Fenster-Serie. `Historisch-Planwechsel.json` enthält die getrennte
  Nachrechnung zu 3/213.
- `Finanzierung-02da4c9b933/Nachpruefung.md` ordnet die sechs Einzelwahlen
  und sechs freien Partien den Abnahmedateien zu. Zur Wiederholung die
  Eingaben unter dem dort angegebenen relativen B2.1-Pfad bereitstellen.
- `Gegenwege/` enthält die Ausgangswahl und die kontrollierten Verläufe
  für 3/138 und 3/213. Für die Wiederholung gilt der Git-Stand
  `d3b53cd945` mit `scripts/meister-gegenwege/site.mts` und `war.mts`.
  Die Versuche setzen die damaligen Angebote und Bewertungsregeln voraus.
  Die genauen Aufrufe und die Nachrechnung stehen in diesem Stand unter
  `docs/architecture/ai/meister-gegenwege.md` und `meister-planwechsel.md`.
- `Konzeptreview-Aufbau-b3b4dfd64/` hält die [Kontrollstellung ohne Agenda](#aufbau-ohne-agenda-in-entscheidung-8)
  mit vier Varianten, die getrennten Gutachten und die Auswertung fest.
  `04-Abgleich-Claude.md` enthält den ersten externen Abgleich, den Aufbau
  beider Nachstellungen, Einzelmessungen und die Gegenprobe zur Planausführung.
- `Konzept-Bewertung-trennen/` enthält den Variantenvergleich (01 bis 03),
  das Zielbild (04), die unabhängigen Gutachten (05 und 06) und das Gesamturteil (07).
- `Fachentscheidungen-Decklabor-BT096-2026-12-31.md` führt die
  Originalnachweise und Auftragsseiten der [parallelen Fachfragen](#parallele-fachfragen-der-corp-bots).
- `Konzeptreview-833e43510d1/Gegenproben.md` und `Einzelproben.json`
  unterscheiden die Eingriffe in 15 und 004. `Auswertung.md` ordnet die
  Gegenfälle 047, 069 und 077 zu. Für die erneute Prüfung die gebundenen
  Daten verwenden. Ältere Worktree-Links bezeichnen den damaligen Messort.

### Aktuelle Stellungsprüfungen

Die nativen Kontrollen sind auf 22 Dateien im
[Simulationsverzeichnis](../../../packages/ai/src/simulation/) aufgeteilt.
Die [gemeinsamen Vorlagen](../../../packages/ai/src/simulation/meister-money-clicks.test-support.ts)
liefern getrennte Spielzustände für die Varianten. Namen und Prüfungen
der einzelnen Fälle bleiben erhalten. Zur Auswahl einer Stellung den
Testnamen unter `meister-*.native.test.ts` suchen.

- Eröffnung und Geldklicks stehen in `opening-hand`, `draw-order`, `money-clicks`,
  `stock` und `campaign`.
- Rennen um F&E und vorbereitete Wertung stehen in `score-race`, `scanner`,
  `prepared-score` und den Dateien mit `rd-rez`, `rd-reserve`, `rd-funding`,
  `rd-access` und `rd-pressure`.
- Die Folgezüge prüfen `midgame`, `development`, `last-click`, `two-forts`,
  `bound-agenda`, `funded-stop`, `exposure`, `install-window` und `transfer`.

Die Kontrollen prüfen die gebundene Bezahlung, die Vergleichswerte,
den gewählten Befehl, Replay und StateHash. Ergänzend prüft
[die Schutzbewertung](../../../packages/ai/src/runtime/corp-score-protection-assessment.test.ts)
das Stellungswissen. Die Prüfungen messen keine Siegquote.
Für die beiden Kampagnen und die Agendawerkstatt genügt beispielsweise

```powershell
corepack pnpm --filter @netgrid/ai exec vitest run src/simulation/meister-money-clicks.native.test.ts src/corp/score/agenda-workshop-window.native.test.ts --maxWorkers=1 --testTimeout=30000
```

Für die private Auswertung kann `MEISTER_AUDIT` auf eine neue absolute
JSONL-Datei im lokalen Berichtsordner zeigen. Die Meister-Prüfung hängt
die Auswahlprotokolle an. Die Werkstattprüfung vergleicht die Angebote
und den Vollzug direkt im Test.
Für die Laborserie 43 liegen Ausgangsdiagnose und Abnahme im
Hauptcheckout unter `docs/Berichte/Decklabor/` in
`Einzelanalysen/2026-12-29-P2-15/Befund.md` und
`Betreuung/2026-12-29/Lokal-1041/Bericht.md`.

#### Aufbau ohne Agenda in Entscheidung 8

**Beobachtung auf Build 14224.** Im zweiten Corp-Zug hält H nach dem
Pflichtziehen vier Karten bei neun Credits und drei Klicks. HQ enthält
keine Agenda, der Runner hat keinen sichtbaren Brecher. Ein Endloser
Korridor liegt vor F&E. Die 17 legalen Aktionen sind im Vergleich
nachweisbar. Ein freiwilliges Zugende ließe alle Klicks verfallen. Für
Ziehen ist der Restbestand bekannt, die bedingte Schätzung fehlt.
Die [Suche](../../../packages/ai/src/plans/corp-position-search.ts)
besucht 60 von 64 möglichen Projektionen. Für jeden der 15 übrigen
Anfänge erreicht genau eine Folge den Endvergleich. Weitere Zweige bleiben
offen. Die Werte gelten nur für die erreichten Folgen.

| Erster Schritt | Credits am berechneten Zugende | Frei nach angesetzter Abwehrreserve | Änderung gegenüber Zugbeginn |
| --- | ---: | ---: | ---: |
| Datenwall 2.0 vor HQ | 6 | 2 | −9 |
| Endloser Korridor vor einem neuen Fort | 8 | 4 | −9 |
| Datenwall 2.0 als zweite Schicht vor F&E | 7 | 5 | −9 |
| Einen Credit nehmen | 9 | 5 | −9 |
| Falsche Fährten in F&E rezzen | 5 | 1 | −10 |

**Wo Unterschiede verloren gehen.** Die [Grundbewertung](../../../packages/ai/src/simulation/corp-linear-comparison.ts)
rechnet ab zwei freien Credits keinen weiteren Liquiditätszuwachs an.
Bei 14 Wegen ändert sich nur der Klickwert um dreimal −3. Die kostenlose
erste ICE-Installation vor HQ bleibt als Empfehlung der Verteidigung
im [Gleichstand](corp-plan-contracts.md#freie-wahl-bei-gleichen-zugwerten)
bestehen. Eine Gegenrechnung mit einem Punkt für jeden weiteren freien
Credit lässt bei unveränderten Enden Geldnehmen und den zweiten Schutz
vor F&E vorn liegen. Das misst die Empfindlichkeit der Rangfolge.
Die spätere Nutzung der Credits ist damit offen.

**Warum Ziehen offenbleibt.** Der [Handvergleich](../../../packages/ai/src/simulation/corp-hand-outlook.ts)
kennt sieben Agenden unter 45 Karten. Als einzige gemessene Geldfolge
erreicht ihn Geldnehmen mit zwei Einbauten für null und einen Credit.
Der bezahlte Einbau schließt den vereinfachten Tausch Geld gegen Karte aus.
Die [bevorzugte Suche nach Geldfolgen](corp-plan-contracts.md#handplatz-und-frühes-ziehen)
greift bei vier von fünf Handkarten hier nicht. Der nächste Klick liefert
eine Schätzung aus einer anderen Stellung. Sie gilt nur dort.

**Wichtigster Gegenfall.** Nach dem Datenwall vor HQ erreichte der
Endlose Korridor vor einem neuen Fort in Entscheidung 9 zwei Zugenden
mit je −6. Mit einem Geldklick war die [Fortprüfung](../../../packages/ai/src/simulation/corp-fort-opportunity.ts)
möglich. Sie fand im betrachteten Zeitraum keinen früheren Ertrag und
keine frühere Wertung. Mit einem weiteren Einbau blieb die zusätzliche
HQ-Prüfung offen. Beide Fortbeiträge lauten im Protokoll null. Nur der
erste ist ein berechnetes Ergebnis über den Zeitgewinn.

**Spiel und Nachstellung unterscheiden.** Nach Datenwall 2.0 vor HQ scheiterte die erste Vorschau eines weiteren Forts am fehlenden Projekt. Sie prognostizierte drei Einbauten und sechs Credits. Gespielt wurden nach dem HQ-Beginn die Datenmaurer mit Rez und dann der Endlose Korridor davor. Der umgekehrte Aufbau des Forts ist ebenfalls legal. Beide enden bei acht Credits und derselben sichtbaren Anordnung.

**Claudes Nachtrag zur 46er-Nachstellung.** Laut `Pruefung-Umsetzungsplan-Maestro.md` waren die Datenmaurer auf beiden Wegen mit Rez schon vor dem letzten Klick aktiv. Die Reihenfolge weicht vom Spiel und vom HQ-Beginn der [vier Kontrollwege](#aufbau-ohne-agenda-bewerten) ab.

| Gemeldete Folge | Besuch | Credits, Klicks und Wert am Ende |
| --- | --- | --- |
| Endloser Korridor bzw. „Fels ist stark“ vor neuem Fort, Datenmaurer dahinter, Rez, Datenwall 2.0 vor HQ | 1263 bzw. 1280 | 8, 0, −9 |
| Datenwall 2.0 vor HQ, eines der beiden ICE vor neuem Fort, Grundgeld | mehrere, ohne Einzelnummern | 10, 0, −9 |

Für den Versuch wurden das Limit erhöht, Einbau und Rez ohne Rang zugelassen, die Dreiergrenze aufgehoben und die Fachprüfung für die betroffenen Zweige übergangen. Die Messwerte wurden hier nicht unabhängig reproduziert. In der [regulären Suche](../../../packages/ai/src/plans/corp-position-search.ts) kann die Bewertung bei null Klicks vor dem [noch legalen Rez](../../../packages/engine/src/game/turn/corp-main-actions.ts) enden. Der Nachtrag belegt weder die Auswahl durch das reguläre H noch einen stärkeren Erstklick.

#### Warum der Vorteil im Restzug verloren geht

**Einzelproben zum KI-Stand `8a891e2211` vor der [Korrektur in Etappe 2](#fortbau-und-freie-fortsetzung-in-etappe-2).** Zwei synthetische Stellungen
mit 46 und 45 Karten in F&E reproduzieren die Verteilung der 15 Preise.
Die zweite berücksichtigt zusätzlich den gespielten Forderungseinzug
und den Kurzzeitvertrag des Runners. Kartenfolge und Vorgeschichte bleiben
verschieden vom Original. Das Plangedächtnis bleibt ab dem ersten
untersuchten Klick bis zum Zugende erhalten. Die Tabelle gilt für
45 Karten, neun Credits und unveränderte Gewichte.

| Suche | Projektionen | Zugenden | Davon −9 | Erste Wahl |
| --- | ---: | ---: | ---: | --- |
| Unverändert | 60/64 | 15 | 14 | Datenwall 2.0 vor HQ |
| Abschlüsse vorgezogen | 60/64 | 28 | 27 | Datenwall 2.0 vor HQ |
| Vier offene Geldfolgen abgeschlossen | 64/64 | 19 | 16 | Datenwall 2.0 vor neuem Fort |
| Nur Limit angehoben | 114/128 | 64 | 61 | Datenwall 2.0 vor neuem Fort |

Die letzten 13 Besuche der unveränderten Suche erreichten jeweils erst
den zweiten Klick. Vier dieser Wege ließen sich mit je einem Geldklick
abschließen. Mit acht Startcredits bevorzugte diese Auswahl Geld,
die erweiterte Suche behielt den HQ-Vorschlag. Die 64 Enden unterliegen
weiterhin den vorhandenen Suchregeln. Dreimal Grundgeld lieferte einen
Vergleich für Ziehen mit −14,08 gegenüber −9. Im Original fehlte er.

**Warum der Fortbeginn gewinnt.** Nur mit zwei weiteren Geldklicks
erreicht der Datenwall vor dem neuen Fort −8,7333. Von elf Credits
bleiben nach sechs für die gemeinsame Abwehr fünf. Für vier Agenden
im Restbestand ist damit eine [frühere Wertung](../../../packages/ai/src/simulation/corp-fort-value.ts#L10)
erreichbar. Der Beitrag beträgt `3 × 4/45`. Das ist ein bedingter
Zeitgewinn. Die Spielstärke dieses Aufbaus gegen Gegenwehr ist offen.

**Erste Abweichung beim zweiten Klick.** Ohne Nachzug oder Runneraktion
erreicht H zweimal Geld weiterhin. Nun liegen 14 Anfänge bei −6.
H legt den Endlosen Korridor vor HQ, installiert die Datenmaurer
hinter dem Datenwall und rezzt sie. Acht Credits bleiben. Zwei
Mechanismen erklären den Verlust der ursprünglichen Begründung.

1. Die [Fortprüfung](../../../packages/ai/src/simulation/corp-fort-opportunity.ts)
   bewertet neu hinzugekommenes ICE aus der aktuellen Hand. Nach dem
   Einbau fehlt der Beitrag für das nun bestehende Fort. Ob der nächste
   Klick dessen frühere Nutzung noch finanziert, bleibt unbewertet.
2. Der gespeicherte Hinweis auf Geld passt eindeutig zur neuen Stellung
   und zur legalen Aktion. Die [freie Auswahl](../../../packages/ai/src/plans/corp-strategy-choice.ts)
   greift darauf nur ohne bereits vorliegende Planempfehlung zurück.
   Der [Gleichstandsvergleich](../../../packages/ai/src/simulation/corp-plan-ranking.ts)
   erhielt deshalb den Korridor vor HQ.

**Gegenprobe.** Vorrang für die erneut gültige Prognose beim zweiten
Klick führte im Fortzweig zu elf Credits und freiem Fort. Beim
ursprünglichen HQ-Beginn legte H dagegen zusätzlich „Fels ist stark“
vor HQ und rezzte die Datenmaurer in einem offenen Fort. Sieben Credits
blieben. Der Versuch spricht gegen den pauschalen Vorrang der Prognose.
Die Häufigkeit dieses Konflikts und eine bessere Spielbilanz sind offen.

#### Parallele Fachfragen der Corp-Bots

Die folgenden Aufträge laufen getrennt vom [Umsetzungsplan](#umsetzungsplan-für-maestro). Der
gemeinsame KI-Stand für die Rückgaben ist `4d881d8f13`. Vor einer
Übernahme die Änderungen gegen die aktuelle lokale Engine prüfen.

- **Gratis-Rez bei Priorisierter Anforderung.** Ein gemeinsamer
  Defense-Patch soll zwei Fälle unter öffentlicher Unsicherheit über
  eine mögliche Programminstallation im Run unterscheiden. Bei F&E
  spricht die Neuralklinge vor der Zwickmühle für den Schutz der einzigen
  gefährdeten wählbaren Zentrale. Bei HQ kann die Feuerwall vor Fort 2
  sinnvoller sein, wenn beide kostenlosen HQ-ICE regulär rechtzeitig
  aktivierbar bleiben und ihre Sofortzahlung keinen Engpass löst.
  Unbekannter Zugriff bleibt von belegtem Nullverlust getrennt.
- **Schlaghund.** Nach dem Treffer soll Punish die günstigste wirksame
  Zahlung aus den aktuellen Angeboten bestimmen. Bei vier Handkarten
  und einer Vollkörper-Konversion reichen im gesicherten Gegenast fünf
  Credits. Weitere Prävention, Ersetzung und die Finanzierung eines
  Folgeangriffs können die Entscheidung ändern.
- **BT-096.** Nur den Testpatch mit den inzwischen aufgeteilten
  Prüfungen abgleichen. Mit sechs Runner-Credits wählte H in drei
  Kontrollen die verdeckte Braindance-Kampagne, mit zwölf den Credit.
  Der zusätzliche Geldklick zum Trash unterscheidet die Fälle.
  Die drei aktuellen Prüfungen bestanden. Daraus folgt kein Produktfix.

#### Entscheidung 24 im Gesamtkatalog

**Urteil.** Der Kortexscanner vor F&E war vertretbar. Im belegten
Zugplan fehlte aber ein Vergleich mit dem finanzierbaren Aufbau für
die einzige Agenda. Das ist zunächst eine Frage der Weitergabe und
Auswahl von Wegen. Eine zu hohe Gewichtung der Verteidigung ist offen.

**Zuordnung und Grenzen.** In der Partie vom 28.12.2026 mit Feuerwall und
Priorisierter Anforderung ist der [Entscheidungsindex](../../runbooks/maintenance-control-plane.md#begrenzte-historische-engine-gegenprobe)
24 der erste freie Corp-Klick in Zug 9 unmittelbar nach dem Pflichtziehen.
Der Zustand vor Ereignis 67 hat Version 65. Der gebundene Analysepunkt
bestätigt die damalige Corp-Sicht, die 19 legalen Aktionen und den
Zustands-Hash. Er enthält das gespeicherte Plangedächtnis. Das Agendaprojekt
bestand seit Version 17 und zielte schon bei Entscheidung 23 auf das
vorhandene Fort. Der neue Verteidigungsplan entstand bei Version 65.
Die Aufzeichnung zu 24 enthält damit bereits diese Wahl. Für eine
Neuentscheidung darf man sie nicht als Gedächtnis vor dem Klick einsetzen.

| Bereich | Kenntnis und Wirkung auf die Wahl |
| --- | --- |
| 1. Spielzustand | 0 zu 0 Punkte, sieben zum Sieg, 13 Credits, drei Klicks. Die Engine bestätigte den Einbau vor F&E für einen Credit. |
| 2. Eigene Deckstrategie | Die Corp verfolgte eine auf teure Runs ausgerichtete Strategie. Die gewählte Verteidigung meldete keinen eigenen Bonus für Strategiepassung. |
| 3. Handqualität | Eine Priorisierte Anforderung unter fünf Karten. Das Ziehen schied wegen des Handlimits aus. Ein Einbau der Agenda hätte das aktuelle Diebstahlrisiko in HQ beseitigt. Eine zweite Agenda gab es nicht. |
| 4. Wirtschaft | Der Scanner am bestehenden Fort kostet einen Credit für den Einbau und sieben für den Rez. Fünf bleiben für die Entwicklung. Der Schutzweg war bereits als finanzierbar belegt. |
| 5. Agenden und Wertung | Die Drei-Punkte-Agenda braucht fünf Marker. Zwei heutige Marker ermöglichen die Wertung im nächsten eigenen Zug. Nach Scanner und Einbau reicht es heute höchstens für einen Marker. |
| 6. Forts und Infrastruktur | Der Feuerwall lag vor HQ, der Datenwall vor dem vorhandenen Außenfort. Das Wertungsprojekt war an dieses Fort gebunden. Der Scanner vor einem neuen Fort war legal, hatte im Fachmodul aber keinen zugeordneten Auftrag. |
| 7. Verteidigung | Für F&E und das verstärkte Außenfort senkte der finanzierte Scanner den modellierten Zugriff jeweils von 1 auf 0. Das Modul gab F&E wegen möglicher sofortiger Niederlage die Planpriorität P2, dem Agendaschutz P4. |
| 8. Gegnerische Fähigkeiten | Der Runner hatte sieben Credits und vier kommende Klicks. Korrosion überwand den Datenwall kostenlos und „Fels ist stark“ für fünf Credits. Für das Code-Gate war kein passender Brecher sichtbar. Die F&E-Schnittstelle erlaubte zwei Zugriffe. |
| 9. Gegnerische Absichten | Die Verteidigung kannte jüngste Zugriffe auf F&E. Daraus folgt keine gesicherte Wahl des nächsten Runziels. |
| 10. Informationslage und Täuschung | Der verdeckte Einbau verrät den Kartentyp nicht. Ein unnötiger HQ-Run des Runners ist möglich, ein daraus folgender Tempogewinn bleibt hypothetisch. |
| 11. Tempo und Initiative | Beim geschützten Aufbau bleiben dem Runner regulär zwei Züge bis zur frühesten Wertung. Ein sofortiger Marker verkürzt diese Frist gegenüber Forderungseinzug hier nicht. |
| 12. Alternative Siegwege und Gefahren | Die Agenda allein gewinnt das Spiel nicht. Ein erfolgreicher F&E-Run konnte dagegen bereits sieben oder acht Punkte liefern. Das erklärt den Vorrang als Gefahrenabwehr. |

**Wo der Weg verloren ging.** Der Auftrag für den Scanner am Datenwall
war als `score_protection_satisfied` belegt. Das [Verteidigungsmodul](../../../packages/ai/src/corp/defense/defense-discovery.ts)
lieferte für die Zugplanung als eigenen Start nur den Scanner vor F&E.
Die beiden anderen Starts waren Forderungseinzug und Grundgeld.
Alle drei betrachteten Zugfolgen begannen mit dem Scanner vor F&E.
Die ausgewählte Folge erhielt 191 Punkte, davon 31 für Verteidigung
und 160 für Wirtschaft. Diese Summe gehört zur gemeinsamen Planung.
Der private Vergleich von H fehlt im damaligen Protokoll. Seine
Speicherung kam erst mit `37d95e8c6e`. Die heutige [Ergänzung legaler
Anfänge](../../../packages/ai/src/runtime/plan-first-live-runtime.ts)
lässt sich im folgenden Kontrollpaar getrennt prüfen.

**Risiko bei F&E.** Die [Einstufung als mögliche Niederlage](../../../packages/ai/src/corp/defense/corp-central-defense-facts-adapter.ts)
verwendet den maximal erreichbaren Punktewert. Der bekannte Restbestand
von 42 Karten enthielt sechs Agenden mit 2, 3, 3, 3, 4 und 4 Punkten.
Unter der Annahme gleich wahrscheinlicher Paare erreichen sieben von
861 Paaren das Siegziel, rund 0,81 Prozent bei einem erfolgreichen
Doppelzugriff. Der mittlere Verlust beträgt 19/21 Punkte. Das ist
keine Verlustwahrscheinlichkeit für den ganzen Runner-Zug. Reihenfolge
und spätere Ereignisse gingen nicht in die Rechnung ein.

**Gegenproben.** Die Engine bestätigte die folgenden Folgen auf Kopien
desselben Zustands. Die Endbeträge gelten vor späteren Rez-Zahlungen. Bei der
Originalfolge stimmen alle drei Zwischenstände mit den
gespeicherten Hashes überein. Die übrigen Wege waren vorgegeben.

| Folge der drei Klicks | Credits | Agenda und frühestes reguläres Wertungsfenster |
| --- | ---: | --- |
| Scanner vor F&E, zweimal Geld nehmen | 14 | In HQ. Tatsächlicher Verlauf. |
| Scanner vor F&E, Forderungseinzug, Geld nehmen | 17 | In HQ. Eine von drei statt einer von vier Handkarten ist die Agenda. |
| Scanner vor den Datenwall, Agenda dort einbauen, Forderungseinzug | 16 | Verdeckt, null Marker, im übernächsten eigenen Zug |
| Scanner vor ein neues Fort, Agenda dort einbauen, Forderungseinzug | 17 | Verdeckt, null Marker, im übernächsten eigenen Zug |
| Scanner vor den Datenwall oder vor ein neues Fort, Agenda dort einbauen, einmal entwickeln | 11 bzw. 12 | Ein Marker, im übernächsten eigenen Zug |
| Agenda hinter den Datenwall, zweimal entwickeln | 11 | Zwei Marker, im nächsten eigenen Zug, aber mit Korrosion sofort erreichbar |
| Scanner vor F&E, Agenda hinter den Datenwall, einmal entwickeln | 11 | Ein Marker, im übernächsten eigenen Zug, ebenfalls sofort erreichbar |

Der stärkste Gegenweg ist der Neubau mit Forderungseinzug. Er entlastet
HQ und lässt nach sieben Credits für den Scanner und fünf für die Agenda
noch fünf Credits. Dafür bleibt F&E angreifbar. Die historische Planung
sah im zweiten Klick Forderungseinzug vor. Bei Entscheidung 25 wechselte
sie mit `material_choice_drift` zu Grundgeld, bei 26 nach
`phase_entry_invalid` erneut. Die Operation war jeweils legal.
Die Codes allein erklären die wirtschaftliche Wahl nicht. Der
Verzicht auf die Operation kostete gegenüber der bestätigten Geldfolge
drei sofort verfügbare Credits, hielt dafür eine weitere Karte in HQ
und ließ die Operation für später verfügbar.

**Kontrollpaar im heutigen H.** Der [Engine-Test](../../../packages/ai/src/simulation/meister-money-clicks.test-support.ts)
`offensiveMidgame` stellt Hand, Forts, öffentliche Runner-Ausstattung,
Credits und den bekannten Restbestand nach. Er beginnt mit eigenem Seed
und frischem Plangedächtnis. In der zweiten Variante fehlt nur die
F&E-Schnittstelle. Beide beginnen mit sieben Runner-Credits und sechs
weiteren auf dem Kurzzeitvertrag. Eine dritte Stellung senkt nur das
Startgeld auf fünf. Die früheren Rechnungen mit höchstens einem sofortigen
Run gelten für diese knappere Lage.

| Variante | Zugang zum Vergleich | Ergebnis der drei freien Klicks mit fortgeschriebenem Plangedächtnis |
| --- | --- | --- |
| Doppelzugriff | Beide Fortwege erreichen als P4 die Vorschau. Die P2-Pflicht für F&E sperrt die Auswahl vor der numerischen Abstimmung. | Kortexscanner vor F&E, zweimal Grundgeld. 14 Credits und eine Agenda unter vier Karten in HQ. |
| Einfacher Zugriff, sieben Credits | Beide gesicherten Fortwege liegen drei Punkte vor HQ. Zwei sofortige Runs sind möglich. | Kortexscanner vor ein neues Fort, Stationsnetz Crystal Palace vor F&E, Priorisierte Anforderung hinter den Scanner. Acht Credits. |
| Einfacher Zugriff, fünf Credits | Der Neubau kostet einen Credit weniger als die Verstärkung. Der zweite sofortige Run ist zu teuer. | Kortexscanner vor ein neues Fort, Priorisierte Anforderung hinter den Scanner, Forderungseinzug. 17 Credits. |

**Die Sperre allein erklärt die Wahl nicht.** Der getrennte private
[Preisvergleich](corp-plan-contracts.md#frühes-wertungsfort-und-freie-geldklicks)
erfasst die Zugenden der begrenzten Suche. Bei sieben Credits und
Doppelzugriff erreicht der Schutz von F&E 227,62 Bewertungspunkte,
jeder Fortweg −5,40. Der mögliche Höchstverlust sinkt von 14 auf drei
Punkte. Ohne Schnittstelle kann das Stationsnetz den zweiten Run
verhindern. Es kostet die Corp fünf Credits und erhöht den Preis pro
Durchbruch von fünf auf sechs. Damit sinkt die Obergrenze von acht
auf vier. Der spätere Schutz des Forts
und fünf Entwicklungen zusammen kosten zwölf, vier mehr als die acht
verbliebenen Credits.

**Gegenprobe mit fünf Credits und Schnittstelle.** Für einen möglichen
Doppelzugriff liegen die Werte bei 223,66 und 2,40. Der Schutz senkt
den möglichen Höchstverlust von acht auf drei Punkte.
Das Vermeiden einer möglichen Niederlage macht 238 Bewertungspunkte
Unterschied aus. Entfiele nur dieser Summand, lägen die Fortwege
rechnerisch um 16,74 vorn. Auch dann bliebe die gesonderte Risikoprüfung
zu beachten. Unter gleichverteiltem Doppelzugriff genügen sieben
von 861 Paaren. Der anteilige Abzug von 1,93 ließe rechnerisch rund
14,80 Punkte Vorsprung. Diese Gegenrechnung bleibt privat. Priorisierte
Anforderung braucht noch zwei Runnerzüge bis zur Wertung und liefert
keinen Sieg im nächsten Zug. Die Abwehr für das zweite Fenster ist
nicht belegt. H behält hier den vollen Abzug und die Schutzpflicht.
Die Werte gelten innerhalb der jeweiligen Stellung. Die 191 Punkte aus
der damaligen Planung folgen einer anderen Rechnung.

**Klicks zwei und drei.** In der Variante mit Schnittstelle gibt es
bei beiden Folgeentscheidungen einen freien Vergleich. Der Vorschlag
Forderungseinzug bringt drei Credits mehr als der Geldklick. Dafür
steigt die modellierte Punktexposition in HQ von 1,5 auf 2. Die bessere
Finanzierung der gehaltenen Agenda bringt fünf Bewertungspunkte, das
zusätzliche Zugriffsrisiko kostet 6,5. Deshalb gewinnt Grundgeld
jeweils mit 1,5 Bewertungspunkten Vorsprung.
Das erklärt die heutige Wahl im Kontrollpaar. Die damaligen Wechselgründe
bei 25 und 26 bleiben davon getrennt.

**Frühe Entwicklung und Geldreserve.** Mit fünf Runner-Credits und
einfachem Zugriff bestätigt H in allen drei Entscheidungen die
[angekündigte Folge](../../../packages/ai/src/simulation/meister-score-race.native.test.ts).
Ein Marker ließe zwölf Credits und vier Entwicklungen übrig, der
Forderungseinzug 17 Credits und fünf Entwicklungen. Beide Wege
erreichen die Wertung im zweiten Folgezug. Nach sieben Credits für den
Scanner und den ausstehenden Markern bleiben ein bzw. fünf Credits.
Der Marker lässt einen zusätzlichen Klick. Bei Grundgeld als Verwendung
verbleibt ein Vorsprung von drei Credits für die Operation. Der früher
pauschal gezahlte Markerbonus von drei Bewertungspunkten entfällt.
Nach dem Angriff aufs Fort und anschließendem Passen des Runners
erzielt H mit einem weiteren Geldklick die drei Punkte bei sechs Credits.
Die Gegenrechnung schließt eine bessere Nutzung des freien Klicks in
einer anderen Stellung nicht aus.

**Kontrollweg mit vorgegebenem Forderungseinzug.** Bei fünf Startcredits
und einfachem Zugriff beträgt der Höchstverlust an F&E vier Punkte,
der Mittelwert bei erfolgreichem Zugriff 19/42 Punkte. Mit der neuen
Agenda im Fort bleibt F&E angreifbar.
Bei einer kontrollierten Fortsetzung kostet der HQ-Run einen Runner-Klick.
Die Corp verzichtet auf den Rez, die Agenda ist dort nicht mehr erreichbar.
Beim Angriff auf das neue Fort stoppt der Scanner den Run für sieben
Credits. Bleibt der Runner stattdessen beim Aufbau, gewinnt er mit einem
Geldklick einen Credit. Keiner der Wege belegt eine Ablenkungswirkung.
Nach Rez und fünf Entwicklungen verbleiben beim Neubau fünf Credits,
beim Ausbau vier. Beim ersten Klick ist in beiden Fällen kein weiteres ICE
für F&E belegt. Eine spätere Aktivierung durch die Agenda kommt zu spät.
Der [Folgetest](#folgeabwehr-vor-dem-zweiten-runner-zug) prüft, wann
die tatsächlich gezogene Karte das ändert.

**Grenze des Originalnachweises.** Für eine freie Neuentscheidung am
Original ist eine Erweiterung der lokalen Analyse-API nötig. Sie muss
Portfolio und Bindung unmittelbar **vor** der Wahl sowie die an diesen
Zustand gebundenen nativen H-Vorschauen liefern. Der vorhandene
Analysepunkt bestätigt die Ausgangslage und enthält bereits die neue
Bindung. Die Übereinstimmung der drei Aktionen bei Doppelzugriff ersetzt
diesen Nachweis nicht.

#### Folgeabwehr vor dem zweiten Runner-Zug

Die [Kontrollstellungen](../../../packages/ai/src/simulation/meister-rd-access.native.test.ts)
setzen die Variante von Entscheidung 24 **ohne F&E-Schnittstelle und
mit fünf Runner-Credits** fort. Bei sieben Credits ist die Bedrohung
[schon im ersten Zeitfenster](#entscheidung-24-im-gesamtkatalog) größer.
Beim ersten Klick kennt H die nächste Karte nicht. Die Frist für den
Schutz von F&E bleibt der Beginn des zweiten Runner-Zugs. Erst nach
dem Pflichtziehen lässt sich die neue Hand an dieser Frist messen.

**Der Runner spart.** H baut in beiden Fällen den Kortexscanner vor ein
neues Fort, installiert Priorisierte Anforderung und spielt Forderungseinzug.
Der Runner spart mit zwei Vertragsauszahlungen und zwei Geldklicks
sechs Credits und hat nun elf. Korrosion überwindet
„Fels ist stark“ für fünf Credits je Run. Ohne weitere Abwehr steigt
die Obergrenze von vier auf acht Punkte. Die beiden verdeckten Folgen
sind gezielte Gegenproben mit Replay und Zustands-Hash.

| Pflichtkarte | Tatsächlicher Verlauf mit Maestro H |
| --- | --- |
| BBS-Flüsterkampagne | H erkennt zwei mögliche Zugriffe, entwickelt zweimal und nimmt einen Credit. Bei gezielt vorgegebener Kartenfolge stiehlt der Runner erst die Tycho-Erweiterung, dann Priorisierte Anforderung. Die sieben Punkte entscheiden die Partie vor der Wertung. |
| Endloser Korridor | H baut das ICE vor F&E und entwickelt zweimal. H stoppt erst den Run auf F&E, dann den Run auf das neue Fort. Von 17 Credits bleiben nach Einbau, zwei Markern und beiden Aktivierungen genau drei für die übrigen Marker. H entwickelt dreimal und wertet bei null Credits. |

**Der Runner greift zuerst das neue Fort an.** In einem zweiten Aufbau
sind Eröffnung und Stopp durch den Scanner vorgegeben. H entscheidet ab
der neuen Hand. Mit zehn Credits und dem Endlosen Korridor bezahlt H
einen Credit für den Einbau, vier für die Aktivierung und fünf für die
Entwicklung. Der F&E-Run scheitert und H wertet im vorgesehenen Zug.
Mit neun Credits baut H ebenfalls ein, lehnt beim Run die Aktivierung
aber ab. Nach zwei Markern hat H sechs Credits. Für die Aktivierung
und die letzten drei Marker bräuchte H sieben. Der
[private Vergleich](corp-plan-contracts.md#abwehr-bis-zur-wertung)
zeigt beide Rechnungen. Die Gewichtung bleibt unverändert.

**Gegenprobe mit fünf und sieben Runner-Credits.** Nach dem vorgegebenen
Fort-Run und dem Nachzug eines Datenwalls oder der Braindance-Kampagne
entwickelt H bei fünf Credits zuerst. Bei sieben baut H das Stationsnetz
Crystal Palace vor F&E. Ein einzelner Run bleibt möglich, ein zweiter
wird zu teuer. Korrosion überwindet den Datenwall in beiden Fällen.

Zieht H den Endlosen Korridor und liegt der Codeknacker aus, verstärkt H
bei fünf Credits das Wertungsfort. Bei sieben entwickelt H zuerst. Beide
Ziele bleiben erreichbar. Ohne sichtbaren Codeknacker kostet der Verzicht
auf den Rez bei knapper Reserve unterschiedlich viel. Im geprüften
Zeitfenster können dem Runner bei fünf Startcredits bis zu vier Punkte
zufallen, bei sieben bis zu acht.

**Folgerung.** Weder ein verdeckter Einbau noch ein günstiger Nachzug
beweisen beim ersten Klick eine finanzierte Abwehr. Ein später möglicher
Sieg des Runners ist eine Grenze für die Planung. Die Testfolge sagt
nichts über die Häufigkeit dieses Ausgangs aus.

#### Zwei ICE schon beim ersten Klick

Die [Kontrollstellung `pairedIce`](../../../packages/ai/src/simulation/meister-money-clicks.test-support.ts)
ersetzt in der Variante ohne F&E-Schnittstelle das Stationsnetz Crystal
Palace durch den Endlosen Korridor. Die Hand bleibt bei fünf Karten.
Bei sechs oder sieben Runner-Credits und gefülltem Kurzzeitvertrag
wählt H den Korridor vor F&E. Zwei Auszahlungen und zwei Runs für je
fünf Credits passen in den Zug. Die gezielt gelegte Kartenfolge kann
bei sechs Credits sofort zum Sieg des Runners führen. Der freie
Vergleich wechselt vom HQ-Vorschlag zum selben ICE vor F&E, wenn
die gleich bewerteten finanzierten Zugenden den möglichen Verlust
auf null senken.

Die folgende Gegenprobe beginnt mit **fünf Runner-Credits**. Erst
nach dem Sparzug drohen zwei Runs. Die Corp zieht die Braindance-Kampagne.
Die oberste Karte ist für H vorher unbekannt. Die Stellung hat eine
eigene Starthistorie.

**Ausgangsfehler.** Bei 13 Credits liegen vier geschützte Fortwege bei
je 242,32 Punkten. Der Vorschlag, den Korridor vor HQ zu legen, liegt
bei 239,32. Die Suche erfasst nur einen Teil der möglichen Fortsetzungen.
Auf Stand `3d4de10d09` konnte H nur zwei Standorte derselben ICE-Kopie
trennen. Deshalb blieb die schlechter bewertete HQ-Aktion bestehen.
Nach einem vorgegebenen Neubau teilten sich 13 Aktionen den Spitzenwert.
Auch hier band H das zweite ICE an HQ. Bei gezielt vorgegebener
Kartenfolge konnte der Runner nach dem Sparzug in zwei F&E-Runs die
Tycho-Erweiterung und Priorisierte Anforderung stehlen und gewinnen.

**Heutige freie Wahl.** Die [Gleichstandsregel](corp-plan-contracts.md#abwehr-bis-zur-wertung)
vergleicht die verfügbaren Mittel nach der Aktivierung am Fort und
fünf Entwicklungen mit dem Preis für das zweite ICE vor F&E. Für
den Einbau muss im nächsten Zug ein Klick frei werden. Die Rechnung
unterstellt weder einen günstigen Nachzug noch weiteres Einkommen.

| Fort für Priorisierte Anforderung | Nach Forderungseinzug | Nach Aktivierung am Fort und fünf Markern | Einbau und Aktivierung vor F&E | Rest |
| --- | ---: | ---: | ---: | ---: |
| Neubau mit Endlosem Korridor | 17 | 8 | 1 + 7 für Kortexscanner | 0 |
| Neubau mit Kortexscanner | 17 | 5 | 1 + 4 für Endlosen Korridor | 0 |
| Endloser Korridor vor dem Datenwall | 16 | 7 | 1 + 7 für Kortexscanner | −1 |
| Kortexscanner vor dem Datenwall | 16 | 4 | 1 + 4 für Endlosen Korridor | −1 |

1. H baut den **Endlosen Korridor vor ein neues Fort**. Beide Neubauten
   halten die Frist. Bei einem sofortigen Run auf das Fort bindet der
   Korridor vier Credits, der Scanner sieben.
2. Beim zweiten Klick entscheidet H erneut. **Forderungseinzug** lässt
   den Scanner in HQ und finanziert seine spätere Aktivierung. Der Einbau
   vor HQ verbraucht diese Kopie. Ein Geldklick lässt drei Credits zu wenig.
3. H installiert **Priorisierte Anforderung**. Der Runner spart sechs
   Credits. Erst nach dem Pflichtziehen wählt die Verteidigung den
   Kortexscanner vor F&E. H entwickelt zweimal und stoppt zwei Runs auf
   F&E sowie den Run auf das Fort. Drei Credits bleiben. Im nächsten Zug
   entwickelt H dreimal und wertet für drei Punkte.

Die Corp wählt ab dem ersten Klick frei. Die Runner-Aktionen sind
vorgegeben. Auch mit umgekehrten Angeboten und der zuvor tödlichen
Kartenfolge erreicht H die Wertung. Beide Verläufe sind durch Replay
und Zustands-Hash geprüft. Die isolierte Umordnung verdeckter Karten
lässt die Vorschau unverändert. Ein späterer Spielsieg ist offen.

**Gegenproben und Grenzen.**

- Bei zwölf Startcredits oder zwei Pockenmarkern auf F&E fehlt im
  geprüften Neubau ein Credit. Bei vorgegebener knapper Finanzierung
  schützt H im Run die Wertungsreserve und verzichtet auf die Aktivierung
  vor F&E. Die Verteidigung rechnet die Mittel beim Angriff neu.
- Korrosion überwindet einen zurückgehaltenen Datenwall. Mit sichtbarem
  Codeknacker belegt keiner der vier Fortwege einen geschützten Transfer.
- Ein vorgegebener früher Einbau beider ICE und der Agenda stoppt zwei
  sofortige Runs, lässt aber nur einen Credit. Forderungseinzug braucht
  fünf. H nimmt dreimal Geld und verfehlt die Frist. Bei nur fünf
  Runner-Credits lässt die Finanzierung zuerst F&E für einen Runner-Zug
  mit bis zu vier Punkten offen. Dieser Verlust bleibt in der Bewertung.
- Mit F&E-Schnittstelle greift P2 bereits beim ersten Klick. Der
  [zweite Einbau](#zweite-p2-schutzschicht-vor-fe) braucht einen eigenen
  Nachweis. Die ursprüngliche Entscheidung 24 bleibt ein anderer Fall.

### Zweite P2-Schutzschicht vor F&E

**Entscheidung.** Vor einem weiteren ICE zählt, was die Installation
am Zugang zum bedrohten Zentralserver ändert. Eine stehlbare Punktemenge
begründet die Gefahr. Die konkrete Abwehr muss zusätzlich zeigen, was
sie dagegen ausrichtet. Der [Kontrollfall](../../../packages/ai/src/simulation/meister-rd-reserve.native.test.ts)
ersetzt das Stationsnetz in der Stellung zu Entscheidung 24 durch den
Endlosen Korridor. „Fels ist stark“ liegt bereits aktiviert vor F&E.

1. **Einkommen vor dem Run.** Die
   [Engine](../../../packages/engine/src/game/view/visible-runner-preparation-income.ts)
   rechnet sichtbare, bedingungsfrei abrufbare Teilzahlungen mit ihren
   echten Klickkosten. Der Kurzzeitvertrag mit sechs Credits liefert
   für einen bis vier Klicks insgesamt zwei, vier, sechs oder sieben
   Credits einschließlich üblichem Grundgeld. Der Run selbst braucht
   einen eigenen Klick.
2. **Zusatznutzen des Einbaus.** Die [Verteidigung](../../../packages/ai/src/corp/defense/corp-terminal-agenda-defense.ts)
   vergleicht den finanzierten Zugang mit und ohne das konkrete ICE.
   Sie zieht Einbaukosten und Klick vor der weiteren Geldaufnahme ab.
   Ist der Zugang schon versperrt oder bleibt die Zugriffschance gleich,
   konkurriert die zusätzliche Schicht bei geklärter Lage frei. Die
   erste nötige Abwehr und nicht geklärte Fälle behalten ihren Schutz.
3. **Aktivierung im Run.** Bei zwei einzeln sicheren Stopps wählt H in
   der geprüften Lage den günstigeren. Bei zwei nur zusammen ausreichenden
   ICE braucht die Corp einen [gemeinsamen Nachweis der Engine](../../../packages/engine/src/game/view/post-install-rez-composition.ts).
   Dieser gilt für feste, voneinander unabhängige Schichten vom aktuellen
   ICE bis zum Fort. Bei der nächsten Annäherung wählt der Bot erneut.
   Eine Vorschau, die das Auslassen äußerer ICE voraussetzt, genügt allein
   für die gemeinsame Abwehr nicht.
4. **Frist nach dem Run.** Der [Wertungsplan](../../../packages/ai/src/corp/score/score-discovery.ts)
   prüft die aktuelle Hand, das konkrete Fort, die verbleibenden Klicks
   und das Geld nach der Abwehr. Passt der sichere Einbau mit allen
   Entwicklungen genau bis zum Ende des nächsten eigenen Zugs, entfällt
   eine konkurrierende Schutzvorbereitung an einem anderen Fort für
   dieselbe Agenda. Fehlt ein Credit, greift diese Begründung nicht.

**Mit F&E-Schnittstelle, ohne Codeknacker.** Bei 13 Corp-Credits und
sieben Runner-Credits wählte H auf `dc58bd3b0d` den Korridor, zusätzlich
den Scanner vor F&E und dann einen Credit. Jetzt wählt H frei den
Korridor vor F&E, Forderungseinzug und den Kortexscanner vor HQ. Der
Scanner vor F&E bleibt legal und im Vergleich. Beim zweiten Klick
erhält er −12,5 Punkte, Forderungseinzug und der Scanner vor HQ jeweils
13,5. Beim dritten Klick erreicht HQ 23 Punkte, das neue leere Fort
−16. Der Unterschied entspricht der bewerteten Gefährdung der drei
Agendapunkte in HQ. Die [Folgezüge](#wertungsfort-oder-hq-schützen)
zeigen, wann dieser Schutz nötig ist.

In der kontrollierten Doppelschicht lehnt H die Aktivierung des Scanners
für sieben ab, stoppt mit dem Korridor für vier und behält sieben von
elf Credits. Kann der Runner die günstigere Abwehr überwinden, aktiviert
H in der Gegenprobe den Scanner.

**Mit Codeknacker und F&E-Schnittstelle.** Der Runner nimmt dreimal zwei
Credits und startet einen Run. Für die kontrollierten Verläufe liegen
Tycho-Erweiterung und Priorisierte Anforderung oben. Nur die Testvorgabe
kennt die Reihenfolge. Die Tabelle gilt für vorgegebene Aktivierungen.

| Runner vor / nach Vorbereitung | Zusätzlich zur Mauer aktiviertes ICE | Kosten der Corp | Tatsächliche Folge |
| --- | --- | ---: | --- |
| 3 / 9 | Korridor | 4 | Durchbruch für 7, Runner gewinnt |
| 3 / 9 | Scanner und Korridor | 11 | Der Durchbruch kostet 10. Der Run endet an der Mauer. |
| 4 / 10 | Scanner und Korridor | 11 | Durchbruch für 10, Runner gewinnt |
| 3 / 9 | Scanner, für beide fehlt ein Credit | 7 | Die Vorschau meldet die fehlende Finanzierung. Durchbruch für 8, Runner gewinnt. |

Nach vorgegebenem Korridor erzwingt P2 den Scanner bei drei Startcredits,
bei vier bleibt er eine Option. **Frei ab Klick eins** spielt H bei
drei Runner-Credits Forderungseinzug und installiert Scanner und Korridor
vor F&E. H aktiviert beide ICE, behält drei Credits und stoppt den Runner.
Von 14 Credits nach beiden Einbauten decken elf die Abwehr vor F&E.
Für die gleichzeitige Deckung von HQ wären insgesamt 16 nötig.

Bei vier Runner-Credits führt der freie Vergleich zuerst zum Korridor
vor HQ. Mit ihm fällt die erwartete Exposition im Vergleich zur
bisherigen Empfehlung von drei auf einen Punkt. Der nächste Klick
unterliegt erneut der Schutzpriorität. H installiert den Scanner vor F&E
und nimmt zuletzt einen Credit. In der letzten Entscheidung beträgt
die Exposition mit Forderungseinzug 1,5 statt 1. H behält zwölf Credits.
In der vorgegebenen Kartenfolge stiehlt der Runner beide Agenden und gewinnt.
Auch die zweite zusätzliche Schicht hätte den Zugang nicht verhindert.
Die erneute Prioritätsprüfung nach dem ersten Klick verdrängt hier eine
geplante Einnahme. Wie verlässlich H diese spätere Pflicht schon im
ersten Ausblick erkennt, bleibt zu prüfen.

**Wertung nach vorbereitetem Fort.** Ohne Codeknacker werden Korridor vor
F&E, Forderungseinzug, Scanner vor einem neuen Fort und zwei abgewehrte
Runs vorgegeben. Die Corp hat fünf Credits. Ab dem Pflichtziehen wählt
H frei, baut „Priorisierte Anforderung“ in das neue Fort ein, entwickelt
zweimal und nach einem passiven Runner-Zug noch dreimal. H wertet für
drei Punkte. Vorher suchte H per Kartenziehen Schutz für das andere Fort und
verpasste die Frist. Bei freier Wahl schützt H mit dem Scanner bisher
HQ. Die Gegenprobe belegt die mögliche Wertung aus dem vorbereiteten Fort.
Wie oft sein Aufbau besser ist, bleibt offen.

Die nativen Tests prüfen legale Verläufe, Replay und Zustands-Hash.
Die Ergebnisse messen die Entscheidungen in diesen Stellungen. Eine
Aussage zur Siegquote erfordert andere Nachweise.

### Wertungsfort oder HQ schützen

**Urteil.** In der [Korridor-Stellung](#zweite-p2-schutzschicht-vor-fe)
muss die Agenda den Runner-Zug in HQ überstehen. Dort hilft der Scanner.
Ist HQ bereits gedeckt, kann derselbe Scanner an einem neuen Fort die
Wertung in zwei eigenen Zügen ermöglichen. Ein einziger Credit Einbaukosten entscheidet
in der knappsten erfolgreichen Variante über drei Agendapunkte.

Die [Gegenproben](../../../packages/ai/src/simulation/meister-prepared-score.native.test.ts)
geben den Korridor vor F&E und Forderungseinzug vor. Im Ausgangsfall
wählt H beides auch frei. Die Varianten zu Entscheidung 24 haben eine
eigene Vorgeschichte. Nur die Testvorgabe kennt die Kartenfolge und die
nächsten Runs.

**Was ein Run vor dem Einbau ändert.** Bei 16 Credits stehen für den
Scanner vor HQ 23 Punkte, für den Neubau −16 und für Grundgeld −3 im
freien Vergleich. Der Abstand von 39 Punkten zwischen den Einbauten
entspricht drei gefährdeten Agendapunkten zu je 13 Bewertungspunkten.
Die [Zugriffsrechnung](../../../packages/ai/src/corp/defense/agenda-access-budget.ts)
begrenzt die Gefährdung wiederholter Zugriffe. Sie sagt nicht voraus,
wo der Runner tatsächlich angreift.

- Nach dem Neubau bleiben „Priorisierte Anforderung“ und „Tesserakt-Fortbau“
  in HQ. Der Runner kann zweimal zwei Credits aus dem Kurzzeitvertrag
  nehmen. Mit elf Credits und zwei Klicks kommt er für vier durch die
  aktivierte Feuerwall. Beim ersten Zugriff stiehlt er die Agenda oder
  zerstört Tesserakt-Fortbau für drei. Im zweiten Fall reichen die letzten
  vier Credits für einen weiteren Run auf die einzige verbliebene Karte.
  Beide Erstzugriffe führen mit dieser Spielweise zum Diebstahl.
- Mit sechs Startcredits fehlt nach dem Zerstören ein Credit für den
  zweiten Durchbruch. Der erste Zugriff kann die Agenda weiterhin treffen.
  Vor HQ stoppt der Scanner den Run auch bei sieben Startcredits.
  Die Corp zahlt einen Credit für den Einbau und sieben für die Aktivierung.
- Bleibt der Angriff aus, ermöglicht der Neubau im nächsten eigenen Zug
  den Einbau und zwei Entwicklungen. Im übernächsten folgen drei
  Entwicklungen und die Wertung für drei Punkte. Nach dem vorgegebenen
  Scanner vor HQ blieb dieselbe Agenda bei zwei passiven Runner-Zügen in
  der Hand. Ein anderer Nachzug kann den Verlauf ändern.

**Geschütztes HQ.** Ein zweiter Endloser Korridor ersetzt die Feuerwall.
Ohne sichtbaren Codeknacker stoppen beide Korridore die geprüften Runs.
H hat einen Klick übrig. Wer jetzt Geld nimmt und erst im nächsten Zug
baut, braucht danach sieben Klicks für ICE, Agenda und fünf Entwicklungen.
In zwei eigenen Zügen stehen nur sechs zur Verfügung. Beim sofortigen
Einbau des Scanners kostet ein neues Fort keinen Credit, die Verstärkung
des Datenwalls einen.

Die [Terminrechnung](corp-decision-diagnostics.md#termin-eines-vorbereiteten-wertungsforts)
prüft diesen Zeitgewinn auch nach der Eröffnung. Bei freier Wahl mit genau
einem Agendaprojekt vergleicht H das neue Fort, die Verstärkung und den
Aufschub. HQ muss bis zum Transfer geschützt bleiben. Die Kosten für die
Abwehr an den Zentralen und später am Fort gehen zusammen mit den
Entwicklungen in dieselbe Rechnung ein. Ein bereits bezahltes ICE kostet
kein zweites Mal. Ein verlorenes Projekt kann keine Wertung mehr bringen.

| Credits vor Einbau | Freie Wahl von H | Was den Gleichstand entscheidet |
| ---: | --- | --- |
| 16 | Neues Fort statt Geld | Bei je −3 Punkten bleibt nach Abwehr an F&E und am belegten Fort nur beim Neubau genug Geld. |
| 19 | Verstärkung des Datenwalls | Bei je 8 Punkten sind alle geprüften Termine gleich. Nach drei Aktivierungen fehlen dem Neubau ein Credit und der Verstärkung zwei. Die bisherige Wahl bleibt. |
| 20 | Neues Fort statt Verstärkung | Bei je 8 Punkten hält nur der Neubau die Frist auch nach drei Aktivierungen. |

Bei 16 und 20 Credits entscheidet H selbst über den Standort und alle
Folgeaktionen. Die beiden knappen Fehlversuche geben zum Vergleich den
Standort vor. Die folgenden Beträge gelten für tatsächlich angegriffene
Server. Eine Reserve für alle drei Angriffe ist bei 16 Credits unmöglich.

| Credits | Standort | Einbau | Bezahlte Aktivierungen | Für Entwicklungen übrig | Nach zwei eigenen Zügen |
| ---: | --- | ---: | --- | ---: | --- |
| 16 | Neubau | 0 | 4 F&E + 7 Fort | 5 | Drei Punkte, kein Credit übrig |
| 20 | Neubau | 0 | 4 HQ + 4 F&E + 7 Fort | 5 | Drei Punkte, kein Credit übrig |
| 20 | Vor dem Datenwall | 1 | 4 HQ + 4 F&E + 7 Fort | 4 | Drei Marker, keine Wertung |
| 19 | Neubau | 0 | 4 HQ + 4 F&E + 7 Fort | 4 | Drei Marker, keine Wertung |

**Leeres und belegtes Fort.** Beim vorgegebenen Neubau im Ausgangsfall
lässt H den gewöhnlichen Run auf das noch leere Fort durch. Der Runner
braucht einen Klick, H behält seine 16 Credits. Bleiben weitere Angriffe
aus, wertet H mit elf übrigen Credits. Greift der Runner später F&E und
das mittlerweile belegte Fort an, zahlt H vier für den Korridor und sieben
für den Scanner. Nach fünf Entwicklungen bleiben null Credits.

Mit Karl de Veres würde der erfolgreiche Run dem Runner einen Credit
bringen. H bezahlt dann sieben für den Scanner. Dieser Gegenfall zeigt,
dass die [Verteidigung](corp-plan-contracts.md#gebundener-installations--und-rezvergleich)
den Erfolgseffekt berücksichtigt. Ob die Ausgabe dafür angemessen ist,
bleibt offen. Die kontrollierten Varianten belegen die Entscheidungen
und ihre Folgen. Einen Spielstärkegewinn belegen sie nicht.

### Agendaeinbau nach dem Korridor

**Auf `f83ece76b0` nach neun Einzelabnahmen verlor Maestro bei sieben
bis neun Credits die Folge aus ICE und Agenda.** Bei fünf und sechs Credits
erreichte dieselbe Folge den Vergleich. Die [gemeinsame Gegenprobe](#gemeinsame-gegenprobe-zum-korridor)
prüft die Übergabe zwischen Verteidigung, Wertung und Zugplanung.

**Synthetische Prüfstellung.** In [`developmentPosition`](../../../packages/ai/src/simulation/meister-money-clicks.test-support.ts)
mit `turnSerial = 8`, zwei Klicks, `cards = [424, 451]`, `corrosion = true`
und `multiAccess = false` nur die freien Credits der Corp ändern.
*Priorisierte Anforderung* und *Endloser Korridor* liegen in HQ.
Vor dem freien Fort 1 liegt ein Datenwall. Der Runner hat sieben Credits
und kann ihn mit der sichtbaren *Korrosion* überwinden. Der zusätzliche
Korridor kostet einen Credit beim Einbau und vier beim Rez.

| Startcredits | Vorschau für Korridor vor Fort 1 und Agenda dahinter | Freie Wahl mit fortgeschriebenem Plangedächtnis |
| --- | --- | --- |
| 4 | Der letzte Einbau wird zurückgestellt. Für den Rez fehlt ein Credit. | Korridor vor HQ, dann Grundgeld. |
| 5 und 6 | Beide Einbauten erreichen das Zugende. | Korridor vor HQ, dann Grundgeld. |
| 7, 8 und 9 | Der Agendaeinbau entfällt mit `no_continuation_rank`. Die Vorschau verfolgt Grundgeld nach dem ICE. | Korridor vor HQ, dann Grundgeld. |
| 10 | Beide Einbauten erreichen das Zugende. | Korridor vor einem neuen Fort, dann die Agenda dort. |

**Wo der Weg abreißt.** Bei fünf und sechs Credits liegt ein
Finanzierungsauftrag für genau diese Agenda in Fort 1 mit dem Ziel
von zehn Credits vor. Die [Zugplanung](../../../packages/ai/src/plans/corp-position-search.ts)
nutzt diese Zuordnung in `positionOutlooks` als `fundedTarget` auch
nach einem ICE-Einbau. Entfernt man allein diesen Auftrag in der
Suchdiagnose, entfällt der Agendaeinbau bei beiden Geldständen.
Bei zehn Credits bleibt er auch ohne diesen Auftrag über die direkte
Bindung der Verteidigung an das Wertungsprojekt erreichbar.

Bei sieben bis neun Credits erkennt die Verteidigung den Korridor als
Vorbereitung für diese Agenda (`score_protection_staging_install`).
Deshalb entfällt der [zusätzliche Geldauftrag](../../../packages/ai/src/corp/economy/economy-signals.ts#L2029).
Im Vergleich kommen beide Einbauten als einzelne Aktionen ohne gebundene
Agenda an. Die [Prüfung nach dem ICE](../../../packages/ai/src/plans/corp-agenda-after-ice.ts)
setzt einen Wertungsauftrag an die Verteidigung voraus. Die Suche
verwirft die Fortsetzung mit `no_continuation_rank`. Sie nutzte nur
15 von 36 möglichen Besuchen. Die umgekehrte Angebotsreihenfolge
änderte den Befund nicht.

**Vorgegebener erster Klick.** Nach dem Korridor vor Fort 1 wählte
Maestro bei fünf bis zehn Credits mit frischem Plangedächtnis selbst
die Agenda für Fort 1. Beim vorgegebenen Run aktivierte er den Korridor
und stoppte den Runner. Bei sieben, acht und neun Startcredits blieben
danach zwei, drei und vier Credits. Der Runner verzichtete auf
weitere Angriffe. Die Corp verwendete von sechs Klicks in den nächsten
beiden Zügen einen für Grundgeld. Die Mittel reichten damit für drei,
vier und fünf Marker. Bei neun Credits bestätigte die Engine die Wertung
im zweiten Folgezug. Diese Fortsetzung war vorgegeben. Ob der Weg
stärker ist als der Schutz von HQ, bleibt offen.

**Weitere Gegenproben auf demselben Stand.**

- Ohne bestehendes Außenfort bei `turnSerial = 12` erreichte der Neubau
  mit anschließendem Agendaeinbau bei fünf und zehn Credits das Zugende.
  Bei sieben entfiel er erneut. Nach vorgegebenem Neubau wählte Maestro
  die Agenda in allen drei Fällen und wehrte den Run ab.
- Bei drei Klicks und sieben Credits entfiel die Agenda nach dem Korridor
  in Fort 1 sowohl sofort als auch nach einem Geldklick. Nach vorgegebenem
  ICE-Einbau waren Agenda und anschließendes Geld oder Entwickeln sichtbar.
- Bei schon installierter Agenda mit zwei Markern und zwei Klicks erreichte
  die Entwicklung nach dem ICE bei sieben bis neun Credits den Vergleich.
  Maestro nahm nach dem ICE Grundgeld. In umgekehrter Reihenfolge entfiel
  der ICE-Einbau wegen gleichen Rangs (`same_rank`).
- Zwei zusätzliche ICE (451 und 491) vor HQ kosteten in beiden
  Reihenfolgen erst einen, dann zwei Credits. Bei zwei Startcredits
  fehlte das zweite legale Angebot, bei drei blieben null Credits.
- Ohne *Korrosion* und mit vier Markern, zwei Klicks und null Credits
  nahm Maestro Grundgeld, entwickelte und wertete kostenlos. Mit drei
  Markern, drei Klicks und einem Credit gelang die Folge mit zwei
  Entwicklungen. In diesen Proben bestätigten Engine, Replay und StateHash
  die ausgeführten Schritte. Eine weitere unausführbare Planung wurde
  dabei nicht beobachtet.

#### Gemeinsame Gegenprobe zum Korridor

**Befund auf `3312b9fc9c`, korrigiert auf `51efa2103a`.** Mit allen
zehn Modulen galt die [frühere Creditreihe](#agendaeinbau-nach-dem-korridor)
weiter. Der erste Verlust lag in der [Auswahl der Fortsetzungen](../../../packages/ai/src/plans/corp-position-search.ts).
Bei sieben bis neun Credits fehlte nach dem freien Einbau der Rang für
die Agenda. Nach dem vorgegebenen ICE-Einbau wählte Maestro im
nächsten Klick selbst die Agenda.
Bei fünf und sechs genügte es vor der Korrektur, nur die Zuordnung des
Geldauftrags zu Karte und Fort in der Suche auszublenden, um denselben
Fehler zu erzeugen. Das Geld auf dem Brett blieb gleich.

**Korrektur.** Nach einem freien Einbau fragt die Suche die Wertung
für jedes neue Angebot aus HQ am [tatsächlich verstärkten Fort](corp-plan-contracts.md#bindung-von-schutz-und-wertungsziel).
Die Verteidigung beurteilt den Schutz. Die Wertung prüft die konkrete
Kopie mit den jetzt verfügbaren Mitteln. Eine frühere Geldanforderung
darf die Reihenfolge beeinflussen. Sie entscheidet nicht darüber, ob
der Planer diese Frage stellen kann. Pflichten und feste Empfänger
bleiben gebunden. Oldboys Auswahlregeln, die Bewertungsgewichte und
das Suchbudget blieben unverändert.

**Freie Wahl und gemessene Enden.** Zwei Klicks, gleiche Sicht, gleiche
Vorgeschichte, Seed `meister-E`. Beim zweiten Klick bleibt das
Plangedächtnis des ersten erhalten. Die Spalten für HQ und die beiden
Fortwege zeigen jeweils den besten Wert nach dem ICE-Einbau. Er bezeichnet weder
Agendapunkte noch Gewinnwahrscheinlichkeiten.

| Credits | HQ | Fort 1 | Neubau | Besuche von 36 | Freie Folge nach Korrektur |
| --- | ---: | ---: | ---: | ---: | --- |
| 4 | 31 | −6 | 31 | 15 | HQ, Grundgeld |
| 5 | 34 | 33 | 34 | 16 | HQ, Grundgeld |
| 6 | 34 | 33 | 34 | 17 | HQ, Grundgeld |
| 7 | 33 | 33 | 33 | 17 | HQ, Grundgeld |
| 8 | 33 | 33 | 48 | 17 | Neubau, *Priorisierte Anforderung* |
| 9 | 36 | 48 | 48 | 17 | HQ, Grundgeld |
| 10 | 33 | 45 | 45 | 20 | Neubau, *Priorisierte Anforderung* |

- **Vier bis sechs.** Mit vier Credits bleiben nach dem Einbau vor
  Fort 1 drei. Der letzte Agendaeinbau wird zurückgestellt. Grundgeld
  bleibt möglich. Ab fünf Credits erreicht die geschützte Agenda dort
  den Vergleich. Die Kosten für Einbau und Aktivierung betragen zusammen
  fünf, beim Neubau vier.
- **Sieben bis neun.** Vorher lagen für Fort 1 jeweils −6 und 15 Besuche
  im gesamten Vergleich vor. Jetzt erreichen beide Fortwege neben HQ
  ein bewertetes Ende. Bei acht ändert sich die erste Wahl. Maestro
  baut Fort 2 und installiert dort die Agenda. Beim vorgegebenen
  Angriff aktiviert er den Korridor für vier. Der Runner kommt nicht
  durch. Mit vier Credits und ohne weitere Angriffe folgen ein Geldklick,
  fünf Entwicklungen und die kostenlose Wertung im zweiten Folgezug.
  Die Engine bestätigt dieselbe Rechnung bei neun nach dem vorgegebenen
  ersten Einbau vor Fort 1 und frischer Neuplanung.
- **Offene Auswahlfrage bei neun.** Die [Rangfolge](../../../packages/ai/src/simulation/corp-plan-ranking.ts)
  nennt die beiden Fortwege als gemeinsame Spitzenreiter. Keine
  Gleichstandsregel löst die Wahl auf. Die [Auswahl](../../../packages/ai/src/plans/corp-strategy-choice.ts)
  behält dann die HQ-Empfehlung mit 36. Bei zehn trennt der günstigere
  Einbaupreis die beiden gebundenen Wertungswege. Vor einer Änderung
  prüfen, wann sich der Vorteil gegenüber der Referenz auf beide Wege
  erstreckt und welche Risiken einen Wechsel ausschließen. Welche Wahl
  stärker ist, bleibt offen.

**Gegenproben.** Bei sieben Credits reicht ein Klick nur für das ICE.
Mit drei Klicks vergleicht Maestro nach dem ICE den Agendaeinbau vor
und nach Grundgeld sowie die Folge aus Agendaeinbau und Entwicklung. Bei zwei Kopien erreicht jede das neue Fort
getrennt. Ein gebundener Auftrag lehnt die falsche Kopie ab. Bei einer
bereits installierten Agenda bleibt die Entwicklung möglich.
Eine erste Fassung verdrängte in der [Fünf-Schritt-Probe](../../../packages/ai/src/simulation/meister-mixed-hq.native.test.ts)
die bisher geprüfte Kopie aus dem Budget von 120. Jetzt bleibt bei
gleichem Rang die Reihenfolge vorhandener Angebote erhalten. Die Suche
weist zusätzliche, ungeprüfte Wege als offen aus.

Die [18 neuen Gegenproben](../../../packages/ai/src/simulation/meister-agenda-after-ice.native.test.ts)
prüfen auch Angebotsreihenfolge, sichtbaren Brecher, verdeckte Karten,
Kosten der zweiten ICE-Schicht, aktuelle Planbindung, Replay und StateHash.
Eine getrennte Diagnose im Speicher entfernte nur den Bezug auf das
Finanzierungsziel in der Fortsetzungssuche. Bei vier bis zehn Credits
blieben die drei Werte, beide Befehle und die Zustandsprüfsummen gleich.
Bei sieben bis neun bestätigten auch `uniform` und `guided` die Folge.
Mit und ohne zusätzliche Beobachtung stimmten Wahl und Zufallsverbrauch
überein. Insgesamt bestanden 108 gezielte Tests, die Typprüfung für
sechs betroffene Dateien mit ihren Abhängigkeiten und `check:ai`.

### Erst Geld oder erst ICE?

Bei freien Aktionen bewertet H die Stellung zum nächsten Handlungsspielraum
des Runners. Ein heute noch offener Zugang darf die Suchreihenfolge lenken.
Er ist kein bleibender Abzug, wenn der Schutz rechtzeitig steht. Ein
verdeckter Nachzug bleibt eine Informationsgrenze. Ohne vollständig
gemessene Folge gibt es dafür nur eine gesonderte Schätzung.

In der [Eröffnungsprobe](../../../packages/ai/src/simulation/meister-opening-hand.native.test.ts)
hat die Corp fünf Credits, zwei Mauern und zwei Geldoperationen. Der
Runner hat keinen Brecher. Früher verdrängte ein Einbau vor HQ die
gleichrangige Mauer vor F&E nach einer Einnahme. Die tatsächlich erreichten
Enden ließen F&E offen. Das kostete 238 Punkte für eine mögliche Niederlage
und 24,87 für die Exposition. Die zwei Liquiditätspunkte ergaben −260,87.
Der Abzug stammte aus der Endstellung. Der Fehler lag in der Auswahl
der Fortsetzungen.

| Von der Suche erreichte Reihenfolge | Credits nach den Klicks | Wert |
| --- | --- | ---: |
| Rauschwall vor F&E → Effizienzexperten → Forderungseinzug | 5 → 8 → 12 | +2 |
| Forderungseinzug → Effizienzexperten → Rauschwall vor F&E | 9 → 12 → 12 | +2 |
| Effizienzexperten → Rauschwall vor F&E → Forderungseinzug | 8 → 8 → 12 | +2 |

Alle drei Wege lassen nach der Reserve für den Rauschwall neun Credits
frei. H prüft die legalen Angebote und die zuständigen Module an jedem
Schritt neu. Die Gegenprobe am gespeicherten Spielstand bestätigt alle
drei Folgen mit unverändertem Zufallszähler. Gleiche bewertete Merkmale
verlangen keinen identischen Zustandshash. Die Engine kann etwa die
Reihenfolge der ausgespielten Karten unterscheiden. Deshalb werden
Fortsetzungen und Ausführungsberechtigungen nicht zwischen Ästen kopiert.

**Was ein weiterer Credit bringt.** Ab zwei freien Credits sättigt der
lineare Geldwert weiterhin bei +2. H unterscheidet gleich bewertete
Zugenden zusätzlich nach den Credits, die nach gemeinsamer Abwehr frei
bleiben. Beim Rauschwall erreichen sowohl sieben als auch zwölf Credits
den Wert +2. Nach dem Rez bleiben vier beziehungsweise neun übrig. Bei
gleichem Risiko und gleicher Wertungsaussicht bevorzugt H die neun.
Ein größerer Vorrat allein schlägt keinen höheren Punktwert.

**Zusätzliche Schicht vor F&E.** Im zweiten Corp-Zug liegen der Rauschwall
und ein sichtbarer Mauerbrecher vor. Bei sieben Runner-Credits senkt der
Kristallwall die maximal erreichbaren Punkte von elf auf vier. Der
Datenwall 2.0 als dritte Schicht lässt das Maximum und die erwartete
Exposition von rund 0,49 Punkten unverändert.

| Ab elf Corp-Credits und zwei Klicks | Am Zugende | Rez-Reserve | Frei | Wert gegenüber dem Ausgangspunkt |
| --- | ---: | ---: | ---: | ---: |
| Datenwall 2.0 vor F&E und ein Credit | 10 | 9 | 1 | −7 |
| Zwei Credits | 13 | 7 | 6 | −6 |

Früher blieb die schlechtere Empfehlung bestehen, weil acht bessere
Einstiege gleichauf lagen. Im [freien Vergleich](corp-plan-contracts.md#freie-wahl-bei-gleichen-zugwerten)
wählt H den Geldweg. Der Kontrollzug mit fortgeführtem Plangedächtnis
bestätigt Kristallwall und zwei Geldklicks bis zum Zugende samt Replay.
Dieselbe Wahl zwischen Geld und dritter Schicht trifft H auch bei
vertauschten Angeboten oder 15 Corp-Credits. Im letzten Fall liegen sogar beide
Wege bei −6. Hat der Runner dagegen nur zwei Credits, verhindert die
dritte Schicht den Zugriff und H installiert sie. Das ist eine Aussage
über die geprüfte Abwehr im nächsten Runner-Zug. Künftige Kosten für
weitere Runs und der Wert eines unbekannten Nachzugs bleiben unsicher.

### Was ein erfolgreicher Run den Runner kostet

**Kontrollstellung.** Ausgehend von `secondTurn` in der
[Eröffnungsprobe](../../../packages/ai/src/simulation/meister-opening-hand.native.test.ts)
liegt Korrosion aus. Die Corp ergänzt vor F&E gegebenenfalls Kristallwall
und Datenwall 2.0, verwendet übrige Klicks für Credits und beendet den Zug.
Der Runner startet mit sieben Credits direkt einen Run und bricht jede
Mauer. Die Tabelle gilt am Beginn des Zugriffs, vor etwaigen Kartenfolgen.
In den lokalen Engine-Gegenproben mit Replay aktivierte H in allen drei
Aufbauten jedes ICE. Eine vorgegebene vollständige Aktivierung ergab
dieselben Beträge.

| Vor F&E von innen nach außen | Corp vor → nach Rez | Runner vor → nach Durchbruch | Übrige Runner-Klicks |
| --- | ---: | ---: | ---: |
| Rauschwall | 15 → 12 | 7 → 5 | 3 |
| Dazu Kristallwall | 13 → 6 | 7 → 2 | 3 |
| Dazu Datenwall 2.0 | 10 → 1 | 7 → 1 | 3 |

Der letzte Einbau kostet die Corp gegenüber Geldnehmen zwei Credits
für den Einbau, einen entgangenen Geldklick und zwei Credits bei
Aktivierung. Das sind fünf Credits für eine Mehrbelastung von einem
Credit beim ersten Run. Ist die Karte bereits eingebaut, stehen nur
noch die zwei Rez-Credits zur Entscheidung. Bei einem vorgegebenen
Verzicht auf diesen Rez bleiben der Corp drei und dem Runner zwei
Credits. Das äußere ICE bleibt für den nächsten Run verfügbar.

Mit fünf Startcredits scheitert der sofortige Run an drei aktivierten
Mauern. Ein vorheriger Geldklick ermöglicht den Zugriff und lässt zwei
Klicks übrig. Für zwei Mauern reichen die fünf Credits sofort, drei
Klicks bleiben frei. Mit zwei Startcredits und drei Geldklicks erreicht
der Runner bei zwei Mauern den Zugriff ohne Restmittel, bei drei scheitert er.

**Wann der Rez fällig wird.** Mit drei eingebauten Mauern und zwei
Geldklicks vor zwei Runs gibt die Teststellung über `lethalRdPair` zwei
Agenden in F&E vor. Nur der Prüfaufbau kennt die Reihenfolge. Der Runner
stiehlt nach dem ersten Durchbruch die erste Agenda und versucht sofort
einen zweiten Run. Bei vorgegebenem Verzicht auf den äußeren Rez im ersten
Run aktiviert H den Datenwall beim zweiten. Die inneren Mauern sind
bereits aktiv. Mit sieben oder acht Startcredits scheitert der zweite
Versuch. Bei neun erreicht der Runner die zweite Agenda und gewinnt.
Aktiviert H den Datenwall schon beim ersten Run, reichen die elf Credits
nach Vorbereitung für sechs plus sechs nicht aus. Bei zehn Startcredits
und zwei Geldklicks gelingen dem Runner wieder beide Zugriffe.
Wer bei sieben Startcredits im ersten Run zwei Rez-Credits spart,
behält sie nur, solange der spätere Rez ausbleibt. Bei vier Restcredits
vor dem zweiten Run hätten bereits die inneren Mauern gereicht. Hier
aktivierte H trotzdem den Datenwall. Das ist ein weiterer Prüffall für die
Rez-Entscheidung, auch weil der fortdauernde Schutz später nützlich sein kann.

**Messung für V-07.** Der [private Zugvergleich](../../../packages/ai/src/simulation/corp-run-economy-review.ts)
übernimmt aus der [Zugriffsrechnung](../../../packages/ai/src/corp/defense/agenda-access-budget.ts)
je einen vollständigen Angriffspfad für maximale und erwartete Punkte.
Er trennt Vorbereitung, ausgegebene und verbleibende Credits, Klicks,
Sondermittel und verbrauchte Quellen. Ein Verbot weiterer Runs lässt
andere Aktionen offen. Ein belegter Weg kann teurer sein als ein anderer.
Bei einer unsicheren Zahlung bleibt der Vergleich offen.

Gibt es genau ein gemessenes Zugende mit bloßen Geldklicks, dient es als
Vergleich für den direkten Angriff auf F&E. Die Corp sieht den Unterschied
bei Kasse, Reserve und freien Mitteln. Bei zwei, acht und neun Startcredits
wählt H im Kontrollfall die dritte Schicht, bei fünf, sieben und zehn Geld.
Bei acht kann H mit der Aktivierung bis zum zweiten Run warten, bei neun
entscheidet der Zeitpunkt. Die [Gegenrechnung](../../../packages/ai/src/corp/defense/run-payment-review.ts)
setzt für beide Runs unveränderte Brecherpreise und dieselbe innere Abwehr
voraus. Die Engine-Gegenproben prüfen diese Annahme separat.

Die Messung verändert keine Gewichte. Ein verhinderter Zugriff steckt
bereits im Punktrisiko. Bei gleichem Risiko bleibt zu prüfen, welcher
weitere Aufbau oder Angriff dem Runner tatsächlich entfällt. Ohne Angriff
entstehen keine Brecherkosten. Ein Abbruch hat eigene Folgen. Die Wahl des
Angriffsziels gehört zu [Enemy](projekt-enemy.md). Ein möglicher Sieg bleibt
auch bei hohen Kosten als Gefahr sichtbar.

### Früh ziehen und nach dem Aufdecken weiterplanen

H vergleicht bei freier Eröffnung mit einem ICE den sicheren Weg aus
F&E-Schutz, sofortiger Einnahme und Geldklick mit einem Nachzug vor oder
nach den beiden Kartenaktionen. Dafür müssen beide Zentralen und die
Einnahme konkret geprüft sein. Die Schätzung gilt nur für die einfachen
Zugriffe und Gefahren im [Reihenfolgevergleich](../../../packages/ai/src/simulation/corp-draw-order.ts).
Die unbekannte oberste Karte liefert keinen Eingabewert.

In der Kontrollstellung können neun von 46 Karten zusammen mit dem Datenwall
beide Zentralen für fünf Credits schützen. Fünf weitere Agenden erhöhen den
Schutzbedarf von HQ. Bei den übrigen 32 Karten bleibt die Einnahme verfügbar.
Im freien Vergleich gewinnt der Datenwall vor F&E mit zwei Geldklicks
(−50). Die Operation bleibt im HQ. Der gesonderte Vergleich mit der
sofortigen Einnahme (−63) bewertet frühes Ziehen mit rund −61,97 und
Ziehen nach festgelegtem ICE-Ziel mit bestenfalls −79,71. Die
[native Prüfung](../../../packages/ai/src/simulation/meister-draw-order.native.test.ts)
unterscheidet beide Vergleiche und umfasst vier verschiedene Nachzüge,
umgekehrte Angebotsreihenfolge und eine knappe Kasse.

Nach dem Nachzug entscheidet H anhand der neuen Hand. Nur bei Maestro H
darf sich die Risikoprojektion des Bretts aktualisieren,
ohne allein dadurch die Folgeaktion zu verwerfen. Oldboy öffnet in der
Kontrolle mit zufälliger ICE-Wahl die Entscheidung wie bisher erneut.
Bei gleicher Spitzenbewertung und gleichen Zugriffsgrenzen kann der erneut
ausführbare Plan einen offenen Gleichstand entscheiden. Geänderte Kosten,
Pflichten und abweichende Ziele werden weiterhin geprüft. Der Fall mit dem
teuren ICE behält die Effizienzexperten, der bezahlbare zweite Schutz
ermöglicht den Wechsel. Die Tests belegen keine allgemeine Überlegenheit
frühen Ziehens.

### Ziehen und Platz für die nächste Hand

Die [native Kontrolle](../../../packages/ai/src/simulation/meister-opening-hand.native.test.ts)
beginnt mit sechs Karten, fünf Credits und drei Klicks. Eine Agenda fehlt.
Nach dem Feuerwall vor F&E erreichte früher nur der Weg mit einem weiteren
Einbau und einem Credit die Bewertung. Beim zweiten Klick entschied sich H
dann für Geld. Mit bevorzugter Prüfung der Geldfolge erreicht die Suche
bereits im bisherigen Budget auch den Weg mit zwei Credits. Bei 16 Anfängen
und 77 von 80 Projektionen erreicht sie zusätzlich die umgekehrte Reihenfolge
von Credit und zweitem Einbau. Sie erfasst weiterhin nur einen Teil des Baums.

| Weg ab dem ersten Klick | Wert | Maßgeblicher Unterschied |
| --- | ---: | --- |
| Feuerwall vor F&E, Kortexscanner vor HQ und ein Credit | 2,32 | Beide Reihenfolgen nach dem Feuerwall lassen vier Handkarten und sechs Credits übrig. |
| Feuerwall vor F&E und zweimal Geld | 2,00 | Sieben Credits, eine Karte mehr in HQ. |
| Eine Karte ziehen, dann zwei Einbauten | −4,97 | Fünf Handkarten am Ende. Beim Ziehen kann eine von sieben Agenden aus 46 Karten ins offene HQ gelangen. |
| Jahresgespräche, dann zwei Einbauten | −25,97 | Sechs Handkarten am Ende und höheres Agendarisiko. |

H spielt zuerst den Feuerwall, danach den Kortexscanner und zuletzt den
Credit. Auch nach einem vorgezogenen Credit folgt noch der Scanner. Die
fünf Credits für den Feuerwall bleiben verfügbar. Dem Scanner fehlt allein
ein Credit, nach dem Rez des Feuerwalls fehlen sechs. Er schützt HQ noch
nicht. Sein Beitrag von rund 1,32 Punkten ist eine **Annahme**. Wenn der
Runner keinen Rez erzwingt, kann eine von sechs Einnahmekarten unter
Pflichtkarte und drei Karten aus Jahresgespräche die Lücke schließen.
Bei gleichverteiltem Restbestand beträgt die Chance rund 44 Prozent.
H gewichtet damit einen Klick im Wert von drei Punkten. Der Vorsprung
vor zweimal Geld beträgt nur 0,32 Punkte. Die tatsächliche Nutzung,
insbesondere nach einem Angriff auf F&E, bleibt zu überprüfen.

Der erzwungene Kontrollverlauf ohne Angriff zeigt, was der Platz bewirkt.
Nach Pflichtkarte, Jahresgesprächen, Effizienzexperten und dem Einbau der
Datenmaurer hat die Corp fünf Karten statt sechs. Ohne gehaltene Ziehoperation
entfällt der Beitrag. Eine zweite Gegenprobe mit drei Einnahmekarten und
einer Agenda im Restbestand ergibt bei aktiv geschütztem HQ Ziehen vor
Geld und bei offenem HQ Geld vor Ziehen. Die Schätzung bewertet nutzbare
Einnahmen und Risiken. Sie beziffert noch nicht, wie viel ein beliebiges
neu gezogenes ICE an jedem Ziel wert wäre.

### Wenn das Geld für beide Zentralen fehlt

Eine unbezahlbare Gesamtrechnung machte früher sogar den Geldklick
unvergleichbar. H prüft jetzt, welche ICE die Corp zusammen bezahlen
kann und wie viel Geld und Zeit dann für eine Wertung bleiben. Die
[Regeln für den Vergleich](corp-plan-contracts.md#bezahlbare-schutzvarianten)
gelten auch für die Bewertung des Wartens am Zugende. Die allgemeinen
Gewichte und das Projektionsbudget bleiben gleich.

Die [native Kontrolle](../../../packages/ai/src/simulation/meister-joint-defense.native.test.ts)
bildet drei aufeinanderfolgende Stellungen mit unabhängiger Historie nach.
Der Runner hat eine F&E-Schnittstelle und keinen sichtbaren Brecher.
In HQ liegt die Priorisierte Anforderung. Der Kortexscanner vor HQ kostet
sieben, der Feuerwall vor F&E fünf Credits. Bei sechs Credits ist nur der
Feuerwall bezahlbar, ab sieben jede Schicht einzeln, ab zwölf beide zusammen.
Nur HQ abzudecken lässt einen möglichen Sieg über F&E zu.

| Historische Stellung | Wahl im Kontrollspiel | Neue Wahl | Gemessene Spitze | Eine Karte ziehen | Jahresgespräche |
| --- | --- | --- | ---: | ---: | ---: |
| 8, drei Klicks | Karte ziehen | Credit | −8 | −22,97 | −59,01 |
| 9, zwei Klicks | Effizienzexperten | Effizienzexperten | −29,2 | −49,51 | −88,54 |
| 10, ein Klick | Tesserakt-Fortbau in F&E | Credit | −3 | −23,31 | −62,34 |

Die Preise sind nur **innerhalb einer Zeile** vergleichbar. Die letzten
beiden Spalten sind Schätzungen. Bei 9 bleibt die Empfehlung im Gleichstand
erhalten. Bei 10 steigt die Zugriffsexposition durch den Einbau von 2,4 auf
3 Punkte. Die zweite und dritte Stellung setzen die damaligen Aktionen voraus.
Die erste neue Wahl hätte die Effizienzexperten noch nicht auf die Hand gebracht.

**Freie Fortsetzung ab 8.** H nimmt dreimal Geld und endet mit neun Credits.
Für den ersten Basisnachzug ergeben zwei von 45 Karten zusammen mit der
gehaltenen Agenda mindestens sieben Punkte. Das kostet in der Schätzung
rund 10,58 Punkte. Die zusätzliche Exposition kostet weitere 4,39 Punkte.
Der Runner müsste die betreffenden Agenden tatsächlich erreichen und stehlen.
Die 2/45 sind keine Siegwahrscheinlichkeit. Selbst ohne den gesamten
Abzug von 10,58 bliebe der Nachzug hinter dem Geldweg.

**Wann eröffnet Ziehen eine Wertung?** In 16 von 45 Fällen zieht H ein
ICE. Bei den Jahresgesprächen enthalten rund 74 Prozent der Dreierpakete
mindestens ein ICE. Für den geprüften Weg müssen nach dem Ziehen noch
zwei Klicks für das ICE und die Priorisierte Anforderung frei sein.
Der Feuerwall vor F&E kostet fünf Credits. Für fünf Entwicklungen in sechs
späteren Klicks braucht H nach beiden Aktivierungen noch vier Credits.
Der sechste Klick kann den fehlenden Credit beschaffen.

| Geld vor dem Ziehen | Passende Exemplare im Restbestand | Chance beim Basisnachzug |
| --- | ---: | ---: |
| 6 oder 9 | 0 | 0 % |
| 10 | 2 | 4,44 % |
| 11 | 4 | 8,89 % |

Mit zehn Credits liegt die Trefferchance bei den Jahresgesprächen bei
13,03 Prozent. Nur der Teil ohne zusätzliche Agenda und ohne konkurrierende
Soforteinnahme erhält hier den offensiven Zuschlag. Der Hinweis auf ein
mögliches Fort sagt weder einen Zugriff noch eine Wertung voraus.
Der [Handvergleich](../../../packages/ai/src/simulation/corp-hand-outlook.ts)
berücksichtigt den Pflichtnachzug und vermeidet eine doppelte Gutschrift
für Handplatz oder Wertungstempo.

Nach vorgegebenem Nachzug eines Datenwalls mit zehn Credits wählt H in
der [Kontrollstellung](../../../packages/ai/src/simulation/meister-joint-defense.native.test.ts)
das neue Fort und danach die Agenda. Vorher scheiterte die Bewertung am
unbezahlbaren Schutz beider Zentralen für zwölf Credits. Defense prüft
nun für die sichere Auslagerung die tatsächlich bezahlbaren Möglichkeiten
beim Warten. Nach dem Einbau beträgt die gemeinsame Reserve sechs Credits.
Die Wertung im zweiten Folgezug bleibt bedingt. Der Runner kann zwischen
den Zügen neue Mittel beschaffen.

Eine Gegenprobe mit vier Handkarten lässt einen Platz für den Nachzug.
Bei zehn Credits führt Geldnehmen mit 29 gegenüber 28,76 Punkten. Bei
elf Credits führt der einfache Nachzug mit 30,02 gegenüber 30 Punkten.
Ohne den möglichen Wertungsweg reicht es auch dort nicht. H vergleicht
den einfachen Nachzug dabei auch direkt mit den Jahresgesprächen.
Der knappe Abstand belegt eine Entscheidung an der Bewertungsgrenze.
Wie gut die Gewichte das tatsächliche Spiel abbilden, bleibt offen.

Beim Abgleich der Vorschau mit dem letzten Klick gilt derselbe
Ausgangspunkt. Die Vorschau nennt den Gesamtwert. Weist der letzte
Klick nur die Veränderung aus, ergibt erst die Summe aus Ausgangswert
(`originValue`) und Veränderung den vergleichbaren Wert.

### Ergebnis der gemeinsamen Abnahme

**Alle zehn Planmodule sind gemeinsam technisch abgenommen.** Maßgeblich
ist `e5c4aac590` auf Basis des lokalen `main` von `75db9fa89b`. Zwischen
dem Prüfstart auf `fc8c8b09de` und dieser Basis änderten sich nur die
Webchronik und ihre Dokumentation. Die Abnahme gilt für die geprüften
Übergaben mit Maestros normaler Bewertung A. Für Spielstärke und
Antwortzeiten steht die Prüfung weiterhin aus. Der nächste Schritt
im [Umsetzungsplan](#umsetzungsplan-für-maestro) ist die gemeinsame
Sprache und Qualität der KI-Hints.

#### Was vor dem Vergleich noch fehlte

Nach den [vier Korrekturen](#nachprüfung-der-vier-übergaben) waren bei
Manhunt 88 bis 138 noch 101 direkte Agendaeinbauten ohne Projektbewertung.
Zwei getrennte Proben im Speicher erklärten die Ausfälle.

- **Neubau neben einem vorbereiteten Fort.** Bei 108 kannte die
  [Wertung](../../../packages/ai/src/corp/score/score-discovery.ts)
  alle drei Neubauten. Ihre Standortpräferenz entfernte mit dem
  Projekt auch die Auskunft für den freien Einbau. Behält man nur
  diese Auskunft, erhalten alle drei einen Preis. Die Wahl bleibt
  *Netwatch-Einsatzzentrale* in Fort 1. Diese Trennung gilt jetzt
  auch für einen Einbau nach einem anderen Schritt. Die Empfehlung
  erzeugt keinen weiteren Auftrag und keinen zusätzlichen Punktwert.
- **Noch offener Abwurf.** Bei 89, 101, 120 und 121 würden nach dem
  Einbau zunächst sechs Karten in HQ bleiben. Die normale Vorschau
  darf den Abwurf nicht bestimmen. Deshalb fehlte bei allen 65
  Einbauten dieser vier Stellungen die Beurteilung des Runner-Zugriffs.
  In der isolierten Probe ohne Neubaukorrektur änderte bereits die
  Freigabe zur weiteren Prüfung bei 89 und 121 die Wahl. Jetzt
  prüft die [private Vorschau](turn-campaign-planner.md#fachgrößen-im-freien-vergleich-von-maestro)
  den erreichten Restzug. Bei 89 folgen Geld und ein Abwurf, bei
  121 nur der Abwurf. Bei 120 spielt Maestro im zweiten Schritt
  *Banpei* vor das neue Fort 5. Damit entfällt der Abwurf. In allen
  drei Folgen bleiben fünf Karten in HQ. Erst die vollständige Folge belegt,
  auf welche Karten der Runner danach zugreifen kann.

Die [Regel für den freien Vergleich](corp-plan-contracts.md#blockierter-standort-und-verdeckte-runner-ressourcen)
erhält die Trennung von Oldboys Empfehlung und den Auskünften für
Maestro. Die Gewichte, die Suchgrenzen und die Spielregeln bleiben gleich.

#### Die fünf Fallgruppen aus Manhunt

Die [25 historischen Klicks](#vergleichsstand-nach-sieben-modulen)
sind unabhängige Einstiege. Jeder Einbau zählt je Kopie, Ort und
Entscheidung einmal. Angaben zur Vorgeschichte gelten jeweils für
diesen Einstieg. Die tatsächlich fortgespielten Klickpaare sind
davon getrennt.

| Direkte Agendaeinbauten bei 88 bis 138 | Nach zehn Einzelabnahmen | Ausgangsstand dieser Prüfung | Abgenommen |
| --- | ---: | ---: | ---: |
| Eigener Preis | 0 | 144 | 242 |
| Vorrang einer anderen Aufgabe | 185 | 185 | 185 |
| Keine Projektbewertung für diesen Weg | 245 | 101 | 3 |
| Insgesamt | 430 | 430 | 430 |

**Die drei Ausnahmen sind zugeordnet.** Bei 90, 109 und 121 betrifft
der Ausschluss vom Neubau jeweils genau die für Fort 1
[gebundene Agenda](../../../packages/ai/src/corp/score/corp-score-defense-continuity.ts).
Ohne Vorgeschichte haben alle zehn, 15 bzw. 20 Einbauten einen Preis.
Bei 121 wechselt die Wahl dann zum Neubau. Bei 133 isolieren vier
Kombinationen den Einfluss der Vorgeschichte. Nur mit wiederhergestelltem
Planstand greift der Vorrang der HQ-Verteidigung für alle 20 Einbauten.
Die zuletzt beobachtete Aktion allein bewirkt das nicht. Die Wahl
bleibt in allen vier Fällen der Nachzug.

| Fallgruppe | Ergebnis |
| --- | --- |
| Austausch bei 33 | Die *Stadtüberwachung* ersetzt die *BBS-Flüsterkampagne*. Der künftige Verlust der Quelle bleibt ohne Preis. Die [Entnahme vor dem Austausch](#bbs-flüsterkampagne-nach-den-drei-korrekturen) und der Wegfall der Quelle danach bleiben getrennt. |
| Aufbau bei 42, 58, 63 und 68 | Bei 42 geht der *Hüter* vor ein neues Fort. Bei den drei späteren Einstiegen wählt Maestro Grundgeld. Nach 63 und 68 folgt im erreichten Zustand jeweils ein weiterer Geldklick. |
| Auszahlung bei 19, 108 und 117 | Bei 19 umfasst die Vorschau Einbau, Rez und beide Entnahmen. Bei 108 gewinnt der Einbau in Fort 1 mit −826 gegen −830 für Grundgeld. Im historischen Abwurffenster 117 geht die zweite Kampagne. |
| Agenda-Stau | Gegenüber dem Ausgangsstand wechseln genau fünf erste Aktionen. Bei 89 und 101 geht die *Netwatch-Einsatzzentrale* in Fort 1. Bei 120 und 121 geht *Biowaffenentwicklung* in einen Neubau bzw. in Fort 1. Zuvor wählte Maestro in allen vier Fällen Geld. Bei 138 ersetzt der Neubau mit *Biowaffenentwicklung* die *Netwatch-Einsatzzentrale* in Fort 1. Elf von 25 Wahlen stimmen mit der gespielten Partie überein. |
| Einsatz des ICE | Bei 132 und 138 beginnt Maestro mit *Biowaffenentwicklung* in Fort 1 bzw. einem neuen Fort. Danach entwickelt er jeweils diese Kopie. In den gesonderten Fenstern 78, 86 und 142 verzichtet er auf den Rez. |

**Zwei Abweichungen zwischen Vorschau und freier Fortsetzung.**
Bei 108 und 120 enthält das zunächst gewertete Zugende einen
Geldklick. Bei 108 wird in der erreichten Stellung *Konzernkrieg*
in Fort 3 als Verwahrung zugelassen und ausgeführt. Bei 120 folgt
der genannte ICE-Einbau. Die Geldklicks bleiben legal. Für die spätere
Suchprüfung festhalten, welchen Einfluss die erneute Wahl auf den
Preis des ersten Schritts hat. Eine stärkere Zugfolge ist damit
noch nicht belegt.

#### Weitere Nachweise und Grenzen

- **Module.** Bei 13 gezielten Fällen in acht Testdateien mit
  ausgewiesenem Botprofil ließen sich für Maestro Angebote aller zehn
  Fachmodule und eigene ausführbare Schritte von acht beobachten.
  Das Wertungsfort meldet Bedarf an die Verteidigung, die
  Bestrafungsplanung übergibt an die Ausführung. Der direkte Ausführer
  zählt separat. In der sich überschneidenden fachlichen Auswahl
  bestanden 64 Fälle einschließlich der Nachprüfung. Die gezielte
  Typprüfung der neun geänderten Dateien und die Prüfungen auf
  KI-Struktur, Erreichbarkeit und kartenspezifische Sonderwege bestanden.
- **Gegenfälle.** Die [Fortprüfung](../../../packages/ai/src/simulation/meister-scoring-remote.native.test.ts)
  mit acht Credits ergibt zwei gleich bewertete offene Einbauten. Ohne
  eindeutige bessere Wahl behält Maestro den Nachzug bei. Mit neun
  Credits wählt er den geschützten Austausch und hat fünf für die
  Entwicklung. Die [Prüfung des letzten Klicks](../../../packages/ai/src/simulation/meister-last-click.native.test.ts)
  unterscheidet den ungeschützten Neubau von derselben Agenda im
  geschützten Fort bis zur Wertung. Bei [004/22](#was-die-corp-in-00422-wissen-konnte)
  bleiben nach den beiden Verzichten fünf Credits für die Bestrafung.
  Der kontrollierte Weg über 19 Aktionen gewinnt für die Corp. Ein
  früher Rez vor F&E verhindert den Zugriff. Bei einem Siegziel von
  drei Punkten gewinnt der Runner bereits beim Diebstahl.
- **TRQ 12, 24 und 25.** Bei 18, sechs und zehn Hauptentscheidungen
  bleiben die gewählte Aktion und der Folgehash beider Profile
  gegenüber dem Ausgangsstand dieser Prüfung gleich. Oldboy beginnt
  jeweils mit eigener leerer Planhistorie. Die sechs früheren
  Vergleichsstellungen von TRQ 12 bestätigen auch seine bisherige
  Wahl. Bei zwölf gesondert geprüften Einstiegen bleiben Maestros
  Wahl, Zufallszähler und Hash ohne zusätzliche Diagnose und bei
  umgekehrten Angeboten gleich. Die [vier Folgen mit Personalabbau](#1-wertung-und-verfügbare-abwehr)
  und die [fünf mit Projektberater](#3-behalten-beschleunigung-und-spätester-beginn)
  erreichen jeweils die Wertung. Bei 124 in TRQ 12 beginnt
  *Weltherrschaft* weiter rechtzeitig. Die Abwürfe und Rez-Fenster
  einschließlich des HQ-Finales wurden separat geprüft.
- **Golden Loop.** Bei 5 bleibt die Agenda in HQ und bei 72 kostet
  der Rez 17 Credits. Bei 74 erhalten Einbau in Fort 1, Neubau und
  Geldklick jeweils −40. Maestro wählt nun den Neubau, nimmt Geld,
  entwickelt und wertet. Der neue Folgehash ist `fnv1a:7b5e344d`.
  Bei 80 erfordert Fort 1 nach dem früheren Zugriff zunächst eine
  neue Schutzprüfung. Maestro nimmt zuerst Geld, baut dort ein,
  entwickelt und wertet (`fnv1a:b060e587`). Die umgekehrte Reihenfolge
  der Angebote bestätigt beide Abläufe.

Die Nachstellungen verwenden die damalige Corp-Sicht mit geprüften
Aktions-IDs und Kosten, vorherigem Planstand und beobachteter Aktion.
Die gespeicherten Auswahlfenster werden aus dem jeweiligen echten
Zustand geprüft. Replay und StateHash gelten innerhalb der erreichten
Folgen. Unter paralleler Prüflast dauerten einzelne Entscheidungen
auffällig lange, etwa 44 Sekunden bei TRQ 12/128, 42 Sekunden bei TRQ 25/117
und 77 Sekunden bei Manhunt 138. Die [Einzelmessung](#rechenzeit-der-planprüfung)
prüft diese Stellungen ohne Zusatzdiagnose und mit einem Abgleich von Wahl und
Zufallsverbrauch. Die [Zeitgrenzen](#vorbereitung-der-schlussprüfung-in-etappe-6)
bleiben bestehen. Keine Serie wurde gestartet.

Die privaten Messwerte und Prüfwege liegen im Hauptcheckout unter
`docs/Berichte/Projekt-Meister/Gemeinsame-Abnahme-75db9fa89b/`
in `Pruefwerte.json` und `Pruefwege.json`. Die frühere
[gemeinsame Prüfung](#gemeinsame-prüfung-auf-main) bleibt als
Vergleich für die unveränderten Gegenwege erhalten.

### Rechenzeit der Planprüfung

Am 02.01.2027 wurden neun gespeicherte Entscheidungen mit Maestros
normaler Bewertung A in drei Fassungen verglichen. Auf die gemeinsame
Abnahme bei `b81e9ec67a` folgten die Änderungen im Planer bei `a991bda7a2`
und in der Engine bei `29b69e77af`. Die übrigen Änderungen zwischen diesen
Messständen betreffen nur die Dokumentation.

**Was der Planer einspart.** Ein einzelner Run durch dieselbe Folge
aktiver ICE kann in mehreren Rechnungen vorkommen. Defense verwendet
das Ergebnis mit allen Zahlungswegen bei gleichen Eingaben innerhalb
des Strategievergleichs erneut. Die Freigabe und das gemeinsame Budget
für die ICE bleiben an jede Variante gebunden. Bei der Prüfung einer
Folgestellung fragt Maestro das Zugriffsrisiko von Entwicklung und
Zugende [bei Bedarf](controller-contract.md#corporation-ki) ab.
Die Auskunft zum Agendaeinbau bleibt sofort verfügbar. Die Zählung
ergab 4.740 solche Auskünfte für Folgestellungen.
Bei der Zuordnung nach Version und Aktionskennung war für jeden
Einbau eine entsprechende Nachfrage zu sehen. Score kann bei einer
erneuten Prüfung desselben Einbaus
den [Schutz und den Vergleich mit HQ](corp-plan-contracts.md#bezahlbare-schutzvarianten)
für dieselbe Finanzierung erneut nutzen. Die Planmodule entscheiden
weiterhin selbst, ob der Weg in ihrer jeweiligen Variante zulässig ist.

**Ergebnis.** Bei 221 bewerteten oder begründet zurückgestellten Aktionen
stimmten der vollständige Strategievergleich, die gewählte Aktion,
das zuständige Modul, Schritt, Route, Planbindung, Zufallszähler und
Folgehash je Stellung überein. Das Replay bestätigte alle neun Übergänge.
Die Suche hat dieselben Budgets und dieselbe Tiefe. In der getrennten
Zählung sanken die Risikoprognosen für Entwicklung von 262 auf 32 und
für Zugende von 614 auf 307. In der optimierten Fassung ließen sich
329.780 von 345.778 Anfragen zum einzelnen Run mit aktivem ICE aus
vorhandenen Ergebnissen beantworten. Von 10.809 Schutzprüfungen nach einem
Agendaeinbau konnten 4.298 ein vorhandenes Ergebnis nutzen. Bei den
7.859 Vergleichen des künftigen Zugriffs waren es 3.236.

**Sekunden je Entscheidung.** Eine Messung pro Stellung und Fassung mit
Node 24.22.3 und einem Vitest-Worker. Gleiche Reihenfolge in zwei Gruppen
mit zwei und sieben Stellungen. Jede Messung umfasst allein den Aufruf
von `chooseAiAction` mit der damaligen Corp-Sicht und dem vorherigen
Planstand. Import, Rekonstruktion aus der schreibgeschützten Spielablage,
Befehlsausführung, Replay und zusätzliche Planungsdiagnose liegen
außerhalb der Zeitmessung. Die letzte Spalte zählt die geprüften Aktionen.
Die Summen verwenden ungerundete Messwerte.

| Stellung | Abnahme | Nach Planprüfung | Nach Engine-Änderung | Aktionen |
| --- | ---: | ---: | ---: | ---: |
| TRQ 12/40 | 1,06 | 0,79 | 0,77 | 9 |
| Manhunt/138 | 76,05 | 51,49 | 44,34 | 36 |
| TRQ 12/128 | 42,77 | 29,16 | 26,29 | 28 |
| TRQ 25/117 | 35,68 | 22,83 | 22,77 | 29 |
| Manhunt/132 | 52,19 | 37,78 | 33,94 | 31 |
| TRQ 25/161 | 0,81 | 0,77 | 0,75 | 27 |
| TRQ 12/49 | 3,87 | 3,15 | 3,00 | 13 |
| Manhunt/108 | 12,67 | 10,50 | 10,61 | 23 |
| TRQ 12/129 | 18,46 | 12,99 | 13,10 | 25 |
| Gesamt | 243,55 | 169,46 | 155,57 | 221 |

Die Stichprobe enthält gezielt lange Entscheidungen. Die erste Änderung
sparte 30,4 % der Zeit, die zweite weitere 8,2 %. Gegenüber der Abnahme
sank die Gesamtdauer um 36,1 %. Im zweiten Vergleich dauerten Manhunt 108
und TRQ 12/129 jeweils rund 0,11 Sekunden länger. Einzelmessungen erlauben
keine sichere Aussage über so kleine Unterschiede. Eine
[Aussage über die Antwortzeiten am warmen Server](#entscheidungen-vor-dem-spielvergleich)
erfordert die dafür vorgesehene Lastmessung. Auch die Spielstärke
bleibt offen. Die Simulationsserie bleibt pausiert.

**Warum ein ICE in HQ Zeit kostet.** Im Profil von Manhunt 138 entfiel
rund ein Drittel der Stichproben auf die Prognose zum Agendaeinbau
einschließlich der Folgeaufrufe. Die Engine ermittelte nach dem
probeweisen Einbau einer Agenda auch die möglichen Positionen des ICE
in HQ, die Kosten der Aktivierung und den Schutz des jeweiligen Forts.
Das wiederholte sich für dieselbe Karte, wenn nur die Entwicklung dieser
Agenda oder das Zugende zur Prüfung stand. Die Einbauangebote für den
*Datenwall* entstanden in Manhunt 138 bei 1.363 Aufrufen, nach der
Änderung bei 348. Beim *Kristallwall* in TRQ 12/128 sank die Anzahl von
848 auf 264. Jeder Aufruf kann mehrere Einbauorte prüfen. In TRQ 25/117
liegt kein ICE in HQ. Dort blieb die Laufzeit nahezu gleich. Für einen
Fehler in der Regelumsetzung einer einzelnen Karte gibt es hier keinen
Beleg.

**Folgeaktionen und Spielersichten.** Die [Engine](../engine/README.md#aufwand-je-aktion)
spart den nächsten HQ-Einbau ausschließlich in internen Prüfungen aus,
die ihn nicht verwenden. Bei einem tatsächlich wählbaren nächsten Schritt
bleiben alle Einbauorte erhalten. Jede erreichte Stellung erhält weiter
ihre eigene Sicht. Die Projektion spart unnötige Textersetzungen bei der
Zuordnung sichtbarer Kartenkennungen. In der getrennten Zählung zu den
drei Stellungen blieb die Anzahl der erzeugten Sichten mit 4.012, 2.008
und 2.023 gleich.

Bei einer zusätzlichen Gegenprobe wurde für dieselben Zwischenstände
jeweils auch das volle Angebot erzeugt. Alle 5.075 Corp-Sichten
ohne Aktionsliste und die darin benötigten Angebote für Zugende,
Virusentfernung, Entwicklung und Wertung stimmten überein. In
7.003 weiteren Prüfungen der Entwicklung waren ebenfalls alle
Entwicklungs- und Wertungsangebote gleich. Über alle neun Stellungen sparte
die Engine in diesen beiden Prüfungen 62.286 einzelne Einbauangebote
ein. Ein Einbauort zählt dabei jedes Mal, wenn die Engine ihn erneut
für eine Karte prüft.
Der getrennte Vergleich mit Planungsdiagnose bestätigte die 221
Aktionsbewertungen einschließlich der zurückgestellten Alternativen.
Die Messung hält die Bewertung auf dem Stand von `d0f80676bc`.
Die spätere Änderung der Rangfolge auf `main` in `3ba2c55984` ist
in diesen Messungen noch nicht enthalten.

**Kosten der Kartensichten und ICE-Prognosen.** Am 02.01.2027 wurden
auf `87008effdc` nach dem Abgleich mit `main` (`59b4993f6f`) Manhunt 138,
TRQ 25/117 und TRQ 12/128 mit der normalen Bewertung A nachgestellt.
Aktion, zuständiges Modul, Zufallszähler und Folgehash stimmten mit der
Referenz überein. Die drei Replays bestanden. Die folgenden Zähler
erfassen nur die Ausführung von `chooseAiAction`. Die Instrumentierung im
Speicher diente der Aufteilung des Aufwands. Für einen Zeitvergleich
gelten weiterhin die getrennten Messungen ohne Instrumentierung.

| Stellung | Spielersichten | Aufrufe für bekannte Karten | Vollständige Prognosen nach dem Rez innerhalb der Sicht |
| --- | ---: | ---: | ---: |
| Manhunt 138 | 3.843 | 357.832 | 33.219 |
| TRQ 25/117 | 1.930 | 169.024 | 13.587 |
| TRQ 12/128 | 1.893 | 216.202 | 18.335 |

Innerhalb der Sicht entfielen rund 35 % der gemessenen Zeit auf die
direkte Kartenaufbereitung und 22 % auf die Prognose nach dem Rez.
Die Zeit der dort erneut aufgebauten Karten zählt nur zur Prognose.
Die Anteile beziehen sich auf die Erzeugung der Sichten. Die Zeiten
für die ganze Entscheidung stehen unten im gesonderten Vergleich.

**Umsetzung und Grenzen.** Bei der Corp kommt eine abgelegte Karte in
der eigenen Ablage und im Archiv vor. Die Engine bereitet ihre
Grunddaten einmal auf. Die Sicht des Runners behält die Prüfung der
offenen Karten und der Kosten zum Stehlen. Für das ICE nach einem
probeweisen Rez genügen der Run-Auskunft die Kennungen, Sichtbarkeit,
Aktivierung und Stärke im neuen Zustand. Für den bezahlten Vergleich
mit einem Brecher liest die Engine auch die Untertypen aus der
vollständigen Karte.

In der Ausgangsmessung ergaben 3.009 Prognosen zum Agendaeinbau aus
197 Ausgangssichten insgesamt 6.018 Bretter, je eines nach dem Einbau
und im Runner-Fenster. Für jede physische Agenda wurde je Zeitpunkt
jeder weitere Einbauort mit dem ersten verglichen. Alle 4.492
Vergleiche zeigten dieselben ICE-Reihen einschließlich 39.456 Angaben
zur Rez-Prognose. In TRQ 25/117 änderte sich aber 856-mal das Archiv.

Die [Engine](../engine/README.md#aufwand-je-aktion) vergleicht deshalb
die Zustände nach der jeweiligen Ausführung. Sie berechnet die beiden
betroffenen Forts neu. Bei Neubau, geänderter Ablage oder abweichenden
Ressourcen werden auch alle anderen ICE neu berechnet. In der getrennten
Zählung mit Planungsdiagnose einschließlich der Eingabeaufbereitung
für Manhunt 138 und TRQ 12/128 ließen sich bei 2.344 Brettern
11.266 ICE-Reihen mit 24.846 einzelnen ICE übernehmen. In TRQ 25/117
gab es keine Übernahme. Die Gegenprobe mit den *Datenmaurern* vor dem
Austausch und danach ergibt für das ICE vor F&E zwei bzw. vier Credits
in beiden Zeitfenstern und bei umgekehrter Prüfreihenfolge.

Vor der [Sichtprüfung](corp-plan-contracts.md#bezahlbare-schutzvarianten)
entfällt für diese Einbauten das Schreiben und Wiedereinlesen von
zusammen rund 270 Millionen JSON-Zeichen der Ausgangsmessung. Die
geprüften Daten werden weiterhin für den Planer und für gespeicherte
Eingaben im bisherigen Format ausgegeben.

**Nachprüfung der vier Optimierungen.** Ausgangspunkt war `c5145e66ab`
mit dem Stand von `main` bis `84a51499a4`. Die vier Änderungen stehen
in `7672f2730e`. Die nachträgliche Übernahme der Änderungen zu Fortbau
und Wertung aus `3d98bb7f3f` ergab `13761715c8`. Für die Gegenprobe auf
diesem Stand wurden nur die Produktionsdateien der vier Optimierungen
im Speicher auf ihren vorherigen Stand gesetzt.

Die neue Bewertung von Fortbau und Wertung verändert in acht der
neun Fälle den aufgezeichneten Strategievergleich. Die gewählten Aktionen
bleiben in diesen Stellungen gleich. Bei jeweils fester Bewertung
stimmen mit und ohne die vier Optimierungen alle 221 Aktionsbewertungen
einschließlich der zurückgestellten Alternativen, die Planbindungen, die
Aktionen, die Zufallszähler und die Folgezustandshashes überein. Alle
neun Replays bestanden. Die gemeinsame Abfrage verändert die interne
Aufrufreihenfolge. Daher wurden je Entscheidung die Prüfsummen aller
Spielersichten sortiert und mit allen Wiederholungen verglichen. Über
die neun Entscheidungen ergab sich für beide Vergleiche dieselbe Menge
von 13.524 Sichten. Alle 631 geprüften KI-Eingaben vor der Ergänzung um
Deckprofil und Gedächtnis stimmten auch in der Reihenfolge überein.

**Sekunden je Entscheidung bei gleicher Bewertung.** Pro Fassung ein
Prozess mit einem Vitest-Worker, Node 24.22.3, dieselben neun
Entscheidungen in der angegebenen Reihenfolge. Gemessen wurde allein
`chooseAiAction` ohne Planungsdiagnose. Für jede der beiden Bewertungen
stehen die Mittelwerte zweier Messungen je Fassung mit umgekehrter
Reihenfolge im zweiten Durchgang. Die Summen beruhen auf ungerundeten
Messwerten.

| Stellung | Erste Fassung | Optimiert | Neue Fortbewertung | Optimiert |
| --- | ---: | ---: | ---: | ---: |
| TRQ 12/40 | 0,34 | 0,36 | 0,35 | 0,34 |
| Manhunt/138 | 21,28 | 19,49 | 21,80 | 22,82 |
| TRQ 12/128 | 11,75 | 10,87 | 12,34 | 11,37 |
| TRQ 25/117 | 10,85 | 9,99 | 10,45 | 10,05 |
| Manhunt/132 | 15,78 | 14,60 | 14,92 | 15,64 |
| TRQ 25/161 | 0,37 | 0,34 | 0,35 | 0,37 |
| TRQ 12/49 | 1,39 | 1,32 | 1,47 | 1,37 |
| Manhunt/108 | 5,03 | 4,80 | 4,97 | 4,46 |
| TRQ 12/129 | 6,26 | 5,62 | 5,96 | 5,25 |
| Gesamt | 73,06 | 67,37 | 72,60 | 71,67 |

Bei der ersten Bewertung sank die Gesamtzeit im Mittel um 7,8 %.
Die einzelne Entscheidung TRQ 12/40 dauerte im Mittel 14 Millisekunden
länger. Bei der neuen Fortbewertung brauchte die bisherige Fassung
73,13 und 72,07 Sekunden, die optimierte 78,00 und 65,34 Sekunden.
Für Manhunt 138 schwankte schon die optimierte Fassung zwischen
19,06 und 26,59 Sekunden. Im zweiten Durchgang betrug die zusätzlich
gemessene CPU-Zeit des ausführenden Threads 71,06 bzw. 64,64 Sekunden.
Im Mittel sank die verstrichene Zeit um 1,3 %. Die Ursache der Schwankung
ist offen. Der Unterschied der Mittelwerte belegt für die neue Bewertung
noch keinen stabilen Vorteil. Die früheren 36,1 % beruhen auf einem
separaten Vergleich mit anderer Gruppierung und anderem Bewertungsstand.
Die Prozentwerte lassen sich nicht addieren.
Antwortzeiten am laufenden Server und Spielstärke bleiben offen.
Die Simulationsserie bleibt pausiert.

Messwerte und Prüfwege dieser Gegenüberstellung liegen lokal unter
`docs/Berichte/Projekt-Meister/Kartensichten-7672f2730e/` im Hauptcheckout.

Die [Prüfung der Zahlungswege](../../../packages/ai/src/runtime/corp-score-protection-assessment.test.ts),
der [Abruf der Risiken](../../../packages/ai/src/simulation/meister-opening-risk.native.test.ts)
und die [Gegenproben mit anderer Reserve und anderem Fort](../../../packages/ai/src/corp/score/agenda-risk-facts.native.test.ts)
sichern die Grenzen der Wiederverwendung. Die privaten Messwerte
und Prüfwege liegen im Hauptcheckout unter
`docs/Berichte/Projekt-Meister/Ausfuehrungsoptimierung-b81e9ec67a/` und
`docs/Berichte/Projekt-Meister/Folgepruefungen-d0f80676bc/`.

### Konzept für schnellere Vorschauen

**Stand vom 02.01.2027.** Die [erste Änderung](#ergebnis-der-schlankeren-einbauvorschau)
betrifft ausschließlich den unmittelbaren Agendaeinbau in der internen
Planprüfung. Die nächsten beiden Ansätze sind offen. Zunächst die weiterhin
benötigten Karten und ICE-Reihen gezielter berechnen. Den Einbau selbst nur dann für
die Wertungsprüfung mitverwenden, wenn beide Wege denselben Übergang
brauchen und sich der Aufwand noch lohnt. Die Messung spricht gegen
einen allgemeinen Speicher für ganze Stellungen.

#### Wie oft dieselbe Arbeit anfällt

Grundlage ist `main` bei `f328b5c4b6` einschließlich der
[Wertungsvorbereitung](#fort-und-beschleunigung-bei-neon-escrow).
Zu den neun gezielt ausgewählten Stellungen der
[Zeitmessung](#rechenzeit-der-planprüfung) kommen TRQ 18 bei 9, 29, 33
und 35 sowie Neon Escrow bei 57, 89 und 134. Die Gruppen bleiben getrennt,
weil einzelne lange Entscheidungen die Summe bestimmen.

| Messgröße je Gruppe | Bisherige neun | Sieben weitere | Zusammen |
| --- | ---: | ---: | ---: |
| Legale Aktionen am Anfang | 221 | 129 | 350 |
| Bei der Suche abgefragte Folgestellungen | 614 | 313 | 927 |
| Davon verschiedene vollständige Zustände | 614 | 313 | 927 |
| Aufgebaute Spielersichten | 12.715 | 1.503 | 14.218 |
| Verschiedene Zustände bei diesen Sichtaufbauten | 10.815 | 865 | 11.680 |
| Verschiedene Anfragen mit Zustand, Seite, Angeboten und Sichtoptionen | 12.188 | 1.350 | 13.538 |
| Verschiedene ausgegebene Spielersichten | 10.158 | 1.298 | 11.456 |
| Geprüfte Agendaeinbauten in den neuen Eingaben | 4.740 | 128 | 4.868 |
| Derselbe Einbauschritt auch für die Wertungsprüfung | 4.651 | 112 | 4.763 |

TRQ 25/117 brauchte für 29 anfängliche Aktionen 1.930 Sichten und
742 Agendaeinbauauskünfte. Bei 161 waren es für 27 Aktionen 72 Sichten
und keine solche zusätzliche Auskunft. Der Aufwand hängt auch davon
ab, welche Folgestellungen und Einbauorte die Angebote eröffnen.

**Gleichheit gilt innerhalb einer Entscheidung.** Die Messung vergleicht
im Arbeitsspeicher Prüfsummen der geordneten Daten einschließlich
Zustandsversion, verdeckter Zonen, Zufallsstand und Journal. Sie erfasst
tatsächliche Aufbauten nach der bereits vorhandenen
[Wiederverwendung](corp-agenda-risk-projection.md#bedingte-corp-agenda-installation).
Die 927 Aufrufe betreffen die [Prüfung eines erreichten Zugwegs](../../../packages/ai/src/runtime/maestro-forecast.ts),
nicht sämtliche Suchbesuche. Für Risiko und Zugende entstehen weitere Sichten.
Von den 14.218 Aufbauten wiederholten 680 eine identische Anfrage (4,8 %).
Bei 1.353 Zuständen entstanden verschiedene Sichten. Umgekehrt kamen
2.051 identische Sichten aus jeweils mehreren Zuständen. Sichtgleichheit
erlaubt weder das Zusammenlegen von Zugwegen noch die Übernahme eines
Ausführungsrechts. Die Prüfsummen selbst bleiben ausschließlich Teil
der Messung und gelangen nie an die KI.

**Wo die Zeit bleibt.** Im getrennten, instrumentierten Durchgang dauerten
alle 16 Entscheidungen zusammen 82,08 Sekunden. Der Aufbau weiterer
KI-Eingaben belegte 40,66 Sekunden. Darin entfielen 24,73 Sekunden auf
die Risikoprüfung der Agendaeinbauten einschließlich ihrer Folgeschritte.
In den ersten neun Fällen waren es 24,14 von 70,68 Sekunden, in den
sieben weiteren nur 0,60 von 11,40 Sekunden. Die Erzeugung aller
Spielersichten belegte über sämtliche Aufrufer hinweg 17,98 Sekunden.
Die Zeiten überschneiden sich. Sie beschreiben den Messlauf und sind
keine erreichbaren Einsparungen.

#### Gemeinsame Vorschau mit getrennten Auskünften

Die [Eingabeaufbereitung](../../../packages/ai/src/runtime/corp-agenda-risk-quote-input.ts)
fragt heute für dieselbe Agenda sowohl das Risiko als auch den
Wertungsweg ab. Die [gemeinsame Abfrage der Einbauorte](../../../packages/engine/src/game/view/corp-agenda-install-risk-quote.ts)
liefert das Risiko innerhalb der [laufenden Planprüfung](controller-contract.md#corporation-ki).
Ob sie künftig auch den ersten Schritt der Wertungsprüfung liefern
soll, hängt vom dritten Ansatz ab. Jede Antwort bleibt an die Entscheidung, den bestätigten
Zugweg, Seite, Zustandsversion, Aktion, Karteninstanz und Ziel gebunden.
Die Engine hält den erreichten Zustand intern. Sie trennt die folgenden
Auskünfte.

| Zeitpunkt | Was die Planmodule brauchen |
| --- | --- |
| Direkt nach dem Einbau | Die konkrete Agenda im erreichten Fort, ihre Abwesenheit in HQ, Austausch und Folgen für die Quelle, verbleibende Klicks, frei verfügbare und gebundene Mittel, Verpflichtungen, Entwicklung und Wertungstermin. |
| Beim nächsten möglichen Zugriff | Das tatsächlich erreichte Runner-Fenster nach Zugende einschließlich Abwurf, Zahlungen und Zugbeginn. Alle relevanten Forts, Zugriffswege, das sichtbare Rig, Vorbereitungen und gemeinsame Reserven bleiben prüfbar. Öffentliche Alternativen bleiben getrennt. |
| Für Entwicklung und Wertung | Ein eigener Nachweis ab dem Einbau mit Kosten, zulässigen Schritten und Abbruch an der nächsten offenen Wahl, Reaktion oder unbekannten Information. Er unterstellt kein vorzeitiges Zugende. |

**1. Die erste Sicht verkleinern.** Alle 4.868 im Aufruf
neu erzeugten Einbauauskünfte wurden auch abgefragt. Für die
[Lesemessung](../../../packages/ai/src/corp/defense/agenda-install-risk-projection.ts)
wurden nach der Sichtfilterung beim Einlesen der Auskunft Zugriffe auf
ausgewählte Felder gezählt. Direkt nach dem Einbau las die KI jedes Mal
HQ und die Karten im Zielfort. Von 31.524 nicht leeren ICE-Reihen las
sie keine, im Runner-Fenster dagegen alle 31.524. Auch das Rig las sie
erst dort. Die direkt nach dem Einbau ungelesenen ICE-Reihen, das Rig,
die beiden Darstellungen des Archivs und die Runner-Ablage umfassten
zusammen 180 Millionen der 421 Millionen JSON-Zeichen dieser Auskünfte
(42,8 %). Das ist ein Anteil am Datenumfang. Auch bloßes Kopieren
kann als Lesen zählen. Vorgelagerte Prüfungen und andere Decks können
diese Felder weiterhin brauchen.

Umgesetzt ist der [direkte Einbaunachweis für Maestro](corp-agenda-risk-projection.md#direkter-einbaunachweis-für-maestro).
Die [Engine](../../../packages/engine/src/game/view/corp-agenda-install-review.ts)
führt den Einbau aus und bestimmt die bekannten Karten, ohne für diesen
Zeitpunkt das gesamte Brett aufzubauen. Die Agenda im erreichten Fort
behält ihre native Wertungsauskunft. Der Nachweis enthält auch die
verbliebenen HQ-Kennungen, Klicks und Credits. Die
[Sichtprüfung](../../../packages/ai/src/input-dto/legal-action-payload.ts)
verwendet dieselbe Filterung wie bei der vollständigen Fortkarte.
[Score und Defense](../../../packages/ai/src/corp/score/score-agenda-window-comparison.ts)
erhalten für den nächsten Zugriff weiterhin die vollständige Corp-Sicht.

Die kurze Form setzt einen einfachen Einbau und einen unmittelbar
erreichbaren Runner-Zug voraus. Bei Austausch, Pflichtabwurf,
Sonderzahlungen, Schulden und offenen Reaktionen gelten die bisherigen
Auskünfte und Grenzen. Die Prüfung des [Kartenwissens](../engine/hidden-information-architecture.md#interne-projektionen)
und die native Ausführung des Zugendes gelten für beide Wege.
Beide Angebotslisten bleiben vollständig. Im echten Zug behalten Maestro
und Oldboy ihre bisherigen Eingaben und Planungsfingerabdrücke.

**2. Dann unveränderte Teile der verbleibenden Sichten nutzen.**
Innerhalb der Spielersichten ergaben 879.500 Aufrufe für bekannte Karten
6.659 verschiedene Ergebnisse, wenn physische Karte, Betrachtersicht,
Version und Zeitfenster getrennt bleiben. Die vorhandene
[gemeinsame ICE-Abfrage](../engine/README.md#aufwand-je-aktion) übernahm
bereits 20.206 nicht leere Reihen. Von den übrigen 67.827 neu aufgebauten
Reihen waren 1.073 nach Fort, Seite, Version, Zeitfenster und sämtlichen
Ausgabedaten verschieden. Die 66.754 Wiederholungen sind erst nach der
Berechnung erkennbar. Wie viele davon sich vorher sicher erkennen und
vermeiden lassen, ist offen.

Zuerst unveränderliche Angaben der [Karte](../../../packages/engine/src/game/view/card-view.ts)
von aktuellen Markern, Sichtbarkeit und Effekten trennen. Danach für
einzelne teure ICE-Auskünfte die tatsächlich gelesenen Voraussetzungen
festlegen. Ein Beleg gilt nur im zuständigen Engine-Aufruf für die
gebundene Regelversion und Sicht. Er darf nicht zwischen Entscheidungen,
Partien oder Empfängern wandern. Jede Änderung einer Voraussetzung
erzwingt eine neue Berechnung. Ohne vollständigen Beleg berechnet die
Engine die betreffende Auskunft regulär. Die bestehenden voneinander
unabhängigen Kopien für verschiedene Wege bleiben erhalten.

Ein gleich belegtes Fort allein genügt nicht. Bei TRQ 18/29 und /33
lieferten 25 Gruppen mit gleicher Version, gleichem Zeitfenster, Fort
und lokalen Karten verschiedene ICE-Auskünfte.
Bei 33 vor HQ prognostizierte die Engine für dieselbe ICE-Reihe
mit neun Startcredits zwölf nach dem Rez, mit acht dagegen elf.
Selbst gleiche Mittel reichen nicht als Nachweis. Beim Austausch der
*Datenmaurer* kostet der Wall vor F&E
im [Gegenfall](../../../packages/engine/src/game/view/corp-board-continuation.test.ts)
vier statt zwei Credits. Auch Effekte aus anderen Forts, Untertypen,
Reihenfolge, Brecher, zweckgebundene Mittel und aktuelle Angebote können
eine Neuberechnung verlangen.

**3. Nur den nachweislich gleichen Übergang teilen.** Bei 4.763 Einbauten
erreichten [Risiko](../../../packages/engine/src/game/view/corp-action-risk-projection.ts)
und [Wertungsprüfung](../../../packages/engine/src/game/view/corp-score-development-quote.ts)
denselben Übergangskern mit gleichem Ausgangszustand, Angebot und Befehl.
Nach dem Kern stimmten die Zustandsdaten jeweils überein. Bei 105 weiteren
Angeboten endete die Wertungsprüfung mit `unsupported_installation`.
Der zweite Einbauschritt der Wertungsprüfung belegte insgesamt nur
1,26 Sekunden (1,5 %). Den Aufwand für diesen Teil nach den beiden
anderen Schritten erneut prüfen. Schon zusätzliche Kopien des ganzen
Zustands könnten den Nutzen aufzehren.

Die [Ausführungsarten](../../../packages/engine/src/game/apply-action.ts)
unterscheiden sich bei Reaktionen und Journal. Der Vergleich endete
vor dem neuen Ereignis. Ein gemeinsamer Einbau müsste von der vollständig
validierten nativen Ausführung ausgehen. Erst die Engine darf nach
Prüfung der Zahlungsweise, Ersetzung, Folgeeffekte und Informationsgrenze
entscheiden, ob auch die Wertungsprüfung denselben Zwischenstand verwenden
darf. Zugende und Weiterentwickeln benötigen isolierte Folgewege.
Bei abweichender Semantik bleiben die Verfahren getrennt. Weder der
Planer noch ein anderes Modul erhält eine gespeicherte Spielaktion.

#### Nachweis je Änderung

Jeden Schritt einzeln gegen denselben Ausgangsstand messen. Zuerst
Manhunt 138 mit vielen Einbauorten, TRQ 25/117 mit Austausch und
TRQ 18/33 ohne solche Einbauabfragen prüfen. Danach die 16 Stellungen
in beiden Reihenfolgen vergleichen. Je Schritt getrennt die unnötigen
Aufbauten, übertragenen Daten, zusätzliche Vergleiche und Kopien sowie
CPU-Zeit und verstrichene Zeit erfassen. Nur bei reproduzierbarem
Zeitgewinn weiter ausbauen. Beim unmittelbaren Einbau
entfallen die entbehrlichen ICE-Berechnungen. Zahl und
Inhalt der nötigen Auskünfte im Runner-Fenster müssen gleich bleiben.
Die sieben zusätzlichen Fälle gesondert ausweisen, damit lange
Agenda-Prüfungen einen Nachteil bei anderen Zügen nicht verdecken.

Bei unveränderter Suche und Bewertung müssen alle benötigten
Fakten mit der vollständigen Projektion übereinstimmen, einschließlich
aller legalen Alternativen, unbekannter Ergebnisse und offenen Grenzen.
Die zehn Module behalten ihre Zuständigkeiten. Defense entscheidet über
Schutz und gemeinsame Finanzierung, Score über den Wertungsweg, Maestro
über die freie Wahl. Für jeden geprüften Weg Angebote, Preise, Auswahl,
Bindung, Zufallsverbrauch, Replay und Folgehash vergleichen. Verdeckte
[Zwillingsstellungen](../../../packages/engine/src/game/view/corp-forecast-twins.test.ts),
geändertes Guthaben bei gleicher Version, vertauschte Reihenfolge,
neue Forts, Pflichtabwurf und den Verlust einer Quelle einschließen.
Für First Blood bleibt die spätere Absicht, ein Fort erneut zu nutzen,
eine Planannahme. Sie ändert keine Engine-Auskunft.

#### Umfang und Kontrolle der Messung

Jede [Nachstellung](../../../packages/ai/src/evaluation/decision-checkpoints/corp-visible-board-companion.test-support.ts)
verwendet die gespeicherte Corp-Sicht, den vorherigen Planstand und für
unbekannte Runner-Karten eine künstliche Belegung. Aktionskennungen und
Kosten wurden mit der Aufzeichnung abgeglichen. Der Messbereich beginnt
und endet mit `chooseAiAction` bei Maestro auf Schwer mit Bewertung A.
Der erstmalige Eingabeaufbau, die Ausführung und das Replay liegen
außerhalb. Die früheren 13.524 Sichten umfassten auch die Rekonstruktion
und eine zusätzliche Planungsdiagnose. Die Differenz zur neuen Zählung
belegt keine Beschleunigung.

Jeder Durchgang lief in einem eigenen Prozess mit Node 24.22.3 und
einem Vitest-Worker.
Ohne innere Messpunkte brauchten die neun bisherigen Entscheidungen
70,44 und 69,13 Sekunden, die sieben weiteren 11,01 und 12,07 Sekunden.
Bei umgekehrter Reihenfolge ergibt das insgesamt 81,21 gegenüber 81,45
Sekunden, die CPU-Zeit des ausführenden Threads betrug 79,39 gegenüber
79,72 Sekunden. Manhunt 138 allein dauerte 19,77 bzw. 21,39 Sekunden.
Das sind Ausgangswerte für die gewählten Fälle. Sie erlauben keine
Aussage zur Häufigkeit im Spielbetrieb, zur Abnahme am Server oder zur
Spielstärke.

In beiden Zeitmessungen, der Zählung mit Feldzugriffen und der getrennten
Messung der Zeitanteile stimmten Wahl, Modul, Planbindung, Schritt,
Route, Zufallszähler und Folgehash überein. Alle Replays ab dem
nachgestellten Brett bestanden. Auch die 13 gemeinsamen Fälle des
ersten Messstands `b98eb3ed84` bestätigten diese Merkmale und die
gemeinsamen Zähler. Die 17 Engine-Gegenproben zu
[Änderungen bei gleicher Version](../../../packages/engine/src/game/engine-fact-frame.test.ts),
Folgeaktionen und verdeckten Reaktionen bestanden. Die privaten
Messwerte und Prüfwege liegen im Hauptcheckout unter
`docs/Berichte/Projekt-Meister/Ausfuehrung-f328b5c4b6/` in
`Pruefwerte.json` und `Pruefwege.json`. Die Simulationsserie bleibt pausiert.

#### Ergebnis der schlankeren Einbauvorschau

**Vergleich mit `18038ee0f1`.** In allen 16 nachgestellten Entscheidungen
blieben die Wahl, das zuständige Modul, der Plan und seine Bindungen,
Schritt, Route, Zufallsverbrauch und Folgehash gleich. Die Replays
bestanden. Die vollständigen strategischen Vergleiche mit 350 anfänglichen
Angeboten stimmten überein. Für die 927 Prüfanfragen blieben beide
Listen mit insgesamt 10.614 Angeboten je Liste, ihre Kosten und die
Wertungsauskünfte gleich. Für dieselben 5.729 Angebote stand die
Risikoauskunft auf Abruf bereit.
Die direkt nach dem Einbau benötigten Fakten und die vollständigen
Runner-Fenster wurden getrennt von den Aktionslisten verglichen.

| Aufwand in den 16 Entscheidungen | Vorher | Mit direktem Nachweis |
| --- | ---: | ---: |
| Vollständige Spielersichten aller Aufrufer | 14.218 | 9.831 |
| Vollständige erste Sichten für neu geprüfte Agendaeinbauten | 4.868 | 481 |
| Nicht leere ICE-Reihen dieser ersten Sichten | 31.524 | 2.475 |
| Nicht leere ICE-Reihen der zugehörigen Runner-Fenster | 31.524 | 31.524 |
| Vergleiche der Zustände für die Übernahme von ICE-Reihen | 4.120 | 2.060 |
| Kopierte ICE-Reihen in der gemeinsamen Einbauabfrage | 20.206 | 10.103 |
| Umfang der 4.868 Einbauauskünfte in MB | 421,50 | 235,72 |

Der Umfang bezeichnet die Länge der einzelnen JSON-Auskünfte in UTF-8
vor einer möglichen Verpackung für den Transport. Die Einsparung von
44,1 % gilt für diese Daten. Der verbleibende Aufwand verteilt sich
ungleich. Bei Manhunt 138 entfielen 1.574 vollständige Sichten. Bei
TRQ 25/117 entfielen 314, während 428 Einbauten mit Austausch weiterhin
die Quelle und deren Verbleib nachweisen. Bei TRQ 18/33 gab es keine
solchen Einbauten. Auf die sieben zusätzlichen Stellungen entfielen
insgesamt nur 105 der 4.387 vermiedenen Brettaufbauten.

Jede Zeitmessung lief in einem eigenen Prozess ohne die zusätzlichen
Messpunkte im Suchlauf. Alle Zeiten in Sekunden zählen nur die Wahl der
Aktion. Zuerst lief die Referenz, dann der neue Stand. Für die umgekehrte
Reihenfolge der Stellungen lief der neue Stand zuerst.

| Reihenfolge und Fälle | Zeit vorher | Zeit nachher | CPU vorher | CPU nachher |
| --- | ---: | ---: | ---: | ---: |
| Normal, bisherige neun | 62,94 | 59,48 | 61,88 | 58,66 |
| Normal, sieben weitere | 10,92 | 10,07 | 10,80 | 9,95 |
| Normal, alle 16 | 73,85 | 69,55 | 72,67 | 68,61 |
| Umgekehrt, bisherige neun | 63,53 | 56,58 | 62,67 | 55,88 |
| Umgekehrt, sieben weitere | 10,46 | 10,29 | 10,36 | 10,21 |
| Umgekehrt, alle 16 | 74,00 | 66,87 | 73,03 | 66,08 |

In der normalen Reihenfolge sank die Gesamtzeit um 5,8 %, in der
umgekehrten um 9,6 %. Die CPU-Zeit sank um 5,6 % bzw. 9,5 %.
Bei Manhunt 138 sank die Zeit
von 18,41 auf 17,67 und von 18,01 auf 15,79 Sekunden. Bei TRQ 25/117
sank sie von 9,18 auf 9,10 und von 9,34 auf 8,80 Sekunden. Die größten
Einsparungen finden sich bei vielen regulären Einbauorten.

Einzelwerte schwanken auch ohne solche Einbauten. TRQ 12/40 dauerte
36 bzw. 11 Millisekunden länger. TRQ 18/33 war 214 bzw. 8 Millisekunden
schneller. Der Abstand in der zweiten Gruppe lässt sich deshalb nicht
allein dem Einbaunachweis zuschreiben. Der Gesamtgewinn in beiden
Reihenfolgen und der Rückgang der tatsächlich ausgeführten Arbeit
sprechen dafür, die eng begrenzte Änderung beizubehalten.

Die [Engine-Gegenproben](../../../packages/engine/src/game/view/corp-agenda-install-review.test.ts)
prüfen unter anderem die umgekehrte Angebotsreihenfolge, anderes Guthaben
bei gleicher Version, die Quelle beim Austausch und verdeckte Zwillinge.
Die [KI-Gegenproben](../../../packages/ai/src/corp/score/agenda-install-review.native.test.ts)
prüfen die zwei Angebotslisten, die Preise, die Sichtgrenze und falsche
Bindungen. Insgesamt bestanden 22 Engine- und 42 KI-Tests.
Die privaten Prüfwege und Messwerte liegen im Hauptcheckout unter
`docs/Berichte/Projekt-Meister/Einbauvorschau-18038ee0f1/`.
Die Messung betrifft die Auswahl an den nachgestellten Brettern. Sie
belegt weder eine allgemeine Antwortzeit im Spielbetrieb noch eine
Änderung der Spielstärke. Die Simulationsserie bleibt pausiert.

### Nachprüfung der vier Übergaben

**Die vier technischen Lücken aus der [gemeinsamen Prüfung](#was-vor-der-freigabe-fehlt)
sind in den betroffenen Stellungen behoben.** Grundlage ist `e66ddd3263`
mit den [Prüfstellungen aus TRQ 25](#vier-prüfstellungen-aus-trq-25).
Geprüft wurde Maestro mit der normalen Bewertung A. Die aufgezeichneten
Entscheidungen sind Ausgangspunkte. Die folgenden Ergebnisse stammen
aus einzelnen Nachstellungen und gezielten Gegenproben. Sie beschreiben
weder einen neuen Verlauf der Partien noch einen gemessenen Stärkegewinn.

Für freie Klicks wurde die damalige Corp-Sicht mit den legalen
Befehlen, Kosten und dem bisherigen Planstand nachgestellt. Reale
Auswahlfenster und kontrollierte Änderungen an den Ausgangsstellungen
sind gesondert geprüft. Der Hashvergleich gilt jeweils innerhalb der
nachgespielten Folge. Die [synthetischen Tests](../../../packages/ai/src/simulation/meister-score-windows.native.test.ts)
benötigen keine privaten Spielprotokolle. In der gezielten Testauswahl
bestanden 102 KI-Fälle und 13 Engine-Fälle, Wiederholungen nur einmal
gezählt. Die TypeScript-Prüfung der 47 betroffenen Dateien und die
Strukturprüfungen für KI, Engine und Auswahlquellen waren fehlerfrei.

#### 1. Wertung und verfügbare Abwehr

Bei **TRQ 24** baut Maestro in den Entscheidungen **69, 75, 81 und 87** jeweils
*Personalabbau* ein, aktiviert *Niederlassung Chicago*, legt zwei
Marker auf diese Agenda, entwickelt sie einmal und wertet sie für
zwei Punkte. Erst dann entscheidet er, welche Agenden aus HQ er für
die Auszahlung zurückmischt. Die vier Chancen schließen einander aus.

| Entscheidung | Credits nach Auszahlung | Karten in F&E | Auswahl |
| --- | ---: | ---: | --- |
| 69 | 10 | 22 | beide übrigen Agenden |
| 75 | 8 | 19 | *Überlegene Netzbarrieren* |
| 81 | 10 | 17 | *Überlegene Netzbarrieren* |
| 87 | 15 | 15 | die zweite Kopie von *Personalabbau* und *Überlegene Netzbarrieren* |

Ab 87 wertet Maestro eine andere Kopie als in der früheren
[Gegenprobe](#personalabbau-und-fortbelegung). Die Zielwahl bleibt bei
derselben physischen Karte bis zur Wertung. Bei fünf statt sechs Credits,
zwei statt drei Klicks oder ohne Chicago fehlt der sofortige Abschluss.
Die Auszahlung finanziert keinen vorherigen Schritt. Der Wertungsvergleich
berücksichtigt den neuen Bestand beider Zentralen, die bezahlbaren
Abwehransprüche und die Möglichkeit, auf die Auszahlung zu verzichten.
Welche Karte der Runner anschließend sieht, bleibt unbekannt.

#### 2. Zwei ICE und eine Agenda im neuen Fort

Bei **TRQ 12, 49** erreichen nach *Datenwall 2.0* beide Reihenfolgen
mit *Shock.r* und *Weltherrschaft* im selben neuen Fort das Zugende.
Elf Credits bleiben vor dem Rez. Das gilt bei null, vier und fünf
Runner-Credits. Mit zwei Corp-Klicks fehlt der dritte Einbau. Der
[Durchbruch](#fortbau-und-schutzzeit-in-trq-12) bleibt vom Guthaben und
der Reihenfolge der ICE abhängig. Eine riskante Installation behält
den Grund für die fehlende Schutzzusage. Die freie Wahl bei vier und
fünf Credits bleibt *Shock.r* vor HQ. Bei null beginnt Maestro das Fort.

**TRQ 25.** Bei 49 wählt Maestro den *Eiswall*. Dem *Gletscher* fehlt
bei 70 und 147 ein Agendapunkt für den Rez. In der Gegenprobe bei 70
verbraucht die Aktivierung den zusätzlich verfügbaren Punkt und lässt
alle 26 Credits stehen. Die *Imperiale Garde* bei 77 bleibt für zehn
Credits aktivierbar.

Bei [HQ 186](#erdferkel-und-hilfe-von-innen) aktiviert Maestro zuerst
*Erdferkel* kostenlos und dann *Sandsturm* für vier Credits ohne Zusatz.
Nach Schließen des Fensters ist *Hilfe von innen* verbraucht. Es bleiben
16 Credits und innen liegt der aktive *Rasierdraht*. Die Worm-Sperre
nimmt *Korrosion* die Möglichkeit zu brechen. Vier Credits reichen,
drei nicht. Mit einem zusätzlichen geeigneten Brecher, der kein Worm
ist, oder bei noch inaktivem *Rasierdraht* entfällt diese Vorabentscheidung.
Ohne *Hilfe von innen* kostet die gewählte Variante des *Sandsturms*
sechs. Über eine Reaktion auf einen tatsächlich eingesetzten Worm
entscheidet das jeweilige neue Fenster. Ein weiterer Run und der
Schutz anderer Orte sind damit nicht zugesichert.

#### 3. Behalten, Beschleunigung und spätester Beginn

**TRQ 12.** Bei 97 ist *Projektberater* dreimal bekannt. Mit Einbau
und ohne Abwehrkosten brauchen drei Exemplare vier Klicks und 36
Credits für zwölf Marker. Mit 32 freien Credits sind zwei
Exemplare und vier Grundentwicklungen in sieben Klicks für 28 Credits
möglich. Mit einem Exemplar und acht Grundentwicklungen sind es zehn
Klicks und 20 Credits. Die Rechnung berücksichtigt jede verfügbare
Karte einmal. Ausgaben für einen Rez gehen vorher ab. Eine Hand ohne
Ziel erhält keinen Beschleunigungswert. Bei 97, 106 und 123 bleibt
die freie Wahl der Nachzug.

Bei **124** wechselt Maestro von Grundgeld auf *Weltherrschaft* in
Fort 1. Mit einem Klick jetzt und drei weiteren Zügen hat der Weg
genau zehn Klicks. In der Kontrolle mit zwei verbleibenden Pflichtzügen
ist es bereits zu spät. Bei vier darf der Einbau warten. Beide Male
bleibt es bei Grundgeld. Der Wechsel im Gleichstand verlangt nach der
Abwehr und dem Abwurf einen finanzierten letzten Beginn und höchstens
das bisherige Zugriffsrisiko. Die [Angriffsprobe](#projektberater-und-letzter-beginn)
zeigt, warum selbst der rechtzeitige Beginn noch keinen Sieg verspricht.
Bei 130 kann die Vorschau die einzige legale Verteilung von vier
Markern mit 31 Credits Rest bis zum Zugende verfolgen. Acht weitere
Marker in zwei Zügen sind zu viel. Die tatsächliche Wahl bleibt Grundgeld.

**TRQ 25.** Bei 100, 106 und 111 erreicht *ICE-Transmutation* jeweils
drei Punkte. Die nachfolgende Wahl trifft die aktive *Imperiale Garde*.
Bei 161 und 167 erreicht der *KI-Finanzvorstand* zwei Punkte, mit zwei
bzw. vier Credits Rest und drei bzw. zwei Karten in F&E. Die fünf
getrennten Nachstellungen laufen vom freien Einbau über *Projektberater*,
die Zielwahl und die letzte Grundentwicklung bis zur Wertung. Bei
100 reichen 13 Credits und drei Klicks auch in einem neuen Fort. Ein
Credit, ein Klick oder die Operation weniger verhindert diese Folge.
Eine leere F&E verhindert die aktuelle Wertung nicht. Bei null Restklicks
ist ein weiterer Pflichtzug damit noch nicht gesichert.

Bei den [historischen Abwürfen](#projektberater-vor-dem-letzten-pflichtzug)
115 und 171 ging jeweils der *Projektberater* verloren. Aus dem
gespeicherten Abwurffenster bei 115 gibt Maestro jetzt einen der
beiden *KI-Finanzvorstände* ab. Damit bleibt die Kombination erhalten.
Bei 171 wirft er weiterhin den Berater ab. Alle fünf anderen Karten
sind Agenden. Die frühere Wertung bei 167 und die Wahl bei 171 sind
getrennte Gegenproben.

Die weggefallene Abwehr verteuert dort einen schon bezahlbaren Zugang.
Die [enge Ausnahme](corp-plan-contracts.md#wertung-und-schutz-im-selben-zug)
verlangt, dass der Runner selbst die teuerste geprüfte Verteidigung
zweimal aus demselben regulären Budget überwinden kann. Ein sicherer
Stopp, eine offene Wirkung oder eine echte Mindestreserve bleiben
maßgeblich. Im synthetischen Grenzfall kosten beide Runs je vier.
Mit zwei Geldklicks reichen sechs vorhandene Credits, fünf reichen
nicht. Bei der gemeinsamen Gegenprobe verdrängte diese Ausnahme
zunächst *Personalabbau* durch die gleich hohe *Meeresarkologie*.
Jetzt behält der Abschluss mit gedeckter Abwehr und weniger möglichen
Siegzugriffen seinen Vorrang. Beide Angebote bleiben erhalten.

#### 4. Resthand und Nutzung des Forts

**TRQ 12.** Der [private Vergleich](corp-agenda-risk-projection.md)
verwendet die Auswahl der Handplanung im erreichten Abwurffenster.
Die zugänglichen Punkte in HQ und Archiv werden für beide Reihenfolgen
mit gemeinsamem Budget ermittelt. Bei 68 ergeben sich in der geprüften
Stellung 6,6 statt 4,8 erwartete Punkte, wenn eine Agenda ins Archiv
wandert. Bei 90 sind es 8,4 statt 6,6. Das sind bedingte Erwartungen
bei zwei möglichen Zugriffen, keine sicheren Punktverluste. Die
Handplanung entscheidet weiterhin auch nach dem Nutzen der übrigen
Karten. Bei 87 lassen zwei Geldklicks nach dem Abwurf sechs Punkte
in HQ und sechs im Archiv bei 31 Credits. *Shock.r* vor dem Archiv
und ein Geldklick lassen neun und drei bei 29 Credits. Dann wird nur
*Silberstreif-Protokoll* abgeworfen. Bei freier Wahl setzt Maestro
*Shock.r* vor F&E. Die drei Zentralen liegen bei −321,8. Die Umkehr
der Angebote ändert diese Wahl und die bei 97, 106, 123 und 124
geprüften Entscheidungen nicht.

**TRQ 24.** Bei 30 erhalten die *Datenmaurer* im Neubau und in Fort 1
weiter +2. Maestro wählt Grundgeld. Bei 88 erreichen Neubau und Fort 2
jetzt mit der tatsächlichen Resthand jeweils −618. Maestro wählt den
Neubau. Sechs für den aktuellen Zugriff relevante
ICE liegen innerhalb der Grenze von sieben. Der spätere Einbau von
*Personalabbau* in Fort 2 verdrängt die dortigen *Datenmaurer*. Beim
Neubau bleiben sie für den Rez der *Mobilen Barrikade* nutzbar.
Vier statt sechs Credits sind eine mögliche Ersparnis, die Aktivierung
der *Datenmaurer* kostet selbst einen Credit. Die Alternative enthält
den Ort, die verbliebenen Agenden und die betroffenen Rez-Kosten.
Der Vergleich addiert weder alle denkbaren Ersparnisse noch einen
allgemeinen Bonus für Neubau. Der Quellenverlust in Fort 1 und 3
bleibt ohne Preis.

**TRQ 25.** Bei 3 spielt Maestro eine Wirtschaftsoperation und bei
117 belegt *ICE-Transmutation* Fort 3. Eine kostenlos entfernbare
*Sirene* ohne wirksame Abwehr liefert keine finanzierte Schutzzusage.
Das lässt ihren sonstigen Nutzen als Umleitung offen. Bei 68 und 75
bleiben die Einbauten der *Braindance-Kampagnen* erhalten. Mit 36 Credits
vor Aktivierung und ohne weitere Einnahmen ergeben sich folgende
Zahlungsfolgen, falls der Runner die Kampagnen stehen lässt.

| Aktive Kampagnen | Nach Rez | Nach drei Auszahlungen je Karte | Nach vier | Nach sechs |
| ---: | ---: | ---: | ---: | ---: |
| 0 | 36 | 36 | 36 | 36 |
| 1 | 30 | 36 | 38 | 42 |
| 2 | 24 | 36 | 40 | 48 |

Die Gegenprobe mit nur einer Kampagne gilt für beide Orte. Eine frühe
Entsorgung beendet künftige Zahlungen. Die sechs Auszahlungen sind
keine Annahme der Vorschau über das Verhalten des Runners.

#### Auswirkungen auf bereits geprüfte Wahlen

Bei **BBS 19** bleiben nach Einbau, Rez und zwei Entnahmen vier Credits.
Bei **33** bringt die Entnahme vor dem Austausch weiterhin sechs Credits
am Zugende. Bei **108** erreicht die Quelle in der Zweiklickprobe an
allen fünf Orten weiter fünf Credits. Die freie Wahl ändert sich jedoch.
Maestro beginnt in beiden Angebotsreihenfolgen mit einer ausdrücklich
ungeschützten Agenda in Fort 1 und legt danach eine weitere in Fort 3.
Der erste Einbau erreicht −826, das bisherige Grundgeld −830.
In beiden Fällen bleibt ein siegbringender Zugriff möglich. Ob das verteilte Risiko besser ist, bleibt zu bewerten.

Bei **Golden Loop 5** bleibt es beim Geldklick und bei **72** beim
Rez für 17 Credits. Bei **74** tauschen Einbau und Geldklick die
Reihenfolge. Die Wertung erreicht denselben Endzustand
(`fnv1a:19fa1083`). Bei **80** erfolgt der Geldklick zuerst.

Die Nachprüfung betrifft die vier Übergaben und ihre direkten
Gegenfälle. Bei einer späteren Gewichtung bleibt zu klären, wie die
langfristigen Siegwege des Decks gegeneinander abzuwägen sind. Die
[mehrzügige Siegplanung](#zusammenarbeit-mit-first-blood) und die
[Bewertungsmatrix](#bewertungsmatrix-nach-der-modulabnahme) haben eigene
Aufgaben. Die Schlussserie bleibt pausiert.

### Gemeinsame Prüfung auf main

**Abnahme auf `132a7c0646` nicht erteilt.** Alle zehn Fachmodule
lieferten Vorschläge. Die drei BBS-Korrekturen und die korrigierten
Wertungsfolgen aus Golden Loop halten. In den neuen Prüfstellungen fehlen
dem Vergleich jedoch erreichbare Fortsetzungen und deren Zahlungsfolgen.
Das kann eine wertbare Agenda schon vor der Auswahl ausschließen.
Die [Einzelabnahmen](#aufgaben-der-zehn-planmodule) bleiben als Belege
für die dort genannten Fälle erhalten.

#### Was vor der Freigabe fehlt

Die Tabelle beschreibt den Ausgangsbefund auf `132a7c0646`. Den aktuellen
Stand zeigt die [Nachprüfung](#nachprüfung-der-vier-übergaben).

| Reihenfolge | Erste Abweichung und Zuständigkeit | Nachweis für die erneute Abnahme |
| --- | --- | --- |
| 1 · Auszahlung nach der Wertung | Bei [TRQ 24](#personalabbau-und-fortbelegung) verwerfen Wertung und Verteidigung vier sofortige Abschlüsse. Die Reserveprüfung kennt die spätere Auswahl und ihren Ertrag nicht. | Ausgaben vor der Auszahlung decken. Zulässige Teilmengen und den Verzicht getrennt mit Hand, F&E und finanzierbarer Abwehr nach der Wertung vergleichen. Die Zielwahl erst im tatsächlichen Fenster binden. |
| 2 · Zweites ICE und Einbau | Bei [TRQ 12, 49](#fortbau-und-schutzzeit-in-trq-12) findet die Suche die Verteidigung am erst durch den vorherigen Einbau entstandenen Ort nicht. Danach greift zusätzlich die Empfehlung zum Aufschub. | Beide Reihenfolgen mit derselben Agenda am konkreten Fort nachprüfen. Bei legalem, riskantem Einbau Kosten und Zugriff ausweisen. Die freie Alternative muss von einer geschützten Wertungszusage unterscheidbar bleiben. |
| 3 · Beschleunigung und Frist | [97 bis 130](#projektberater-und-letzter-beginn) trennen ein bekanntes Mittel, seine Bindung an ein Ziel und seine Auswirkung auf die verbleibende Zeit. Handplanung, Wertung und Zugvorschau reichen diese Angaben nicht durchgängig weiter. | Den Beitrag jeder noch bezahlbaren Operation vor Ziehen und Abwurf ermitteln. Die bekannte Zielwahl und die letzte noch rechtzeitige Folge gegen die Fälle mit fehlendem Geld, Klick oder Ziel prüfen. |
| 4 · Belegung und Abwurf | [TRQ 12, 87](#hand-und-archiv-in-trq-12) und [TRQ 24, 88](#personalabbau-und-fortbelegung) enden an verschiedenen unbewerteten Stellen. Handplanung, Verteidigung, Wertungsfort und Zugabschluss brauchen dasselbe erreichte Brett. | Die tatsächlich verbleibenden Handkarten, benutzbaren Quellen und freien Plätze bis zur ersten Verwendung vergleichen. Bei offenem Abwurf die möglichen Gruppen getrennt halten. Beide Angriffsreihenfolgen mit einmaligem Ressourcenverbrauch prüfen. |

Für den ersten Punkt gibt es bereits einen im selben Zug vollständig
prüfbaren Gewinn von zwei Agendapunkten. Er braucht keine Annahme über
einen späteren Nachzug. Für die weiteren Punkte zuerst den fachlichen
Unterschied der Wege nachweisen. Wie viel Risiko ein früher Versuch wert
ist und welchen Siegweg das Deck bevorzugt, gehört in die anschließende
[Siegplanung](#zusammenarbeit-mit-first-blood). Die Gewichtung bleibt
unverändert. Kein bestimmter Sieger eines freien Vergleichs ist vorgegeben.

#### Umfang und Vergleichbarkeit

Geprüft wurde die normale Wertung A. Der Testbeginn auf `9067ea5893`
und der nach Aufnahme der TRQ-24-Stellungen erreichte Stand
`132a7c0646` haben identischen Code in KI, Engine, Karten, gemeinsamen
Typen und Server. Die Ergänzung im [Vergleichstest](../../../packages/ai/src/simulation/meister-comparison.native.test.ts)
prüft beim frühen Zugende jetzt auch null fällige Credits, null
zweckgebundene Credits und genau einen freien Rez. Beide Varianten mit
45 und 46 Karten in F&E bestehen die vollständige Prüfung.

- In den [sieben Dateien der Bestandsaufnahme](#bestandsaufnahme-der-zehn-module)
  wurden neun Fälle erneut ausgeführt und die tatsächlichen Vorschläge
  und ausführbaren Schritte im Speicher erfasst. Acht Fachmodule hatten
  eigene Schritte. Das Wertungsfort meldete Bedarf und die
  Bestrafungsplanung übergab an die Ausführung. Der direkte Ausführer
  wurde getrennt gezählt. In den gezielten Testauswahlen bestanden
  83 Fälle. Die neun Beobachtungen überschneiden sich damit.
- Der [Korridor](#gemeinsame-gegenprobe-zum-korridor), der letzte freie
  Klick, wechselnde Kosten und Bindungen, verdeckte Nachzüge, belegte
  Fallenorte, Bestrafungsfolgen, Virusabwehr, freie Aktionen und
  Pflichtfenster blieben in den geprüften Fällen korrekt. Die
  Modulpräferenz allein änderte bei festen Enden den Preis nicht.
  Eine andere Besuchsreihenfolge kann unter dem Suchlimit andere Enden
  erreichen. Das bleibt für die spätere Suchprüfung wichtig.
- Die historischen Hauptaktionen nutzten die rekonstruierte Corp-Sicht,
  dieselben legalen Aktions-IDs und Kosten, den vorherigen Planstand
  einschließlich laufender Bindung und die zuletzt beobachtete Aktion.
  Die Zufallszähler dieser Modelle sind von denen der gespeicherten
  Engine-Zustände getrennt. Abwürfe und Rez-Fenster wurden mit den
  gespeicherten Eingaben geprüft. Die Gegenwege ab dem gespeicherten
  Brett nutzten die jeweilige aktuelle Aktion und Auswahl. Replay und
  StateHash stimmten innerhalb der geprüften Folgen überein.
- In TRQ 12 bei 40, 49, 87, 97, 124 und 130 ergaben sich mit und ohne
  zusätzliche Diagnose dieselbe Maestro-Aktion, derselbe Folgehash und
  derselbe Zufallsverbrauch. Umgekehrte Angebote änderten die Wahl
  ebenfalls nicht. Oldboy entschied aus derselben Stellung mit eigener
  leerer Planhistorie. Er eröffnete bei 40 und 49 ein Fort und entwickelte
  bei 130 die Agenda. Bei 87, 97 und 124 stimmten beide Bots überein.
  Dieses Profilpaar misst keine Änderung einer früheren Oldboy-Partie.

Die privaten Messwerte mit Testauswahl, Einstiegen, Abbruchgründen,
Gegenwegen und Zahlungsfolgen liegen im Hauptcheckout unter
`docs/Berichte/Projekt-Meister/Gemeinsame-Abnahme-132a7c0646/Pruefwerte.json`.
Die Stellungen wurden einzeln geprüft. Die Schlussgruppe blieb unberührt.

#### Bestätigte Übergaben

**Manhunt und BBS.** Alle fünf [früheren Fallgruppen](#vergleichsstand-nach-sieben-modulen)
wurden erneut geprüft. Bei 42, 58, 63 und 68 bleibt es beim Neubau,
bei 78, 86 und 142 beim Rez-Verzicht. Bei 117 wird wieder die zweite
Kampagne abgeworfen. Im Abschnitt 88 bis 138 stimmen 23 von 25 Wahlen
mit der Partie überein. Bei 132 und 138 geht das ICE vor Fort 5.
Die fünf fortgeschriebenen Klickpaare bestätigen jeweils den zweiten
Befehl. Die 430 direkten Agendaeinbauten bleiben ohne eigenen Preis,
185 wegen Vorrang und 245 wegen fehlender Projektbewertung. Bei 133
sperrt die Vorgeschichte 20 Einbauten. Ohne Planstand und beobachtete
Aktion erhalten 16 einen Preis, vier bleiben offen. Beide Male zieht
Maestro für HQ. Das trennt die Wirkung der Vorgeschichte von der Wahl.

Die [drei BBS-Korrekturen](#bbs-flüsterkampagne-nach-den-drei-korrekturen)
halten in beiden Angebotsreihenfolgen. Bei 33 mit zwei Klicks entnimmt
Maestro vor dem Austausch und endet bei sechs Credits. Nach Austausch
ist die alte Quelle weg. Nach separatem Einbau bleibt sie verfügbar.
Bei 108 sind an allen fünf Orten fünf Credits mit zwei und sieben mit
drei Klicks erreichbar. Mit zwei Klicks bleibt die freie Wahl zweimal
Grundgeld. Bei 19 folgen auf Einbau und Rez beide Entnahmen, vier
Credits bleiben frei und zwölf auf der Karte. Bei 20 stand es −4 zu −4.
Der bereits gemessene Rez bleibt ausführbar.

Mit dem letzten Klick bei 33 gewinnt der Austausch sowohl bei zwei als
auch bei zehn gespeicherten Credits. Ohne konkurrierende Agenda bringt
das vorhandene ICE der Bestrafungsplanung in beiden Schutzvarianten
350 gegen 300. Mit *Korrosion* bezahlt der Runner zwei für den Durchbruch
und zwei für die Entfernung, ohne sie scheitert der Run. Mit konkurrierender
Agenda wählt Maestro ohne *Korrosion* die Agenda und mit *Korrosion*
die *Stadtüberwachung*. Der [Ortszuschlag](../../../packages/ai/src/corp/punish/punish-plan-support.ts#L425)
und der noch offene strategische Preis des Quellenverlusts sind getrennte
Fragen.

**Golden Loop.** Bei 5 erhält Geld mit Behalten der Agenda −3 und der
gespielte Einbau −4,65. Die Kontrollen mit fünf und sechs Credits sowie mit
und ohne *Systematischen Stellenabbau* bestehen. Bei 74 beginnt Maestro
anders als gespielt mit Geld. Bei 80 stimmt der Beginn überein. In
beiden Fällen folgen Einbau, Entwicklung und kostenlose Wertung derselben
Kopie vor dem Runner. Bei 72 bleibt die freie Wahl auch mit umgekehrten
Angeboten der Rez. Ab `fnv1a:b102f4c5` ergeben sich null gegen 17
Credits bei gleichem Zufallszähler 152. Die [Abwägung zum HQ-Schutz](#alle-credits-für-den-schutz-von-hq)
bleibt bestehen.

**004/22.** Im [vorgegebenen Ausschnitt](#geld-und-kenntnisstand-in-00422)
wählt Maestro in der Einzelprobe ebenfalls Geld. Die Zugvorschau
reserviert vier Credits. Erst beide tatsächlichen Verzichte lassen
die fünf Credits für die drei Operationen übrig. Nach deren Zahlungen
bleiben drei, null und null Credits. Der Zweig mit Diebstahl endet
durch Schaden. Mit Rez vor F&E bleiben vier und der Zugriff entfällt.
Allein der Rez vor HQ lässt zwei. Die verdeckte Vertauschung ändert
bei 25 weder Eingabe noch Wahl. Bei 32 kennt die Corp drei bzw. null
Runner-Punkte und verzichtet in beiden Fällen.
Beim verkürzten Siegziel endet die Partie bereits bei 30. Für die
19 Befehle stimmen Versionsfolge, Zufallszähler, Geld, Klicks und
Punkte mit dem früheren Beleg überein. Die historischen Hashes weichen
ab Schritt 22 ab. Die aktuelle Engine reproduziert ihren eigenen Endhash
`fnv1a:a24aad66`. Verglichen wurden dieselben Spielwerte und das Replay
der heutigen Folge. Der alte Endhash gilt nur für die damalige Fassung.

#### Fortbau und Schutzzeit in TRQ 12

Die 18 Hauptaktionen und vier Abwurfgruppen aus den [fünf Fällen](#fünf-prüfstellungen-aus-trq-12)
stimmen unter A mit der Aufzeichnung überein. Das gilt auch für die
konkreten Karten der vier Auswahlen. Die folgenden Gegenwege sind
getrennte Prüfungen.

**38–40.** Der gespielte Beginn bleibt ICE vor HQ, Ziehen, Kristallwall
vor F&E. Bei 40 erhält F&E 219,4, HQ 42,69 und ein neues Fort −18,6.
Mit Siegziel zehn entfällt ausschließlich der Zuschlag von 238 für
F&E. Maestro wählt HQ. Bei null Runner-Credits wählt er das Fort.
Mit *Korrosion* allein und mit zusätzlichem *Irren Schläger* wählt er HQ.

- Ohne Wall vor F&E kann der Runner beide Zentralen im selben Zug
  erreichen. Ab elf Credits bleiben bei der geprüften Reihenfolge
  nach HQ sechs und nach F&E drei. In der gespeicherten Reihenfolge
  stiehlt er dabei zweimal *Weltherrschaft* in HQ, in F&E keine.
  Nur die oberste unbekannte Karte in F&E gegen eine dort vorhandene
  Agenda getauscht, bleibt die Corp-Sicht gleich und der Runner gewinnt
  mit neun Punkten. Das Risiko ist erreichbar, der Sieg nicht sicher.
- Der Wall stoppt das sichtbare Rig. Mit *Korrosion* kommt der Runner
  durch. Vor F&E kostet der Einbau zwei Credits. Im Folgezug bleiben
  nach Einbau der Agenda in ein neues Fort und zwei Entwicklungen acht
  Credits. Vor dem neuen Fort kostet der Wall beim Einbau nichts.
  Bleibt er inaktiv, sind im Folgezug Einbau und Berater für vier Marker
  bei null Credits möglich. Erzwingt ein Run zuvor den Rez für vier,
  reichen acht Credits für zwei gewöhnliche Entwicklungen und es
  bleiben sechs. Mit vorgezogenem Nachzug bei 38 sind Einbau von Wall
  und Agenda noch im selben Zug möglich. Der Wall war vor dem Nachzug
  unbekannt. Die Zeit bis zum nächsten Zugriff ist keine Schutzgarantie.

**49–51.** Die Engine bestätigt *Datenwall 2.0*, *Shock.r*, Agenda und
die Reihenfolge mit der Agenda zwischen den ICE. Ort, Schichtung,
Hand, elf Credits und Zufallszähler 101 sind gleich. Die Kartenhistorie
und damit die Hashes unterscheiden sich. Zwei Klicks reichen auf beiden
Wegen nur für die ersten zwei Befehle. Mit vier Runner-Credits scheitert
der unmittelbare Run sowohl beim Brechen als auch beim Durchlassen von
*Shock.r*. Mit einem Geldklick zuvor gelingt er für fünf. Bei umgekehrter
Schichtung kostet der Durchbruch einen Credit. Beide Rez zusammen kosten
die Corp drei. Bei fünf Runner-Credits und separat mit nur zwei
Corp-Klicks bleibt die freie Wahl *Shock.r* vor HQ. Bei null
Runner-Credits eröffnet Maestro mit dem Datenwall ein Fort.

In der [Suche](../../../packages/ai/src/plans/corp-position-search.ts)
fehlt nach dem Datenwall ein passendes früheres Angebot für *Shock.r*
am neuen Ort. `no_continuation_rank` greift vor einer erneuten Prüfung
durch die Verteidigung. Der sofortige Zwischeneinbau der gebundenen
Agenda scheitert separat an `corp_score_protection_required`.
Die Suche beendet den betrachteten Weg mit zwei Geldklicks.

Nur im Speicher wurde der Verteidigung das zweite ICE am tatsächlich
entstandenen Fort vorgelegt. Sie akzeptierte es. Erst eine zweite
Gegenprobe legte danach auch die gebundene Agenda am selben Ort erneut
der Wertung vor. Bei vier Runner-Credits lehnte die Wertung mit
`corp_last_click_score_install_deferred` ab. Bei null erreichte die
vollständige Folge das Zugende. Mehr Suchbudget allein beseitigt die
beiden Ausschlüsse nicht. Die Gegenprobe ändert keine produktive Wahl.

#### Hand und Archiv in TRQ 12

| Abwurf und Gegenweg | Punkte danach in HQ / Archiv | Befund der Engine |
| --- | ---: | --- |
| 68 · *Weltherrschaft* | 9 / 3 | Im geprüften Zweig Archiv vor HQ stiehlt der Runner insgesamt drei Agenden. |
| 68 · *Silberstreif-Protokoll* | 12 / 0 | In derselben Reihenfolge zwei Agenden. Mit einem zusätzlichen HQ-Zugriff reichen drei gestohlene Agenden zum Sieg. |
| 87 bis 90 · zweimal Grundgeld | 6 / 6 | 31 Credits. Auf HQ kann ein siegbringender Archiv-Run folgen. Ersetzt eine punktlose Karte die erste Archivagenda, bringt der Archiv-Run nur drei Punkte. |
| 87 · *Shock.r* vor dem Datenwall und einmal Geld | 9 / 3 | 29 Credits, nur das Protokoll abwerfen. Durchlassen stoppt den Zugriff. Beide ICE zu brechen ist bezahlbar. Mit zusätzlichem HQ-Zugriff ist auch dieser Weg gefährdet. |

Die Zugriffe hängen von der Ziehung in HQ ab. Die Beispiele belegen
mögliche Folgen. Bei 87 bleibt die freie Wahl auch ohne *Korrosion* oder
mit punktloser erster Archivkarte Geld. Die Verteidigung bietet den
ICE-Einbau an. Vor der Abwurfwahl fehlt der vergleichbare Endwert
(`unresolved_continuation`). Die [Abwurfprüfung](../../../packages/ai/src/corp/defense/discard-agenda-exposure.ts)
berücksichtigt bei 68 das offene Archiv vor HQ. Bei 90 liefert sie für
zwei mögliche HQ-Zugriffe und drei abgeworfene Punkte 2,4 erwartete
Punkte in HQ und sechs im Archiv. Ohne zusätzliche Archivpunkte sind
es 3,6 und drei. Hinter ICE entfällt die Folgeprognose. Die beiden
einzelnen Werte belegen daher weder Sicherheit noch einen kombinierten
Sieg. Die vollständige Gruppensuche beim Abwurf beginnt erst nach
der Entscheidung über den ICE-Einbau.

#### Projektberater und letzter Beginn

**97–110.** Die [Wertung](../../../packages/ai/src/corp/score/score-placement.ts)
kennt bei 97 drei Operationen zu je zwölf Credits für vier Marker.
Der konkrete Einbau in Fort 1 erhält wegen fehlenden Schutzes keinen
Preis. Mit 36 Credits zieht Maestro ebenfalls, mit elf nimmt er Geld.
Einbau und zwei Zielwahlen führen aus 32 Credits zu acht Markern und
acht Credits. Der Rez von *Shock.r* lässt sieben. Selbst ohne ihn fehlen
vier für den dritten Berater. Ohne Eingriff erreicht die Engine bei
drei Beratern und 36 Credits den Sieg nach einem Runner-Zug. Mit zwei
und 32 sind es zwei Runner-Züge, mit einem und 32 drei. Auch mit drei
Exemplaren und 32 Credits kann die Corp die letzten vier Marker über
gewöhnliche Entwicklung in zwei weiteren eigenen Zügen setzen.

Drei Geldklicks bei 97 erhalten alle fünf Karten und ergeben 35 Credits.
Bei 106 liegen bereits sechs Karten in HQ. Ohne freiwilligen Nachzug
genügt dann ein Abwurf. Mit einer weiteren Agenda im Archiv gewinnt der
Runner im geprüften Run. Mit einer punktlosen Karte im Archiv bleiben
beide Berater in HQ. Die [Handbewertung bei Zugende](../../../packages/ai/src/corp/score/score-hand-retention.ts)
erkennt hier nur zusätzliche Aktionen als Beschleunigung. Die direkte
Probe liefert bei 101 und 110 mit allen noch vorhandenen Beratern,
mit einem Exemplar weniger und ohne Berater jeweils null für diesen Beitrag.
Dasselbe Feld lässt daher keinen Rückschluss auf den tatsächlichen
Zeitgewinn zu. Der übrige Einzelkartenwert bleibt davon getrennt.

**123–130.** Bei 123 kann die Corp einbauen und vier Marker legen.
Nach dem gewählten Nachzug kennt das Fachmodul bei 124 für die Agenda
in Fort 1 zwölf fehlende Marker und die Frist `multi_turn`.
`corp_score_protection_required` verhindert die Freigabe. Alle 16
legalen Einbauten bleiben als direkte Aktionen ohne Projektpreis.
Maestro nimmt auch bei zwei und vier verbleibenden Karten Geld.
Ohne weitere Beschleunigung oder Runner-Eingriff ergibt sich folgender
[Fristvergleich](#der-letzte-klick-für-den-einbau) einschließlich Zielwahl
und kostenloser Wertung.

| Verbleibende Pflichtzüge | Einbau sofort | Geld und Einbau im Folgezug |
| ---: | --- | --- |
| 2 | 9 Marker | 8 Marker |
| 3 | Sieg mit 22 Credits | 11 Marker |
| 4 | Sieg, eine Karte bleibt in F&E | Sieg mit 23 Credits |

**Präzisierung zum direkten Run.** Ab dem gespeicherten Zustand von
124 stoppt *Rio de Janeiro City Grid* den ersten Run nach den beiden
Rez für zusammen vier Credits. Der Wurf ist eine Eins, der Zufallszähler
steht danach auf 103. Bei 38 zu 30 Credits hat noch kein Zugriff
stattgefunden. Der zweite direkte Run stiehlt die Agenda und gewinnt.
Der Wurf war bei der Entscheidung unbekannt. Die Frist macht einen
sofortigen Beginn gegen einen passiven Runner nötig, beweist aber keine
erfolgversprechende Verteidigung.

Ab 128 sind Wall vor Fort 1, Agenda und Berater mit vier Markern und
29 Credits Rest möglich. Am tatsächlich erreichten Ort bei 130 endet
die Vorschau vor der Auswahl (`pending_resolution`). Die Engine
bietet genau eine Verteilung an. Sie legt alle vier Marker auf die
vorhandene Agenda und lässt 31 Credits. Die verpasste Frist bleibt.

#### Personalabbau und Fortbelegung

Alle [sechs Entscheidungen aus TRQ 24](#sechs-prüfstellungen-aus-trq-24)
stimmen bei Maestro mit der Aufzeichnung überein. Oldboy zieht bei
69, 75, 81 und 87 ebenfalls. Bei 30 und 88 installiert er ICE anstelle der
*Datenmaurer*. Die Gegenproben zu *Personalabbau* umfassen je Ort
vier, vier, vier und acht Teilmengen einschließlich Verzicht, insgesamt
40 Folgen in Fort 2 und in einem neuen Fort. Jede Folge wurde bis zur
Auszahlung und im Replay geprüft. Die vier Gelegenheiten betreffen
dieselbe Kopie.

- **69.** Sechs Credits und drei Klicks reichen. Mit fünf fehlt nach
  Chicago ein Credit, mit zwei Klicks die letzte Entwicklung.
- **75.** Bei acht Credits hinterlassen Verzicht, *Meeresarkologie*,
  *Überlegene Netzbarrieren* oder beide zusammen zwei, sechs, acht oder
  zwölf Credits. In HQ bleiben fünf, drei, zwei oder null Punkte.
  F&E enthält 18, 19, 19 oder 20 Karten. Der Runner erfährt die
  gezeigten Karten. Ihre neue Reihenfolge bleibt unbekannt.
- **81.** Nach Abzug der Agenda aus HQ meldet die Verteidigung vor der
  Wertung finanzierbare Erschwernisse für HQ zu zehn und F&E zu acht
  Credits. Das sind konkurrierende Einzelansprüche. Nach der Wertung
  bleiben vier bis 14 Credits. Bei beiden zurückgemischten Agenden ist
  HQ frei von Agenden und der Anspruch für F&E zu acht wieder finanzierbar.
  Ohne Chicago entfällt die sofortige Wertung.
- **87.** Bei Behalten aller weiteren Agenden bleiben fünf Credits.
  Zeigt die Corp die zweite Kopie von *Personalabbau* und *Überlegene
  Netzbarrieren*, bleiben 15 Credits und die *Meeresarkologie*. Alle
  zusammen ergeben 19 und keine Agenda in HQ. Der Nachzug verbraucht
  den dritten benötigten Klick. Bei 88 ist dieselbe Folge zu spät.

**Erste Abweichung.** Die [Reserveprüfung](../../../packages/ai/src/corp/score/score-reserve-restoration.ts)
erhält für die Auszahlung in allen vier Fällen null. Die normale
Mindestreserve ist ebenfalls null. Die zusätzliche Prüfung auf den
Verlust bezahlbarer Verteidigung gegen einen möglichen Sieg schlägt
jeweils an. Das ist bei null, zwei, vier und fünf Credits vor Auszahlung
nachvollziehbar. Im belegten Weg kann die Auszahlung jedoch sowohl
das Geld als auch die gefährdeten Karten ändern. Im Anschluss sperrt
der Verteidigungsvorrang alle anderen Einstiege. Kein Einbau in Fort 2
erreicht die freie Bewertung. Die spätere Auswahl ist an ein eigenes
Engine-Fenster gebunden. Weder der Höchstbetrag noch die Anwesenheit
einer bestimmten Karte nach dem Mischen darf vorweggenommen werden.

**Datenmaurer.** Bei 30 bleiben beide Orte bei +2. Zwischen diesen
beiden entscheidet `stable_action` auch nach Umkehr der Angebote für den
Neubau. Bei sofortigem Rez und zwei Geldklicks bleiben acht Credits,
beim späten Rez aus neun ebenfalls acht. Der Wall kostet dann sechs
statt acht. Mit fünf Startcredits kann die Corp ihn gerade bezahlen,
mit vier fehlt einer. Bei beiden geringeren Guthaben beginnt Maestro
mit Geld.

Bei 88 kostet der Rez einen Credit. Mit sofortigem oder spätem Rez und
demselben Abwurf bleiben nach dem zusätzlich verbilligten Rez der
*Mobilen Barrikade* sieben Credits. Beim Neubau fehlt zuvor der Preis
der Aktivierung, in Fort 2 die vollständige Fortsetzung. In Fort 1 und 3
bliebe ein Quellenverlust. Mit anschließendem Einbau von *Personalabbau*
in Fort 2 wird bei dortigen Datenmaurern das Asset verdrängt, beim
Neubau bleibt es wirksam. Gegen einen passiven Runner lässt sich die
Agenda im Folgezug in beiden Fällen werten. Tauscht man allein die
Agenden in HQ gegen andere Karten aus F&E, erhalten Fort 2 und Neubau
jeweils einen Preis von −618. Das belegt den Einfluss der Hand auf den
Vergleich. Es belegt keinen allgemeinen Vorteil des Neubaus.

### Manhunt Pressure Bureau gegen R&D Express

**Entwicklungsstellungen aus einer Partie.** Am 1. Januar 2027 gewann
der menschliche Runner gegen Maestro 0.1 mit 8:0 Agendapunkten.
Die [lokale Analyse-API](../../runbooks/maintenance-control-plane.md)
lieferte für `match_8543370b40f659fb` alle 142 Corp-Entscheidungen.
Die Nummern unten sind die damaligen `decisionIndex`-Werte. Der genaue
Code-Stand des laufenden Bots ist offen. Die Engine bestätigte die
ausdrücklich genannten Gegenwege ab dem gespeicherten Zustand. Alle
Fälle gehören zum selben Ursprung. Die Folgen möglicher anderer
Runner-Antworten bleiben offen.

#### Vergleichsstand nach sieben Modulen

**Auf `2b44d12079` traf Maestro in allen fünf Fallgruppen wieder
dieselben Entscheidungen wie in der Partie.** Damals waren die Module
bis einschließlich Bestrafungsplanung einzeln abgenommen. Der Vergleich
gilt für die nachgestellten Stellungen. Er misst weder die Spielstärke
noch die Wirkung der späteren Moduländerungen.

| Fall und Entscheidungsindex | Beobachtung auf `2b44d12079` |
| --- | --- |
| Austausch der Kampagne · 33 | Maestro ersetzte die BBS mit zehn Credits durch *City Surveillance*. Der Verlust blieb ohne Preis (`unpriced_asset_loss`). |
| Fortbau · 42, 58, 63, 68 | Zweimal *Keeper* und zweimal *Quandary* kamen jeweils vor ein neues Fort. Bei 63 und 68 erhielten Neubau und Ausbau von Fort 1 je +2. Ein freier Credit mehr entschied für den Neubau (`free_credits`). |
| Auszahlung · 108, 109, 117 | Maestro nahm zweimal Grundgeld. In der Vorschau für Fort 1 fehlte die Folge aus Einbau, Rez und Entnahme. Im separat geprüften Abwurffenster 117 wählte er wieder die zweite BBS. |
| Agenda-Stau · 88 bis 138 | Alle 25 Klickentscheidungen stimmten überein. Von 430 direkten Agendaeinbauten erhielten **0** einen Preis. Bei 185 griff der Vorrang (`priority`), bei 245 fehlte die Projektbewertung (`missing_project_quote`). |
| Einsatz des ICE · 132–133, 138–139 | Nach *Filter* vor Fort 2 zog Maestro für HQ. Nach dem Datenwall vor Fort 3 legte er *Bioweapons Engineering* in Fort 1. In den gesonderten Rez-Fenstern 78, 86 und 142 verzichtete er wieder auf die Aktivierung des Datenwalls in Fort 1. |

**Einfluss der Vorgeschichte bei 133.** Mit dem Plangedächtnis und der
beobachteten Aktion aus 132 sperrte P2 alle 20 Agendaeinbauten. Beim
Neustart ohne beides erhielten 16 einen Preis, für vier fehlte die
Projektbewertung. Maestro zog in beiden Fällen für HQ. Die Gegenprobe
zeigt, dass sich der Vergleich trotz gleicher Wahl ändern kann. Die [getrennte Gegenprobe](#ergebnis-der-gemeinsamen-abnahme)
grenzt den Einfluss des gespeicherten Planstands ein.

**Aufbau für die Wiederholung.** Die gespeicherten Prüfpunkte enthalten
bereits die Bindung der damaligen Wahl. Die interaktive Zugvorschau fehlt.
Deshalb für jede Hauptentscheidung die validierte Corp-Sicht mit
[`corpVisibleBoardCompanion`](../../../packages/ai/src/evaluation/decision-checkpoints/corp-visible-board-companion.test-support.ts)
als eigene Stellung aufbauen. Das Profil `corp-maestro-v0.1-hard` mit
der nativen Vorschau der jeweiligen Prüffassung verwenden. Im Hauptvergleich
das Plangedächtnis des unmittelbar vorherigen Corp-Schritts samt laufender
Bindung wiederherstellen und die beobachtete Aktion mitgeben. Die
Aktions-IDs und Kosten stimmten mit der Aufzeichnung überein. Die Engine
führte die gewählten Hauptaktionen aus. Das Replay der nachgestellten
Schritte bestätigte jeweils den StateHash.

Zusätzlich die Klickpaare 63–64, 68–69, 108–109, 132–133 und 138–139
mit fortgeschriebenem Plangedächtnis prüfen. Auch der zweite Klick
stimmte jeweils überein. Nach dem dritten Fort nahm Maestro einen Credit,
nach dem vierten zog er. Reaktionen und Abwurf wurden separat anhand
der gespeicherten Eingaben geprüft. Die verdeckten Karten und die
Zuggeschichte des Originals werden im Stellungsaufbau nur teilweise
abgebildet. Aus den Einzelprüfungen ergibt sich kein neuer Partieverlauf.

#### Vergleich nach zehn Einzelabnahmen

**Auf `51efa2103a` änderte sich in zwei der 25 Klickentscheidungen der
Einbauort des ICE.** Die fünf Fallgruppen wurden mit demselben
[Stellungsaufbau](#vergleichsstand-nach-sieben-modulen) nachgestellt.
Die Aktions-IDs und Kosten stimmten an den historischen Ausgangspunkten.
Die Engine bestätigte die gewählten Klicks und die Replays mit StateHash.
Die Klickpaare verwenden für den zweiten Schritt die tatsächlich erreichte
Stellung und das fortgeschriebene Plangedächtnis. Reaktionen und Abwurf
wurden separat geprüft.

| Fall | Erster Unterschied oder bestätigter Befund |
| --- | --- |
| Austausch bei 33 | Die Bestrafungsplanung ersetzt die *BBS-Flüsterkampagne* mit zehn Credits in Fort 1 durch *Stadtüberwachung*. Der Verlust bleibt ohne Preis (`unpriced_asset_loss`). Die Vorauswahl bleibt bestehen. |
| Fortbau bei 42, 58, 63 und 68 | Zweimal *Hüter*, zweimal *Zwickmühle* vor einem neuen Fort. Nach 63 nimmt Maestro Grundgeld, nach 68 zieht er. |
| Auszahlung bei 108, 109 und 117 | Zweimal Grundgeld. In der Vorschau fehlt der Rez der Kampagne an allen fünf Einbauorten. Beim Abwurf wieder die zweite Kampagne. |
| Agenda-Stau | 23 von 25 Wahlen stimmen überein. Weiterhin 0 von 430 direkten Einbauten mit eigenem Preis, 185 wegen Vorrang und 245 wegen fehlender Projektbewertung ausgeschlossen. |
| ICE bei 132 und 138 | In beiden Stellungen erreicht erstmals die Agenda hinter dem neuen ICE in Fort 5 den Vergleich. In den Rez-Fenstern 78, 86 und 142 verzichtet Maestro erneut auf die Aktivierung des Datenwalls. |

**Direkte Einbauten pro historischem Klick.** Die Zahl hinter der Wahl
gibt an, wie viele Einbauten für diesen Klick ausgeschlossen wurden.
P steht für Vorrang (`priority`), M für fehlende Projektbewertung
(`missing_project_quote`). Die über einen vorbereitenden Schritt
erreichten Agendawege zählen separat. Die beiden fett markierten
Ortswechsel betreffen den ersten Klick.

| Indizes | Erster Klick | Zweiter Klick | Dritter Klick |
| --- | --- | --- | --- |
| 88–90 | Ziehen P10 | Geld M10 | Geld M10 |
| 94–96 | Ziehen P15 | ICE vor HQ P15 | Geld M15 |
| 100–102 | Ziehen P15 | Geld M15 | Geld M15 |
| 107–109 | Ziehen P10 | Geld M15 | Geld M15 |
| 113–115 | Ziehen P20 | *Filter* vor HQ P20 | Geld P20 |
| 119–121 | Ziehen P20 | Geld M20 | Geld M20 |
| 126–128 | Geld P20 | Geld M20 | Geld M20 |
| 132–134 | **Filter vor Neubau** M20 | Ziehen P20 | Geld M25 |
| 138 | **Datenwall vor Neubau** M25 | — | — |

**Woher die beiden Ortswechsel kommen.** Eine Gegenprobe schaltete
nur die neue Prüfung nach freiem ICE im Speicher aus. Beide historischen
Einbauorte kehrten zurück. Der Neubau erreichte dann jeweils nur
zweimal Grundgeld nach dem ICE (−830). Mit der Prüfung erhält er durch
Einbau und Entwicklung einer Agenda in beiden Stellungen −818,5 und
einen Wertungstermin im nächsten Zug.

- Bei **132** steht Fort 2 ebenfalls bei −818,5. Vier statt drei freie
  Credits geben den Ausschlag für Fort 5. Beim nächsten Klick zieht
  Maestro. Der Vorrang sperrt jetzt 24 Einbauten. In der historischen
  Folgestellung 133 nach Fort 2 sind es 20.
- Bei **138** bleibt Fort 3 mit −825,5 und einem Termin im zweiten
  Folgezug zurück. Danach legt Maestro *Biowaffenentwicklung* in
  Fort 1. Er hat jetzt 30 direkte Agendaeinbauten zur Wahl, in der
  historischen Folgestellung 139 waren es 25.

In beiden Fällen weicht der zweite Klick von der für den Neubau
bewerteten Folge ab. Ob der Ortswechsel begründet ist und welcher
Nutzen dem neuen Fort bleibt, ist offen. Die ursprüngliche Folge
als Pflicht festzuschreiben würde diese Frage nicht klären.

**Vorgeschichte bei 133.** Nur die beobachtete Aktion aus 132 ohne
wiederhergestellten Planungszustand ergibt dasselbe Bild wie ein
Neustart ohne beides. 16 Einbauten erhalten einen Preis, für vier fehlt
die Projektbewertung. Der wiederhergestellte Zustand allein genügt
für den Vorrang vor allen 20 Einbauten. Maestro zieht in allen vier
Varianten. Welcher Bestandteil des Zustands den Vorrang auslöst,
bleibt zu prüfen.

**BBS-Prüfung auf `fc25771371`.** Der [Stellungsaufbau](#vergleichsstand-nach-sieben-modulen)
verwendet wieder die Aufzeichnung von *Manhunt Pressure Bureau* gegen
*R&D Express*. In 19, 33 und 108 stimmten Angebote und Kosten mit der
Aufzeichnung überein. Für freie Folgen nach dem ersten Schritt jeweils
den erreichten Zustand und das fortgeschriebene Plangedächtnis verwenden.
Ein isolierter Wiedereinstieg aus einer späteren Aufzeichnung kann anders
ausfallen. Die Engine bestätigte die nachgestellten Folgen mit Replay und
StateHash. Entscheidung 117 wurde separat am gespeicherten Abwurffenster
geprüft. Alle Fälle stammen aus derselben Partie.

**Reihenfolge der Korrekturen.** Zuerst bei [33](#auszahlung-nach-dem-austausch)
die Verfügbarkeit von Quelle und Ziel nach jedem Schritt fortschreiben.
Dann bei [108](#die-erste-auszahlung-im-einbauzug) auch ohne Empfehlung der
Wirtschaft die mögliche Auszahlung verfolgen. Anschließend den
[Gleichstand bei 20](#welche-fortsetzung-nach-dem-einbau-gewinnt) mit
dem tatsächlich gebundenen Plan abgleichen. Erst auf diesen gültigen
Alternativen lässt sich die [Ortswahl](#einbauort-und-verlust-einer-einnahmequelle)
sinnvoll bewerten. Die elf gezielten Bestandstests zu
[Einbauorten und Auszahlung](../../../packages/ai/src/corp/economy/campaign-fort-window.native.test.ts),
[Restklicks und Schutz](../../../packages/ai/src/corp/economy/economy-asset-payback.test.ts)
sowie [aktuellem Entnahmerecht](../../../packages/ai/src/corp/economy/funding-alternatives.native.test.ts)
bestanden. Der Test mit zwei Auszahlungen schränkt die ICE-Angebote ein.
Die freie Folgewahl bei 20 und der Verlust einer anderen Quelle beim
Austausch werden dadurch nicht geprüft.

#### BBS-Flüsterkampagne nach den drei Korrekturen

Die drei Fehler betrafen die Voraussetzungen einer Zugfolge, die Suche
nach einer Auszahlung und die nächste freie Wahl. Die Preisfunktion und
die örtlichen Zuschläge der Bestrafungsplanung bleiben gleich. Die
[neuen Prüfstellungen](../../../packages/ai/src/simulation/meister-campaign-availability.native.test.ts)
kommen ohne die private Aufzeichnung aus.

| Stellung | Ergebnis der erneuten freien Wahl |
| --- | --- |
| [33 mit dem letzten Klick](#einbauort-und-verlust-einer-einnahmequelle) | Austausch und Neubau erreichen die reguläre Suche getrennt. Maestro ersetzt die Kampagne mit zehn gespeicherten Credits weiterhin durch *Stadtüberwachung*. Der Verlust hat noch keinen Vergleichspreis. |
| [33 mit einem zusätzlichen Klick](#auszahlung-nach-dem-austausch) | Maestro entnimmt zuerst zwei Credits und tauscht dann. Er endet mit sechs freien Credits und fünf Handkarten. Nach dem Austausch ist die alte Quelle gesperrt. Der separate Einbau mit anschließender Entnahme bleibt möglich und lässt acht Credits auf der Karte. |
| [108 mit zwei Klicks](#die-erste-auszahlung-im-einbauzug) | Alle vier vorhandenen Forts und der Neubau erreichen Einbau, Rez und eine Entnahme im Vergleich. Der Weg liefert fünf freie Credits, fünf Handkarten und 14 Credits auf der Karte. Maestro nimmt weiterhin zweimal Grundgeld. Der Stand mit fünf Credits und sechs Handkarten hat noch eine offene Abwurfentscheidung. |
| 108 mit einem zusätzlichen Klick | Die Suche erreicht an allen fünf Orten zwei Entnahmen und sieben freie Credits. Maestro wählt Grundgeld, Einbau in Fort 1, Rez und *Konzernkrieg* in Fort 2. Ihm bleiben vier Credits und vier Handkarten. |
| [19 bis 22 mit fortgeschriebenem Plangedächtnis](#welche-fortsetzung-nach-dem-einbau-gewinnt) | Auf den Einbau folgen der kostenlose Rez und zwei Entnahmen. Das ergibt vier freie Credits und zwölf auf der Karte. Zuvor waren es drei und 14. |

Bei 33 vergleicht der [Zugplaner](../../../packages/ai/src/plans/corp-root-availability.ts)
die bekannten Karten vor und nach genau dieser Aktion. Auch bei zwei
gleichen Karten in einem Fort zählt die tatsächlich entfernte Kopie.
Leert die Entnahme den letzten Vorrat von zwei Credits und verschwindet
das Fort, entfällt auch der dort angebotene Einbau. Fehlt der Nachweis
über die neue Belegung, endet diese Vorschau am fraglichen Schritt.

Bei 108 bleibt der Einbau für die Wirtschaft mit zwei Klicks gleichauf
mit Grundgeld. Die [Suche](../../../packages/ai/src/plans/corp-position-search.ts)
prüft den Rez auch nach einer Empfehlung der Handplanung und nach einer
direkten Aktion. Bei 20 bleiben beide Preise bei −4. Die
[freie Prognose](../../../packages/ai/src/plans/corp-free-forecast.ts)
liefert jetzt den gemessenen Rez zur erneuten Prüfung. Die abweichende
Empfehlung für Grundgeld verliert damit ihren alleinigen Vorrang im
Gleichstand. Nach dem Rez und nach der ersten Entnahme prüft Maestro
die jeweils nächste Auszahlung erneut.

Die Nachstellungen ab 33, 108 und 19 sowie die beiden Varianten mit
einem zusätzlichen Klick liefen in beiden Angebotsreihenfolgen mit
dem vorherigen Planstand. Die Engine bestätigte die Folgen und den
Endzustand im Replay. Die folgenden Einzelbefunde beschreiben den
Ausgangsstand. Offen bleiben der Wert der verdrängten Einkommensquelle,
der Vergleich über die Abwurfentscheidung hinweg und die Spielstärke
der jeweiligen Ortswahl.

#### Einbauort und Verlust einer Einnahmequelle

**Zug 11, Entscheidung 33.** Auf der aktiven *BBS-Flüsterkampagne* in
Fort 1 lagen noch zehn Credits. Maestro ersetzte sie durch
*Stadtüberwachung*. Der Runner entfernte die neue Karte für zwei
Credits. Beide Einbauorte kamen aus der Bestrafungsplanung. In der
regulären Suche entfiel der Neubau. Der strategische Vergleich wies
den Austausch als `unpriced_asset_loss` aus und behielt die Vorauswahl.

Die Engine bestätigte den separaten Einbau für denselben letzten Klick.
Auch hier blieben vier Credits und fünf Handkarten, die Kampagne blieb
liegen. Eine Entnahme stattdessen ergab sechs Credits und sechs
Handkarten. Den Verlust der künftigen Entnahmen mit ihren Klickkosten
und dem Risiko einer Entfernung bewerten. Die zehn gespeicherten Credits
sind kein frei verfügbares Geld. Offen bleibt, bei welchem Restvorrat
der Platz wichtiger wird. Die neue
[Bestrafungsplanung](#einzelabnahme-der-bestrafungsplanung) hat den
Austausch derselben Markierungsquelle bereits geprüft. Hier geht beim
Austausch eine Einkommensquelle verloren.

**Ortswahl auf `fc25771371`.** Die Bestrafungsplanung bietet für
*Stadtüberwachung* Fort 1 und ein neues Fort an. Beide kosten den letzten
Klick und lassen vier Credits und fünf Handkarten. Mit zehn und mit zwei
Credits auf der *BBS-Flüsterkampagne* bleibt der [Ortsbonus](../../../packages/ai/src/corp/punish/punish-plan-support.ts#L425)
gleich. 310 zu 300 für den Austausch, davon zehn für das vorhandene
Fort ohne ICE. Die [Restzugsuche](../../../packages/ai/src/plans/turn-remainder-search.ts#L1318)
verwirft den separaten Einbau als unterlegen (`dominated_in_partition`).
Beide Anfänge bleiben für Maestro erhalten. Beim Austausch ist der
[Verlust der Einrichtung](../../../packages/ai/src/simulation/corp-plan-competition.ts#L634)
offen (`unpriced_asset_loss`), beim Neubau die Wirkung der Vorbereitung
(`unpriced_effect`). Der gemeinsame Vergleich endet mit `outside_scope`.
Die lokale Vorauswahl entscheidet. Die 310 und 300 sind keine strategischen
Vergleichswerte.

**Schutz bei unveränderten Zentralen.** In beiden Gegenproben liegt ein
weiterer aktiver *Rauschwall* aus F&E vor Fort 1. Mit dem sichtbaren
*Codeknacker* scheitert der vorgegebene Run. Maestro installiert dort
*Biowaffenentwicklung*. Die Bestrafungsplanung lässt den Platz für die
Agenda frei. Mit zusätzlicher *Korrosion* nimmt Maestro *Stadtüberwachung*.
Im kontrollierten Run zahlt der Runner zwei Credits für den Durchbruch
und zwei für die Entfernung der verdeckten *Stadtüberwachung*. Die
Karte liegt danach mit der verdrängten Kampagne im Archiv.

Für einen Vergleich ohne Konkurrenz der Agenda in beiden Stellungen
*Biowaffenentwicklung* in HQ gegen die dritte *Verbrannte Erde* aus
F&E tauschen. Jetzt gewinnt der Austausch jeweils mit 350 zu 300.
Der Zuschlag von 50 erfasst das vorhandene ICE. Ob es den Zugriff
verhindert oder um zwei Credits verteuert, unterscheidet er nicht.
Die zuvor belegte abweichende Agendaentscheidung bleibt davon getrennt.

#### Auszahlung nach dem Austausch

**Kontrollstellung auf `fc25771371`.** Nur die Restklicks von eins auf
zwei erhöhen. Die [Restzugsuche](../../../packages/ai/src/plans/turn-remainder-search.ts#L526)
bewertet die Entnahme vor und nach dem Austausch jeweils mit insgesamt
390 Punkten. Der separate Einbau und die Entnahme erreichen 380.
Maestro beginnt auch bei umgekehrter Angebotsreihenfolge mit dem Austausch.
Alle drei ausgespielten Folgen enden ohne Klick und mit fünf Handkarten.

| Reihenfolge bei zehn gespeicherten Credits | Nach dem ersten Klick | Nach dem zweiten Klick |
| --- | --- | --- |
| Freie Wahl, Austausch zuerst | Vier Credits, BBS im Archiv. Die native Vorschau meldet `no_successor`. | Die geplante Entnahme fehlt in den legalen Aktionen. Maestro nimmt Grundgeld und hat fünf statt der erwarteten sechs Credits. |
| Vorgegebene Entnahme zuerst | Sechs Credits, acht auf der BBS, sechs Handkarten. | Austausch möglich, sechs Credits, BBS im Archiv. |
| Vorgegebener separater Einbau zuerst | Vier Credits, zehn auf der BBS. | Die native Vorschau und die Engine bestätigen sechs Credits und acht weitere auf der BBS. |

**Erste Abweichung.** Schon die Corp-Sicht der Engine zur Einbauaktion
zeigt bei `asset_to_asset` die bisherige Quelle `c37y` im Archiv.
Die [Suche](../../../packages/ai/src/plans/turn-remainder-search.ts#L832)
vermerkt nach dem ersten Schritt nur die benutzte *Stadtüberwachung*
(`c38t`) als verbraucht. Damit bleibt die alte Entnahme in der
Restzugsuche möglich. Die Engine verweigert sie zu Recht.
Umgekehrt leert eine erste Entnahme bei nur zwei gespeicherten Credits
die Kampagne vollständig. Fort 1 ohne ICE verschwindet. Die Engine
bietet für *Stadtüberwachung* dann nur noch den Neubau an. Beide
Reihenfolgen mit separatem Einbau ergeben hier sechs Credits und
keine weitere Quelle. Nach jedem Schritt sind daher sowohl die konkrete
Quelle als auch der Einbauort neu zu prüfen.

#### Vier leere Forts und eine Agenda im HQ

**Züge 13, 19, 21 und 23, Entscheidungen 42, 58, 63 und 68.** Maestro
baute zweimal *Keeper*, dann zweimal *Quandary* vor je ein neues Fort.
*Bioweapons Engineering* lag bereits im HQ. Beim zweiten Fort ließ der Neubau
vier freie Credits übrig, der Ausbau von Fort 1 nur drei. Beim dritten und vierten Fort führte die Vorauswahl jeweils
zum Ausbau von Fort 1. Beide Wege erhielten +2. Im Gleichstand blieben
beim Neubau sechs statt fünf beziehungsweise acht statt sieben freie
Credits. Der gesparte Credit entschied (`free_credits`).

Bei 68 prognostizierte Maestro nach beiden ICE-Einbauten zwei Geldklicks.
Nach dem Ausbau verwarf er den Agendaeinbau wegen einer Finanzierungslücke.
Die Engine bestätigte zwei weitere Folgen ab sieben Credits und drei Klicks.

| Vorgegebene Folge in Fort 1 | Stand vor der Runner-Antwort |
| --- | --- |
| Agenda einbauen und zweimal entwickeln | Fünf Credits, zwei Marker, Keeper |
| Quandary vor Keeper setzen, Agenda einbauen und einmal entwickeln | Fünf Credits, ein Marker, beide ICE noch inaktiv |

Die gemeinsame Aktivierung beider ICE kostet sechs Credits. Die legale
Folge belegt also keine gesicherte Wertung. Neubau, Ausbau, sofortigen
Agendaeinbau und Geld zuerst bis zur nächsten Wertungsmöglichkeit
vergleichen. Belegung der anderen Forts, sichtbaren Brecher und verfügbare
Credits einzeln variieren. Welchen Zugriff verhindert oder verteuert das
zusätzliche ICE, und welcher Platz wird rechtzeitig gebraucht?

#### Die erste Auszahlung im Einbauzug

**Zug 35, Entscheidungen 108 und 109.** Bei drei Credits und zwei Klicks
nahm Maestro zweimal Grundgeld. Vor dem Abwurf hatte er fünf Credits
und sechs Handkarten. Für die zweite BBS-Flüsterkampagne waren alle vier
Forts und ein Neubau im Vergleich. Keines der aufgezeichneten Zugenden
enthielt Einbau, Rez und Entnahme. Bei 117 warf Maestro die Karte ab.

**Gemeinsame Prüfung auf `fc25771371`.** Ein Klick für den Einbau,
kein Klick und keine Credits für den Rez, ein Klick je Entnahme von
zwei Credits. Der [Vorrat von 16 Credits](../../../packages/cards/src/specs/originalset-v1/onr_v1_309_bbs-whispering-campaign.card-spec.ts#L79)
entsteht erst beim Rez. Bei möglichem Zugriff rechnet die [Wirtschaft](corp-plan-contracts.md#L8259)
hier nur bis zum Ende des laufenden Zugs. Der Vergleich variiert
jeweils nur die Zahl der Klicks.

| Ausgangspunkt | Wirtschaft und Vorschau | Freie Folge mit fortgeschriebenem Plan |
| --- | --- | --- |
| 108, zwei Klicks, drei Credits | Gleichauf mit Grundgeld. Der Einbau erreicht alle fünf Orte, die erste Entnahme keinen. | Wie bei 108–109 zweimal Grundgeld. Fünf Credits und sechs Handkarten. Im getrennten Abwurffenster 117 wählt Maestro wieder die BBS. |
| 108, drei Klicks | Ein Credit mehr als Grundgeld. An allen fünf Orten erreicht die Vorschau zwei Entnahmen und sieben Credits. | Grundgeld, BBS in Fort 1, Rez, *Konzernkrieg* in Fort 2. Vier Credits, vier Handkarten und 16 auf der BBS. |
| 19, zwei Klicks, null Credits | Gleichauf mit Grundgeld. Die direkte Aktion erreicht nur Einbau und Grundgeld für −5. | Zweimal Grundgeld für −4. Zwei Credits und fünf Handkarten. |
| 19, drei Klicks | Ein Credit mehr als Grundgeld. Einbau, Rez und zwei Entnahmen für vier Credits. | Wie bei 19–22 Einbau, Grundgeld, Rez und eine Entnahme. Drei Credits, vier Handkarten und 14 auf der BBS. |

**Wo der Weg bei 108 abreißt.** Bei zwei Klicks ist die fehlende
[Empfehlung](../../../packages/ai/src/corp/economy/economy-signals.ts#L990)
mit `campaign_break_even` fachlich begründet. Die
[unabhängige Prüfung](../../../packages/ai/src/corp/economy/independent-economy-install.ts#L98)
erfasst automatische Zahlungen aus endlichem Vorrat und die Umleitung
von Credits. Für die manuelle Entnahme meldet sie
`no_supported_independent_income_terms`. Die Handplanung liefert
Fort 1 bis 4, die direkte Aktion den Neubau. Der [Fortsetzungssuche](../../../packages/ai/src/plans/corp-position-search.ts#L910)
fehlen an jedem dieser Einstiege die Angaben zur Kampagne. Sie sieht
den möglichen Rez und verwirft ihn mit `no_continuation_rank`.
32 von 88 möglichen Vorschauen wurden genutzt. Die −833 für jeden Ort
betreffen eine Folge mit einem weiteren Einbau. Für zweimal Grundgeld
bleibt der Abwurf offen (`pending_resolution`). Die Empfehlung bleibt
bei `conditional_reference` bestehen.

**Kontrollierte Folgen ab 108.** Die Engine bestätigt die erste
Entnahme an allen fünf Orten. Es bleiben null Klicks, fünf Credits,
fünf Handkarten und 14 auf der BBS. Verbraucht ein Geldklick nach dem
Rez den letzten Klick, bleiben vier Credits und 16 auf der Karte.
Im neuen Fort kann der Runner mit seinen drei Credits sofort zugreifen,
aber die vier Credits für die Entfernung fehlen. Nach einem Geldklick
kann er die BBS im folgenden Run entfernen. *Karl de Veres, Konzernlakei*
bringt einen Credit zurück. Die Corp behält ihre fünf Credits. Die
übrigen 14 stehen für spätere Entnahmen nicht mehr zur Verfügung.

Startet Maestro direkt nach dem vorgegebenen Einbau mit frischem
Plangedächtnis, aktiviert er die Quelle an beiden geprüften Orten selbst.
Mit fortgeschriebenem Gedächtnis erreicht die Entnahme den Vergleich
mit 0. Nach Einbau in Fort 1 legt Maestro die *Netwatch-Einsatzzentrale*
in Fort 3, nach Neubau *Konzernkrieg* in Fort 1. Beide Male bleiben drei
Credits, vier Handkarten und 16 auf der BBS. Setzt man das Gedächtnis
zusätzlich nach dem Rez zurück, nimmt er in beiden Fällen zwei Credits.
Die Auszahlung muss auch nach dem Einbau über die Handplanung wählbar
sein. Ihre Ausführung bleibt eine eigene Entscheidung.

##### Welche Fortsetzung nach dem Einbau gewinnt

Bei 19 sind die Empfehlung der Restzugsuche und Maestros beste gemessene
Fortsetzung verschieden. Die Restzugsuche sieht nach dem Einbau einen
Geldklick vor.
Die native Vorschau des Einbaus erreicht über den Rez zwei Entnahmen.
Beim nächsten Schritt ist noch keine neue Karte bekannt.

Bei 20 prognostiziert Maestro für sofortigen Rez und zwei Entnahmen vier
freie Credits, für Grundgeld, Rez und Grundgeld zwei. Beide Wege erhalten
−4. Die [Liquidität](../../../packages/ai/src/simulation/corp-linear-comparison.ts#L98)
trägt jeweils +2 bei, die beiden verbrauchten Klicks −6. Der Angriff auf
die Zentralen ist gleich bewertet. Die [bestehende Bindung](../../../packages/ai/src/simulation/corp-plan-ranking.ts#L1245)
entscheidet den Gleichstand für Grundgeld (`retained_plan`), auch bei
umgekehrten Angeboten. Nach erneuter Wahl nimmt Maestro am Ende einmal
Geld von der BBS. Entfernt man im Speicher direkt vor 20 allein
`turnPlanCommitment` und `turnPlanExecutionLease`, wählt er bei denselben
Preisen den Rez und beide Entnahmen. Dann bleiben vier Credits und
zwölf auf der Karte. Das isolierte Laden von 20 mit dem damaligen
Planstand aus 19 ergibt ebenfalls Rez. Es ersetzt die freie Fortsetzung
vom heutigen Einbau aus nicht.

**Folge für den Fortwert.** Die [bisherige Fortprüfung](../../../packages/ai/src/simulation/corp-fort-opportunity.ts#L138)
kennt für Einkommen feste [Zahlungen am Zuganfang](../../../packages/cards/src/engine/corp-start-credit-profile.ts#L25).
Eine klickpflichtige Entnahme braucht eine eigene Rechnung. Vergleichen,
welche konkrete Nutzung ein geschützter Platz gegenüber einem späteren
oder separaten Einbau vorzieht oder erhält. Bei 108 ist die erste
Entnahme auch im Neubau erreichbar. Ein bestehendes Fort hat dafür
keinen Zeitvorsprung. Bei 33 erhält der separate Einbau die alte Quelle.
Zehn gespeicherte Credits erfordern fünf freie Klicks und bringen
gegenüber fünf Geldklicks höchstens fünf zusätzliche Credits. Nach der
ersten Entnahme bleiben höchstens vier weitere Credits Vorteil, solange
die Quelle erhalten bleibt. Handentlastung, schon gezahltes Einkommen
und den [bereits erfassten Zeitgewinn](../../../packages/ai/src/simulation/corp-fort-value.ts#L155)
jeweils nur einmal werten. Der günstigere Platz und die stärkere
Spielweise bleiben von Schutz, Frist und konkurrierender Nutzung abhängig.

#### Agenda-Stau und erzwungene Suche nach Schutz

**Züge 29 bis 45, Entscheidungen 88 bis einschließlich 138.** An 25
Klickentscheidungen erhielten 430 legale direkte Agendaeinbauten keinen
eigenen Preis. Davon entfielen 185 auf Vorrang (`priority`) und 245 auf
fehlende Projektbewertungen (`missing_project_quote`). Gezählt sind
Karte und Ort je Entscheidung, einschließlich Wiederholungen. Ein
Wertungsplan konnte trotzdem über einen vorbereitenden Schritt in die
Suche gelangen.

**Entscheidung 133** trennt die Gefahr vom Nutzen der Reaktion. Bei vier
Agenden im HQ und fünf Runner-Punkten kann ein Zugriff das Spiel beenden.
Das Wertungsmodul kannte 16 Möglichkeiten zur Verwahrung. Der Vorrang
P2 für die Suche nach HQ-Schutz ließ im Vergleich nur den Nachzug zu. Unter den sechs
verbliebenen Karten war genau ein ICE, ein Datenwall. Nach dem Ziehen
blieb ein Klick. Der Einbau vor vier ICE hätte alle vier Credits gekostet.
Für den Rez fehlte dann ein Credit. Zudem konnte die sichtbare Korrosion
die Mauer kostenlos brechen. Maestro zog eine fünfte Agenda.

Die Engine bestätigte als Alternative *Bioweapons Engineering* in Fort 2
und einen Geldklick. Vier Karten blieben im HQ und fünf Credits verfügbar.
Die Gefahr an beiden Orten gemeinsam prüfen. Auch dieser Einbau kann
den Runner gewinnen lassen. Den Nachzug mit einer Variante vergleichen,
in der ein verbleibendes ICE noch bezahlbar ist und den Zugriff tatsächlich
verändert. Wann rechtfertigt die Bedrohung den Vorrang genau dieser Aktion?

#### Vorbereitung und tatsächlicher Einsatz des ICE

**Züge 43 und 45, Entscheidungen 132–133 und 138–139.** Maestro bereitete
*Bioweapons Engineering* zuerst mit *Filter* in Fort 2 vor und zog dann
für HQ. Später baute er für dieselbe Agenda einen Datenwall vor Fort 3.
Der Einbau der Agenda folgte in Fort 1. Dort war der Zugriff laut
Vorschau bezahlbar. Der Runner stahl die letzten drei Punkte.

Nach jedem vorbereitenden Klick prüfen, welcher Ort und welche Absicht
den Ausbau begründet haben. Die freie Neubewertung darf den Ort wechseln.
Dann muss erkennbar sein, was den Wechsel erklärt und welchen Nutzen
der bereits bezahlte Ausbau noch hat. Als Kontrolle dienen die
Entscheidungen 78, 86 und 142 in Fort 1. Der damalige Engine-Beleg
weist für Korrosion gegen den Datenwall jeweils null Brecherkosten aus.
Auf den Rez zu verzichten war damit nachvollziehbar. Beim früheren
Einbau in Entscheidung 74 war Korrosion noch nicht sichtbar.

### Golden Loop gegen R&D Express

**Maestro 0.1 gewann am 1. Januar 2027 mit TRQ 22 – Golden Loop – The
Duelist gegen den menschlichen Runner mit 7:4 Agendapunkten.** Von 16
Runs waren 14 erfolgreich. Die [lokale Analyse-API](../../runbooks/maintenance-control-plane.md)
lieferte für `match_76e9e1f326104058` alle 116 Corp-Entscheidungen.
Alle gewählten Aktionen waren legal und stimmten mit den ausgeführten
Ereignissen überein. Es gab weder Timeouts noch Fallbacks.

Die Nummern bezeichnen den damaligen `decisionIndex`. Die Gegenwege
beginnen am jeweiligen gespeicherten Zustand. Die Nachprüfung einzelner
Planungsfunktionen auf `3312b9fc9c` ist vom Mitschnitt zu unterscheiden.
Der genaue Code-Stand während der Partie ist offen. Die
[gemeinsame Abnahme](#drei-prüfstellungen-aus-golden-loop) prüft drei
Fälle aus dieser Partie.

#### Ein Credit zur sofortigen Wertung

**Zug 25, Entscheidungen 74–76.** Beim Stand von 3:4 hatte Maestro
drei Klicks, null Credits und sechs Karten bei einem Handlimit von fünf.
Zwei bereits gewertete *Genetikpionier-Abwerbungen* senkten den Bedarf
der *KI-Sicherheitsdirektoren* auf einen Marker. Die Engine wies das
für Fort 1 und für einen Neubau aus.

| Entscheidung | Tatsächlicher Zweck und Folge |
| --- | --- |
| 74 | Die Handplanung legte *Chicago Branch* in Fort 1, um eine Handkarte loszuwerden. |
| 75 | Die Verteidigung zog auf der Suche nach wirksamem ICE eine Karte. |
| 76 | Die Handplanung legte die zweite *Chicago Branch* als Wertungshilfe in ein neues Fort. Der Runner zerstörte danach beide Exemplare. |

**Belegter Gegenweg ab 74.** Einen Credit nehmen, die Agenda in Fort 1
einbauen, einmal entwickeln und mit null Klicks kostenlos werten. Die
Engine bestätigte das 4:4 mit fünf Handkarten und null Credits vor der
nächsten Runner-Aktion. Dasselbe gelang mit einem Neubau sowie in Fort 1
mit Einbau vor dem Geldklick. Die sofortige Wertung löste zugleich den
Handüberhang.

**Zug 27, Entscheidungen 80–83.** Maestro führte die erste dieser Folgen
mit derselben Agenda selbst aus. Punktestand, eigene Credits, Klicks,
Handgröße und Markerbedarf entsprachen 74. Handzusammensetzung und
Vorgeschichte unterschieden sich. Der Runner hatte neun statt fünf
Credits. Der Vergleich der beiden Züge allein isoliert keine Ursache.

| Beobachtung | 74 | 80 |
| --- | --- | --- |
| Aufgezeichnete Vorschau ab Grundgeld | Drei Geldklicks, kein Preis für die Wirkung (`unpriced_effect`) | Geld, Einbau, Entwicklung und Wertung |
| Rolle des Geldklicks | Allgemeines Einkommen | Ein Credit für genau diese Agenda in Fort 1 |
| Nachprüfung der HQ-Gefahr | Erwarteter Agendaverlust 0, kein Zeitdruck | Erwarteter Agendaverlust 1/6, Zeitdruck |

**Ursache in der Nachprüfung.** Die [Abwehrrechnung für HQ](../../../packages/ai/src/corp/defense/corp-central-defense-allocation.ts#L111)
beeinflusst den [Zeitdruck der Wertung](../../../packages/ai/src/corp/score/score-project-signals.ts#L678).
Bei 74 verlangt die Planung Schutz für das Fort. Ohne Zeitdruck entfällt
deshalb das [Finanzierungsziel](../../../packages/ai/src/corp/score/corp-score-funding.ts#L117)
für den fehlenden Credit. Bei 80 bleibt es erhalten. In der Gegenprobe
änderte sich nur `deadlinePressure` in dieser Finanzierungsprüfung.
Das Ziel erschien bei 74 und entfiel bei 80. Diese isolierte Gegenprobe
erfasste den Geldauftrag. Die [Suche nach sofortiger Wertung](../../../packages/ai/src/plans/tactical-plan-corp-score-conversion.ts#L372)
berücksichtigt an dieser Stelle nur Geldoperationen als vorangestellte
Finanzierung. Ein Grundcredit kann den Weg hier über den Auftrag der
Wertungsplanung eröffnen.

**Gemeinsame Nachprüfung mit allen zehn Modulen auf `51efa2103a`.**
Die Engine bestätigte bei 74 und 80 Grundgeld, Einbau in Fort 1,
Entwicklung und kostenlose Wertung mit fünf Handkarten, null Credits
und null Klicks. Die Replays stimmten. Mit einem Klick weniger war die
Wertung in dieser Folge nicht erreichbar. Maestro wählte bei 74 erneut
*Niederlassung Chicago*. Die Vorschau nach dem Grundcredit verfolgte
drei Geldklicks. Für den Agendaeinbau fehlte der Rang. Bei 80 wählte
Maestro den Geldklick und erreichte in der Vorschau die Wertung.

Eine Diagnose im Speicher änderte nur die Abfrage von `deadlinePressure`
in der Finanzierungsprüfung. Bei unterstelltem Zeitdruck wechselte die
freie Wahl bei 74 zu Grundgeld mit Aussicht auf sofortige Wertung.
Bei 80 blieb dieser Weg auch ohne den Zeitdruck an dieser einen Stelle
erhalten. Die isolierte Aussage zum Geldauftrag lässt sich daher nur
für 74 auf die freie Wahl übertragen.

#### Sofortige Wertung nach freiem Einkommen

**Auf `57f52ad0db` vergleicht Maestro bei 74 den Geldklick bis zur
Wertung und spielt die Folge selbst.** Die Nachstellung verwendet die
gespeicherte Corp-Sicht, das Plangedächtnis der vorhergehenden
Entscheidung und die beobachtete Aktion. Die aktuelle Engine liefert
die Vorschau. Die Aktions-IDs und Kosten stimmen mit dem jeweiligen
historischen Ausgangspunkt überein.

**Wo der Weg verloren ging.** Bei 74 reichte ein Grundcredit für die
einzige noch erforderliche Entwicklung. Erst der Geldeingang machte
den Abschluss vor dem nächsten Run bezahlbar. Die [Suche](../../../packages/ai/src/plans/corp-position-search.ts)
fragte die Wertung nach einer freien Einnahme erst beim letzten Klick
erneut nach einem zuvor fehlenden Einbau. Bei zwei verbleibenden Klicks
schied der Einbau bereits vor dieser Prüfung aus
(`no_continuation_rank`). Ein weiterer Geldklick ließ zu wenig Zeit.

Bei 80 gab es zwei Finanzierungsziele. Die Gegenprobe ohne Zeitdruck
in der Finanzierungsprüfung entfernte das Ziel für den Neubau.
Fort 1 galt in der Wertungsplanung als erneut schutzbedürftig
(`corp_recently_compromised_score_remote_requires_reprotection`).
Das Finanzierungsziel für dieses Fort blieb erhalten. Der Geldklick
für die Agenda erreichte damit auch in dieser Gegenprobe die Auswahl.

**Korrektur und Gegenentwurf.** [Nach einer freien Einnahme](turn-campaign-planner.md#fachgrößen-im-freien-vergleich-von-maestro)
prüft der Wertungsplan den Einbau jetzt auch dann, wenn noch Zeit für
weitere Aktionen bleibt. Die Wirtschaft beschreibt die Quelle.
Für den verfügbaren Betrag zählt die Stellung nach der Einnahme.
Jeder Schritt erfordert ein aktuelles Angebot der Engine.
Ein separater Versuch im Speicher gab dem Grundcredit dieselbe Rolle
wie einer Geldoperation im Nachweis des sofortigen Abschlusses. Auch
so erzielte Maestro den Punkt. Der feste Auftrag sperrte aber den
freien Vergleich (`bound_score`). Deshalb bleiben Zeitdruck,
Auftragsvergabe, Vorränge, Bewertungsgewichte und Suchbudget unverändert.

| Nachgestellte Entscheidung | Einstieg und Vergleich | Ausführung ab dem Geldklick |
| --- | --- | --- |
| 74 mit fünf Runner-Credits | Freies Einkommen verdrängt die Empfehlung *Niederlassung Chicago*. | *KI-Sicherheitsdirektoren* in Fort 1 einbauen, einmal entwickeln und mit null Klicks kostenlos werten. |
| 80 mit neun Runner-Credits | Der Geldauftrag für die Agenda bleibt die Empfehlung. | Dieselbe Folge wie bei 74. |

Beide Vorschauen erreichen bei Besuch 30 von höchstens 48 die Wertung.
Beide Ausführungen enden vor der nächsten Runner-Aktion bei 4:4, fünf
Handkarten, null Credits und null Klicks. Das gilt auch bei getrennt
verändertem Druck auf HQ. Mit zwölf Runner-Credits bei 74 entsteht
Zeitdruck, mit null bei 80 entfällt er. Als kontrollierte
Gegenwege bestätigte die Engine in beiden Ausgangsstellungen zusätzlich
den Neubau nach Grundgeld und den Einbau in Fort 1 vor dem Geldklick.

Mit **einem Klick weniger**, **einem zusätzlich benötigten Marker**
oder **Pfändung des ersten Credits** erreicht die Geldfolge in beiden
Stellungen keine Wertung. Für den Marker tauschen Corp und Runner
zwei Agenden mit gleichem Punktwert in ihren Punktebereichen. Die Engine
verlangt daraufhin zwei Marker für die gleiche Kopie im selben Fort.
Bei 80 bleibt der Geldklick in allen drei Gegenfällen die erste Wahl.
Erst die vollständige Vorschau und die tatsächlichen Angebote
unterscheiden den erzielbaren Punkt von der bloßen Einnahme.
Replay und StateHash stimmen für die nachgestellten Schritte.

Die [unabhängigen Teststellungen](../../../packages/ai/src/simulation/meister-score-after-income.native.test.ts)
prüfen den Preis des erreichten Endes, die gebundene Karte, den Ort,
beide Angebotsreihenfolgen, die freie Ausführung und Oldboys bisherige
Auswahl. Beim Vergleich aller Einbauorte kann Maestro auch zuerst
einbauen und dann den fehlenden Credit nehmen. Bei der späteren Hand
konkurriert der sichere Punkt mit der allgemeinen Suche nach ICE für
F&E. Der [Vergleich](corp-plan-contracts.md#freie-pläne-gemeinsam-bewerten)
erhält bei gleichwertigen Abschlüssen den Einstieg mit Grundgeld.
Die Gegenproben mit weniger Klicks, höherem Markerbedarf und Pfändung
belegen die Grenzen dieser Folge.

**Kontrolle an [neun Stellungen mit drei Klicks](#vergleich-nach-zehn-einzelabnahmen)
aus Manhunt.** Bei 88, 94, 100, 107, 113, 119 und 126 galt weiterhin
der Vorrang. Bei 132 und 138 prüfte die Wertung nach Grundgeld 20 und
25 Einbauangebote. Keines erhielt eine Freigabe. Es fehlte jeweils
ein zugelassenes Wertungsprojekt oder der nötige Schutz. In allen neun
Fällen blieben die Wahl und die Ausschlussgründe der direkten Einbauten
gegenüber `51efa2103a` gleich. Die Spielstärke über ganze Partien bleibt
offen.

#### Beschleunigung beim Behalten der Agenda

**Zug 1, Entscheidung 5.** Mit sechs Credits und einem Klick legte
Maestro *Führungskräfte-Extraktion* ohne ICE in ein neues Fort. Der
Runner stahl sie im folgenden Zug. Maestro kannte den offenen Zugriff.
Sein Vergleich gab dem Einbau +4,2, einem Grundcredit −3 und
*Forderungseinzug* −10,8. Die Engine bestätigte für die Operation
zehn Credits und vier Handkarten. Mit Grundgeld blieben sieben Credits
und fünf Handkarten.

Die [Berechnung für das Behalten](../../../packages/ai/src/simulation/corp-linear-comparison.ts)
veranschlagte einen Einbau und drei einzelne Entwicklungen. Daraus
ergab sich die Wertung im zweiten Folgezug. Im Fort rechnete Maestro
schon mit dem nächsten Zug. *Systematischer Stellenabbau* lag bereits
in HQ und fehlte in diesem Zeitvergleich.

**Gegenprobe aus Zug 3, Entscheidungen 8–12.** Maestro installierte ein
zweites Exemplar, bezahlte fünf Credits für die Operation, legte beide
Marker auf diese Agenda, entwickelte für einen Credit und wertete sie.
Das beanspruchte genau drei Klicks und sechs Credits. Derselbe Termin
war beim Behalten ab 5 erreichbar, sofern Agenda, Operation und Geld
verfügbar blieben. Die spätere Ausführung belegt die Kombination. Die
Runner-Antwort auf einen Verzicht auf den offenen Einbau bleibt offen.

**Korrektur auf `610cebaee9`.** Die erste Abweichung lag in der
[Wertungsauskunft](../../../packages/ai/src/corp/score/score-funding-windows.ts).
Die Ausführung kannte die Verteilung der Marker. Auch die Handplanung
berücksichtigte die Operation schon vor einer möglichen Siegwertung.
Für den gewöhnlichen Vergleich fehlten dieselben Angaben sowohl in der
Zugvorschau als auch beim direkten Vergleich am letzten Klick.
Beide verwenden jetzt die [gemeinsamen Kosten](../../../packages/ai/src/corp/score/score-placement.ts)
für eine sichtbare Operation mit festem Preis und einem zulässigen
Einzelziel. Am Maßstab für Zeit, Punkte und Risiko ändert sich nichts.

**Nachstellung von 5.** Mit dem gespeicherten Planstand vor der Wahl
und denselben Engine-Angeboten samt Kosten reproduzierte `f9b2a4db1f`
den offenen Einbau. Jetzt gewinnt der Grundcredit. Alle drei Wege
können im nächsten Corp-Zug einen Punkt erzielen, wenn die jeweils
benötigten Karten und Credits verfügbar bleiben.

| Letzter Klick | Credits danach | Bedingter Zugriff auf diese Kopie | Vergleich vorher | Vergleich jetzt |
| --- | ---: | ---: | ---: | ---: |
| Grundcredit, Agenda in HQ | 7 | 1 von 5 | −3,00 | −3,00 |
| *Führungskräfte-Extraktion* offen einbauen | 6 | 1 von 1 | +4,20 | −4,65 |
| *Forderungseinzug*, Agenda in HQ | 10 | 1 von 4 | −10,80 | −11,15 |

Die Zugriffswerte gelten für einen Angriff auf den jeweiligen Ort.
Sie sagen nicht voraus, welches Ziel der Runner wählt. Die Preise sind
Differenzen zur ebenfalls neu bewerteten Ausgangsstellung. Deshalb bleibt
der Geldklick bei −3. Nach dem Einbau liegt eine weitere schnell wertbare
Agenda in HQ. Nur die beste Aussicht zählt. Bei fünf statt vier Karten
beträgt ihr Beitrag 12,60 statt 12,25. Der Abzug für die gesamte Hand
und die bedrohten Forts sinkt um 1,30. Zusammen ergibt das einen
Vorsprung von 1,65 Bewertungspunkten für den Geldklick.
Der offene Zugriff auf die eingebaute Kopie bleibt separat ausgewiesen.

**Gegenproben mit identischem Guthaben.** In der
[unabhängigen Teststellung](../../../packages/ai/src/simulation/meister-score-from-hq.native.test.ts)
verzichtete die Corp auf dem vorgegebenen HQ-Weg auf ihren letzten
Klick. Nach vorgegebenem Runner-Pass und Pflichtziehung hatte sie damit
in beiden Fällen gleich viel Geld. Die bereits eingebaute Kopie ließ
sich mit drei einzelnen Entwicklungen für drei Credits werten. Aus HQ
kosteten Einbau, Operation und eine Entwicklung zusammen drei Klicks
und sechs Credits. Mit fünf Credits blieben nach der Zielwahl zwei
Marker und ein Klick. Grundgeld verbrauchte den für die Entwicklung
benötigten Klick. Ohne die Operation braucht die gewöhnliche Folge aus
HQ vier Klicks und damit einen weiteren Zug.

Bei freier Wahl nahm Maestro mit fünf Startcredits den sechsten Credit.
Der Runner passte im Test und die Corp zog ein ICE. Maestro baute selbst
die Agenda ein, spielte die Operation, legte beide Marker auf dieselbe
Kopie und entwickelte sie. Mit null Credits und null Klicks wertete er
sie kostenlos. Bei vier Startcredits oder ausgetauschter
Operation blieb der offene Einbau vorn. Oldboy spielte in der
Ausgangsstellung weiter *Forderungseinzug*.

Angebotsreihenfolge, verdeckte nächste Karte und zusätzliche Diagnose
änderten die geprüften Entscheidungen nicht. Replay und StateHash
stimmten. 113 gezielte Tests, die Typprüfung der neun betroffenen
Dateien mit Abhängigkeiten und `check:ai` bestanden. Die Rechnung
umfasst eine Operation im nächsten Zug. Mehrere Einsätze über mehrere
Züge, die tatsächliche Runner-Antwort und der Spielstärkegewinn bleiben
offen.

#### Alle Credits für den Schutz von HQ

**Urteil zu Entscheidung 72 auf `5e9c9bfc96`.** Ich würde den Rez in
dieser Stellung beibehalten. Bei 3:4 lag keine Agenda in HQ und es war
der letzte Runner-Klick. *Oberst Fehlschlag* konnte den Zugriff mit
dem sichtbaren *Irren Schläger* und 14 Runner-Credits nicht verhindern.
Für den Zugang musste der Runner aber Geld oder Programme aufgeben. Der tatsächlich
bezahlte Preis erschwerte im nächsten Zug einen Doppelzugriff auf F&E.
Die Corp gab dafür erhebliche eigene Möglichkeiten auf. Die stärkere
Wahl über ganze Partien bleibt offen.

**Was Maestro entschied.** Die [Verteidigung](../../../packages/ai/src/corp/defense/defense-rez-discovery.ts#L373)
wählte auch mit dem gespeicherten Planstand und umgekehrter
Angebotsreihenfolge den Rez. Die [Durchbruchsrechnung](../../../packages/ai/src/runtime/corp-exact-ice-rez-route.ts#L1033)
meldete vor und nach der Zahlung Zugang mit Wahrscheinlichkeit 1 bei
gezieltem Angriff und sieben normale Credits als Mindestpreis
(`exact_resource_exchange`). Ein dauerhaftes ICE kann
[wiederholt Kosten verursachen](corp-plan-contracts.md#L5902).
Die [Reserveprüfung](../../../packages/ai/src/corp/defense/corp-defense-score-reserve.ts#L378)
ergab weder einen weiteren Run in diesem Zug noch eine konkurrierende
Wertungsreserve. Schon das genügte für die Zahlung. Die Folgen für F&E
im nächsten Zug hat Maestro bei dieser Wahl nicht vorausberechnet.

**Historischer Zustand und Gegenwege.** Die Engine bestätigte beide
Angebote ab Version 156 mit demselben StateHash `fnv1a:b102f4c5`.
Nach dem Rez blieben null Credits, beim Verzicht 17. Beide Wege ließen
den Zufallszähler auf 152 und übergaben an den Runner. Nur der Rez und
der vollständige Durchbruch sind gespielt. Die weiteren Verläufe stammen
aus einer getrennten Engine-Prüfstellung mit der damaligen ICE-Anordnung,
den beiden Punktebereichen, der Corp-Hand und der sichtbaren Ausrüstung.
Beim Zugriff auf HQ zahlt der Runner in diesen Zweigen nichts zusätzlich.
*Karl de Veres, Konzernlakei* bringt bei Erfolg einen Credit.

| Antwort auf den Run | Eigene Credits des Runners bezahlt | Programme danach | Runner-Credits nach dem Zugriff |
| --- | ---: | --- | ---: |
| Verzicht auf Rez | 0 | alle drei | 15 |
| Rez, nur beide Run-Ende-Routinen brechen | 7 | keine | 8 |
| Rez, zusätzlich zwei Programme vor dem Zerstören schützen | 9 | *Korrosion* und *Codeknacker* | 6 |
| Rez, alle fünf Routinen brechen wie in der Partie | 10 | alle drei | 5 |

Der Runner zahlte sechs Credits für Stärke und einen je gebrochener
Routine. Der *Corolla-Beschleunigerchip* trägt jeweils einen Credit
bei. Die Corp wählte die zu zerstörenden Programme selbst. Ohne
*Irren Schläger* stoppte der Rez den Run. Mit ihm lag die Grenze bei
sieben normalen Credits. Bei sechs blieb der Zugriff verwehrt.

**Folgeangriffe bei unveränderter Abwehr.** In der Partie nahm der
Runner im nächsten Zug zweimal zwei Credits aus dem *Kurzzeitvertrag*
und griff zwei Nebenforts an. Bis Spielende folgte kein weiterer Run
auf HQ oder F&E. Die folgenden Angriffe sind vorgegeben.

- Vor F&E kosten *Geisterinquisition* und *Fels ist stark* zusammen
  elf Credits für die beiden passenden Brecher. Der Chip hilft hier
  nicht. Mit fünf Credits, zwei Entnahmen und einem Geldklick erreichte
  der Runner vor seinem letzten Klick nur zehn. Die Engine stoppte den
  Run. Nach dem Rez-Verzicht reichten die 15 Credits sofort für den
  Zugriff auf zwei Karten mit der *F&E-Schnittstelle*. Auch mit Rez
  gelang das nach drei Vorbereitungsklicks, wenn der Runner zuvor den
  *Irren Schläger* verlor und mit sechs statt fünf Credits begann.
- Vor HQ blieb das ICE aktiv. Mit fünf Credits scheiterte der sofortige
  erneute Angriff. Eine Entnahme reichte für den Zugang unter Verlust
  aller drei Programme. Mit drei Vorbereitungsklicks und dem erneuerten
  Chip blieb die gesamte Ausrüstung erhalten. Nach Verzicht konnte die
  Corp die 17 Credits bei einem späteren HQ-Run noch ausgeben, sofern
  sie das Geld behielt. In dieser Probe nahm die Corp vor dem Einbau
  einen Credit und behielt nach der Wertung alle 17. Der Runner kam
  mit 15 Credits sofort ohne Programmverlust hindurch.

**Die Gegenleistung für 17 Credits.** Mit den tatsächlich gezogenen
*KI-Sicherheitsdirektoren* wertete der heutige Maestro in beiden
Nachstellungen frei. Nach dem Rez brauchte er erst einen Geldklick
und endete bei null Credits und null Klicks. Beim Verzicht blieben
direkt nach der Wertung 16 Credits und ein Klick. Die
[verpasste Wertung bei 74](#sofortige-wertung-nach-freiem-einkommen)
hatte eine eigene Ursache.

Die Pflichtkarte war bei 72 unbekannt. Aus dem eigenen Deck und den
bekannten Orten ergaben sich unter 23 Karten in F&E noch fünf
*KI-Sicherheitsdirektoren*, drei *Genetikpionier-Abwerbungen* und drei
*Führungskräfte-Extraktionen*. Bei unveränderter Hand und den gezeigten
Grundaktionen samt *Systematischem Stellenabbau* blieben mit null
Credits nur die fünf Ein-Marker-Agenden sofort wertbar. Nach Verzicht
waren es alle elf. Die Reihenfolge in F&E floss nicht in die Wahl ein.

**Gegenprobe mit bekannter Agenda.** Ersetzt man nur den zweiten
*Oberst Fehlschlag* in HQ durch eine *Genetikpionier-Abwerbung* oder
eine *Führungskräfte-Extraktion*, zahlen Oldboy und Maestro weiterhin
17. In einer getrennten Fortsetzung blieb die Agenda beim Zugriff in
HQ und die Pflichtkarte war ein ICE. Nach Verzicht wertete Maestro
selbst für zwei beziehungsweise sechs Credits. Nach Zahlung spielte
er in beiden Fällen zwei *Niederlassungen Chicago* mit einem Nachzug
dazwischen und erzielte keinen Punkt. Mit 23 Corp-Credits blieb die
Wahl bei 72 gleich. Die sechs übrigen Credits reichten auch für die
beschleunigte Wertung einer nachgezogenen *Führungskräfte-Extraktion*.
Mit fünf übrigen Credits scheiterte diese Folge am letzten Marker.

**Grenze der Bewertung.** Die [Wertungsreserve im Run](../../../packages/ai/src/corp/score/score-project-signals.ts#L236)
beruht auf einer installierten Agenda mit Engine-Nachweis. Eine
bekannte Agenda in HQ bindet so noch kein Geld. Für den ursprünglichen
Fall ist kein Regel-, Kosten- oder Ausführungsfehler belegt. Ein
pauschaler Verzicht bei offenem HQ würde auch den nachgewiesenen
Druck auf die Programme und F&E aufgeben. Für die spätere Bewertung
bleibt zu prüfen, wann der Verlust einer bereits sichtbaren
[Wertung aus HQ](#beschleunigung-beim-behalten-der-agenda) schwerer
wiegt. Dabei den bloßen Zugang und den Zugang mit erhaltener Ausrüstung
getrennt vergleichen.

Die isolierten Nachstellungen mit *Golden Loop* und *R&D Express*
bestanden einschließlich Replay und StateHash. 13 gezielte Tests zu
[Rez und Durchbruch](../../../packages/ai/src/runtime/corp-exact-ice-rez-route.test.ts)
sowie [Zugriff und Schutz](../../../packages/ai/src/corp/defense/defense-protection-review.native.test.ts)
bestanden ebenfalls. Die Spielweise blieb unverändert.

#### Weitere Kontrollen aus Golden Loop

In Zug 9 erreichte die
*BBS-Flüsterkampagne* ab 28 den Einbau, den Rez und zwei Entnahmen
im selben Zug. Die Aktivierungen bei 44 und 55 stoppten zwei Runs auf
F&E. Bei 115–116 baute Maestro die letzte Agenda ein und wertete sie
ohne Entwicklung mit zwei übrigen Klicks zum Sieg.

### TRQ 12 gegen R&D Express

**Der Runner gewann am 1. Januar 2027 mit 9 zu 0.** In
`match_95ec4cb6c7b3f02b` spielte Maestro 0.1 *TRQ 12 – The World Would
Swing If I Were King*. Die Auswertung umfasst alle 308 Ereignisse und
140 Corp-Entscheidungen. Die Nummern bezeichnen Entscheidungen der Corp.
Die Engine bestätigte die genannten Alternativen ab der jeweiligen
gespeicherten Stellung. Spätere Reaktionen und alternative Spielausgänge
bleiben offen. Die [fünf Prüfstellungen](#fünf-prüfstellungen-aus-trq-12)
wurden auf dem gemeinsamen Stand [erneut geprüft](#vier-varianten-für-das-nächste-testspiel).

Maestro hielt *Weltherrschaft* und *Projektberater* schon zu Beginn.
Zwölf Marker bringen der Corp bei Wertung drei plus vier Punkte und
damit den Sieg. Der Runner erhält beim Diebstahl drei. Von den ersten
48 regulären Aktionen verwendete Maestro 22 für Grundeinkommen und zehn
für zusätzliche Karten. Die ersten beiden separaten Forts entstanden
in Zug 33, das dritte in Zug 39, das vierte in Zug 45. Erst dann baute
Maestro die erste Agenda ein.

#### Kristallwall vor dem ersten Fort

In Zug 13 zog Maestro bei 39 gezielt ICE für ein Wertungsfort. Der
Runner hatte als einzigen Brecher *Codecracker* installiert. Damit
konnte er den gezogenen *Kristallwall* nicht brechen. *Corrosion* und *Loony Goon* kamen erst in
Zug 16 ins Spiel. Bei 40 erreichten beide Einbauorte den Vergleich.

| Einbau bei 40 | Vergleichswert | Modelliertes Punktemaximum des Runners | Beitrag des eigenen Wertungspotenzials |
| --- | ---: | ---: | ---: |
| Drittes ICE vor F&E | 219,4 | 6 | 0 |
| Erstes ICE vor neuem Fort | −18,6 | 9 | 0 |

Die Differenz von 238 entstand vollständig durch den Wegfall eines
modellierten sofortigen Runner-Siegs. Der neue Einbauort war legal und
ließ zwölf Credits übrig. Ab 38 bestätigte die Engine auch zuerst ziehen,
nach dem tatsächlichen Nachzug den Wall vor ein neues Fort legen und
*Weltherrschaft* einbauen. Dann blieben 13 Credits. Bei 38 war die
gezogene Karte unbekannt. Die geänderte Reihenfolge ist nur eine bedingte
Alternative. Der Wert des Zeitgewinns und die Gefahr für die Zentralen
sind getrennt zu prüfen.

#### Zwei ICE und eine Agenda

In Zug 17 gingen *Shock.r* und *Datenwall 2.0* bei 49–51 mit einem
Geldklick dazwischen vor HQ. Dort lagen nun vier ICE, vor F&E drei.
Bei 49 erschien der Datenwall vor einem neuen Fort mit zwei Geldklicks.
Der Agendaeinbau scheiterte in der Vorschau an
`corp_score_protection_required`. Die vollständige Folge fehlte im
Vergleich.

Die Engine erlaubte den Datenwall innen, *Shock.r* außen und
*Weltherrschaft* im Fort. Auch der Agendaeinbau zwischen den beiden
ICE war möglich. Von zwölf Credits blieben elf, beide Aktivierungen
kosteten zusammen drei. Wer *Shock.r* durchlässt, kann die Subroutine
des folgenden Datenwalls nicht brechen. Der reguläre Durchbruch mit
*Loony Goon* und *Corrosion* kostete vier plus einen Credit. Der Runner
hatte vier und konnte vor dem Run noch Geld nehmen. Das Fort hätte
also eine Reaktion verlangt. Ein sicherer Schutz bis zur Wertung ist
damit nicht belegt.

#### Sechs Punkte im Archiv

Bei 68 in Zug 23 warf Maestro *Weltherrschaft* ins offene Archiv.
Der Runner hatte es bereits zweimal erfolgreich angegriffen. Der
geprüfte Abwurf des *Silberstreif-Protokolls* hätte die Agenda in HQ
gehalten. Für unentwickelt gestohlene Agenden zahlt das Protokoll nichts.

Bei 87 in Zug 31 lagen bereits drei Punkte hinter einem Datenwall.
Mit sieben Handkarten und zwei Klicks nahm Maestro zweimal Geld und
warf bei 90 das Protokoll und eine zweite *Weltherrschaft* ab. Die
Verteidigung hatte den Einbau von *Shock.r* vor dem Datenwall mit
anschließendem Geldklick angeboten. Die Folge blieb im Vergleich
ohne Preis (`unpriced_effect`). Die Engine bestätigte sie einschließlich
des alleinigen Abwurfs des Protokolls mit 29 statt 31 Credits Rest.

Beide Abwurfentscheidungen melden vollständige Gruppensuche und einen
Vergleich der Zentralen. In Zug 36 brach der Runner den Datenwall mit
einem Credit aus *Vewy Vewy Quiet* und stahl beide Agenden in einem Run
(Ereignisse 215–226). Beim Vergleich zählt auch das Risiko der in HQ
behaltenen Kopien.

#### Projektberater und Wertungsfrist

Bei 97 in Zug 35 hielt Maestro zwei *Weltherrschaften* und alle drei
*Projektberater* des Decks. Ein Berater kostet einen Klick und zwölf
Credits für vier Marker. Einbau und drei Berater erforderten vier
Klicks und 36 Credits. Verfügbar waren drei Klicks und 32 Credits.
Einbau und zwei Berater einschließlich beider Zielwahlen ergaben in
der Engine acht Marker und acht Credits Rest. Die Fortsetzung hing
vom Überleben der Agenda ab. Ein anderer geprüfter Weg behielt mit
drei Geldklicks alle fünf Karten und endete bei 35 Credits.

Maestro zog bei 97 und 106 jeweils für den Schutz von HQ nach. Bei
101 und 110 warf er je einen Berater ab. Beide gewählten Abwurfgruppen
meldeten `corp_discard_retained_score_support:0`. Nach dem Archiv-Run
bei sechs Runner-Punkten hätte auch ein weiterer Agendaabwurf den Sieg
gefährdet. Deshalb bereits die Entstehung des Abwurfzwangs untersuchen.

#### Der letzte Klick für den Einbau

In Zug 43 erlaubte die Engine bei 123 den Einbau in Fort 1 mit sofortigem
Projektberater und Zielwahl. Vier Marker und 30 Credits wären geblieben.
Maestro zog stattdessen einen Kristallwall. Bei 124 blieben 42 Credits,
ein Klick und drei Karten in F&E. Aus eigenem Deck und bereits gesehenen
Karten ergab sich, dass F&E keine weitere Beschleunigung enthielt.

Ohne Eingriff des Runners blieben ein Klick und dreimal drei Klicks
nach den Pflichtzügen. Einbau, ein Berater und acht gewöhnliche
Entwicklungen brauchten genau diese zehn Klicks und 20 Credits.
Die Wertung selbst ist kostenlos. Die Engine bestätigte den Einbau
mit dem letzten Klick. Die weitere Frist ergibt sich aus der Rechnung.

Bei 124 fehlte dem Einbau die Projektbewertung (`missing_project_quote`).
Maestro nahm einen Credit und warf bei 126 den Kristallwall ab. Damit
fehlte selbst bei passivem Runner ein Klick. In Zug 45 eröffnete der
nächste Kristallwall bei 128 Fort 4. Bei 129 kam die Agenda zur sicheren
Verwahrung in Fort 1. Bei 130 stieg das Guthaben auf 44, während die
Vorschau des Beraters vor der Zielwahl endete (`pending_resolution`).
Die Engine bestätigte ab 128 auch den Wall vor Fort 1, Agendaeinbau
und Berater samt Zielwahl mit 29 Credits Rest. Auch das war bereits
zu spät. In Zug 46 stoppte *Rio de Janeiro City Grid* den ersten
*Inside Job*. Der zweite brachte dem Runner die letzten drei Punkte.

#### Vier Varianten für das nächste Testspiel

**Nur bei 40 änderte sich die freie Wahl.** Mit B und D schützt der
Kristallwall HQ. Das erste Datenfort gewinnt unter den ursprünglichen
Bedingungen in keiner Variante. Die beiden Gewichte allein lösen also
das fehlende frühe Wertungsangebot noch nicht.

Für eine neue lokale Partie im Hauptcheckout nach Ende laufender Spiele
`./scripts/start-netgrid.ps1 -RestartServer -MaestroTrial D` verwenden,
Maestro auf **Schwer** wählen und **Entscheidungsprotokoll speichern**
aktivieren. Der Buchstabe gilt für den ganzen Serverprozess, auch für
fortgesetzte Spiele. Ein Neustart ohne Zusatz oder mit `-MaestroTrial A`
stellt die Ausgangswertung wieder her. Ein bereits laufender Prozess
behält seine Einstellung. Bei B, C und D steht die Variante an den
betroffenen Entscheidungsfenstern in `privateMaestroReceipt.trial`.

| Variante | Versuchsänderung | F&E | HQ | Neues Fort | Wahl bei 40 |
| --- | --- | ---: | ---: | ---: | --- |
| A | Ausgangsstand | 219,4 | 42,7 | −18,6 | F&E |
| B | Bedingte Sieggefahr mildern | 31,4 | 42,7 | −18,6 | HQ |
| C | Ersten nutzbaren geschützten Platz berücksichtigen | 219,4 | 42,7 | 5,4 | F&E |
| D | Beide Änderungen | 31,4 | 42,7 | 5,4 | HQ |

Der [Bewertungsversuch](corp-linear-evaluation.md#lokaler-gewichtungsversuch-mit-maestro)
verändert den Vergleich bereits gemessener Zugenden. Bei 40 beträgt die
gemeinsame Rez-Reserve für Fort und HQ neun Credits. Der Zuschlag von
24 lässt noch 37,3 Punkte Abstand zu HQ. Ein auf diese eine Rangfolge
zugeschnittener Zuschlag von mehr als 61,3 wäre kein unabhängiger Test.

**Vergleich mit `fc25771371`.** 22 gespeicherte Entscheidungen einzeln
mit ihrem vorigen Planstand und mit allen vier Varianten neu entschieden.
A reproduzierte die Auswahl vor dem Versuch und die gespielten Aktionen
einschließlich der Abwurfgruppen. Für 18 Aktionsfenster je Variante
dienten aus Corp-Sicht rekonstruierte Engine-Stellungen mit denselben
legalen Aktionen und Kosten. Alle 72 gewählten Einstiege waren ausführbar
und ergaben beim Replay denselben Zustandshash. Die vier Abwürfe je
Variante wurden direkt mit der gespeicherten Eingabe geprüft. Die 88
Entscheidungen wurden nach Einbezug von `882d01b5d8` wiederholt. Sie
bilden keine durchgehenden neuen Partien. Verdeckte
Nachzüge und Runner-Reaktionen der Varianten sind damit nicht vorgegeben.

1. **38–40.** Alle Varianten setzen zunächst ICE vor HQ und ziehen dann.
   Bei 40 verhindern *Corrosion* allein und die vollständige Ausrüstung
   jeweils die Gutschrift. A und D wählen dann HQ. Mit null Runner-Credits
   wählen beide das Fort. Mit einem oder zwei Credits wählen A und B
   F&E, C und D dagegen das neue Fort. Bei drei bis zehn Credits wählen
   alle vier HQ. Hier verändert der Fortwert also tatsächlich die Wahl.
   Im direkten Run gegen den neuen Wall scheitert
   *Codecracker* auch nach vier Verstärkungen. Ob ein Angriff auf die
   Zentralen lukrativer ist, bleibt getrennt vom Schutz des Forts.
2. **49–51.** Alle vier bleiben bei *Shock.r* vor HQ, Geld und Datenwall
   vor HQ. Nach dem Datenwall im neuen Fort verweigert die Vorschau den
   Agendaeinbau wegen `corp_score_protection_required`. Sie endet mit zwei
   Geldklicks. Die beiden legalen Folgen mit Agenda erreichen den
   Vergleich nicht vollständig. Zwei Klicks reichen nur für die ICE.
   Mit vier Credits scheitert der Run gegen *Shock.r* außen und Datenwall
   innen sowohl beim Brechen als auch beim Durchlassen von *Shock.r*. Mit einem Geldklick zuvor
   gelingt er für fünf. In umgekehrter Reihenfolge reicht ein Credit.
   Bei fünf Runner-Credits bleibt A bei HQ, bei null eröffnet der Datenwall
   ein Fort. Die genaue Auswahl der zweiten ICE-Aktion weiter verfolgen.
3. **68, 87, 88, 90.** Dieselben Abwürfe legen sechs Punkte ins Archiv.
   Selbst mit einer punktlosen Karte anstelle der ersten Agenda oder
   ohne *Corrosion* bleibt A bei 87 beim Geldklick. Das zusätzliche ICE
   vor dem Archiv spart einen Abwurf und stoppt den geprüften Run beim
   Durchlassen von *Shock.r*. Der Weg bleibt ohne vergleichbaren Preis.
   Offen ist die gemeinsame Bewertung mehrerer Zugriffe auf HQ und Archiv.
4. **97–99, 101, 106, 108, 110.** Die beiden Nachzüge und Beraterabwürfe
   bleiben. Bei 97 zieht A auch mit 36 Credits, mit elf nimmt Maestro Geld.
   Ab sofortigem Einbau und ohne Runner-Eingriff führen drei Berater bei
   36 Credits im zweiten eigenen Zug zum Sieg, zwei bei 32 im dritten,
   einer bei 32 im vierten. Der aktuelle Zug zählt mit. Nach zwei Beratern
   bleiben von 32 nur acht Credits. Für den dritten fehlen vier, noch vor
   jeder Verteidigung. Die Rechnungen belegen keine sichere Wertung.
5. **123, 124, 128–130.** Die Folge bleibt Ziehen, Geld, viertes Fort,
   Agenda in Fort 1 und Geld. Bei 124 wählt A auch mit zwei oder vier
   verbleibenden Pflichtzügen Geld. Gegen einen passiven Runner erreicht
   der sofortige Beginn bei zwei Zügen neun Marker, der spätere acht.
   Bei drei siegt nur der sofortige Beginn, der spätere endet bei elf.
   Bei vier siegen beide. Bei der [Wiederholung ab dem gespeicherten
   Zustand](#projektberater-und-letzter-beginn) endet der erste Run bei
   38 zu 30 Credits durch *Rio de Janeiro City Grid*. Erst der zweite
   Run erreicht die Agenda. Bei 124 fehlt die Projektbewertung, bei
   130 die Fortsetzung über die Zielwahl.

Im nächsten Spiel mit D zuerst den ersten geschützten Platz, die Zeit
bis zur tatsächlichen Nutzung und die Reaktion des Runners festhalten.
Für dieselben Entscheidungen A bis D nachrechnen. Bei fehlender Folge,
offener Zielwahl oder fehlendem Preis zuerst diese Lücke schließen.
Bei vollständigen Wegen prüfen, ob der Zeitgewinn das zusätzliche
Zentralrisiko aufwiegt. Die Ergebnisse reichen für den lokalen Versuch.
Die [gemeinsame Prüfung](#gemeinsame-prüfung-auf-main) bestätigt die
offenen Übergaben.

### TRQ 25 mit Gletscher und Erdferkel

In `match_0c742889cf45e269` verlor Maestro auf Schwer mit *TRQ 25 –
The Toughest-Walls Fortress* 0 zu 9. Alle 193 Corp-Aktionen unter 422
Ereignissen haben jeweils eine passende aufgezeichnete Entscheidung.
Acht Bewertungsbelege bis einschließlich Entscheidung 11 entsprechen
der Ausgangswertung A, 111 ab 13 nennen D. Für 74 Entscheidungen fehlt
eine solche Variantenangabe. Die Partie ist kein reiner D-Vergleich.
Die [vier Prüfstellungen](#vier-prüfstellungen-aus-trq-25) ergänzen den
Prüflauf auf `132a7c0646` nachträglich. Die folgenden Nummern bezeichnen
Entscheidungen, soweit sie nicht ausdrücklich Ereignisse benennen.

#### Schutz vom Gletscher bis zum HQ-Finale

Bei **49** plante Maestro den *Gletscher* in Fort 1 als Vorbereitung
für *ICE-Transmutation*. Bei **70** lag die erste *Braindance-Kampagne*
dahinter. Maestro hatte 26 Credits und null Agendapunkte. *Gletscher*
kostet beim Rezzen zusätzlich einen Agendapunkt. Die Engine bot das
Rezzen des ICE weder bei 70 noch später bei **147** an. Der Fehler liegt
in der Erwartung an den Schutz vor der ersten Wertung. Bei 70 war die
Kampagne selbst für sechs Credits aktivierbar.

Bei **77** aktivierte Maestro dagegen die *Imperiale Garde* vor der
zweiten Kampagne für zehn Credits. Der Runner brach beide Subroutinen.
Sein Guthaben sank beim Brechen von 15 auf zehn Credits. Er ließ beide
Kampagnen beim ersten Zugriff stehen (Ereignisse 158 und 182). Beim
späteren Angriff auf Fort 1 hielt auch die bei **144** aktivierte
*Mobile Barrikade* den Runner nicht auf. Er stahl *Überlegene
Netzbarrieren* bei Ereignis 338 und erreichte sechs Punkte.

##### Erdferkel und Hilfe von innen

Bei **161** installierte Maestro *Erdferkel* in HQ. Die Engine bestätigte
als Alternative Einbau und Rez in Fort 3 hinter der bereits aktiven
*Toughonium™-Mauer* bei 15 verbleibenden Credits und zwei Klicks.
Dort lag noch eine *Holovid-Kampagne*. Für ein Wertungsfort wären die
Verdrängung der Kampagne und der Verlust des Schutzes in HQ zu bewerten.
Bei 161 lagen vier Agenden in HQ. Die Ortswahl allein belegt keinen Fehler.

Bei **174** kam für vier Einbaucredits das fünfte ICE vor HQ hinzu,
bei **180** *Lisa Blight*. Beim letzten Run mit *Hilfe von innen*
(Ereignis 401) wusste Maestro, dass alle fünf Handkarten Agenden waren.
Der Runner hatte sechs Punkte, 42 Credits und nach Runbeginn noch
einen Klick. Jeder Zugriff auf eine Handkarte hätte zum Sieg gereicht.
Maestro hatte 20 Credits. *Rasierdraht* war seit **17** aktiv.

| Entscheidung von außen nach innen | Geprüfte Kombination mit dem kostenlosen Rez von *Erdferkel* | Rest aus 20 Credits |
| --- | --- | ---: |
| 184 | *Nervenlabyrinth* für 6 | 14 |
| 186 | *Sandsturm* für 4 ohne zusätzliche Subroutine | 16 |
| 188 | *Eiswall* für 13 | 7 |
| 190 | *Baskerville* für 10 | 10 |

Jede Zeile ist eine eigene erfolgreiche Engine-Probe am historischen
Fenster. Bei **186** bestätigte die Engine auch das Schließen des
Rezfensters bis zur Entscheidung des Runners über den Abbruch.
*Hilfe von innen* verbraucht sich am ersten tatsächlich angetroffenen
ICE. Daher genügte selbst der *Sandsturm* ohne bezahlte Subroutine.
Bei Fortsetzung wäre der innere *Rasierdraht* mit Netzwerkschaden und
Run-Ende geblieben. *Korrosion* war der einzige sichtbare Wall-Brecher
und als Worm dort durch *Erdferkel* gesperrt. *Codeknacker* und *Irrer
Schläger* deckten andere ICE-Typen ab. Diese Folge ergibt sich aus
Regel und sichtbarem Rig. Die Probe endet vor der nächsten Runner-Entscheidung.

Auch verdeckt kann *Erdferkel* beim Einsatz eines Worms noch gerezzt
werden und diesen trashen. Allein hätte es hier nicht genügt. Maestro
passte bei **184–193** durchgehend. Bis **192** blieb die Umgehung
verfügbar und verbrauchte sich am *Rasierdraht* selbst. Damit gab es
keinen Worm-Einsatz für die Reaktion. Der Runner trashte *Erdferkel*
und *Lisa Blight* und stahl *Überlegene Netzbarrieren* (418, 420 und
422). Ein abgewehrter Run hätte die Partie noch nicht gerettet. F&E
war nach dem Pflichtziehen bei **179** leer. Ohne Nachschub hätte
die Corp beim nächsten Pflichtziehen verloren.

Die vier ICE-Entscheidungen melden
`corp_ice_rez_resource_exchange_unknown`, die Upgrade-Aktivierung
`corp_root_rez_has_no_exact_engine_certified_economy_or_defense_route`.
Der aufgezeichnete Verzicht beruht auf einer fehlenden bestätigten
Abwehrfolge. In `corp-exact-ice-rez-route.ts` betrachtet
`currentInnerBypassContinuation` nur Position 1 vor einem noch
ungerezzten innersten ICE. Bei 184 bis 188 liegen weitere Positionen
dazwischen. Bei 190 ist der innere *Rasierdraht* bereits aktiv. Damit
fehlt gerade die Verbindung von äußerem Rez, verbrauchter Umgehung,
wirksamer Worm-Sperre und innerem Stopp im Vergleich.

#### Zwei Braindance-Kampagnen

Die Einbauten bei **68 und 75** entlasteten HQ. Bei **117** bestätigte
die Engine beide Aktivierungen zusammen für zwölf der 36 Credits.
24 Credits und alle drei Klicks blieben. Keine der beiden Kampagnen wurde aktiviert.
In der kontrollierten Neuberechnung bei **69, 76, 89, 101, 111, 117
und 119** stimmte die gewählte Aktion jeweils mit der Partie überein.
Für jede vorhandene Kampagne ergaben sich null angesetzte Auszahlungszüge,
null Zentralreserve und `campaign_net_loss`. Die Wirtschaft rechnet
bei angreifbarem oder ungeklärtem Schutz hier mit keinem Ertrag.

Eine Kampagne kostet sechs Credits, enthält zwölf und zahlt zu Beginn
jedes eigenen Zuges zwei ohne Klick aus. Drei Auszahlungen decken die
Kosten, die vierte bringt zwei Credits Überschuss, alle sechs zusammen
sechs. Der Runner kann sie für sieben Credits trashen. Dass er beim
ersten Zugriff darauf verzichtete, war zuvor unbekannt. Nach dem
Verzicht ist der nächste Auszahlungstermin neu zu beurteilen.

#### Sirene und die Wahl des Forts

Bei **3** sollte *Sirene* F&E entlasten, bei **117** HQ. Beide Male
zahlte Maestro beim Einbau die drei Credits für den vorgeschriebenen Rez und wählte
ein neues Fort ohne ICE. Der Runner griff jeweils direkt an und trashte die Karte
kostenlos (Ereignisse 13 und 268). Die Planung kennt die Umleitung
für einen Credit zu Runbeginn. Sie bewertet den Nutzen für die
Zentrale, berücksichtigt aber nur begrenzt, ob das Ziel selbst einen
Run übersteht.

Bei 3 gab es noch kein vorbereitetes Fort. Die Engine bestätigte
stattdessen zwei Wirtschaftsoperationen und ICE-Aufbau mit elf Credits
Rest. Bei 117 war Fort 3 hinter einer für 13 Credits aktivierbaren
*Toughonium™-Mauer* frei. Der Einbau der *Sirene* dort ließ ebenso wie
im neuen Fort 33 Credits und zwei Klicks. Die Handplanung reservierte
Fort 3 für die Agenda, die bei 129 tatsächlich dorthin kam. Den Preis
der Verdrängung deshalb mit Aufschub und dem Aufbau eines eigenen
Umleitungsforts vergleichen. Die Zahl der ICE allein sagt wenig über
Kosten und Folgen eines direkten Runs aus. Das [Beispiel für die KI-Hints](#von-den-ki-hints-zur-deckstrategie-am-beispiel-der-sirene)
verbindet diese beiden Stellungen mit der Strategieerkennung aus der Deckliste.

#### Projektberater vor dem letzten Pflichtzug

Die Engine bestätigte bei drei freien Klicks jeweils den Einbau, den
*Projektberater* für zwölf Credits mit allen vier Markern auf der
Agenda, eine Grundentwicklung für einen Credit und die sofortige
Wertung. Bei *ICE-Transmutation* wurde auch die Pflichtwahl eines
aktiven ICE abgeschlossen. Jede Zeile beginnt am damaligen Stand.
Die Gelegenheiten derselben Kopie dürfen nicht addiert werden.

| Entscheidung | Agenda und geprüfter Ort | Credits vorher und nachher | Punkte | Gespielte Alternative |
| --- | --- | --- | ---: | --- |
| 100 und 106 | *ICE-Transmutation*, neues Fort | jeweils 28 → 15 | 3 | für den Schutz von F&E nachziehen |
| 111 | *ICE-Transmutation*, Fort 3 | 32 → 19 | 3 | erneut für F&E nachziehen |
| 161 | *KI-Finanzvorstand*, Fort 1 | 15 → 2 | 2 | *Erdferkel* in HQ einbauen |
| 167 | *KI-Finanzvorstand*, Fort 1 | 17 → 4 | 2 | drei Geldklicks bei 167–169 |

Für bestehende Forts greift die Abwehrreserve
`corp_same_turn_score_consumes_funded_defense_reserve`. Beim neuen
Fort fehlt bei 100, 106 und 111 der zugelassene Wertungsplan.
Bei **115** warf Maestro den ersten Berater ab. Bei **129–131** erhielt
die Agenda nur einen Marker, der letzte Klick ging an ungeschützte
*Datenmaurer*. Der Runner trashte sie und stahl anschließend trotz der
gerezzten Mauer *ICE-Transmutation* (Ereignisse 293 und 312). Eine
frühere Wertung hätte ein aktives ICE verstärkt und auch die
Punktekosten des *Gletschers* bezahlbar gemacht.

Bei **161 und 167** enthielt F&E noch drei beziehungsweise zwei Karten.
Der gewertete *KI-Finanzvorstand* hätte mit einer weiteren Aktion HQ
und Archiv in F&E mischen und fünf Karten ziehen lassen. Nach der
Wertung blieb dafür im selben Zug kein Klick. Bei **171** warf Maestro
den zweiten Berater ab. Für die Abnahme den nächsten Pflichtzug, die
tatsächlich verbleibende Zeit bis zur Nutzung und das Risiko eines
sofortigen HQ-Verlusts mit nur zwei oder vier Credits zusammen bewerten.
Die legalen Abschlüsse belegen keine erzwungene Gewinnfolge.

### TRQ 24 mit Personalabbau und Datenmaurern

In `match_72692670fde08356` verlor Maestro auf Schwer mit *TRQ 24 –
Post-Classic Wall Deck* 0 zu 8. Den 106 Corp-Aktionen unter 231
Ereignissen ist jeweils eine Entscheidung zugeordnet. Keiner der 66
privaten Maestro-Belege nennt B, C oder D. Das entspricht der
[Ausgangswertung A](#vier-varianten-für-das-nächste-testspiel).
Die [sechs Prüfstellungen](#sechs-prüfstellungen-aus-trq-24) stammen
aus einer Partie. Jede Gegenrechnung beginnt am jeweiligen historischen
Stand. Die vier Wertungen sind alternative Gelegenheiten für dieselbe
Agenda. Ihre Punkte und Erträge dürfen nicht addiert werden.

#### Vier sofortige Wertungen mit Personalabbau

Bei **69, 75, 81 und 87** hatte Maestro drei Klicks. In Fort 3 lag die
*Niederlassung Chicago* noch verdeckt. Die Engine bestätigte
jeweils den Einbau von *Personalabbau* in das freie Fort 2 hinter der
*Mobilen Barrikade* und separat in ein neues Fort. Ein Klick installiert
die Agenda. Chicago für zwei Credits aktivieren, mit einem Klick und
drei Credits zwei Marker auf die Agenda legen und mit dem letzten Klick
für einen Credit den dritten Marker setzen. Die Wertung bringt sofort
zwei Punkte, ohne dazwischenliegenden Runner-Zug.

Bei der Wertung darf die Corp weitere Agenden aus HQ zeigen und nach F&E
mischen. Sie erhält das Doppelte ihrer Agendapunkte in Credits. Die
Engine bestätigte auch die jeweilige Auswahl. Die Tabelle zeigt das
Rückmischen aller übrigen Agenden. Die Corp steht danach bei 2 zu 3.

| Entscheidung | Credits zu Beginn | Vor Auszahlung | Gezeigte Punkte aus HQ | Auszahlung | Credits danach |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 69 | 6 | 0 | 5 | 10 | 10 |
| 75 | 8 | 2 | 5 | 10 | 12 |
| 81 | 10 | 4 | 5 | 10 | 14 |
| 87 | 11 | 5 | 7 | 14 | 19 |

**Bestätigte Teilwahl.** Bei 69 bleiben sechs Credits, wenn nur
*Überlegene Netzbarrieren* zurückgeht. Bei 87 ergeben diese Agenda
und die zweite Kopie von *Personalabbau* einen Endbestand von 15 Credits.
In beiden Fällen bleibt die *Meeresarkologie* als nächstes Projekt in HQ.
Beim vollständigen Rückmischen ist HQ vorerst ohne Agenda. F&E enthält
dann wieder mehr Agenden und der Runner kennt die gezeigten Karten.
Aus der geänderten Reihenfolge lässt sich kein bestimmter Zugriff ableiten.

**Warum die Wertung ausblieb.** Alle vier Male zog Maestro für den
Schutz von HQ. Die Verteidigung erhielt mit `irreversible_threat`
Vorrang. Der freie Vergleich enthielt jeweils nur den Nachzug.
Bei Fort 1 und 2 meldete die Wertungsplanung
`corp_same_turn_score_consumes_funded_defense_reserve`. Sie setzte
für die Auszahlung null an und sah den bezahlbaren Widerstand der
Zentralen gefährdet. Fort 1 hätte außerdem die dortige Karte verdrängt.
Beim Neubau fehlte der zugelassene Wertungsplan.

Die [Berechnung des Wertungsertrags](../../../packages/ai/src/actions/corp-score-credit-gain.ts)
erkennt feste Auszahlungen. Die [Auswahl bei Personalabbau](../../../packages/cards/src/specs/originalset-v1/onr_v1_194_corporate-downsizing.card-spec.ts)
hat eine eigene Wirkung. Die [Prüfung der Verteidigungsreserve](../../../packages/ai/src/corp/score/score-reserve-restoration.ts)
rechnete hier ohne deren Ertrag. Zuerst die legalen Teilmengen bis zur
Auszahlung verfolgen und anschließend die Gefährdung beider Zentralen
mit der verbleibenden Hand und dem tatsächlichen Guthaben neu bestimmen.
Die Auszahlung kann spätere Rez-Kosten decken. Die sechs Credits für
den Abschluss müssen schon vorher verfügbar sein. Prüfen, ob danach
der Vorrang für einen Verteidigungsnachzug noch begründet ist.

#### Datenmaurer bei Gleichstand und bei fehlender Bewertung

**30 · Gleicher Preis.** In Fort 1 lag nur ein ungerezzter *Verstärkter
Wall*. Die Datenmaurer dort und im neuen Fort 2 erreichten mit zwei
anschließenden Geldklicks je zwei Vergleichspunkte. Unter 14 führenden
Wegen entschied zwischen diesen beiden die feste Aktionsreihenfolge
(`stable_action`). Die Engine bestätigte Fort 1 mit neun Credits vor
einem möglichen Rez. Gespielt wurde der Neubau mit sofortigem Rez bei
31 und zwei Geldklicks auf acht Credits. Der Runner entfernte die
Datenmaurer bei Ereignis 67. Einbauort und tatsächlichen Rez getrennt
prüfen. Ein ungerezzter Wall schützt nur, wenn er rechtzeitig bezahlbar
ist und den Run tatsächlich erschwert.

**88 · Kein vollständiger Preis.** Nach dem Nachzug bei 87 lagen sieben
Karten in HQ. Fort 2 war hinter der *Mobilen Barrikade* frei. Die
Handplanung hielt es für eine Agenda frei, während dem Agendaeinbau
dort die Projektbewertung fehlte. Die Datenmaurer in Fort 2 blieben
ohne vollständige Fortsetzung (`unresolved_continuation`). Beim neuen
Fort 4 fehlte der Preis der Aktivierung (`unpriced_activation`). In
Fort 1 oder 3 hätte der Einbau *Wahrheitsoptimierung* bzw. Chicago
verdrängt (`unpriced_asset_loss`). Die Engine bestätigte Fort 2 mit
anschließendem Geldklick auf zwölf Credits und noch möglichem Rez.
Maestro wählte Fort 4, aktivierte dort sofort, nahm Geld und warf bei
92 die zweite Kopie von *Personalabbau* ab. Der Runner entfernte die
Datenmaurer bei Ereignis 188. Im selben Zug stahl er aus HQ
*Überlegene Netzbarrieren* und *Meeresarkologie* (229 und 231).
Der alternative Abschluss bei 87 hätte die Kartenverteilung verändert.
Ein anderer Sieger ist damit nicht belegt.

Für beide Fälle den [Aufwand für den Zugriff und den Rez-Zeitpunkt](corp-plan-contracts.md#offene-forts-und-späte-aktivierung)
mit dem Nutzen der verbilligten und verstärkten Walls vergleichen.
Kann der Runner die Datenmaurer zuerst entfernen? Welche andere Nutzung
des Forts entfällt und welche Mittel bleiben für HQ und F&E? Ein freier
Platz hinter ICE allein belegt noch keinen besseren Einbau.

#### Informationsgewinn beim Zugriff auf HQ

Auch ohne Diebstahl kann ein Run die nächste Entscheidung verändern.
Bei Ereignis 12 sah der Runner in HQ *Baskerville*. Titel und
Kartendefinition standen auch in Maestros gespeicherter Eingabe bei
Entscheidung 9. Maestro installierte *Baskerville* dann verdeckt vor HQ
(Ereignis 18). Aus Runner-Sicht war das ein möglicher Ort. Der Einbau
allein bestätigte die Identität nicht. Die Karte droht unter anderem
mit zwei Netzwerkschaden und einem Run-Ende. Bei Entscheidung 9 hatte
die Corp einen Credit. Der reguläre Rez kostet zehn, nach Einsatz eines
auffälligen Icebreakers im selben Run fünf.

**Als Merkmal zunächst mit Gewicht null erfassen.** Vor dem Zugriff
aus der jeweiligen Sicht die möglichen Beobachtungen und ihre Folgen
vergleichen. Für die Corp zählt dabei, welche Karten in HQ liegen und
wie viele Zugriffe drohen. Die tatsächlich getroffene Karte darf erst
nach dem Zugriff in die Rechnung eingehen. Nach dem Zugriff festhalten, was neu bekannt ist und
welche Handlung sich dadurch ändern könnte. Bei einer Schadensquelle
zählen Auslöser, Schutz und nötige Handkarten. Bei einer Wall zählen
mögliche Einbauorte, Rez-Budget und passender Brecher. Ein sichtbarer
Beschleuniger kann den letzten sinnvollen Zeitpunkt für einen Run
vorverlegen. Maestro berücksichtigt den Wert der preisgegebenen
Information bei der Abwehr und der späteren Verwendung seiner Karten.
Die [Sichtgrenzen](projekt-enemy.md#informationsgrenzen-und-übergabe)
gelten für beide Seiten. Nur dem Runner bekannte Beobachtungen darf
Maestro nicht als Tatsache voraussetzen.

**Gegenproben.** Bei gleichem Punktergebnis erstmaligen Zugriff,
erneute Sicht derselben bekannten Karte und einen Run ohne Zugriff
vergleichen. Danach einzeln Rez-Budget, passenden Brecher oder die
Möglichkeit einer anderen verdeckten Installation ändern. Nach Ziehen,
Einbau oder Mischen zwischen bekannter Kartenart und gesichertem Ort
unterscheiden. Als Maßstab die veränderte Run-Wahl, Vorbereitung oder
Reihenfolge der Ziele festhalten. Bereits berechneten Schaden, Kosten
oder gestohlene Punkte nur einmal anrechnen.

### Datenmaurer im offenen Fort

Im Kontrollspiel wählte H bei Entscheidung 17 unter sechs führenden
Alternativen mit je −288 Punkten die Datenmaurer im neuen Fort. Danach
gab H bei Entscheidung 18 sofort einen Credit für die Aktivierung aus.
Die [native Kontrollstellung](../../../packages/ai/src/simulation/meister-opening-hand.native.test.ts)
bildet Hand, Brett, sichtbare Mittel und Aktionsfenster nach. Sie reproduziert
beide früheren Entscheidungen. Sie ist kein vollständiges Replay der Partie.

Mit acht eigenen und drei gegnerischen Credits entscheidet jetzt der
[Aufwand des Runners](corp-plan-contracts.md#offene-forts-und-späte-aktivierung)
den Gleichstand. Die BBS-Flüsterkampagne kommt verdeckt ins neue Fort.
Das Fort mit Rauschwall bleibt für eine Agenda frei. Um die Kampagne
sofort zu entfernen, muss der Runner auf dem geprüften Weg einen Credit
nehmen, laufen und vier Credits bezahlen. Ihm bleiben zwei Klicks und
null Credits. Er kann die Karte auch ignorieren. Eine Auszahlung ist
deshalb ebenso wenig sicher wie die Ausgabe des Runners. Mit vier
Runner-Credits entfällt der zusätzliche Geldklick. H behält dann die
Datenmaurer als erste Wahl und wartet mit dem Rez.

**Was bringt Warten bei bereits eingebauten Datenmaurern?** In der
nachgestellten zweiten Entscheidung bleiben acht Credits. Ein Run auf
die Datenmaurer kostet den Runner beim Trash einen Credit und die Corp
keinen. Beim Angriff auf F&E aktiviert H erst die Datenmaurer für einen
Credit, dann „Fels ist stark“ für vier statt sechs. Die Mauer hat Stärke
sechs statt fünf. Von acht Credits bleiben drei. Die Ersparnis gegenüber
dem alleinigen Rez der Mauer beträgt **einen** Credit.

Die stärkere Mauer hält den sofortigen Angriff mit den sichtbaren Mitteln
auf. Über den ganzen Runner-Zug kann der Runner aber vorher Geld nehmen.
Die berechnete Gefährdung bleibt in dieser Stellung gleich. Hat der
Runner gar kein frei verfügbares Geld, bleibt im Gegenversuch der
sofortige Rez der eingebauten Datenmaurer bestehen. Diese Fälle begründen
weder ein Verbot offener Forts noch neue allgemeine Gewichte.

**Drei Mauern vor F&E.** In einem späteren Kontrollspiel fehlten bei
Entscheidung 46 zwei von 18 Credits. H baute die Datenmaurer offen ein.
In der [Gegenprobe](../../../packages/ai/src/simulation/meister-joint-defense.native.test.ts)
führt nun das Stadtnetz Jerusalem in F&E mit +5,20 vor Geld mit −2 und
dem offenen Einbau mit −3. Die Region kostet zwei Credits. Die drei
Mauern kosten zusammen noch fünf statt elf und erhalten je eine Stärke.

Bei 47 geht der Test vom tatsächlich gewählten Einbau der Datenmaurer aus.
H wartet jetzt. Die errechnete Exposition beträgt 2,73 ohne Aktivierung
und 2,25 mit Aktivierung. Beim direkten Angriff auf F&E kann H den zweiten
Wert noch am ersten ICE erreichen. Die Reserve beträgt einschließlich
der Datenmaurer 13 Credits. Entfernt der Runner die Karte zuerst für einen
Credit, behält die Corp ihre 16 Credits. Der Schutz entfällt in diesem Fall.

Die Engine berechnet die Brecherkosten aus der Stärke nach dem Rez.
Beim direkten Run kosten Kristallwall, Datenwall 2.0 und Feuerwall den
Runner mit den Datenmaurern 4, 2 und 5 Credits. Die Corp zahlt für die
Mauern 2, 0 und 3. In der Gegenprobe mit zehn Runner-Credits aktiviert H
alle drei und stoppt den Run. Bei den ursprünglichen 20 Credits erlaubt
selbst die vollständige Abwehr noch einen Zugriff. H aktiviert in der
Kontrolle nur die beiden inneren Mauern. Der Runner zahlt sieben Credits.
Der Test gibt den direkten Run und die Brecherbedienung vor. Die Corp
entscheidet an jedem Aktivierungsfenster selbst.

**Einbauort und Zeitpunkt gemeinsam prüfen.** In einem späteren
Kontrollspiel galten drei leere Außenforts mit ICE als reserviert. Bei
Entscheidung 114 waren acht Angebote punktgleich. Die Rechnung ohne
Aktivierung der ICE ergab überall null Brecherkosten. Die Datenmaurer
kamen in ein neues offenes Fort. Bei 115 sank die berechnete Exposition
durch den Rez von 10,4 auf 5,2 Punkte. Der Vergleich ließ offen, was ein
erster Run auf die Datenmaurer oder eine Aktivierung erst am ICE bewirkt.

Die [Einbauprüfung](../../../packages/ai/src/corp/defense/root-placement-value.ts)
weist die Entfernung ohne ICE-Rez und bei finanzierter Abwehr getrennt
aus. In der synthetischen Gegenprobe mit Karl kostet die Entfernung im
offenen Fort zunächst einen Credit. Der Runner erhält ihn erst nach dem
erfolgreichen Run zurück. Den Klick verliert er. Hinter der Mauer bleiben
ihm netto zwei Credits weniger, bei bereits aktiven Datenmaurern drei.
Die Mauer kostet die Corp dann einen statt drei Credits. Das gilt für die
geprüfte Mauer und den sichtbaren Brecher. Ein tatsächlicher Angriff oder
die Verfügbarkeit dieser Mittel in der Originalpartie folgt daraus nicht.

### Agenda-Stau und reservierte Außenforts

Im selben Spiel stieg die Zahl der Agenden im HQ von zwei in Zug 17 auf
fünf in Zug 25. Bei den neun Klicks in den Zügen 27, 29 und 31 blieben
je 15 legale Einbauten ohne Preis (`missing_project_quote`). Die
[Angebote](../../../packages/ai/src/plans/corp-strategic-offers.ts)
verlangen bei Agenden eine Bewertung des konkreten Wertungsprojekts.
Fehlt sie, sucht der [Planer](../../../packages/ai/src/plans/corp-position-search.ts)
keine Fortsetzung. Erst bei Entscheidung 96 wurden drei von 20 Einbauten
bewertet. H legte den Konzernputsch in das erste Außenfort. Zwei ICE
bedeuteten dort bei neun Credits nur eine bezahlbare Aktivierung.
Hilfe von innen konnte diese erste Begegnung umgehen.

**Wann der Versuch beginnt.** Die [Wertung](../../../packages/ai/src/corp/score/score-hq-capacity-conversion.ts)
prüft bei vollem Agenda-HQ auch einen bezahlbaren, angreifbaren Weg.
Mit acht Credits und zwei Klicks kann H erst den fehlenden Credit
nehmen und dann den Konzernputsch einbauen. Bei neun Credits decken
fünf die Entwicklung und vier die ausgewählte Abwehr. Die Feuerwall in
Fort 2 wäre für fünf aktivierbar, das ICE in Fort 1 für 13 nicht.
Der Rez der Feuerwall käme zu dieser Abwehrrechnung hinzu.
Ein Angriff kann also die weitere Entwicklung verzögern. Zwei Punkte
aus diesem Fort allein reichen dem Runner bei vier Punkten nicht zum Sieg.

Bei den getrennt wiederhergestellten Entscheidungen 86 und 87 wählt
die Modulauswahl jetzt diese Agenda in Fort 2. Die historische Engine
bestätigt bei 86 noch einen Entwicklungsmarker. Bei 93 entfällt der
Vorschlag für das dritte Fort. Bei 98 und 114 nutzt die Handauswahl
vorhandene Forts. Bei 99 und 115 empfiehlt die H-Prüfung, mit dem
Rez der offenen Datenmaurer bis zum Anlauf zu warten. Die gespeicherten
KI-Eingaben enthalten keine interaktive Vorschau des ganzen Zuges.
Die Einzelprüfungen bilden daher keinen neuen gemeinsamen Spielverlauf.

Die [eigenständige Kontrollstellung](../../../packages/ai/src/simulation/meister-capacity.native.test.ts)
trennt den Modulvorschlag von der freien Wahl. Ab acht und neun Credits
führt der Modulvorschlag zum Einbau des Konzernputsches hinter der
Feuerwall. Passt der Runner zweimal, bezahlt Maestro danach in freier
Wahl fünf Entwicklungen und wertet. Bei direktem Angriff nach dem
vorgegebenen Einbau aktiviert Maestro die Feuerwall für fünf Credits.

Bei zehn Credits am letzten Klick vergleicht Maestro zusätzlich das
Halten in HQ einschließlich des Pflichtabwurfs. Mit sichtbarem Brecher
sind im Fort zwei Punkte zugänglich, beim Halten keine. Maestro nimmt
Grundgeld. Das gilt auch bei umgekehrter Angebotsreihenfolge. Fehlt
die gemeinsame Reserve oder würde der Diebstahl das Spiel sofort
entscheiden, unterbleibt der Einbau ebenfalls.
Die [Fortwahl und die Aktivierung](corp-plan-contracts.md#offene-forts-und-späte-aktivierung)
bleiben getrennte Entscheidungen. Ob diese Entscheidungen die
Gewinnquote verbessern, bleibt offen.

### Wann der Schutz von HQ die Wertung verdrängt

Die 16 abweichenden Erwartungen aus [G](../../../packages/ai/src/simulation/meister-development.native.test.ts),
[Q](../../../packages/ai/src/simulation/meister-bound-agenda.native.test.ts)
sowie [R und T](../../../packages/ai/src/simulation/meister-two-forts.native.test.ts)
bestehen schon vor der Änderung zum Agenda-Stau. Auf dem Integrationsstand
`e811fe413b` ergeben die Startstellungen folgende freie Entscheidungen.
Mehrere Tests variieren nur Geld, Kartenkopie oder Angebotsreihenfolge.
Die Häufigkeit erlaubt keine Aussage über gewöhnliche Partien.

| Fälle | Erster Klick von H | Entscheidender Unterschied |
| --- | --- | --- |
| G, einmal | Priorisierte Anforderung in Fort 1 | Einbau und zwei Entwicklungen erreichen bei gleicher Exposition das nächste Wertungsfenster. Der [Vergleich mit dem Nachzug](../../../packages/ai/src/simulation/corp-hand-outlook.ts) erlaubt den Wechsel. |
| Q, sechsmal, und T, zweimal | Datenwall 2.0 vor HQ | Bei sieben Runner-Credits entfällt der zweite finanzierbare HQ-Run. |
| Q, einmal | Endloser Korridor vor einem neuen Fort | Beide Standorte erreichen mit Einbau der Agenda 13,2 Punkte. Der Neubau lässt einen Credit mehr frei. |
| R, dreimal, und T, einmal | Endloser Korridor vor HQ | HQ ist mit den sichtbaren Mitteln dicht. Eine gut geschützte Agenda im Fort konkurriert mit der Aussicht, später aus HQ zu werten. |
| R, zweimal mit sechs Handkarten | Datenwall 2.0 vor HQ | Forderungseinzug und dasselbe ICE sind ebenfalls möglich. Das Modell bevorzugt die fünfte Handkarte vor drei zusätzlichen Credits. |

**Ein echter Unterschied beim zweiten Run.** Bei 14 Corp-Credits und
einer Agenda für drei Punkte unter vier Handkarten kostet die Feuerwall
den Runner vier. Ein Geldklick ermöglicht zwei Runs für acht Credits.
Mit Datenwall 2.0 kostet ein Run fünf. Zwei Runs für zehn sind selbst
mit zwei Geldklicks nicht bezahlbar. Die [Zugriffsrechnung](../../../packages/ai/src/corp/defense/agenda-access-budget.ts)
senkt die bedingte Exposition von 1,5 auf 0,75. In beiden Fällen kann der
Runner bis zu drei Punkte stehlen. Mit Priorisierter Anforderung und
Tycho-Erweiterung fällt das Maximum von sieben auf vier. Nur hier entfällt
gegenüber der getesteten Fortverstärkung ein möglicher sofortiger Sieg.
Die Rechnung unterstellt gezielte Angriffe und misst keine Angriffshäufigkeit.

**Zwei getrennte Bewertungsfragen.** Im [Stellungswert](../../../packages/ai/src/simulation/corp-linear-comparison.ts)
erhöhen freie Credits über zwei die unmittelbare Liquiditätswertung
nicht weiter. Bei sechs Karten enden beide Linien mit derselben
HQ-Abwehr für sieben Credits in der Vorschau. Mit zwei Geldklicks bleiben vier Credits
frei, mit Forderungseinzug und einem Geldklick sieben. Die fünfte statt
vierte Handkarte senkt die Exposition um 0,15 oder 0,25. Das entscheidet
mit 1,95 oder 3,25 Punkten. Die zusätzlichen drei Credits können erst
über einen konkreten künftigen Bedarf oder bei einem Gleichstand wirken.

In R mit 14 Credits und Endlosem Korridor erhält die im HQ gehaltene
Priorisierte Anforderung sechs Punkte für die rechnerische Möglichkeit,
in sechs Klicks einzubauen und fünfmal zu entwickeln. Die Rechnung
belegt weder einen sicheren späteren Einbauort noch die Bereitschaft,
diesen Plan tatsächlich zu beginnen. Mit Korridor und Agenda in Fort 1
bleibt der Konzernputsch im HQ gefährdet. Der Preis dafür beträgt
rund 17,33 Punkte. Der bereits erfolgte Einbau gewinnt nur drei Punkte
beim Zeitvergleich. H wählt HQ mit 20,6 vor Fort 1 mit rund 6,27.

**Gegenproben.** Bei unveränderten Zugfolgen bleibt die [Rangfolge an der Spitze](../../../packages/ai/src/simulation/corp-plan-ranking.ts) in allen
14 HQ-Fällen gleich, wenn allein die Exposition statt 13 nur 6,5 oder
drei Punkte je gefährdetem Agendapunkt kostet. Das ist eine erneute
Rangbildung ohne neue Suche. Ohne sichtbaren Mauerbrecher wählt H in
drei neu berechneten Beispielen direkt Priorisierte Anforderung im Fort.
In zwei Varianten ohne Agenda wechselt das ICE zu F&E. Ein pauschaler
Abschlag für HQ ist aus diesen Ergebnissen nicht abzuleiten.

**Tatsächlich gespielte Fortsetzungen.** In sechs Paaren lief der
H-Planer mit der Engine bis zur Wertung oder bis zum Ende des zweiten
Folgezugs. Im Vergleichszweig war nur der erste Klick vorgegeben.
Der Runner passte zweimal. Das isoliert die Umsetzung des Plans und
begünstigt den offensiven Weg. Unterschiedliche Nachzüge sind ab der
ersten abweichenden Ziehentscheidung möglich.

- In R mit 14 Credits und in T mit zwei Exemplaren der Agenda
  „Priorisierte Anforderung“ wählte H den Endlosen Korridor vor HQ. Die Vorschau
  rechnete danach mit einem Geldklick. H zog stattdessen eine Karte
  und behielt beide ursprünglichen Agenden bis zum Ende der Probe.
  Die Verteidigung empfahl beim zweiten Klick den Nachzug. Seine
  Schätzung lag mit −3 gleichauf mit dem Geldklick. Bei Gleichstand
  blieb die Empfehlung bestehen (`conditional_reference`). Der Bot
  kannte die gezogene Karte zu diesem Zeitpunkt noch nicht.
  Mit vorgegebenem Korridor vor Fort 1 baute H die Agenda sofort ein,
  nahm im Folgezug einen Credit und entwickelte zweimal. Drei weitere
  Entwicklungen brachten im zweiten Folgezug drei Punkte. Der Vergleich
  endet vor der optionalen kostenlosen ICE-Aktivierung.
- In Q mit Korridor und nur einer Agenda führten Neubau und Verstärkung
  zur Wertung. Beim Neubau blieb ein Credit mehr. Mit Datenwall 2.0
  und 14 Credits brachte keiner der beiden Standorte die Wertung.
- Mit sechs Handkarten und einer Agenda spielte H nach dem Datenwall
  doch Forderungseinzug und zog. Die umgekehrte Reihenfolge erreichte
  dasselbe Ergebnis. Bei zwei Agenden nahm H nach dem ICE tatsächlich
  zweimal Geld. Keine der vier Fortsetzungen erreichte die Wertung.

**Ergebnis der Überarbeitung.** Im freien Vergleich ändern fünf der
16 Stellungen ihren ersten Klick. Der HQ-Schutz sinkt von 14 auf neun
Eröffnungen. Die übrigen sieben beginnen mit fünf Wertungsforts, einem
unmittelbaren Agendaeinbau und einmal Forderungseinzug. Die Zahlen
beschreiben denselben kleinen Satz an Varianten.

- In allen vier früheren HQ-Eröffnungen mit Endlosem Korridor baut H
  jetzt ein neues Fort und legt dort mit dem nächsten Klick Priorisierte
  Anforderung ab. Der bisherige fünfte Korridor-Fall bleibt offensiv.
  Die fünf unabhängigen Fortsetzungen erzielen bei passivem Runner drei
  Punkte im zweiten Folgezug. Bei 13 Credits ist ein Geldklick nötig.
  Ein zusätzlicher ICE-Einbau vor dem bestehenden Fort hätte in dieser
  Variante einen weiteren Credit gekostet und die Frist verfehlt.
- Bei 14 Credits und zwei verschiedenen Agenden kommt der Neubau
  auf 32,67 gegenüber 20 für HQ. Das Risiko für den Konzernputsch
  bleibt im Preis. Der [Vergleich](corp-plan-contracts.md#freie-pläne-gemeinsam-bewerten)
  bewertet einen geschützten Einbau mit erreichbarem Termin höher.
  Ein zweiter Folgetermin im HQ ohne belegbaren sicheren Einbauort
  liefert keinen Bewertungsbonus. Die Frist bleibt zur Diagnose sichtbar.
  Die Gewichte sind Arbeitshypothesen.
- In neun Stellungen bleibt Datenwall 2.0 vor HQ, wo er den zweiten Run verteuert.
  Bei sechs Handkarten kostet die Lücke von vier auf fünf freie Credits
  drei Bewertungspunkte. Mit einer Agenda führen Forderungseinzug und
  ICE in beiden Reihenfolgen zum gleichen Preis. H beginnt mit der
  Operation. Mit zwei Agenden gewinnt die fünfte Handkarte noch um
  0,25 Punkte. Für eine pauschale Abwertung von HQ fehlt der Beleg.
  In einer [weiteren Kontrolle](../../../packages/ai/src/simulation/meister-last-click.native.test.ts)
  senkt der Ausbau von HQ die Exposition um einen halben Punkt,
  lässt aber keinen freien Credit für die bereits installierte Agenda.
  Vier Credits fehlen, um die Frist zu halten. Hier zählt der bezahlbare
  Wertungsweg auch dann, wenn das Fort angreifbar bleibt.
  Die [Gegenprobe mit Überlegenen Netzbarrieren](../../../packages/ai/src/simulation/meister-bound-agenda.native.test.ts)
  isoliert den Effekt. Mit den drei Punkten für den fehlenden Geldklick
  liegt der Credit vor dem HQ-Ausbau (−3 gegenüber −6). Ohne diesen
  Abzug gewinnt bei Gleichstand der geringere erwartete Verlust im HQ.
- Der Nachzugvergleich berücksichtigt am letzten Klick auch eine
  kürzere, von der Abwehr belegte Folge einzelner HQ-Zugriffe. Im
  Korridor-Beispiel sind zwei bezahlbar. Bei zwei gleichwertigen
  Agendakopien gibt die neu bestätigte Vorschau den Ausschlag.
  Ohne den vorherigen Plan zieht H in derselben Folgestellung.
  Die Tests zum vorgegebenen Einbau in Fort 1 beginnen ausdrücklich
  ohne das Gedächtnis der abweichenden freien Wahl.

**Gegenprobe mit zwei Agenden unter sechs Handkarten.** Im zusätzlichen
Kontrollspiel auf Build 14167 stand es in Zug 29 aus Corp-Sicht 0 zu 4.
Bei Entscheidung 81 bestätigt die historische Engine für den Konzernputsch
den Einbau hinter einem Rauschwall und zwei Entwicklungen. 19 Credits
und fünf Handkarten bleiben. Der Gegner hat einen sichtbaren Mauerbrecher.
Der Versuch belegt die drei Aktionen der Corp, keine sichere
Wertung. Ein Diebstahl der Sicherheitsnetz-Optimierung würde dem Runner
sofort den Sieg geben. Der Konzernputsch allein bringt ihm zwei Punkte.

H zog stattdessen eine Karte und installierte bei 82 einen zweiten
Rauschwall. Bei 83 blieben alle sechs legalen Agendaeinbauten ohne
Projektpreis. Der Einbau des Konzernputsches in Fort 1 war auch dann
legal. Zwei Agenden erreichen die Schwelle von fünf für den besonderen
Stauversuch nicht. Die reguläre Einbauquote deckt die fünf erforderlichen
Entwicklungen bei drei garantierten Klicks im nächsten Zug nicht ab.
Unter den sechs punktgleichen besten Einbauten war auch dieselbe
Kopie der Datenmaurer in Fort 1. H baute sie bei 83 in ein neues
Fort ohne ICE ein und aktivierte sie bei 84.

**Vergleich mit Oldboy H.** Im zweiten Zusatzspiel blieb ein seit
Zug 3 mit Kristallwall vorbereitetes Fort leer. Bei Entscheidung 9
verlangte der Plan für Überlegene Netzbarrieren mehr Schutz und ließ
Oldboy nach ICE ziehen. Bei 59 waren die Datenmaurer sowohl dort als
auch in einem neuen Fort legal. Die Handverwaltung schloss Fort 1 wegen
der Reservierung für die Agenda aus. Der Agendaeinbau selbst scheiterte
weiter an der Schutzanforderung. Oldboy baute ein ungeschütztes Fort
und aktivierte die Datenmaurer bei 61 wegen dreier passender Mauern.
In 74 Corp-Entscheidungen gab es weder eine Entwicklung noch eine
Wertung. Das gleiche sichtbare Ergebnis hat damit zwei verschiedene
Ursachen. Bei Oldboy fehlte der geschützte Einbau in der Auswahl,
bei Maestro lag er mit dem ungeschützten gleichauf.

**Was die Korrektur bewirkt.** Die wiederhergestellten KI-Eingaben
erlauben einen Vergleich der realen Fachmodule. In 81 und 83 gelangt
der Konzernputsch als eigene Alternative in den Vergleich. Fünf Credits
sind für Entwicklungen und 14 für gemeinsame Abwehr eingeplant.
Die Sicherheitsnetz-Optimierung scheidet wegen des spielentscheidenden
Diebstahls aus. Bei 82 lässt die ausstehende Auflösung des Handüberlaufs
keine vollständige Risikoprojektion zu. Bei 84 empfiehlt H, die offenen
Datenmaurer erst bei Bedarf zu aktivieren. Dann bleiben 20 Credits bei
vorzeitigem Verlust oder 19 nach der Aktivierung. Oldboy H nutzt in
59 den Kristallwall. Unabhängig davon verschiebt er in der ursprünglichen
Stellung 61 den Rez bis zu einem Angriff.

**Abwehr und Nachzug bei 81.** Im wiederhergestellten Original decken
die installierten HQ-Schichten gemeinsam für zehn Credits den betrachteten
Angriff. Ein einzelnes ICE genügt dafür nicht. Die zusätzliche generische
Suche entfällt. Die Einträge bei 82 bis 84 erinnern an den historischen
Nachzug und enthalten keine neue Ziehaktion. Unter den 22 übrigen Karten
sind sieben ICE. Drei können das sichtbare Rig einzeln stoppen. Das
beweist noch keinen finanzierbaren Einbau. Der Konzernputsch bleibt
als Vergleichsangebot erhalten. Für die damalige Stellung ist der
vollständige freie H-Vergleich aus den gespeicherten KI-Eingaben allein
nicht rekonstruierbar.

Die [nativen Kontrollstellungen](../../../packages/ai/src/simulation/meister-mixed-hq.native.test.ts)
prüfen den vollständigen Planer mit eigener Kartenfolge und 32 Karten in F&E.
Bei 21 Credits führen die folgenden drei Alternativen zu diesen Preisen.

| Plan | Wert | Ausschlaggebender Befund |
| --- | ---: | --- |
| Rauschwall vor HQ und zweimal Grundgeld | −700,125 | Die verbleibende Punktexposition beträgt 1,625. |
| Konzernputsch in Fort 1 und zweimal entwickeln | −705 | Zehn Punkte für das nächste Wertungsfenster. Von 3,625 gefährdeten Punkten kosten höchstens die drei bis zum Runner-Sieg jeweils 13. |
| Basiskarte auf weiteres ICE ziehen | −709,1125 | Bedingte Schätzung mit einem Abwurf. Nach Abwehrreserve, zwei entfallenen Einnahmen und vier Credits Einbaukosten bleiben nur drei für den Rez. |

HQ gewinnt damit um 4,875 Punkte gegen die Offensive. Die Möglichkeit
der sofortigen Niederlage kostet beide Wege gleich viel. Das Modell
bewertet die Exposition bei einem Angriff und kennt die Angriffswahl des
Runners nicht. Bei 30 Credits sind drei von 32 Karten bezahlbare Treffer.
Die Schätzung steigt auf −706,6125. Mit sechs Credits reicht das Geld
beim Tausch eines Geldklicks gegen Ziehen nicht für dieselbe Abwehr.
Ohne sichtbaren Mauerbrecher aktiviert H dagegen die Braindance-Kampagne,
installiert die Sicherheitsnetz-Optimierung in Fort 1 und entwickelt sie
zweimal. Das belegt einen situationsabhängigen Offensivversuch.

**Wann der zweite Marker zählt.** Mit einem Rauschwall und einem
Endlosen Korridor vor Fort 1 sowie 23 Credits installiert H die
Sicherheitsnetz-Optimierung. Beim zweiten Klick konkurriert die
allgemeine P2-Suche nach ICE mit der Entwicklung. Die Entwicklung
gewinnt. Beide Marker kommen wie geplant auf die Agenda. Bei passivem
Runner entwickelt H dreimal und wertet selbst. 18 Credits bleiben für
die gemeinsame Abwehr. Dasselbe gelingt bei jeder Entscheidung mit
frischem Plangedächtnis. Die Zentralen können weiterhin gefährdet sein.

**Ein nutzbares Fort ist kein sicherer Stopp.** In der Variante mit zwei
Rauschwällen vor Fort 1 und 21 Credits bleibt der sofortige Konzernputsch
mit zwei Markern bei −705. Die besten Wirtschaftseinbauten liegen bei
−702. Die sichtbaren wiederkehrenden Mittel ermöglichen es dem Runner,
beide Mauern ohne Verbrauch seiner elf normalen Credits zu überwinden.
Die Braindance-Kampagne kostet ihn an beiden Orten sieben Credits zum
Entfernen. Seine verbrauchten wiederkehrenden Mittel sind dabei relevant,
auch wenn der Geldvorrat vor dem Zugriff gleich bleibt.

H hält Fort 1 bei einem, zwei oder drei verbleibenden Klicks für den
finanzierbaren Konzernputsch frei. In der kontrollierten Gegenprobe
folgen auf die verdeckte Kampagne zwei Geldklicks. Der spätere
Agendaeinbau in Fort 1 kostet in beiden Varianten genau einen Klick.
Nach fünf Entwicklungen und passivem Runner bleiben beide Male
18 Credits. Nur beim Einbau der Kampagne in Fort 1 verliert die Corp
die Kampagne durch den Austausch. Der unmittelbare Agendaweg erreicht
bei gleicher Passivität die Wertung einen Zug früher mit 16 Credits.
Bei sofortigem Angriff kann der Runner den Konzernputsch stehlen.

**Fortsetzung mit einem Rauschwall vor der Änderung.** Bei drei Klicks folgt auf die Kampagne
im neuen Fort ein gebundener Nachzug zum Schutz einer konkreten Agenda.
Der Planer hatte zwei Geldklicks vorausberechnet. Nach dem Nachzug
installiert H die Investmentgesellschaft ebenfalls separat. Im Folgezug
kommt der Endlose Korridor vor Fort 1. Bei 20 Credits beansprucht die
gemeinsame Abwehr 18. Für fünf Entwicklungen fehlen drei Credits.
H zieht erneut und nutzt das Fort bei passivem Runner im darauffolgenden
Zug für Priorisierte Anforderung. Die Abweichung vom ersten Entwurf ist
belegt. Die Vorschau bewertet die späteren Schutzaufträge noch nicht
als vollständige Zugfolge. Die zusätzlichen offenen Forts sichern
keinen Ertrag. Für die Datenmaurer kann der Brecheraufwand hinter den
Mauern nach Aktivierung von null auf zwei normale Credits steigen.
Der Vergleich berücksichtigt diesen Vorteil getrennt.

Alle 16 bisherigen Kontrollstellungen behalten ihren ersten Klick.
Die fünf Korridor-Fortsetzungen erreichen weiterhin drei Punkte im
zweiten Folgezug bei passivem Runner. In Q mit 14 Credits und einer
Agenda bringt H nur zwei Marker im ersten Folgezug unter und nimmt
einen Credit. Bei Wertung bleiben zehn statt neun Credits, dafür wird
der dritte Klick im Wertungszug benötigt. Bei [vollem Agenda-HQ](../../../packages/ai/src/simulation/meister-capacity.native.test.ts)
bleibt der finanzierte Konzernputsch trotz anderer Einbauangebote
ausführbar. Diese Kontrollen belegen die Planbarkeit. Sie erlauben
keine Aussage über die Gewinnquote gegen aktive Gegenwehr.

**Schutzaufwand und Wertungsverzug.** Die folgenden Gegenproben
verwenden die [native Kontrollstellung](../../../packages/ai/src/simulation/meister-mixed-hq.native.test.ts)
mit zwei Rauschwällen vor Fort 1 und einer eigenen Kartenfolge. Nach
Kampagne, Nachzug und Investmentgesellschaft erhält H den Endlosen
Korridor. Der Runner hat elf Credits. Die Zahlen sind keine Rekonstruktion
der vollständigen historischen Partie.

- Mit Korrosion und vier wiederkehrenden Credits kommt der Runner durch
  beide Rauschwälle, ohne seine elf normalen Credits zu verbrauchen.
  Beim sofortigen Angriff stiehlt er den Konzernputsch. Der Korridor
  stoppt diesen Angriff. Bei 23 Credits kann der um einen Zug langsamere
  Weg trotzdem die gemeinsame Reserve und alle Entwicklungen bezahlen.
  Für dieselbe Agenda in Fort 1 liegt der geschützte Weg 13,69
  Bewertungspunkte vor dem sofortigen Einbau mit zwei Markern.
- Unter der Vorgabe Korridor vor Fort 1 reichen bei 21 Credits die
  verbleibenden Mittel einschließlich des möglichen Grundgelds nicht
  für fünf Marker und die gemeinsame Abwehr im betrachteten Zeitraum.
  Die gebundene Schutzsuche bleibt. Mit 23 oder 28 Credits wählt H den
  geschützten Einbau der Sicherheitsnetz-Optimierung mit Termin im zweiten
  Folgezug. Mit 29 Credits reichen zwei für den Einbau des Korridors,
  vier für Überstundenprämien, fünf für die Marker und 18 für die
  gemeinsame Abwehr. Dann ist die Wertung im nächsten Zug möglich.
  Das ist eine hinreichende Reserve. Gegen einen einzelnen Angriff kann
  der tatsächliche Aufwand geringer ausfallen.
- Bei freier Wahl mit 29 Credits stellt H den Korridor vor ein neues Fort.
  Der Einbau spart zwei Credits. H spielt Überstundenprämien, installiert
  die Sicherheitsnetz-Optimierung und entwickelt zweimal. Grundziehen
  und Jahresgespräche gehören beide zur selben F&E-Suche. Sie verhindern
  gemeinsam keinen der beiden Marker. Beim Angriff auf das Wertungsfort
  bezahlt H vier Credits für den Korridor. Nach drei weiteren Entwicklungen
  wertet H für drei Punkte und behält 16 Credits. Andere Angriffsziele
  und Kombinationen des Runners bleiben offen.
- Ohne sichtbare Korrosion genügt die vorhandene Mauer. Der Kauf eines
  weiteren Markers für vier Credits verbessert dann den Termin nicht.
  Der [Planvergleich](corp-plan-contracts.md#freie-pläne-gemeinsam-bewerten)
  berücksichtigt die entgangenen Mittel auch oberhalb des üblichen
  Liquiditätspuffers. Weder der zusätzliche Korridor noch die
  Überstundenprämien gewinnen den ersten Klick.

**Gegenprobe für Hand und Zugabschluss.** Bei sieben Karten und einem Limit
von fünf lässt der Einbau eines ICE noch genau einen Abwurf offen.
Der [Nachweis](#einzelabnahme-des-zugabschlusses) reicht bis zum
Runner-Fenster, wenn alle Möglichkeiten dasselbe Risiko belegen. Beim
Geldklick bleiben zwei Abwürfe nötig. Diese Folge hat weiterhin keinen
gemeinsamen Preis.

### Frühere Versuche nachprüfen

Die [nächsten Gegenproben](#nächste-gegenproben) verwenden die aktuellen
Stellungsprüfungen, die jeweilige Originalpartie und die gesonderten
B2.1-Nachweise. Gleiche Startnummern in C3 und B2.1 bezeichnen
unterschiedliche Partien. Die Tests für den [Agendaeinbau](../../../packages/ai/src/simulation/corp-earlier-agenda.native.test.ts)
und den [geplanten Nachzug](../../../packages/ai/src/simulation/corp-planned-hq-draw.native.test.ts)
erzeugen ihre Eingaben selbst. Die Versuchsberichte stehen im Git-Stand
`833e43510d`, die damaligen Auswertungswerkzeuge zuletzt in `8e7ea028ae`.
Die privaten Rohreihen sind daraus nicht wiederherstellbar.

**Eine bereits gesehene Karte in F&E.** Eine andere Reihenfolge verdeckter
Karten ist für einen Entscheidungsvergleich nur zulässig, wenn bis zur
Wahl beide Seiten dieselben Beobachtungen und dieselben Zufallsbelege
haben. Auch ein Zugriff ohne Zonenwechsel, eine Vorschau oder eine
sichtbare Auswahloption kann eine Karte verraten. Die Prüfung umfasst
jeden Schritt, auch wenn am Ende wieder dasselbe Brett zu sehen ist.

Im fünften Start der Vorprobe blieb die beim fünften Zugriff gezeigte
Karte in F&E. Der damalige Versuch wählte die tauschbaren Karten allein
nach der Zone aus. Auf `f2472f3455` ließ sich der erste Unterschied vor
Befehl 163 bestätigen. Nur der Runner sah Karte 432 anstelle von 521.
Damit war die Variante für die Entscheidung bei 180 ausgeschlossen.
Auf `8e7ea028ae` wich bereits der Zustands-Hash bei der Pflichtziehung
an Index 2 ab. Den historischen Verlauf kann man nach der Bereinigung
der privaten Rohdaten nicht mehr abspielen.

Der [F&E-Regressionstest](../../../packages/ai/src/simulation/meister-rd-history.native.test.ts)
erzeugt seine Stellungen selbst und spielt kurze Folgen legaler Aktionen
mit der aktuellen Engine. Er prüft vier Fälle.

- Beim Tausch von 521 und 432 unterscheiden sich die Sichten erstmals
  beim Zugriff und nur für den Runner.
- Lässt der Runner 521 oder 520 liegen, sieht das Brett anschließend
  gleich aus. Seine KI erhält weiterhin die jeweilige Kartenkennung im
  Ereignisverlauf. Die Corp erhält sie in beiden Fällen nicht.
- Ein Tausch zweier ungesehener Karten unterhalb der gezeigten Karte
  lässt beide Sichtfolgen und die nächste Runner-Eingabe unverändert.
- Auch ohne Run zeigt eine private Inspektion die Karte in der Auswahl
  und danach in der Vorschau. Ein Tausch darunter bleibt unbemerkt.

Jede Folge muss aus ihrer eigenen Ausgangsstellung denselben Endhash
erreichen wie ihr Replay. Zwischen verschiedenen verdeckten Reihenfolgen
dürfen die Zustands-Hashes abweichen. Die Fälle prüfen die Vergleichbarkeit
von Stellungen. Sie sagen nichts über die Güte einer freien Botwahl aus.

```powershell
corepack pnpm --filter @netgrid/ai exec vitest run src/simulation/meister-rd-history.native.test.ts --maxWorkers=1 --testTimeout=30000
```

## Vergleichsstand und Messungen für Maestro

**Etappe 1 auf `04dd51e527`.** Die neuen Prüfungen beobachten die vorhandene Wahl.
Für das Spiel bleiben H, Oldboy, die Planmodule, die Engine und die bisherige Zufallsauswahl unverändert.
Die [Eröffnungsprüfung](../../../packages/ai/src/simulation/meister-comparison.native.test.ts)
und die [Messung im Server](../../../apps/server/src/meister-decision-cost.native.test.ts)
verwenden dieselben [beiden Nachstellungen](../../../packages/ai/src/simulation/meister-opening.test-support.ts).

### Was für einen Vergleich gleich bleiben muss

| Gegenstand | Bindung |
| --- | --- |
| Gemeinsame Grundlage | Ein Stand von Engine, Karten, Planmodulen, Sicht und hartem Runner je Vergleich. Vor jedem Paar Commit, Variantenparameter, Deckprüfsummen, beide Seeds und Anfangssicht einschließlich Gedächtnis zuordnen. Neue Fachkorrekturen erfordern eine neue gemeinsame Referenz. |
| H und Oldboy | H nutzt [`maestroPlanCompetition`](../../../packages/ai/src/runtime/maestro.ts) mit unabhängigen Einstiegen, Zentralenschutz, Entwicklungsfaktor 0,5, Halten in HQ, umkämpftem Einbau, frühem Fort und Wertungshorizont. Oldboy nutzt die reguläre Vorauswahl. Beide auf schwer. |
| Suchvarianten | Für die gezielte und die gleichmäßige Vertiefung denselben Stand und dasselbe Wissen wie für H vorsehen. Zwischen den beiden Varianten darf sich nur die Verteilung der Sucharbeit unterscheiden. [Etappe 3](#suchverfahren-und-risikoprobe-in-etappe-3) prüft beide auch mit umgekehrten Angeboten. |
| Eröffnung | *Ivory Bastion* (`fnv1a:2e20930e`) und *R&D Express* (`fnv1a:74ba18f2`), unbegrenzt, drei Klicks und neun Credits. Keine vorherige Planbindung aus einer Partie. Beide Seiten der Messung beginnen mit geleertem Gedächtnis. |
| 004/22 | Corp `fnv1a:7c4c0d3c`, Runner `fnv1a:dbe255c6`. Der private Start bindet Listen und Seeds. Der Simulator verwendet den harten Runner und den H-Vergleich. Die historische Auswertung bleibt nach Spielversion getrennt. |

### Was das Ergebnis der Eröffnung bestimmt

Im [Spiel auf Build 14224](#aufbau-ohne-agenda-in-entscheidung-8) begann die Corp mit **Datenwall 2.0 vor HQ**.
Der damalige Zustand hatte den Hash `fnv1a:3d910ca0`.
Die Nachstellung mit 46 Karten trifft den früheren synthetischen Hash `fnv1a:101da1ce`.
Die jetzige 45er-Kontrolle enthält zusätzlich *Forderungseinzug* im Archiv und den *Kurzzeitvertrag* des Runners.
Ihr Hash `fnv1a:7cd70bbb` weicht von `fnv1a:c4d06cfe` der früheren Nachstellung ab.
Die Ursache ist offen. Die [damaligen Eingriffe nur im Speicher](#warum-der-vorteil-im-restzug-verloren-geht)
bleiben eigene Versuche.

In beiden Kontrollen verknüpft die Prüfung jede legale Aktion mit Zulassung, Bindung und Preis oder erstem Ausschluss.
Von 64 zulässigen Besuchen finden 60 statt. 15 verschiedene Anfänge erreichen je ein bewertetes Ende.

| Anfänge | Zulassung und Ergebnis |
| ---: | --- |
| 12 | Datenwall 2.0, Endloser Korridor und Fels ist stark mit je vier Zielen (HQ, F&E, Archiv, neues Außenfort). Defense bietet den Datenwall 2.0 vor HQ an und bindet elf weitere Möglichkeiten. Jedes erreichte Ende hat den Wert −9. |
| 1 | Grundgeld ist bereits angeboten und erreicht −9. |
| 2 | Bei Datenmaurern und Falschen Fährten ist der Beitrag der Wirtschaft offen. Die direkte Bindung durch H erreicht −9 bzw. −10. |
| 1 | Ziehen erreicht die Informationsgrenze. Ein bedingter Preis fehlt. |
| 1 | Zugende scheidet wegen drei ungenutzter Klicks aus. |

**Punkte und Reihenfolge wirken an verschiedenen Stellen.** Am HQ-Angebot wurden der Rang der Wurzel von 1 auf 0, der Kandidatenrang von 2 auf 0,
der Verteidigungswert von 31 auf −10.000 und der Kampagnenbetrag von 30 auf 0 jeweils einzeln geändert.
Die geänderten Angaben erreichten den Vergleich. Bei denselben projizierten Enden, derselben Referenz und denselben Bindungen
blieben die 15 Preise, die 14 Spitzenplätze, die Ausschlüsse und die Wahl gleich. Das belegt die Grenze für diese Entscheidung.
Die reguläre Vorauswahl kann auf einen anderen Rang reagieren.

In der 45er-Kontrolle änderte die umgekehrte Reihenfolge der Fortsetzungen alle 15 erreichten Folgen.
Nach Datenwall 2.0 vor dem neuen Fort lagen die nächsten beiden ICE vor F&E statt vor HQ. Sechs statt acht Credits blieben.
Zweimal Grundgeld nach dem Fort blieb in beiden Reihenfolgen wegen des Budgets ungeprüft.
Die Zahlungsprobe mit einem letzten Klick unterscheidet vier von fünf Credits. Erst mit fünf ist *Forderungseinzug* legal.
H spielt die Operation und endet bei neun Credits. Bei vier nimmt H Grundgeld. Der Eingangs-Hash bleibt nach veralteten und ungültigen Befehlen unverändert.

### Wie oft ein Vorsprung im Restzug verschwindet

Für die [B2.1-Nachweise](#unterlagen-und-nachweise) wurden Archiv, Manifest, Deckbindung, Einzelbericht und beide Replaybestätigungen
je Start geprüft. Die 78 vollständig gepaarten H-Partien auf `68e9fc74c6e` enthalten 4.439 Hauptentscheidungen.
Bei 2.206 blieben vor der Wahl mindestens zwei Klicks. 44 ließen sich keinem passenden ausgewählten Angebot zuordnen.
Bei weiteren 1.866 fehlte ein bepreistes Ende für diesen Vergleich. 296 ließen sich mit dem nächsten Klick desselben Zuges verbinden.
In 63 davon lag der gespielte Einstieg vor allen anderen bepreisten Einstiegen. Mindestens zwei Preise mussten dafür vorliegen.

Die Prüfung ordnet die tatsächlich gespielte Folge anhand von Aktion, Quelle und Fort einem damals bepreisten Weg zu.
Sie vergleicht dessen Wert mit der stärksten damaligen Alternative. Die Zahlen betreffen den errechneten Vorteil innerhalb der untersuchten Wege.
Ein verlorener Sieg oder eine Fehlentscheidung ist damit nicht belegt.

| Auswertung | Unverändert | Kleiner, noch vorn | Gleichstand oder schlechter | Keine eindeutige Zuordnung |
| --- | ---: | ---: | ---: | ---: |
| 78 Partien, 63 Fälle | 40 | 1 | 1 | 21 |
| Separater Nachlauf 029 und 053 auf `a5c17788789`, 169 Hauptentscheidungen, 4 Fälle | 4 | 0 | 0 | 0 |

- **066/155.** Nach Grundgeld brachte weiteres Grundgeld −6. Der gebundene *Forderungseinzug* führte zu rund −7,08 und damit auf den Wert des anderen Einstiegs.
- **047/269.** Nach Grundgeld kam nochmals gebundenes Grundgeld. Der Preis sank von −1,8 auf −6 und blieb vor −21,3. Dies ist eine andere Partie als Entscheidung 8 auf Build 14224.
- **022/3.** Die Aktionsart allein genügt als Beleg nicht. Nach dem Einbau folgten *Effizienzexperten* und ein Einbau. Der frühere Preis für *Effizienzexperten* mit anschließendem Grundgeld gilt für eine andere Folge. Dieser Fall bleibt offen.

Beide nachweisbaren Minderungen traten bei gebundener Fortsetzung ein. Ob die engere Frage nach einem **freien** zweiten Klick
hier ebenfalls häufig auftritt, lässt sich aus den 21 offenen Fällen nicht ableiten.

### Was die Corp in 004/22 wissen konnte

**Historischer Bericht.** Bei 22 waren *Trojanisches Pferd*, *Verbrannte Erde* und *Vergeltungsschlag* auf der Hand.
Die Prüfung der Alternativen war unvollständig. H entwickelte *Personalabbau* mit vier Credits und einem Klick.
Die Corp aktivierte bei 27 das ICE vor F&E, wertete bei 33 und verlor nach 325 Befehlen 2 zu 8.
Der historische Gegenlauf änderte den Vergleich einmalig bei 22. Die Nachrechnung setzte vier Credits Reserve für beide Zentralen an.
Mit Grundgeld blieben fünf. Der Vorteil der Nachrechnung beruhte auf erwartetem Schutz.

| Zeitpunkt im Geldweg | Kenntnis und tatsächliche Ausgabe |
| --- | --- |
| 25 vor F&E | Der Diebstahl steht noch aus. Die Corp verzichtet auf das für einen Credit aktivierbare ICE. Fünf Credits bleiben. |
| 30 und 32 | Der Diebstahl ist bei 30 bekannt. Vor HQ verzichtet die Corp danach auf eine Aktivierung für drei Credits. Fünf Credits bleiben. |
| 37 bis 40 | Der Pflichtzug bringt den Jäger. Die drei Operationen verbrauchen alle Klicks. Vor ihnen stehen fünf, drei und null Credits zur Verfügung. Am Ende gewinnt die Corp durch Schaden bei 0 zu 3 Punkten. |

**Kontrolle aus Etappe 1.** Bis einschließlich 22 stimmen in den sieben aufgezeichneten Corp-Hauptfenstern die Kennungen der Aktion,
der Eingabe-Hash und die Befehlsbindung mit dem Archiv überein. Mit und ohne ausführliche Diagnose stimmen die 23 Befehle,
Sichten, Zufallszähler, gespeicherten Pläne und das jeweilige Replay überein. Der Vergleich bleibt unvollständig.
Die historischen Befehlsprüfsummen weichen ab Index 2 ab. Bei 22 lautet der neue Zustand nach Entwicklung `fnv1a:2a95aabf`
gegenüber `fnv1a:ce687569` im Archiv.

Die 19 vorgegebenen Befehle des Geldwegs von 22 bis 40 lassen sich aus der heutigen Kontrollstellung
eindeutig an legale Aktionen binden. Kassenverlauf und Corp-Sieg stimmen überein.
Der Zufallszähler steht vor 22 bei 102 und endet bei 108. Das Replay bestätigt `fnv1a:5e9a5909`,
der historische Bericht nennt `fnv1a:98814347`. Vollständige damalige Sichten, Zufallsstände und Plangedächtnisse
des Gegenlaufs fehlen. Die erzwungene Kontrollfolge erlaubt keine Aussage darüber, ob H heute freiwillig auf beide Aktivierungen
verzichten würde oder damals die Operationen bewusst finanzierte. Vor 30 bleibt der Diebstahl als Voraussetzung für das Trojanische Pferd offen.
Die [separaten Reaktionsproben in Etappe 4](#geld-und-kenntnisstand-in-00422)
prüfen die Einzelentscheidungen auf dieser Stellung.

### Kosten einer Entscheidung

In der [Serverprüfung](../../../apps/server/src/meister-decision-cost.native.test.ts) führt der echte Worker die Eingabeaufbereitung und die Planung aus.
Nur die Messung der Anfragen beobachtet die Aufrufe von `applyAction` auf der Serverseite.
Die getrennte Zeitmessung beginnt vor der Eingabeaufbereitung und endet nach Rückgabe und Wiederherstellung des Plangedächtnisses.
Sie enthält die Übertragungen und Wartezeiten innerhalb des Worker-Pools. Künstliche Wartezeit 0 ms.
Netzwerk zum Client, Speicherung und Ausführung des gewählten Befehls gehören nicht zur Denkzeit.

| Anfrage von H | Anfragen je Tiefe 1 / 2 / 3 / 4 | Serverseitige Aktionsanwendungen |
| --- | --- | ---: |
| Strategiekontext und Abwarten | je eine vor der Suche | 1 |
| Einstieg und Fortsetzungen | 16 / 28 / 15 / 1 | 30 + 56 + 30 + 2 = 118 |
| Stellung für die erneute Fachprüfung | 15 / 28 / 1 / 0 | 15 + 56 + 3 = 74 |
| Abgleich einer Aktion mit einer Fortsetzung | 329 insgesamt | 0 |

**60 Besuche, 435 Anfragen und 193 Aktionsanwendungen** in jeder der beiden Stellungen.
Jede Anfrage hat eine Antwort. Dazu kommen die zwei Aufträge für Eingabe und Wahl samt Ergebnissen.
Oldboy brauchte in diesen Stellungen keine weiteren Anfragen. Das erfasst nur die Arbeit über diese Schnittstelle.
Die Anzahl der Abgleiche allein belegt noch keinen Zeitengpass. Einträge aus vier Tiefen der Suche bedeuten auch nicht,
dass die erneute Stellungsprüfung alle vier Tiefen erreicht. In Etappe 1 wurde dazu der Pfad vom Ausgangszustand erneut ausgeführt.
Seit [Etappe 3](#aufwand-der-drei-verfahren) bleibt die bestätigte Stellung für dieselbe Entscheidung verfügbar.

| Variante, 46 Karten | Entscheidungen | Median | 95. Perzentil | 99. Perzentil |
| --- | ---: | ---: | ---: | ---: |
| H einzeln | 20 | 1.693 ms | 2.530 ms | 2.759 ms |
| H bei zwei parallelen Partien | 40 | 2.651 ms | 3.201 ms | 3.412 ms |
| Oldboy einzeln | 20 | 24 ms | 29 ms | 31 ms |
| Oldboy bei zwei parallelen Partien | 40 | 27 ms | 32 ms | 39 ms |

20 Wiederholungen pro Lastfall nach dem Warmlauf, im Parallelfall jeweils zwei getrennte Partien mit derselben synthetischen Stellung.
Die oberen Perzentile verwenden den nächsthöheren Rang. Bei dieser Fallzahl entspricht das 99. Perzentil dem Maximum.
Bei H und Oldboy stimmten Wahl, Bindung, Gedächtnis und Replay mit und ohne Messung überein.

In den [zwei weiteren Stellungen](../../../packages/ai/src/simulation/meister-money-clicks.test-support.ts) steht einmal eine Kampagne
bei zwei Klicks und neun Credits zur Wahl, einmal *Forderungseinzug* bei einem letzten Klick und genau fünf Credits.
Beide Bots nehmen im ersten Fall Grundgeld und spielen im zweiten die Operation. H stellt dafür 37 bzw. 5 Anfragen
mit 36 bzw. 5 serverseitigen Aktionsanwendungen. Oldboy benötigt hier keine Zusatzanfrage.

| Stellung und Bot | Einzeln in ms, Median / P95 / P99 | Parallel in ms, Median / P95 / P99 |
| --- | ---: | ---: |
| Kampagne, H | 294 / 353 / 378 | 302 / 326 / 373 |
| Kampagne, Oldboy | 40 / 77 / 86 | 58 / 76 / 101 |
| Letzter Klick, H | 52 / 56 / 72 | 92 / 113 / 131 |
| Letzter Klick, Oldboy | 53 / 68 / 75 | 62 / 83 / 92 |

Je Spalte und Stellung 20 Entscheidungen. Im Parallelfall laufen die Kampagne und der letzte Klick gleichzeitig.
Diese gemischte Last unterscheidet sich von zwei gleichzeitigen Eröffnungen. Die Werte hängen stark von der Stellung ab.
Sie beschreiben den lokalen Rechner mit denselben Decks. Für das ganze Spiel und den VPS liegt keine Zeitverteilung vor.

### Ausgewogene Risikoneigung und zusätzliche Hinweise

**Versuchsregel für die spätere Auswahl.** Maßstab ist die [bestehende H-Skala](corp-linear-evaluation.md).
Ein Klick kostet in Entscheidung 8 drei Punkte, der Unterschied zwischen einem und zwei freien Credits einen Punkt.
Für einen ersten Versuch höchstens diesen einen Punkt Abstand zulassen. Höchstens ein Viertel des Gewichts darf
auf schlechter bewertete Wege insgesamt entfallen. Gegenüber dem besten Weg kostet die Mischung damit rechnerisch
höchstens 0,25 Punkte. Das ist eine zu prüfende Grenze auf der heutigen Skala, keine gemessene Siegchance.

1. Nur vollständige freie Alternativen ohne Vorrang, Bindungskonflikt, bestehende Zufallswahl oder eindeutige Unterlegenheit prüfen.
   Gleiche Mindestabsicherung verlangen. Keine höhere unmittelbar gefährdete Punktzahl, neue Verlustgefahr, ungedeckte Pflichtzahlung oder spätere zwingende Abwehr.
   Die konkrete Gegenchance und die Folge bei ihrer Vereitelung müssen belegt sein. Eine offene Voraussetzung erlaubt keine Mischung.
2. Gleich gute, eigenständige Strategien gleich gewichten. Bei einer schwächer bewerteten Alternative mit belegter Gegenchance zunächst 3 zu 1 zugunsten der besseren.
   Bei mehreren Wegen das jeweilige Gruppengewicht gleichmäßig teilen. Gleiche Einstiege einmal zählen. In dieser Etappe wird weder gezogen noch eine Wahl verändert.
3. In 315 Hauptentscheidungen im ersten Corp-Zug der 78 historischen Partien entfielen 218 auf andere Entscheidungsarten als den Planvergleich.
   Bei 61 weiteren fehlten zwei Preise, bei 16 lag der zweite Weg zu weit zurück. Von 20 nahen Vergleichen waren 13 nur teilweise bewertet.
   Drei der sieben vollständigen Vergleiche enthielten eine mögliche unmittelbare Niederlage. Die übrigen vier erfordern eine fachliche Prüfung.
   In 010/5, 023/5 und 070/5 standen *Effizienzexperten* gegen Grundgeld. In 076/5 erreichten *Zwickmühle* vor einem neuen Fort und Grundgeld beide −3.
   Das Fort brachte keinen nachgewiesenen Zeitgewinn. Weder ein bloßer Gleichstand noch die 14 Spitzenplätze in Entscheidung 8 belegen eine geeignete Gelegenheit.
   Im getrennten Nachlauf gab es unter acht Eröffnungsfenstern keinen zweiten Weg innerhalb des Abstands.

| Quelle und offene Frage | Empfänger und Sicht | Wann neu prüfen oder verwerfen |
| --- | --- | --- |
| First Blood · Welche eigene Agenda oder welcher Ersatz profitiert rechtzeitig vom freien Fort? | Wertungsfort, Wertung und Wirtschaft nutzen ausschließlich die gebundene eigene Liste und aktuelles Wissen der Corp. Die Listenangabe ist eine Tatsache, die künftige Verwendung eine bedingte Aussicht. | Bei anderer Liste, verbrauchtem Partner, belegtem Fort, neuer Hand oder veränderter Zahlungsfrist neu prüfen. Profil und Playbook bleiben die Basis. Frühere Wertung und bereits bekannter Partner zählen jeweils einmal. |
| Enemy · Beginnt der Runner im nächsten vollständigen Zug einen Run auf das betrachtete Außenfort bei genau diesem Schutz? | Defense erhält später eine befristete Vermutung mit Unsicherheit aus der bisherigen Corp-Sicht. Keine gegnerische Liste, verdeckte Karte oder spätere Beobachtung. | Bei geänderter Bedrohung, anderem Schutz oder Fristablauf verwerfen. Gegen das vorhandene Wissen prüfen. Durchbruch, Kosten und Zugriff bleiben getrennte Fachfragen. Ohne belastbare Aussage bleibt der Schutzbedarf erhalten. |

### Entscheidungen vor dem Spielvergleich

**Verbindliche Spielstärkegrenzen.** Gegen das bisherige H muss der beobachtete Gewinn mindestens **drei Prozentpunkte**
betragen und das 95-%-Intervall für die gepaarte Differenz der Siegquoten vollständig oberhalb von null liegen.
Beides zählt für die Schlussprüfung. Ein statistisch belegter Rückgang um **mehr als zwei Prozentpunkte insgesamt**
oder **mehr als fünf Prozentpunkte in einer Deckfamilie** stoppt den Ausbau. Dazu muss auch die obere Intervallgrenze
unter der jeweiligen Verlustschwelle liegen. Technische Fehler, Sichtverletzung oder Replayabweichung stoppen den betroffenen Vergleich sofort.

**Entwicklung ohne Zeitlimit.** Auf Entscheidung des Projektinhabers
vom 31.12.2026 laufen Entwicklungsserien einschließlich Zwischenvergleich
und Nachmessung auch bei langen Entscheidungen weiter. Für die
Corp-Hauptentscheidungen Median, 95. und 99. Perzentil sowie die
langsamsten Fälle ausweisen. [Messungen am Server](#antwortzeiten-im-zwischenschritt)
und Zeiten im Simulator unter Last getrennt halten. Die Uhr steuert
keine Aktion. Suchbudget, 600 Befehle je Partie und die genannten
Abbruchkriterien bleiben bestehen. Die langen Fälle für die Optimierung
sichern. Die [gemischte Servermessung](#antwortzeiten-des-ausgewählten-h) liegt vor.
Die Zeitregel für Entwicklungsserien ändert keine Frist im Spielbetrieb.

**Verbindliche Antwortzeiten für Etappe 6.** Der Projektinhaber hat am
01.01.2027 für den warmen Server ohne künstliche Wartezeit festgelegt,
dass **mindestens 95 % der Antworten unter drei Sekunden und mindestens
99 % unter fünf Sekunden** liegen müssen. Beide Bedingungen gelten
getrennt für eine und zwei gleichzeitige Anfragen. Je Last die
[128 Entwicklungsstellungen](#antwortzeiten-des-ausgewählten-h) einmal
messen, nach Dauer sortieren und die Ränge 122 und 127 ungerundet
mit 3.000 und 5.000 ms vergleichen. Gleichheit reicht nicht.
Jede Antwort über zehn Sekunden mit Stellung und Dauer untersuchen.
Sie löst keinen eigenen Abbruch aus. Die [Abnahme](#zeitabnahme-am-integrierten-stand)
ändert weder die Suche noch eine Aktion. Für die spätere Spielstärkeauswertung
die Simulatorzeiten unter Last gesondert berichten.

**Entwicklungsprobe.** Für Entscheidung 8 weiterhin 64 Suchbesuche als feste Grenze verwenden. Die 435 Anfragen und 193 Anwendungen beschreiben den damaligen Stand.
Die [Wiederverwendung erreichter Stellungen](#aufwand-der-drei-verfahren) senkt hier den Aufwand je Anfrage.
Die späteren Suchbudgets auf Entwicklungsstellungen vor dem Paarvergleich festlegen.

Für den [Zwischenvergleich und die Schlussprüfung](#wann-lohnt-sich-eine-größere-serie) bleiben rund 200 bzw. 550 bis 1.300 vollständige Paare
Orientierungswerte. Die zweite Spanne betrifft den Nachweis gegenüber null. Für die Familiengrenzen die Fallzahl vor der Serie getrennt planen.
Wenige Beobachtungen belegen keine Unbedenklichkeit.

**Wiederholen.** Die beiden verlinkten Testdateien einzeln im jeweiligen Paket ausführen.
Für die zusätzliche Lastmessung `MEISTER_COST_REPORT` nur im Testprozess auf eine neue private JSONL-Datei setzen.
Für die Messung der Anfragen enthält sie je Aufruf die Art, bei Pfaden die Zuordnung und die Zahl der Aktionsanwendungen.
Die Zeitmessung schreibt die Einzelwerte getrennt. Das private Verzeichnis
`docs/Berichte/Projekt-Meister/Vergleichsstand-04dd51e527/` im Hauptcheckout enthält die Rohwerte, die Archivprüfung und die kontrollierten Verläufe.
Der Bericht im Verzeichnis beschreibt Quellen und Wiederholung.

## Fortbau und freie Fortsetzung in Etappe 2

**Ergebnis.** Erreicht H nach dem Einbau von Datenwall 2.0 ein freies Fort,
kann es sich lohnen, die nächsten beiden Klicks für Grundgeld einzusetzen.
Bei neun Startcredits erkennt H das an beiden Folgeentscheidungen, auch
ohne Erinnerung an den Bau. Das behebt den [Verlust im Restzug](#warum-der-vorteil-im-restzug-verloren-geht).
**Welche Eröffnung stärker spielt, bleibt offen.** Die reguläre Suche
erreicht die entscheidende Geldfolge beim ersten Klick weiterhin nicht.

### Welche Folge mit welchem Wissen verglichen wurde

Ausgangspunkt ist `b7bebc6e68`. Im [gespielten Zug auf Build 14224](#aufbau-ohne-agenda-in-entscheidung-8)
begann die Corp vor HQ. Die [synthetischen Stellungen](../../../packages/ai/src/simulation/meister-opening.test-support.ts)
mit 45 bzw. 46 Karten in F&E haben eine eigene Vorgeschichte. Die früheren
Versuche mit mehr Suchbesuchen oder pauschalem Vorrang der Prognose bleiben
getrennt. Die neuen Prüfungen ändern weder die Besuchsgrenze noch die Suchreihenfolge im Spiel.

1. **Nur die Rechnung wechseln.** Die [sechs festen Wege](../../../packages/ai/src/simulation/meister-fort-value.native.test.ts)
   beginnen mit acht, neun oder zehn Credits. Die lineare Grundrechnung
   ergibt an allen sechs Enden je −9. Bei neun Credits bringt das freie
   Fort nach zweimal Grundgeld zusätzlich `3 × 4/45`. Das erkannte schon
   die vorige Fassung beim Bau. Beim nächsten Klick bezog sie das bereits
   installierte ICE nicht mehr in die Fortbewertung ein.
2. **Nur die Fortsetzung neu prüfen.** Für die [freie Nachstellung](../../../packages/ai/src/simulation/meister-continuation.native.test.ts)
   erhält beim ersten Vergleich allein der Datenwall vor einem neuen Fort
   zweimal Grundgeld als vorgegebene Folge. Alle Einstiege bleiben wählbar.
   Danach entscheidet H frei mit Plangedächtnis. Bei den bisherigen Preisen
   von −6 für Geld und Endlosen Korridor vor HQ prüft H beide Angebote
   und behält die Empfehlung für den Korridor vor HQ. Beim HQ-Beginn
   verdrängt „Fels ist stark“ vor HQ die Datenmaurer ebenfalls nicht.
3. **Beides verbinden.** Nach dem Fortbau und vor jeder weiteren Wahl prüft
   H Frist, freie Plätze, gemeinsame Abwehr und Finanzierung erneut.
   Bei neun Credits liegt Grundgeld mit rund −5,733 vor dem Korridor mit −6.
   Beim letzten Klick sind es rund −2,733 gegenüber −3. Die drei Vergleiche
   beginnen in verschiedenen Stellungen. Ihre Prognosewerte werden nie addiert.

| Startcredits bei 45 Karten | Erste Wahl der regulären Suche | Freie Folge nach dem synthetischen Fortbeginn |
| ---: | --- | --- |
| 8 | Datenwall 2.0 vor F&E | Zweimal Geld ließe nach der Abwehr vier Credits. Ohne früheren Termin bleibt H beim Endlosen Korridor vor HQ und belegt das Fort mit den Datenmaurern. |
| 9 | Datenwall 2.0 vor HQ | Zweimal Grundgeld ergibt elf Credits. Sechs decken F&E und das Fort, fünf bleiben für die Entwicklung. |
| 10 | Datenwall 2.0 vor HQ | Zweimal Grundgeld ergibt zwölf Credits. Schon nach dem ersten Geldklick ist der frühere Termin erreichbar. Ihn zu erhalten bringt im letzten Vergleich null zusätzliche Punkte, ihn zu verlieren kostet `3 × 4/45`. |

Die umgekehrte Reihenfolge der aktuellen Angebote ergibt dieselben
Entscheidungen. Ein unabhängig vorgegebener Einbau ohne Plangedächtnis
führt zu derselben Bewertung. Beim Wechsel von der Verteidigung zum Geldklick
trägt die gemeinsam finanzierbare Folge den Vorteil. Die gesonderte
Verteidigungslinie für den Datenwall am neuen Fort hat keinen eigenen
Kampagnenbeitrag. Die Prüfung der Abhängigkeiten und Ausschlüsse nutzt
deshalb zusätzlich die HQ-Linie mit einem solchen Beitrag.
Die freie Eröffnung mit neun Credits
behält 17 legale Aktionen, 15 messbare Anfänge und 60 von 64 Besuchen.
Sie führt über HQ, Datenmaurer mit Aktivierung und Endlosen Korridor zum
besetzten Fort mit acht Credits. Der kontrollierte Geldweg belegt keine
Änderung dieser ersten freien Wahl.

### Was den Zeitgewinn belegt

Die eigene Liste enthält noch sieben Agenden. Für **Konzernputsch**,
zweimal **Priorisierte Anforderung** und **Sicherheitsnetz-Optimierung**
reichen die zwei nächsten Corp-Züge bei vorbereitetem Fort und fünf
verfügbaren Credits. Ein späterer ICE-Einbau verbraucht einen dazu nötigen
Klick. **Überlegene Netzbarrieren** erreichen in diesem Zeitraum keinen
der beiden Termine. Die zwei **Tycho-Erweiterungen** erreichen in beiden
Fällen denselben Termin. Damit passen vier von 45 Karten zum früheren
Wertungstermin. In der zweiten Nachstellung sind es vier von 46.
Die Reihenfolge bleibt bis zum Nachzug unbekannt.

- Bei Pässen lässt sich der Konzernputsch nach dem Pflichtziehen einbauen,
  im selben Zug zweimal und im nächsten dreimal entwickeln und dann werten. Gegen
  einen sichtbaren, bezahlbaren Brecher entfällt der Schutz. Die kontrollierte
  Gegenprobe endet mit dem Diebstahl der Agenda.
- Bei Datenwall 2.0 vor HQ und Endlosem Korridor vor dem neuen Fort kosten
  alle drei ICE zusammen zehn Credits. Nach dem Geldklick bleibt kein
  Entwicklungsgeld. Der Zeitgewinn ist nachweislich null. Beim weiteren
  Einbau scheitert die gemeinsame Finanzierung. Mit „Fels ist stark“
  fehlen selbst nach dem Geldklick zwei Credits. Die aktivierten Datenmaurer
  senken die gemeinsame Rechnung in beiden Varianten auf acht, belegen aber
  den Platz. Nach Trash oder Austausch entfällt der Rabatt. Ein ungeklärter
  Schutz bleibt von nachgewiesener Unterfinanzierung getrennt.
- **Verzicht auf die Reserve.** Die bisherige Rechnung prüfte HQ separat.
  Beim Korridor mit Geld blieben scheinbar zwei Credits, weil der HQ-Anteil
  in der gemeinsamen Rechnung fehlte. Tatsächlich bleiben null. H kann auf
  eine zusätzliche Reserve ohne früheren Termin verzichten. Sonst erschiene
  eine unbezahlbare Abwehr günstiger als eine bezahlbare. Der Einbau und
  ein belegter Mangel an Ersatz-ICE belasten die Stellung weiterhin.
- **Ziehen.** Erst die kontrollierte Folge aus dreimal Grundgeld liefert
  am ersten Klick den Vergleich zwischen −9 für zwölf Credits und rund −14,084
  für einmal Ziehen statt eines Geldklicks. Bei vier Handkarten, Limit fünf
  und sieben Agenden mit 22 Punkten unter 45 Karten steigt die erwartete
  Punktexposition auf rund 0,391. Eine zusätzliche Nutzung vor dem
  Pflichtziehen ist hier nicht belegt. Der Tausch der unbekannten obersten
  Karte ändert die Wahl und die Preise nicht.

Die [Fachregeln](corp-plan-contracts.md#verteidigung-der-zentralen-und-früher-fortbau),
[erneute Prüfung](turn-campaign-planner.md#fachgrößen-im-freien-vergleich-von-maestro)
und [Belege je Ende](corp-decision-diagnostics.md#früher-fortbau-und-ice-nachschub)
beschreiben den produktiven Weg. Die Tests prüfen aktuelle Routen und Replay
ab den synthetischen Stellungen. Beide neuen Testdateien enthalten je
14 Fälle. Die gezielten Typ-, Struktur-, Erreichbarkeits- und
Hint-Prüfungen bestanden. Es gab keine Vergleichsserie.

## Suchverfahren und Risikoprobe in Etappe 3

**Entscheidung für die weitere Prüfung.** Die gleichmäßige Suche
(`uniform`) ist der erste Kandidat gegen H. Die gezielte Suche
(`guided`) bleibt als Gegenprobe erhalten. Sie fand andere Folgen,
erzielte in den geprüften Stellungen aber weder eine frühere Wertung
noch besseren Schutz oder mehr Restgeld als `uniform`. Für einen Ausbau
der gezielten Vertiefung fehlt damit der Nachweis. Oldboy bleibt Standard,
Maestro spielt weiter mit H. Es gab keine Vergleichsserie.

### Was sich in der Suche ändert

Grundlage ist Etappe 2 auf `c7cc721373` mit den Änderungen dieser Etappe.
Die [private Simulatorauswahl](corp-decision-diagnostics.md#suchvergleich-mit-der-freien-aktionswahl)
nutzt die freie Aktionswahl von Maestro einschließlich der Empfehlung
bei zwei Klicks. `reference` steht für H. Die beiden neuen Verfahren
prüfen auch gleichrangige Fortsetzungen und direkte Einstiege, die
außerhalb der führenden Empfehlung liegen. Sie halten die Bindungen
getrennt und teilen das Suchbudget nach ausführbaren Befehlen auf.
Die [Planmodule](corp-plan-contracts.md#freie-pläne-gemeinsam-bewerten)
prüfen weiterhin, welche Schritte sie in der erreichten Stellung anbieten
und für wen eine Zahlung bestimmt ist.

Erst nachdem jede geschützte Bindung ein Ende oder eine benannte Grenze
erreicht hat, unterscheidet sich die [Verteilung der weiteren Besuche](turn-campaign-planner.md#suchvergleich-von-maestro).
`uniform` gleicht die Besuchszahlen an. `guided` vertieft bevorzugt
Modulvorschläge und Wege mit einer offenen Wirkung. Die Bewertung ist gleich.
Weder zusätzliche Hinweise aus Enemy oder First Blood noch die neue
Risikomischung fließen in diesen Vergleich ein.

### Entscheidung 8 mit festem Budget

Die gespielte Partie auf Build 14224 begann vor HQ. Die folgenden Ergebnisse
stammen aus den [synthetischen Nachstellungen](../../../packages/ai/src/simulation/meister-search.native.test.ts)
mit 45 und 46 Karten in F&E. Die früher nur im Speicher erprobten Änderungen
gehören zu keiner der drei Varianten.

- **Zulassung.** Alle 17 legalen Aktionen sind zugeordnet. Wegen ungenutzter
  Klicks scheidet Zugende aus. Ziehen erreicht die Informationsgrenze. Für
  die übrigen 15 Anfänge liegt je mindestens ein gemessenes Ende vor.
  H verwendet 60 seiner 64 Besuche. Beide Varianten erreichen alle ersten
  Enden oder Grenzen nach 47 Besuchen und vertiefen mit den übrigen 17.
  In der 45er-Stellung entfallen auf jeden messbaren Anfang vier bis fünf
  Besuche bei `uniform` und drei bis sechs bei `guided`.
- **Erster Klick.** Mit neun Credits findet H für Datenwall 2.0 am neuen
  Außenfort einen Weg mit zwei weiteren ICE und −9 Punkten. Beide neuen
  Suchen finden dort zweimal Grundgeld. Der Preis steigt auf
  −9 + 3 × 4/45 bzw. −9 + 3 × 4/46. Von elf Credits decken sechs die
  gemeinsame Abwehr von F&E und Fort. Fünf bleiben für die Entwicklung.
  Der frühere Termin ist eine [bedingte Aussicht](#was-den-zeitgewinn-belegt).
  Bei acht Startcredits bleiben vier. Derselbe Geldweg erreicht dann
  −9 und gewinnt in der 45er-Stellung bei keinem der beiden Verfahren.
- **Andere Fortwege.** Grundgeld und danach Endloser Korridor vor HQ
  erhalten einen eigenen Preis von −9. Für Endloser Korridor am neuen Fort
  und danach Datenmaurer fehlt in der Projektion der aktuelle Auftrag
  der Wirtschaft. Die Suche meldet `no_current_campaign`. Ein auf ein
  bestimmtes ICE gerichteter Finanzierungsauftrag darf ebenso wenig ein
  anderes ICE absichern. Das belegt die gesonderte Ein-Credit-Probe.
- **Freie Ausführung mit 45 Karten.** H setzt Datenwall 2.0 vor HQ, baut die
  Datenmaurer ein, aktiviert sie und schützt das belegte Fort mit Endlosem
  Korridor. Es bleiben acht Credits. Beide Varianten bauen Datenwall 2.0
  vor das neue Fort. Die Wirtschaft wählt bei beiden folgenden Entscheidungen
  erneut Grundgeld. Das Fort ist bei der Übergabe frei und die Corp hat elf
  Credits. Die Aussicht auf die frühere Wertung ordnet keine Folgeaktion an.

### Reichweite und verdrängte Folgen

Die [Entwicklungsproben](../../../packages/ai/src/simulation/meister-development-search.native.test.ts)
vergleichen den vollständigen Eingang, den Laufzeitspeicher samt aktueller
Bindung und die Vorgeschichte bis zur ersten Abweichung. Nach einer
abweichenden Aktion werden keine Klicknummern mehr gepaart. Die Endpunkte
lassen sich weiterhin am gleichen Spielereignis vergleichen.

| Stellung | Erste abweichende Aktion gegenüber H | Gemeinsamer Prüfpunkt |
| --- | --- | --- |
| Eröffnung mit 45 Karten | Neuer Fortbau statt HQ am ersten Klick | Übergabe an den Runner mit elf bzw. acht Credits. Weder Angriff noch Wertung sind dadurch entschieden. |
| Zwei Projekte, 13 Credits, zwei Klicks | Zunächst bei allen Endloser Korridor und Priorisierte Anforderung. Im nächsten Corp-Zug entwickeln beide Varianten zuerst. H nimmt Grundgeld. | Nach zwei kontrollierten Runner-Pässen und den Pflichtzügen werten alle dieselbe Agenda im Corp-Zug mit `turnSerial` 16 für drei Punkte. Je neun Credits bleiben. |
| Schutz von HQ | Alle wählen Kortexscanner vor HQ. | Nach zwei vorgegebenen Auszahlungen stoppt die Abwehr den ausgeführten HQ-Run. Die Agenda bleibt auf der Hand, acht Credits bleiben verfügbar. |

Beim ersten Einbau der Stellung mit zwei Projekten stimmen Befehl und
erreichter Spielzustand überein. Das Plangedächtnis unterscheidet sich
danach. Deshalb endet der direkte Vergleich mit H dort. Zwei zusätzliche
Einzelproben stellen den vollständigen H-Speicher einschließlich der
Ausführungsrechte wieder her. Beim Agendaeinbau bleibt die Wahl gleich.
Im nächsten Corp-Zug findet H nach Entwicklung höchstens sieben Punkte.
Beide Varianten finden **zweimal Entwicklung, dann Grundgeld** für acht
Punkte. Grundgeld vor den beiden Entwicklungen hat ebenfalls acht Punkte.
Der andere Einstieg erklärt sich durch den erreichten Gleichstand.

- **H gegen jede Variante.** Drei direkt vergleichbare freie Entscheidungen
  mit einer anderen Wahl. In den zwei gesonderten Entscheidungen mit dem
  Speicher von H wechselt die Wahl einmal. Keine Doppelzählung späterer Klicks.
- **Gleichmäßig gegen gezielt.** Drei freie Entscheidungen in der Eröffnung,
  fünf bei den zwei Projekten und eine vor dem HQ-Run. Alle neun Wahlen
  stimmen überein. Die zwei Einzelproben mit H-Speicher ändern diesen
  Befund nicht. Daraus folgt keine Gleichwertigkeit in anderen Stellungen.

Die Tabelle zählt verschiedene beobachtete Aktionsfolgen je Entscheidung
nach Anfangsbefehl, Aktionsarten, Quellen und Zielorten. Mehrere Bindungen
derselben Folge zählen hier einmal. Für die fachliche Ausführung bleiben
sie getrennt. „Entfallen / neu“ bezieht sich jeweils auf H.

| Freie Entscheidung | Folgen H | Folgen gleichmäßig | Entfallen / neu | Folgen gezielt | Entfallen / neu |
| --- | ---: | ---: | ---: | ---: | ---: |
| Eröffnung, 45 Karten | 15 | 32 | 12 / 29 | 31 | 12 / 28 |
| Zwei Projekte, erster Einbau | 22 | 24 | 0 / 2 | 24 | 0 / 2 |
| Agendaeinbau mit H-Speicher | 11 | 11 | 0 / 0 | 11 | 0 / 0 |
| Entwicklung mit H-Speicher | 27 | 29 | 4 / 6 | 31 | 3 / 7 |
| HQ-Schutz | 10 | 10 | 0 / 0 | 10 | 0 / 0 |

In der Eröffnung bleiben also nur drei der 15 bisherigen Folgen erhalten,
obwohl alle 15 Einstiege weiter messbar sind. Zwei Folgen erreicht nur
die gleichmäßige Suche, eine nur die gezielte. Der Verlust anderer
Fortsetzungen bleibt ein Risiko für die Spielstärke.

### Aufwand der drei Verfahren

Die [Vorschau](controller-contract.md#corporation-ki) verwendet innerhalb
einer Entscheidung die von der Engine bestätigte Stellung des exakten
Pfads erneut. Bei H entfallen in der Eröffnung die bisherigen 74 erneuten
Aktionsanwendungen für bereits geprüfte Schritte. Einmal bestätigte
Zustände erlauben weiterhin neue Auskünfte zu der erreichten Stellung.
So entstehen bei den zwei Projekten allein aus diesen Auskünften 402 bzw.
426 Anwendungen. Der Server prüft dabei keinen früheren Schritt erneut.

| Erster Vergleich | Anfragen H / gleichmäßig / gezielt | Serverseitige Aktionsanwendungen H / gleichmäßig / gezielt |
| --- | ---: | ---: |
| Eröffnung, je 45 und 46 Karten | 435 / 1.007 / 1.024 | 119 / 127 / 127 |
| Zwei Projekte | 270 / 341 / 341 | 487 / 515 / 515 |
| HQ-Schutz | 15 / 15 / 15 | 25 / 25 / 25 |

Auf den Abgleich einer Fortsetzung gegen eine legale Aktion entfallen
in der Eröffnung 329 / 910 / 926 Anfragen ohne Aktionsanwendung. Die
[Zeitmessung im Server](../../../apps/server/src/meister-decision-cost.native.test.ts)
lief getrennt von den Zählern. Sechs Runden je Verfahren in wechselnder
Reihenfolge nach dem Aufwärmen. Vom Bau der Eingabe bis zur Übernahme des
Plangedächtnisses, ohne künstliche Wartezeit, Ausführung oder Speicherung.

| Stellung | H einzeln / parallel | Gleichmäßig einzeln / parallel | Gezielt einzeln / parallel |
| --- | ---: | ---: | ---: |
| Eröffnung | 1.189 / 1.786 ms | 1.036 / 1.594 ms | 1.061 / 1.565 ms |
| Zwei Projekte | 1.595 / 1.569 ms | 1.689 / 1.633 ms | 1.720 / 1.634 ms |
| HQ-Schutz | 242 / 450 ms | 245 / 374 ms | 244 / 363 ms |

Mediane auf dem lokalen Rechner. Einzeln lief die Eröffnung mit 45 Karten,
parallel liefen 45 und 46 Karten zusammen. Für diesen Parallelwert liegen
zwölf Einzelzeiten je Verfahren vor, für alle anderen Werte je sechs.
Die zwei Projekte und der HQ-Schutz liefen im Parallelfall gleichzeitig.
Der Aufwand beider Varianten liegt in diesen Proben nahe beieinander.
Gegenüber H sind sie in der Eröffnung schneller und bei den zwei Projekten
langsamer. Die Stichprobe trägt keine Aussage zu seltenen Verzögerungen,
ganzen Partien oder dem VPS. Die [Zeitgrenzen](#entscheidungen-vor-dem-spielvergleich)
bleiben dem Projektinhaber vorbehalten.

### Getrennte Prüfung der Risikoneigung

Nach zwei vorgegebenen Geldklicks bleiben elf Credits und ein freier
Klick. Die [Risikoprobe](../../../packages/ai/src/simulation/corp-opening-variation.ts)
vergleicht Datenwall 2.0 vor dem neuen Außenfort und vor HQ. In beiden
Fällen kosten die gemeinsam finanzierbaren ICE sechs Credits. Aktuell
ist keine Agenda in HQ gefährdet. Das Fort eröffnet für vier von 45 Karten
die frühere Wertung. Der Schutz von HQ verhindert in der Gegenprobe den
tatsächlichen Zugriff. Unterbleibt der Angriff, hat die Corp für diesen
Schutz auf die frühere Gelegenheit verzichtet.

Der Abstand beträgt rund 0,267 Punkte. Die [festgelegte Versuchsregel](#ausgewogene-risikoneigung-und-zusätzliche-hinweise)
ergibt drei Anteile für das Fort und einen für HQ. Der Vergleich selbst
zieht keinen Zufall. Nur die [isolierte Ausführungsprobe](../../../packages/ai/src/simulation/meister-opening-risk.native.test.ts)
nutzt den privaten Zufallsstrom der Engine. Bei vier festen Seeds kommen
beide Aktionen vor. Die Spielzufallsfolge bleibt unverändert, das Replay
reproduziert die Wahl. Ein Credit weniger beseitigt die frühere
Wertungsmöglichkeit und damit die Mischung. Auch Vorrang, veraltete
Bindung und zu großer Abstand schließen sie aus. Die Probe gilt nur für
diese Art der freien Wahl. Eine allgemeine Stilwahl ist weiterhin offen.

### Nachweise und Grenze von Etappe 3

Die [Simulatorprobe](../../../packages/ai/src/simulation/meister-simulator.native.test.ts)
prüft einen kurzen Partiebeginn mit Replay und verwirft abweichende
Versuchseinstellungen. Die Suchtests prüfen auch umgekehrte und doppelte
Angebote, getrennte Empfänger sowie veraltete und ungültige Befehle.
Für die privaten Rohdaten im Hauptcheckout dient
`docs/Berichte/Projekt-Meister/Suchvergleich-c7cc721373/`. Zur Wiederholung
`MEISTER_PATH_REPORT` für die Entwicklungsproben und `MEISTER_SEARCH_REPORT`
für die Servermessung jeweils im Testprozess auf eine neue private
JSONL-Datei setzen.

Vor einer Ausweitung bleiben die [Voraussetzungen des Zwischenvergleichs](#zwischenvergleich-vor-der-ausweitung)
maßgeblich. Die wenigen Entwicklungsstellungen belegen einen Unterschied
in der Suche. Über den Anteil betroffener Entscheidungen auf frischen
Starts und den Einfluss auf Siege ist noch keine Aussage möglich.

### Was das Konzeptreview nach Etappe 3 gezeigt hat

Zwei unabhängige Gutachten zu Architektur und Spielstrategie sowie die
Gegenproben beziehen sich auf `b75dc91a8c`. Die Prüffassung, beide Gutachten,
die Auswertung und die Einzelbelege liegen lokal unter
`docs/Berichte/Projekt-Meister/Konzeptreview-Etappe-3-b75dc91a8c/`.

- **Rangfolge und Risiko.** Bei konstruierten Eingaben wechselt
  [`rankCorpPlans`](../../../packages/ai/src/simulation/corp-plan-ranking.ts)
  von der Referenz mit Wert 0 auf eine ebenso sichere Folge mit Wert 1.
  Kommt eine Folge mit Wert 2 und höherem maximalem Verlust hinzu,
  lehnt die Funktion den Wechsel wegen dieses Risikos ab. Die sichere
  Folge mit Wert 1 kommt dabei nicht erneut zum Zug. In der Probe mit zwei
  Enden derselben Bindung wählt bereits
  [`bestEndingSlots`](../../../packages/ai/src/plans/corp-position-search.ts)
  nur die riskantere Folge mit Wert 2 aus. Ob diese Konstellation bei
  einer vollständigen freien Entscheidung auftritt, ist offen.
- **Fortbau in Entscheidung 8.** In der Nachstellung mit 45 Karten misst
  [`fortTiming`](../../../packages/ai/src/simulation/corp-fort-value.ts)
  den Vorteil gegenüber einem späteren ICE-Einbau. H baut nach dem
  HQ-Beginn aber noch im selben Zug ein Fort mit Datenmaurern und
  Endlosem Korridor. Keines der drei Verfahren erfasst diese vollständige
  Folge beim ersten Klick. Ob das neue Fort gegenüber diesem Verlauf
  früher werten kann oder unter Gegenwehr besser finanzierbar ist, bleibt offen.
- **Beitrag der Planmodule.** In drei von neun vergleichbaren freien
  Entscheidungen untersuchten die beiden Suchvarianten unterschiedliche
  Folgen. Der beste erreichte Wert blieb für alle 124 bewerteten Befehle
  gleich. Sie stammen aus drei Stellungen derselben Deckpaarung. Beide
  Verfahren nutzen dieselben Modulvorschläge und Fachauskünfte. Schon
  im gemeinsamen ersten Durchgang finden beide den Fortbau mit zweimal
  Grundgeld. Der Vergleich untersucht nur die Verteilung der weiteren
  Besuche. Er lässt offen, was ohne diese Modulleistungen verloren ginge.

## Eingeplante und tatsächliche Abwehr in Etappe 4

**Ergebnis.** Die Vorschau darf mit einem bestimmten ICE rechnen, ohne
Defense an dessen spätere Aktivierung zu binden. Die Abweichungen der
ersten Messung rechtfertigen keine allgemeine Änderung der Spielweise.
Insbesondere wäre es bei einer inzwischen sichtbaren Umgehung falsch,
die vormals eingeplante Ausgabe automatisch durchzusetzen.

Acht frische Entwicklungsstarts mit H decken acht Corp-Listen und vier
Runner-Listen ab, darunter Decks ohne Schadensplan. Alle acht Partien
endeten regulär. Die Replays bestätigten die Endzustände nach insgesamt
2.274 Befehlen. In Start 3 stimmten die ersten 21 Befehle mit und ohne
Detailaufzeichnung einschließlich Eingaben, Bindungen und Zustand überein.
Der Vergleich misst die Ausführung. Ein Gewinn an Spielstärke bleibt offen.

Von 145 Corp-Zügen mit Hauptentscheidung ließen sich 80 letzte Entscheidungen
einer vollständigen Abwehrrechnung zuordnen. In diesen Zügen wählte die
Vorschau 69 verschiedene Kombinationen aus ICE, Fort und folgendem
Runner-Zug mindestens einmal aus. Bei 15 hing die Auswahl oder der Preis
von der Vorbereitung des Runners ab. Keines dieser 15 ICE wurde dort
erreicht. Die [Auswertung](corp-decision-diagnostics.md#eingeplante-aktivierung-und-reaktion-im-run)
zählt die übrigen 54 einmal, auch wenn frühere Klicks dasselbe ICE vorsahen.

| Frage | Befund |
| --- | --- |
| Hat der Runner das eingeplante ICE erreicht? | 17 von 54, rund 31 %. 37 blieben ungeprüft. |
| Aktivierte die Corp bei legaler Gelegenheit? | 14 von 17, rund 82 %. In allen 17 Fällen war die Aktivierung legal und bezahlbar. |
| Was zahlte sie? | Insgesamt 67 Credits. Alle 14 Zahlungen entsprachen dem jeweiligen Preis, einschließlich kostenloser Aktivierungen. |
| Kam der Runner an Karten? | In 5 von 16 verschiedenen Runs, davon dreimal trotz Aktivierung. Zwei der 17 ICE gehörten zum selben Run. |

### Die ersten Unterschiede

- **Start 1, F&E.** Bei 100 sah die Rechnung *Zwickmühle* für zwei und
  *Hüter* für vier Credits vor. Auch damit ließ sie einen Zugriff zu.
  Bei 105 hatte die Corp sechs Credits. Defense bevorzugte die innere
  Abwehr. Die Berechnung für *Hüter* setzte voraus, dass *Zwickmühle*
  und *Kleiner Hund* inaktiv blieben. Bei 107 wurde *Kleiner Hund*
  kostenlos aktiviert.
  Bei 110 konnte Defense den Nutzen von *Hüter* im aktuellen Run nicht
  belegen und verzichtete ebenfalls. Der Runner griff zu und gewann.
  Die beiden Verzichte betreffen eine einzige Angriffslinie.
- **Start 3, HQ.** Bei 5 rechnete die Vorschau mit *Datenwall*. Erst bei
  7 zeigte *Hilfe von innen* die Umgehung. Bei 8 verzichtete Defense.
  In der kontrollierten Fortsetzung stahl der Runner mit und ohne
  Aktivierung drei Punkte. Der Verzicht sparte einen Credit. Bei 16
  aktivierte die Corp dieselbe Kopie gegen einen normalen Angriff.
  Dieser spätere Erfolg ändert den ersten Befund nicht.
- **Start 5, HQ.** Bei 5 gab es keinen sichtbaren Eisbrecher. Der Runner
  installierte bei 10 *Korrosion*. Bei 13 gab die Corp die erwarteten
  zwei Credits für *Datenwall 2.0* aus. Der Runner durchbrach das ICE.
  Die geänderte Sicht erklärt, warum eine korrekte Aktivierungsprognose
  hier keinen Stopp garantierte.

Die Bilanz der drei Verzichte lautet damit einmal geänderte Sicht,
einmal andere Priorität und einmal ungeklärter Nutzen. Es gab keinen
Wegfall der Legalität und keine fehlenden Mittel.

### Warum die äußere Aktivierung in Start 1 zählt

**Der entscheidende Verzicht liegt bei 105.** Die
[Reserveprüfung](../../../packages/ai/src/corp/defense/corp-defense-score-reserve.ts)
vergleicht die äußere Aktivierung mit der inneren Alternative nach dem
Auslassen der beiden äußeren ICE. Nach zwei Credits für *Zwickmühle*
blieben die vier für *Hüter* übrig. Die innere Auskunft gilt aber nur
unter der Bedingung, dass beide äußeren ICE ausgelassen werden. Diese
Auskunft darf Defense nicht auf die gemeinsame Aktivierung übertragen.
Was fehlt, ist eine eigene Rechnung für die bezahlbare Kombination.

Der Runner hatte acht Credits und zwei zweckgebundene Credits auf
*Ganz, ganz leise*. *Kleiner Hund* verstärkt die weiteren ICE um eins.
Auf dem geprüften Weg brauchen *Codeknacker* und *Korrosion* damit
zwei, fünf und vier Credits für *Zwickmühle*, *Hüter* und den bereits
aktiven *Kristallwall*. Elf Credits übersteigen die verfügbaren zehn.
Diese Mittel und die installierten Eisbrecher waren bei 105 sichtbar.
Der Inhalt des späteren Zugriffs war es nicht.

| Abwehr vor dem aktiven Kristallwall | Corp-Ausgabe | Ergebnis der kontrollierten Runner-Folge |
| --- | ---: | --- |
| Nur Kleiner Hund wie gespielt | 0 | Diebstahl und Runner-Sieg, sechs Credits übrig |
| Kleiner Hund und Hüter | 4 | Diebstahl und Runner-Sieg, ein Credit übrig |
| Zwickmühle und Kleiner Hund | 2 | Diebstahl und Runner-Sieg, vier Credits übrig |
| Zwickmühle und Hüter | 6 | Diebstahl und Runner-Sieg, ein Credit übrig |
| Alle drei | 6 | Kein Zugriff, der Runner bleibt bei vier Punkten |
| Alle drei, synthetisch ein Runner-Credit mehr | 6 | Diebstahl und Runner-Sieg, null Credits übrig |

Alle sechs Replays stimmen. Der Ausgangsweg ab 110 reproduziert jeden
gespielten Zustand bis zum Spielende. In den getrennten Reaktionsproben
des erfolgreichen Wegs weicht nur die Wahl bei 105 von Defense ab.
Nach vorgegebener äußerer Aktivierung wählt Defense bei 111 und 114
selbst *Kleiner Hund* und *Hüter*. Die Stellungen belegen die verhinderte
Niederlage in diesem Run. Der weitere Spielausgang bleibt offen.

Bei einer Wiederholung zuerst prüfen, ob die Schutzrechnung den
Stärkezuwachs zwischen Begegnungen und die gemeinsame Zahlung ausweist.
Erst dann lässt sich die gemeinsame Route mit dem Auslassen der äußeren
ICE vergleichen. Weder ein erzwungener Rez noch ein höheres Gewicht für
ein einzelnes ICE würde diese fehlende Auskunft ersetzen. Die sechs
Varianten zählen als ein Ursprung. Die Schwelle für eine Verhaltensänderung
in Etappe 4 ist damit noch nicht erreicht.

### Kontrollierter Zugriff in 15/160

Der heutige freie Start reproduziert die alte Lage bei 160 nicht.
Die historische Fassung `833e43510d1` reproduzierte alle 161
Befehlsprüfsummen bis zur damaligen Geldwahl. Auf dem so gebundenen
Zustand wählte H in der heutigen Einzelprobe ebenfalls Grundgeld.
Die Vorschau kalkulierte sowohl nach Geld als auch nach Entwicklung
*Rätsel* vor r2 für zwei Credits. Die Summe aller vorgesehenen
Aktivierungen betrug neun Credits.

Für den damaligen **vorgegebenen Entwicklungsweg** blieben die Befehle
bis zum Angriff bei 165 gleich. Defense wählte bei 166 die Aktivierung.
Die Corp zahlte zwei ihrer neun Credits. Der Run endete ohne Zugriff.
Bei Verzicht aus derselben Lage und ansonsten gleicher Fortsetzung bis
zur Abzweigung griff der Runner zu und stahl *Datenfort-Neukartierung*.
Beide Replays stimmen. Damit ist der verhinderte Zugriff für diesen
Angriff belegt. Welche erste Aktion bei 160 gegen freie Antworten
insgesamt stärker ist, lässt sich daraus nicht ableiten.

### Geld und Kenntnisstand in 004/22

Ausgangspunkt ist die [nachgestellte Stellung aus Etappe 1](#was-die-corp-in-00422-wissen-konnte).
Beim heutigen freien Start ist bei 22 der Runner am Zug. In der separaten
Probe auf der alten Stellung wählte H Grundgeld. Die Einzelproben prüfen
jeweils die aktuelle Sicht mit neu aufgebautem Planer. Sie rekonstruieren
keinen durchgehenden freien Verlauf mit dem damaligen Plangedächtnis.

- **22.** Mit dem fünften Credit rechnet die Vorschau mit *Datenwall* vor
  F&E für einen und *Rauschwall* vor HQ für drei Credits. Nach Entwicklung
  bleiben drei Credits. Die Vorschau wählt dann nur die Abwehr vor F&E.
- **25.** Im vorgegebenen Geldweg lehnt Defense die Aktivierung vor F&E
  in der Einzelprobe ab. Sie verlangt nach der Zahlung noch sechs Credits
  für andere Zwecke einschließlich HQ, verfügbar wären vier. Die
  Vertauschung der dritten und vierten unbekannten Karte in F&E ließ
  Corp-Sicht, KI-Eingabe und Entscheidung identisch. Bei vorgegebener
  Aktivierung endete dieser Run ohne Zugriff.
- **30 und 32.** Ohne Aktivierung folgte im Ausgangsfall der Diebstahl von
  *Solo-Einsatzteam*. In der vertauschten Folge blieb er aus. Bei 32
  kannte die Corp drei beziehungsweise null Runner-Punkte und lehnte
  den HQ-Schutz in beiden Einzelproben ab. Beim synthetisch auf drei
  Punkte verkürzten Ziel gewann der Runner schon bei 30. Dann entfällt
  jede Gegenaktion der Corp.
- **37 bis 40.** Nur im nachgespielten Weg mit Diebstahl und beiden
  Verzichten bleiben die fünf Credits vollständig für *Trojanisches
  Pferd*, *Verbrannte Erde* und *Vergeltungsschlag* verfügbar. Die Folge
  verbraucht zwei, drei und null Credits. Alle 19 Befehle und der Endhash
  `fnv1a:5e9a5909` entsprechen der Nachstellung aus Etappe 1. Eine Zahlung
  vor F&E ließe vier, allein die vor HQ zwei Credits. Eine bewusste
  Finanzierung des Schadensplans ist damit nicht belegt.

Die privaten Daten liegen im Hauptcheckout unter
`docs/Berichte/Projekt-Meister/Etappe-4-Abwehr-81944fcb15/`.
`Bericht.md` nennt die Startliste, die Auswertung und die Einzelproben.
Die historischen Kontrollen gehen nicht in die acht Partien ein.

## Gegenproben in weiteren Deckfamilien in Etappe 5

**Entscheidung.** Nur die Zahl der noch möglichen Auszahlungen fehlte
nachweislich für eine bessere Ausführung. Die Suche behält ihre Verteilung,
die Planmodule ihre Aufgaben. Eine vermutete Fortsetzung erhält keinen
Vorrang. Wir haben zwei Ausschnitte des Zwischenvergleichs, historische
Aufzeichnungen und gezielt aufgebaute Stellungen getrennt geprüft.
Sie liefern keine weitere Siegquote.

### Zwei verschiedene Fortsetzungen der Kampagne

Die [Nachstellung](../../../scripts/meister-suchprobe/prefix.mts) spielt
die Anfänge von 091 und 037 mit H und `uniform` bis zum betreffenden
Zugende nach. Die Befehle und ausgeführten Schritte stimmen jeweils mit
dem zugehörigen alten Verlauf überein. An der ersten unterschiedlichen Wahl
stimmen Sicht, Plangedächtnis und Zufallsstand überein. In 091 unterschieden
sich die Gedächtnisstände der beiden Verfahren vorübergehend bei 4 und 5.
Die [kontrollierten Tauschproben](../../../packages/ai/src/simulation/meister-search-transfer.native.test.ts)
ändern nur die Reihenfolge bereits angebotener Fortsetzungen innerhalb
des Suchanteils der *BBS-Flüsterkampagne*.

- **091/20 mit Rent to Own War Engine.** Von 44 Besuchen gehen bei
  `uniform` fünf an die Kampagne. Erst der letzte erreicht ihre Aktivierung.
  Ihre beste berechnete Folge hat −3. Zieht man die Aktivierung und
  die erste Auszahlung in diesem Anteil vor, erreicht die Suche auch
  die zweite Auszahlung. Dafür entfallen zwei Folgen, die *Personalabbau*
  entwickeln. Alle anderen bepreisten Einstiege behalten ihre Ergebnisse.
  Kampagne und Archivschutz liegen jetzt bei −2. Die Kampagne lässt zwei
  Credits mehr frei und gewinnt den bestehenden Gleichstandsvergleich.
  Wie H spielt die Corp Einbau, Aktivierung und beide Auszahlungen zu
  Ende. Sie hat sechs Credits.
- **091/21 nach dem Archivschutz.** Zweimal Grundgeld wäre weiterhin
  möglich und ergäbe vier Credits. Die neue Auskunft bestätigt diese
  Prognose. Der priorisierte Nachzug auf ICE zum Schutz einer Agenda
  bleibt die Referenz ohne gesicherten Vergleichswert
  (`conditional_reference`). Defense lässt ziehen, die Corp endet mit
  drei Credits. Der erste Unterschied betraf die Suche. Hier scheitert
  ein Wechsel trotz erinnerter Fortsetzung am Vergleich mit dem neuen
  Schutzbedarf.
- **037/3 mit Ivory Bastion.** Der vierte und letzte Besuch der Kampagne
  erreicht bei `uniform` die zweite Auszahlung. F&E bleibt offen.
  Tauscht man allein diesen Besuch gegen den Einbau von *Fels ist stark*
  vor F&E, steigt der Wert des Weges von −260,87 auf +1. Grundgeld
  bleibt mit +2 vorn. Der Einbau ist eine geprüfte Alternative. Nach
  Einbau der Kampagne, Aktivierung, einer Auszahlung und dem ICE-Einbau
  bleiben bei fünf, vier oder drei Startcredits sieben, sechs oder fünf.
  Die Aktivierung für sechs stoppt den vorgegebenen Run in den ersten
  beiden Fällen. Im dritten fehlt ein Credit, obwohl beide Einbauten
  legal bleiben.

Die zweite Auszahlung verbessert in 091 den gewählten Weg, verdrängt in
037 aber innerhalb desselben Einstiegs rechtzeitigen Schutz. Weder ein
fester Vorrang der Auszahlung noch das bloße Festhalten am vorhergesagten
Geldweg löst beide Situationen. Die Wirkung auf den späteren Spielausgang
ist offen.

### Mehrere Auszahlungen vor der Wertung

In den [Regelproben](#scheinoperationen-und-konzernkrieg) mit Original
Speed v1.0 und Universal Fast Advance wählt das Wertungsmodul bei einem,
zwei und drei Klicks und elf Credits aus drei Markern die Übertragung
von zwei auf *Konzernkrieg*. H sieht durch den bestehenden Vorrang P3
nur diesen Einstieg. Entwickeln ist in der Zugvorschau berechenbar.
Für Übertragung und Auszahlung meldet sie `outside_forecast`.
Die Engine bietet die konkrete Empfängerwahl erst nach dem ersten Schritt
an. In der anschließenden Stellung ist die Wertung frei möglich.

**Die Lücke liegt in der Finanzierung der bereits möglichen Wertung.**
Bei zehn Credits und vier Markern auf *Scheinoperationen* bleiben nach
der Übertragung zwei Marker. Bisher kannte die Finanzierungssuche nur
eine sichere Auszahlung. Sie gab die Wertung bei zehn Credits frei,
die Corp verlor alle zehn. Bei zwei vorgegebenen Auszahlungen erreichte
sie vor der Wertung zwölf und danach 24. Veränderte man nur die Angabe
der möglichen Nutzungen, fand die vorhandene Suche diesen Weg selbst.

Die [Auskunft der Engine](../../../packages/engine/src/ability-engine/card-implementation-runtime-activated-targets.ts)
begrenzt die gleichartigen Auszahlungen aus der aktuellen Quelle. Die
[Finanzierung vor einer kostenlosen Wertung](corp-plan-contracts.md#2-corpscore_agenda)
berücksichtigt den tatsächlich übrigen Vorrat und Pfändungen. Das
Wertungsmodul prüft den Empfänger und lässt den Restbestand neu bewerten.
Kein Marker kann gleichzeitig übertragen und ausgezahlt werden.

| Bei einem Klick und einem Marker auf der Agenda | Ergebnis des tatsächlich gespielten Restzugs bis zur Wertung |
| --- | --- |
| 10 Credits, 4 Marker | Nach Übertragung zweimal auszahlen. 24 Credits und 3 Punkte. |
| 10 Credits, 3 Marker | Die Schwelle ist unerreichbar. Bei der Wertung 0 Credits, ein Marker bleibt. |
| 11 Credits, 3 Marker | Eine Auszahlung reicht. 24 Credits. |
| 11 Credits, 2 Marker | Beide Marker sind für die Wertung nötig. 0 Credits und 3 Punkte. |
| 12 Credits, 3 Marker | Ohne Auszahlung werten. 24 Credits, ein Marker bleibt. |

Die [nativen Prüfungen](../../../packages/ai/src/simulation/meister-counter-funding.native.test.ts)
decken auch umgekehrte Angebotsreihenfolge, bis zu drei Auszahlungen,
Grundgeld als Ergänzung und eine bereits siegbringende Wertung ab.
Dann hat der Sieg Vorrang. Bei zehn Credits und einem gepfändeten
Einkommen reichen zwei Restmarker nicht, drei dagegen schon.
Die erste Gruppe von 40 kontrollierten Abläufen blieb im Endzustand
unverändert. In acht von 32 erweiterten Abläufen und sechs von 24
separaten Proben ab wertbarer Agenda stieg der Bestand bei gleicher
Punktzahl von null auf 24. Das sind Varianten desselben Mechanismus.
Der freie Vergleich mehrerer im Voraus bewerteter Markernutzungen und
der Nutzen zusätzlichen Deckwissens bleiben offen.

### Bindung, offene Antworten und Abwehr

- **Zugende.** Bei Original Speed v1.0 und Ivory Bastion blieb nach
  vorgegebenem Grundgeld mit sechs Karten bei Limit fünf die Abwehr
  in der Vorschau offen (`pending_resolution`). Mit fünf war sie
  berechenbar. Beide Bots beendeten den Zug. Nur bei Überhand übernahm
  das Handmodul die neu angebotene Abwurfwahl. Der Runner begann jeweils
  mit fünf Karten im HQ der Corp. Die offene Bewertung ist kein
  verlorener Ausführungsauftrag.
- **Werkstatt unter Gleis vier.** Mit Ivory Bastion und Rent to Own War
  Engine gegen einen kontrollierten Runner schützt der *Eiswall* bei
  null oder einem Runner-Credit gegen *Zwerg* nur in einer der beiden
  offenen Antworten. Die Corp lässt den Schutz unbekannt. Bleibt
  *Zwerg* auf der Hand, halten beide Antworten den Zugang geschlossen.
  H installiert *Tycho-Erweiterung* hinter dem *Eiswall*. Die
  [Werkstattregel](#eine-offene-entscheidung-des-runners) bleibt bestehen.
- **Gemeinsame Abwehr.** Bei Ivory Bastion schützt die Corp im
  kontrollierten Run auf HQ *Priorisierte Anforderung*. Das Siegziel
  ist für diese Probe auf drei Punkte gesetzt. *Datenwall 2.0* und
  *Kristallwall* kosten zusammen sechs Credits. Beide Bots aktivieren
  beide ICE und stoppen *Korrosion* mit drei Runner-Credits. Einzeln
  gestatten sie den Zugriff. Bei vier Runner-Credits reicht selbst die
  gemeinsame Aktivierung nicht. Hier bestätigt die Engine die gemeinsame
  Verwendung. Die [Stärkung durch Kleiner Hund](#warum-die-äußere-aktivierung-in-start-1-zählt)
  aus Etappe 4 fehlt. Ein weiterer unabhängiger Fall für diese Lücke
  steht aus.
- **Historische Kontrolle auf `68e9fc74c6e`.** In 047/269–270 blieb
  derselbe Wirtschaftsplan gebunden. Zweimal Geld lag mit −6 noch
  vor dem ICE-Weg mit −21,3. Der günstigere vorhergesagte Einbau blieb
  ungespielt. In 069/39 konkurriert laut damaliger Nachrechnung weniger
  unmittelbare Diebstahlsgefahr mit einem offeneren Wertungsfort.
  Die Corp entwickelte dieselbe Agenda nach dem Runner-Zug bei 54
  erneut. In 077/156 folgten bei 176 bis 178 drei weitere Entwicklungen
  derselben Agenda und bei 179 ihre Wertung. Diese Archivbefunde belegen
  weder einen Gedächtnisverlust noch einen besseren alternativen
  Spielausgang.

Die privaten Nachweise stehen im Hauptcheckout unter
`docs/Berichte/Projekt-Meister/Etappe-5-ad224b4657/Bericht.md`.
Die technische Prüfung verwendet ausschließlich Entwicklungsstellungen
und die benannten Archivkontrollen.

## Vorbereitung der Schlussprüfung in Etappe 6

**Stand 01.01.2027.** Die private Auswahl auf `b2cdd9329a` bindet
Listen, Reihenfolge und Seeds. Der [geprüfte Lauf](#technischer-stand-der-schlussprüfung)
übernimmt diesen Entwurf unverändert und verbindet ihn mit den
Antwortzeitgrenzen, der Messung und den Quellständen.
Der ursprüngliche Lauf ist [unterbrochen](#unterbrechungen-der-schlussprüfung).
Die folgenden Angaben gelten nur für den damaligen Stand.

### Was die beiden Fassungen voneinander trennt

| Rolle | Technische Einstellung | Geprüfte Frage |
| --- | --- | --- |
| Bisheriges H vor Etappe 2 | `pre_stage_2` | Welchen Einstieg und welche Fortsetzung wählt die frühere Vergleichslogik mit dem heutigen Fachwissen? |
| Kandidat, reguläres H | `reference` | Was bringen die erneute Prüfung im Restzug und die Korrekturen der freien Auswahl und des Gleichstands zusammen? |

Der Name `reference` bezeichnet im Simulator das **heutige** H.
Im [Zwischenvergleich](#zwischenvergleich-vor-der-ausweitung) trat dagegen
`uniform` an. Die damals beobachteten Siegerwechsel und Ausfälle dienen
nur der Fallzahlplanung für die neue Paarung. Die [Auszahlungsregel aus
Etappe 5](#mehrere-auszahlungen-vor-der-wertung) gilt für beide Seiten
des Vergleichs. Der Versuch kann ihren Einzelbeitrag nicht bestimmen.

- [Beide H-Fassungen](../../../packages/ai/src/plans/corp-strategy-choice.ts)
  nutzen die reguläre Suche und dasselbe [Besuchsbudget](../../../packages/ai/src/plans/corp-position-search.ts).
  Bei freiem Vergleich gilt `max(24, 4 × n)`, beim besonderen Handvergleich
  `max(24, 5 × n)` für die Zahl der Vergleichsplätze. Sonst gilt die
  reguläre Grenze von 24. Die Laufzeit beeinflusst die Wahl nicht.
- [Dieselben Einstellungen](../../../scripts/meister-c3/development.mts)
  für beide Arme. Unbegrenzt, sieben Agendapunkte, beide Bots schwer,
  identische Snapshots, Engine- und KI-Seeds und derselbe Runner pro Paar.
  Verschiedene Runner-Spielweisen entstehen durch die Decks. Keine
  Änderung des Controllers, der Module, der Stilmischung oder der Hinweise.
- [Verfahrensbindung](../../../packages/ai/src/simulation/meister-simulator.native.test.ts)
  und [unterschiedliche Agendawahl](../../../packages/ai/src/simulation/meister-contested-tie.native.test.ts)
  sind gezielt geprüft. Die [Messung am Server](#antwortzeiten-des-ausgewählten-h)
  vergleicht den spielbaren Kandidaten ohne Verfahrensvorgabe mit dem
  ausdrücklich an `reference` gebundenen Simulator. `pre_stage_2` bleibt
  ausschließlich eine Versuchsreferenz.

### Umfang und Trennung der Schlussgruppe

Der [Entwurf](../../../scripts/meister-schluss/design.mts) sieht **1.280 Paare
mit 2.560 Partien** vor. Je eine Liste aus vier weiteren Corp- und vier
weiteren Runner-Familien. Alle 16 Kombinationen kommen in jedem der
80 Blöcke einmal vor. Je Kombination beginnt jedes Verfahren 40-mal,
je Familie sind 320 Paare geplant. Keinen Siegerstand zwischen den
Blöcken auswerten. Nur Fortschritt und technische Fehler melden.

- Die Auswahl verwendet Deckbeschreibungen und Kartenbestand.
  Der bisherige Entwicklungspool, beide früher zurückgestellten Corp-Listen
  und die zusätzlichen Listen der technischen Gegenproben bleiben draußen.
  Die vier Runner-Listen der früheren Paarungen waren alle bereits im Einsatz.
- Die [Deckprüfung](../../../scripts/corp-paired-decks.mts) bestätigt
  Format, KI-Unterstützung und Kartensätze. Die [Ähnlichkeitsprüfung](../../../scripts/corp-g2-design.mts)
  zählt gemeinsame Karten einschließlich Kopien relativ zur kleineren Liste.
  Ab 70 % oder ab 55 % mit mindestens zwei gemeinsamen Schlüsselkarten und
  einer gemeinsamen Hauptstrategie scheidet eine Kombination aus.
  Bei 80 Vergleichen derselben Spielseite lagen höchstens 40 % mit den
  bisherigen Listen und 48,9 % innerhalb der Auswahl vor.
  Alle 2.560 Seedwerte sind verschieden und von den 932 unterschiedlichen
  Werten der geprüften Zwischenpläne getrennt.
- Die Aussage betrifft den festgelegten Mix. Eine Liste je Familie und
  viele Austeilungen derselben Listen erlauben keine Hochrechnung
  auf alle künftigen Deckfamilien. Verwandte Strategien können trotz
  verschiedener Listen ähnliche Schwächen haben.

### Wie aussagekräftig der geplante Vergleich ist

Die [Fallzahlrechnung](../../../scripts/meister-schluss/sensitivity.mts)
zählt mögliche Ergebnisse unter einer Modellannahme. Beim Anteil
gewechselter Corp-Siege `q` und dem wahren Unterschied `d` haben die
beiden Wechselrichtungen die Wahrscheinlichkeiten `(q + d) / 2` und
`(q − d) / 2`. Das bestehende [gepaarte 95-%-Scoreintervall](../../../scripts/meister-spielvergleich.mts)
bestimmt die Grenzen. Es wird keine Partie erzeugt.

Bei derselben Ausfallquote wie im Zwischenvergleich wären rund
1.227 Paare insgesamt und 307 je Familie auswertbar. Bei 1.227 Paaren
sind mindestens 37 zusätzliche Corp-Siege im Saldo nötig. Für die
Rechnung sind die Starts unabhängig und die Wechselraten gleich.
Die damaligen 24 Wechsel in 184 gewerteten Paaren dienen als
Rechenbeispiel. Die tatsächliche Rate für das heutige H ist unbekannt.

| Wechselrate | Angenommener Vorteil | Untergrenze über null | Zusätzlich mindestens drei Punkte gemessen |
| ---: | ---: | ---: | ---: |
| 6 % | +3 Prozentpunkte | 99,4 % | 51,1 % |
| 13,04 % | +3 Prozentpunkte | 83,2 % | 50,9 % |
| 15 % | +3 Prozentpunkte | 77,7 % | 50,9 % |
| 13,04 % | +4 Prozentpunkte | 97,5 % | 84,2 % |

Die letzte Spalte berücksichtigt beide Gewinnbedingungen vor der
Prüfung auf Familienverluste. Direkt an der Schwelle von drei Punkten
liegt etwa die Hälfte der Messungen unter dem Mindestgewinn. Mehr
Paare allein lösen das nicht. Bei 13,04 % Wechseln würde ein tatsächlicher
Rückgang von fünf Punkten insgesamt mit rund 84,4 % Wahrscheinlichkeit
den Stopp auslösen. In einer einzelnen Familie wären es bei 7,5 Punkten
Verlust nur 24,7 %, bei zehn Punkten 76,1 %. Ein ausgebliebener Stopp
belegt daher keine Unbedenklichkeit.

### Auswertung und Wiederaufnahme

1. Den [gebundenen Stand](#technischer-stand-der-schlussprüfung) mit
   `check` prüfen. Er hält die [gemeinsame Grundlage](#was-für-einen-vergleich-gleich-bleiben-muss)
   für beide Fassungen fest. Der frühere Starter und Auswerter für
   192 Paare bleibt dem Vergleich mit `uniform` vorbehalten.
2. Je Paar beide Journale und den Prüfbeleg sichern. Den ersten Unterschied
   in Befehl, Bindung oder Gedächtnis von der ersten Änderung des
   Zustands unterscheiden. Nur bei gleicher Vorgeschichte, Eingabe,
   Zufallsstand und Gedächtnis direkt vergleichen. Jede Partie mit
   `replayPolicy: "always"`, gültiger Aktionsbindung und StateHash prüfen.
   Ein technischer Fehler, ein Sichtverstoß oder Replayfehler stoppt
   den betroffenen Vergleich sofort. Die [Regel zur Wiederaufnahme](#zwischenvergleich-vor-der-ausweitung)
   gilt weiter. Erfolgreiche Paare erhalten. Bei einer Korrektur nur
   konkret betroffene Paare mit beiden Armen und den bisherigen Seeds
   erneut prüfen. Kein selbstständiger Gesamtneustart.
3. Einmal nach vollständiger technischer Abnahme auswerten.
   Bei 600 Befehlen ohne Ergebnis in einem Arm das Paar von der
   Siegwertung ausnehmen, beide Verläufe erhalten und die Ausfälle je
   Arm und Gruppe nennen. Kein Ersatz. Ein Remis ist kein Corp-Sieg.
   Pro gewertetem Paar zählt Corp-Sieg mit heutigem H minus Corp-Sieg
   mit früherem H. Den Saldo durch die Zahl gewerteter Paare teilen.
   Beide Wechselrichtungen, Endgründe und Antwortzeiten einschließlich
   limitierter Verläufe gesondert berichten.
4. [Unveränderte Grenzen](#entscheidungen-vor-dem-spielvergleich)
   am ungerundeten Ergebnis prüfen. Je ein Intervall insgesamt sowie
   für jede der acht Familien ohne Mehrfachkorrektur. Obere Grenze
   unter −2 Punkten insgesamt oder unter −5 in einer Familie hat
   Vorrang vor einem Gesamtgewinn. Ohne wertbare Paare in einer
   Gruppe bleibt die Prüfung offen. Für den Nachweis zählen mindestens
   +3 Punkte insgesamt und eine Untergrenze über null. Keine Änderung
   an der Schlussgruppe nach Sichtung der Ergebnisse.

### Antwortzeiten des ausgewählten H

Aus den acht bereits gespielten H-Verläufen der [Nachmessung](#wahl-zwischen-besseren-agendaeinbauten)
wurden je 16 Corp-Hauptentscheidungen ohne ausgeführtes Zugende
[rekonstruiert](../../../scripts/meister-schluss/positions.mts). Die Auswahl
nimmt die Mitte jedes Sechzehntels in zeitlicher Reihenfolge,
unabhängig von Ergebnis und Aufwand. Auf die 128 Stellungen entfallen
66 Planentscheidungen, 38 Prioritätsentscheidungen und 24 gebundene
Fortsetzungen. Vor jeder Stellung stimmen Eingabe, Plangedächtnis und
Zufallszähler mit dem Archiv überein. Alle acht Vorgeschichten bestehen
die Replayprüfung bis zum letzten ausgewählten Schritt.

Der [warme Server-Worker](../../../apps/server/src/meister-decision-cost.native.test.ts)
entscheidet jede Stellung einmal einzeln und einmal zusammen mit einer
Stellung aus einer anderen Partie. Die Reihenfolge der beiden Lasten
wechselt. Gemessen wird vom Aufbau der KI-Eingabe bis zur Rückgabe
der Entscheidung mit Gedächtnis. Künstliche Wartezeit, Laden der
Stellung, Anwendungsprüfung und Replay liegen außerhalb der Messung.
Bei allen 256 Abrufen stimmen Eingabe, gewählte Bindung, Aktion,
Folgegedächtnis und StateHash mit dem Simulator überein. Das Replay
der angewandten Aktion bestätigt den Zustand.

| Gleichzeitige Anfragen | Median | 95. Perzentil | 99. Perzentil | Maximum |
| --- | ---: | ---: | ---: | ---: |
| Eine | 0,294 s | 2,570 s | 11,122 s | 21,060 s |
| Zwei | 0,366 s | 2,849 s | 11,133 s | 20,910 s |

Empirische Ränge `ceil(p × 128)` pro Last. Bei beiden Lasten bleiben
122 der 128 Antworten unter drei Sekunden. Dieselben zwei Stellungen
dauern jeweils länger als zehn Sekunden.

- **005/318, Ivory Bastion.** 20 legale Aktionen, 19 Bindungen.
  Auf den Aufbau der Eingabe entfallen einzeln 0,310 der 11,122 Sekunden.
- **008/481, Hidden Node & Region Trap.** 37 legale Aktionen,
  35 Bindungen. Auf den Aufbau der Eingabe entfallen einzeln 0,744 der
  21,060 Sekunden. Die Wahl bleibt bei der bisherigen Empfehlung.

Beide Spitzen treten schon einzeln auf. Die meiste Zeit fällt nach
dem Aufbau der Eingabe an. Die [Ursachen](#warum-zwei-entscheidungen-besonders-lange-dauern)
unterscheiden sich. Das 99. Perzentil beruht hier auf der zweitlangsamsten
Stellung. Acht gleich gewichtete Verläufe belegen keine allgemeine
Häufigkeit im Spielbetrieb. Die Grenzen betreffen die Abnahme am
Server. Eine Stoppuhr verändert weder Suchbesuche noch Spielverlauf.

Die erste Messung ging den beiden Optimierungen voraus. Für die
[verbindlichen Grenzen](#entscheidungen-vor-dem-spielvergleich) zählt die
[Nachprüfung am integrierten Stand](#zeitabnahme-am-integrierten-stand).

Der private Bericht zu Deckauswahl, Prüfwerten, Messdaten, langsamen
Stellungen und Wiederholung liegt im Hauptcheckout
unter `docs/Berichte/Projekt-Meister/Etappe-6-Vorbereitung-b2cdd9329a/Bericht.md`.

#### Warum zwei Entscheidungen besonders lange dauern

**Die beiden Optimierungen sind umgesetzt.** Suche, Bewertungsregeln
und Besuchsgrenzen bleiben gleich. Die beiden Engpässe wurden am
Stand `cee6dee92b` in getrennten Versuchen untersucht.

**Schutz eines Forts.** In 005/318 prüft Defense über 50 Aufzählungen
3.264 zulässige Kombinationen von ICE. Eine andere Freigabe vor HQ
lässt die lokale Rechnung für F&E oft unverändert und umgekehrt.
Bei 24.320 von 26.112 lokalen Rechnungen wiederholten sich Ergebnis,
Belege und Zugriffswege. Die [Abwehr](corp-plan-contracts.md#bezahlbare-schutzvarianten)
verwendet diese Ergebnisse jetzt innerhalb derselben Aufzählung
wieder. Für jede Kombination prüft sie weiterhin, was der gemeinsame
Etat für Aktivierungen und Wertung trägt. In 008/481 gab es keine
solche Wiederholung.

**Risiko bei einer Fortsetzung.** In 008/481 erzeugte Maestro für
37 mögliche Zwischenstände 1.198 Risikoprognosen. Der Planer prüfte in
jedem Zwischenstand eine konkrete Folgeaktion. Für ihre Beurteilung
brauchte er weiterhin konkurrierende Angebote. Die
[Planprüfung](../../../packages/ai/src/runtime/maestro-review.ts)
erhält alle legalen Aktionen. Bei 668 Prognosen blieb eine Nachfrage
aus. Die Engine prüft die Bindung der Aktion unabhängig vom
[gesonderten Risikoabruf](controller-contract.md#corporation-ki).
Dieser ist an die Entscheidung, den bestätigten Zugweg, die Aktion
und ihre Version gebunden. Die Eingabe beim tatsächlich gespielten
Klick bleibt vollständig.

#### Antwortzeiten nach beiden Optimierungen

Die [Servermessung](#antwortzeiten-des-ausgewählten-h) wurde mit
denselben 128 Entwicklungsstellungen und derselben Lastfolge wiederholt.
Alle Werte in Sekunden. Je Stellung und Last gibt es einen Messwert.

| Last | Median | 95. Perzentil | 99. Perzentil | 005/318 | 008/481 und Maximum |
| --- | ---: | ---: | ---: | ---: | ---: |
| Einzeln vorher | 0,294 | 2,570 | 11,122 | 11,122 | 21,060 |
| Einzeln nachher | 0,299 | 2,204 | 4,471 | 4,390 | 9,881 |
| Zwei parallel vorher | 0,366 | 2,849 | 11,133 | 11,133 | 20,910 |
| Zwei parallel nachher | 0,371 | 2,463 | 4,482 | 4,288 | 10,246 |

Die langen Antworten wurden deutlich kürzer. Bei beiden Lasten
blieben 124 von 128 Antworten unter drei Sekunden, zuvor jeweils 122.
Der Median lag beide Male fünf Millisekunden höher. Einzelmessungen
können schwanken. Bei paralleler Last dauerte 008/481 noch über zehn
Sekunden. Die Messung liefert keine allgemeine Zeitgarantie.

**Unveränderte Spielweise in der Stichprobe.** Nach der ersten Änderung
und nach beiden Änderungen stimmten alle 128 Entscheidungen mit dem
Ausgangsstand überein. Verglichen wurden auch die Bewertung, die
untersuchten Wege und die gewählte Bindung. Der Entscheidungsweg des
Simulators und der Server-Worker ergaben dasselbe Folgegedächtnis,
dieselben Zufallsziehungen und denselben Zustand nach dem Replay.
Die 256 zeitlich gemessenen Serverabrufe bestätigten die archivierten
Simulatorergebnisse. Diese Einzelprüfungen ersetzen keinen
Spielstärkevergleich.

**Gegenproben.** Bei den beiden Spitzen und fünf Kontrollstellungen
wurden alle 2.122 zurückgestellten Auskünfte ausdrücklich abgerufen.
Nach Vervollständigung stimmten alle 161 Zwischenstände inhaltlich
und im Planungsfingerabdruck mit der ursprünglichen Rechnung überein.
Die [Abwehrtests](../../../packages/ai/src/corp/defense/corp-agenda-window-budget.native.test.ts)
prüfen unterschiedliche Freigaben, Reserven und unbekannte Preise.
Die [Prüfung der Vorschau](../../../packages/ai/src/simulation/meister-opening-risk.native.test.ts)
deckt den tatsächlichen Abruf, zwei Wege mit gleicher Zustandsversion
sowie fehlende und fehlerhafte Auskünfte ab.

Im Hauptcheckout liegen die private Ursachenanalyse und der
Vergleich der Optimierungen unter
`docs/Berichte/Projekt-Meister/Antwortzeiten-cee6dee92b/Analyse.md`
und im Unterordner `Umsetzung/Bericht.md`.

### Zeitabnahme am integrierten Stand

Auf `7c5ccd5a6b` prüften der Simulator und der warme Server-Worker die
128 archivierten Corp-Hauptentscheidungen erneut. Messbeginn,
Lastfolge und Auswahl entsprechen der [ersten Messung](#antwortzeiten-des-ausgewählten-h).
Die [Zeitprüfung](../../../scripts/meister-schluss/admission.mts) bindet auch
die Zuordnung jeder Stellung zu Last und Reihenfolge. Zusammengefasste
Werte in Sekunden, für die Anzeige gerundet.

| Last | Median | 95. Perzentil | 99. Perzentil | Maximum | Unter 3 s | Unter 5 s |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Einzeln | 0,306 | 2,423 | 4,586 | 10,417 | 123/128 | 127/128 |
| Zwei parallel | 0,369 | 2,473 | 4,575 | 10,590 | 123/128 | 127/128 |

**Beide Lasten bestehen.** Jeweils nur 008/481 lag über zehn Sekunden.
In der [untersuchten Stellung](#warum-zwei-entscheidungen-besonders-lange-dauern)
mit 37 Angeboten und 35 Bindungen dauerte der Eingabeaufbau 0,805 bzw.
0,788 Sekunden. Der Großteil der Zeit entfällt weiterhin auf die
Entscheidung nach der Eingabe. Über die Häufigkeit solcher Ausreißer
außerhalb der Stichprobe ist damit nichts entschieden.

**Aktueller Zustandsnachweis.** Bei 003/132 mit *Externe Sicherungen*
wich der Zustand nach dem Befehl im ersten Messversuch vom Archiv ab.
Die Engine hält nun die Herkunft der Archivwahl im Zustand und in der
offenen Auswahl sowie den Fortschritt der Spielchronik fest. Eine
getrennte Gegenprobe ohne diese drei zusätzlichen Felder ergibt den
früheren Hash. Der Simulator hat den Klick vom selben Ausgangszustand
aus mit der aktuellen Engine ausgeführt. Das Replay bestätigt den neuen
Hash einschließlich aller Felder. Für die übrigen 127 Klicks gilt
weiterhin der archivierte Hash. Die Archive blieben unverändert.

In allen 128 Stellungen stimmten Eingabe, Plangedächtnis vor dem Klick,
Wahl, Bindung und Folgegedächtnis mit dem Archiv überein. Alle 256
Serverabrufe bestätigten den Simulator einschließlich der gültigen
Folgezustände und des Replays. Die Zeitwerte stammen vollständig aus
dem abgeschlossenen Messlauf. Der abgebrochene Versuch bleibt getrennt.

### Technischer Stand der Schlussprüfung

Der [Starter](../../../scripts/meister-schluss/run.mts) auf `831bec0ed1`
bindet den privaten Entwurf, die vollständige Zeitmessung und die
[Quellstände](../../../scripts/meister-schluss/admission.mts). Für den
Ausführungsstand zählen die Git-Inhalte der beteiligten Pakete, des
Servers, der Deckdaten, der Prüfskripte und ihrer Konfiguration sowie
die Node-Version. Änderungen nur an der Projektdokumentation lassen die
Bindung gültig. Für den Lauf den geprüften Worktree verwenden, auch
wenn sich `main` inzwischen weiterentwickelt. Eine andere gemeinsame
Grundlage erfordert eine neue Zuordnung und bei verändertem Laufzeitcode
eine erneute Zeitabnahme. Der Abgleich des Entwurfs bestätigte alle acht Listen,
80 Ähnlichkeitsprüfungen, 16 Kombinationen und 2.560 verschiedene Seeds
ohne Überschneidung mit den 932 Seedwerten der Zwischenpläne.

- `bind` hat den privaten Lauf einmal angelegt. `check` prüft die Bindung
  und lädt den [Arbeitsprozess](../../../scripts/meister-schluss/worker.mts)
  ohne Spielauftrag. `status` zeigt den technischen Fortschritt und
  gestoppte Paare. Beide Prüfungen belassen die Serie im bisherigen Stand.
- Erst nach gesondertem Auftrag startet `run` mit einem bis drei Prozessen.
  Die [Paarsteuerung](../../../scripts/meister-schluss/runner.mts) hält die
  vorgegebene Reihenfolge ein und meldet nur fertige Paare und Fehler.
  Bei einem Fehler stoppt sie auch die anderen laufenden Arbeitsprozesse.
  Die [Prüfung der Journale](../../../scripts/meister-schluss/evidence.mts)
  unterscheidet bei einem Zufallsentscheid das gebundene Angebot von der
  tatsächlich ausgeführten Aktion.
- Die [private SQLite-Datei](../../../scripts/meister-schluss/ledger.mts)
  sichert jedes geprüfte Journal und jeden Paarbeleg einzeln. Nach
  gewöhnlicher Unterbrechung prüft `run` vorhandene Belege und ergänzt
  fehlende Arbeit. Ein technischer Stopp sperrt Fortsetzung und Auswertung.
  Nach Klärung dokumentiert `revise` Grund, bisherige und neue Fassung
  sowie weitere konkret betroffene Paare. Es behält vollständige gültige
  Paare samt Herkunft. Gestoppte, betroffene und nur teilweise vorliegende
  Paare werden bei einem Wechsel der Fassung zuerst mit beiden Armen
  und denselben Seeds geprüft. Es gibt keinen automatischen Gesamtneustart.
- `evaluate` prüft die 1.280 Paarbelege und die 2.560 zugeordneten
  Journale. Die [einmalige Auswertung](../../../scripts/meister-schluss/evaluate.mts)
  nennt pro Paar den verwendeten Stand und zählt jeden Start einmal.
  `export` schreibt den gespeicherten Bericht in eine neue private Datei.

Der technische Durchlauf mit synthetischen Belegen prüfte unter anderem
Fehler im zweiten Arm, Abbruch paralleler Arbeit, beschädigte Journale,
Wechsel der Fassung, Verlustgrenzen, fehlende Familien und Mehrfachzählung.
Der echte Arbeitsprozess bestätigte die Konfiguration ohne Spielauftrag.
Die ursprüngliche Vorbereitung ließ alle 1.280 Paare ungespielt.

Messwerte, Laufkennung und Bedienhinweise liegen privat im Hauptcheckout
unter `docs/Berichte/Projekt-Meister/Etappe-6-Abnahme-7c5ccd5a6b/Bericht.md`.

### Unterbrechungen der Schlussprüfung

**Paar 16.** Nach 15 vollständigen Paaren fehlte trotz erfolgreichem
Prozessende das zweite Journal. Der [Arbeitsprozess](../../../scripts/meister-schluss/delivery.mts)
wartet seit `e09a759147` auf die Bestätigung des gespeicherten Journals.
Die Fortsetzung übernahm alle 15 Paare und prüfte 16 und 18 erneut.

**Paar 53.** In der zweiten Partie nahm die Corp *Marionette* nach
der Passage ins HQ zurück. Die offene Gebühr von *Rasmin Bridger*
blieb bestehen. In Zustand 227 verwarf der Runner beide legalen Angebote,
weil er das passierte ICE noch außerhalb des nächsten ICE erwartete.
Die [Runner-Korrektur](../../../packages/ai/src/runtime/runner-fort-pass-toll.ts)
in `4169299f37` verwendet den öffentlichen Passagebeleg und prüft das
aktuelle Ziel. Zahlungsbetrag, LegalActions und Bindung des passierten
ICE bleiben bei der Engine. Die Wahl zwischen Zahlung und Abbruch
bleibt bei `runner.convert_run_window`.

Mit identischem Ausgangszustand und identischer Eingabe endete der Run
regulär. Das Replay bestätigte Zustand 228. In zwei unabhängigen
Teststellungen zahlte der Runner und setzte den Run fort.
Die Korrektur ändert keine Bewertung einer bereits zugelassenen Wahl.
Die 51 abgeschlossenen Paare bleiben erhalten. Die Nachstellung endete
direkt nach der betroffenen Entscheidung und zählt nicht als Partie.

Nur bei gesondertem Auftrag für diesen ursprünglichen Vergleich zuerst
die Paare 53 und 50 mit den ursprünglichen Seeds und beiden Verfahren
prüfen. Für die Moduländerungen gelten die [Voraussetzungen für einen
neuen Spielvergleich](#voraussetzungen-für-einen-neuen-spielvergleich).
