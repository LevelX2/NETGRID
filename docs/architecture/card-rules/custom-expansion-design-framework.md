# Kriterien und Vorgehen für eigene Erweiterungssets

Stand: 2026-11-28

Status: Entwurfsgrundlage für eine mögliche eigene Erweiterung. Setgröße,
Mechaniken, Karten und Balancinggrenzen sind Vorschläge. Die bestehenden
Engine-, Kartenpool- und Freigabeverträge bleiben maßgeblich.

## Ziel und Machbarkeit

Ein eigenes NETGRID-Set ist mit der vorhandenen Engine, CardSpec-Registry,
Deckbibliothek und Replay-Infrastruktur realistisch. Entwurf, Regelprüfung,
Implementierung und automatisierte Gegenproben lassen sich weitgehend durch
Codex bearbeiten. Ob die Karten angenehm zu spielen sind, interessante
Bluffs erzeugen und auch gegen kreative menschliche Decks bestehen, braucht
zusätzlich menschliche Partien und mehrere Überarbeitungen.

Die knappste Ressource ist prüfbarer Gestaltungsraum auf dem gewünschten
Stärkeniveau. Neue Namen und Zahlenkombinationen lassen sich leicht erzeugen.
Ein guter Entwurf braucht dagegen eine eigene Spielsituation, einen
nachvollziehbaren Preis und einen Grund, warum er neben vorhandenen Karten
gespielt werden sollte.

Als Ausgangspunkt dient der Pilot mit zwölf unterschiedlichen Karten.
Die Karten sind als vorläufige Entwurfsbasis akzeptiert; ihre Spielbarkeit
und Balance sind damit nicht abgenommen. Nach dessen Auswertung kann ein
Set mit ungefähr 60 unterschiedlichen Karten entstehen. Arbeitsziel für
das erste Set bleibt eine neue tragende Mechanik mit erkennbarem Mehrwert
gegenüber zusätzlichen Regeln und Merklast.

Der aktuelle Pilot Maintenance Window kombiniert vorhandene Bausteine ohne
neue gemeinsame Schlüsselwortregel. Die ursprünglich erwogene Zielansage
erfüllte die Anforderungen an geringe Merklast nicht. Als ergänzende
Mechanikbasis ist inzwischen der Zyklus aus Grundfunktion, freiwilliger
Leistungsspitze, Ausfall und bezahlter Reparatur vereinbart. Der
[Redline-/Override-Funktionsentwurf](maintenance-window-redline-failsafe-card-concepts.md)
stellt dazu zwölf zusätzliche Karten vor. Die getrennten Namen und die
Ausgestaltung als Runner-Initiative beziehungsweise Korp-Notfallreaktion
sind Vorschläge zur Beurteilung; ihre Freigabe steht noch aus.

Sichtbare Reserven, neue Kostenkurven und einmalige Werkzeuge allein
erfüllen das Ziel einer neuen Kernmechanik noch nicht. Die zwölf ersten
Entwürfe und ihre bebilderten Ausgaben bleiben als Setkandidaten erhalten.
Die zusätzliche Gruppe erhält erst nach der Funktionsfreigabe Bilder und
Kartenlayouts; Spielimplementierung und Balancingabnahme sind eigene Schritte.

## Tatsächliche Ausgangsbasis

Die lokale CardSpec-Registry enthält im geprüften Ausgangsbestand vom
2026-11-27 insgesamt 582 aktive Kartenbeschreibungen aus den drei normalen
Kartensets: Originalset V1 mit
374, Proteus mit 154 und Classic mit 54. Systemidentitäten und internes
Testset sind darin nicht enthalten. Das ist eine Bestandsaussage über diese
NETGRID-Registry, keine Aussage über historische Druckauflagen. Darunter
sind 106 ICE und 47 Programme mit dem Subtyp Icebreaker.

Der Standarddeckkatalog führt 57 aktive Listen, davon 31 Corp und 26 Runner.
Diese Listen liefern eine Ausgangsauswahl für unterschiedliche Strategien;
ihre Anzahl ist kein Nachweis gleicher Stärke oder gleicher KI-Unterstützung.

Als vorgeschlagenes Zielformat gilt zunächst die Erweiterung zusammen mit
Originalset, Proteus und Classic. Ein eingeschränkter Pool wäre ein eigenes
Balancingziel. Die normalen Profile begrenzen Karten auf drei Exemplare;
die vorhandenen Set-Fraktionen werden im jeweiligen Profil als neutral
behandelt. Eine aus anderen Spielen bekannte Fraktionssteuer ist deshalb
kein verlässlicher Schutz für eine besonders universelle neue Karte.

Die technischen Identitäten begründen keinen Bedarf nach neuen Identitäten
oder einem Fraktionssystem. Die regulären Corp-Deckregeln für Deckgröße und
Agendapunkte bleiben bindend. Beispielsweise benötigen 45 bis 49 Karten
20 bis 21 Agendapunkte.

## Der Auftrag vor dem ersten Kartenentwurf

Ein Setbrief sollte folgende Entscheidungen festhalten:

- Welche zwei oder drei Erfahrungen soll das Set häufiger ermöglichen?
- Welcher bestehende Kartenpool und welches Regelprofil gelten?
- Welche Strategien sollen Unterstützung erhalten, ohne dass ihr Bedarf nur
  aus einer Schwäche der aktuellen KI abgeleitet wird?
- Wie viele unterschiedliche Karten und welche Kartentypen werden gebraucht?
- Welche Regelneuheit trägt das Set, und welche Ideen bleiben bewusst für
  spätere Sets übrig?
- Welche bestehenden Spielweisen und Kostenverhältnisse sollen erhalten bleiben?
- Wird eine breite Erweiterung oder ein enges Themenpaket entworfen?

Für das erste Set lautet ein brauchbares Ziel: Mehr lohnende Entscheidungen
über Vorbereitung, Liquidität und Angriffsziele; Unterstützung für mehrere
Deckideen auf beiden Seiten; begrenzte Vorteile, die gewöhnliche vorhandene
Decks beantworten können.

## Kriterien für Mechaniken und einzelne Karten

| Kriterium | Prüffrage | Konsequenz für den Entwurf |
| --- | --- | --- |
| Eigene Entscheidung | Wann ändert die Karte die beste Handlungsoption? | Eine reine Umbenennung oder kostenlose Verbesserung reicht nicht. |
| Rolle im Deck | Welcher vorhandene Deckplatz wird ersetzt, und was geht dadurch verloren? | Die Karte braucht einen konkreten Einsatzgrund und reale Opportunitätskosten. |
| Preis und Stärke | Welche gesunden Vergleichskarten begrenzen ihren Wert? | Mehrere Rollenanker verwenden; einzelne extreme Altkarten sind kein Zielwert. |
| Wirksamer Nachteil | Trifft der Nachteil gerade die Decks, die die Karte spielen wollen? | Ein Nachteil, den diese Decks ohnehin umgehen, bezahlt keine Mehrleistung. |
| Gegenmöglichkeiten | Was kann ein gewöhnliches Bestandsdeck vorher oder nachher tun? | Die neue Erweiterung darf nicht die einzige Antwort auf ihr eigenes Problem liefern. |
| Spielrhythmus | Welche frühen Gewinne, Sperren oder zusätzlichen Wiederholungen ermöglicht sie? | Durchschnittlicher Nutzen allein reicht bei extremen Spitzen nicht. |
| Vielfalt | Hilft sie einer bestimmten Strategie oder wird sie überall Pflicht? | Breiter automatischer Einsatz ist ein Warnsignal; geringe Nutzung allein beweist keine Schwäche. |
| Anschluss an den Pool | Funktioniert sie mit alten Karten und gegen Gegner ohne neue Karten? | Neue Themen sollen nicht ausschließlich auf ihre eigenen Schlüsselwörter angewiesen sein. |
| Verständlichkeit | Lassen sich Zweck und wichtigste Wirkung in einem Satz erklären? | Wenige zusammengehörige Regeln sind besser als viele Ausnahmen. |
| Zustand und Bedienung | Lassen sich die öffentlichen aktiven Wirkungen aus Kartenlage und wenigen eindeutigen Markern rekonstruieren? | Frühere Ansagen, Quellenbindungen und Zuglimits dürfen keine zusätzliche Gedächtnisaufgabe bilden; ihr Nutzen muss den Aufwand rechtfertigen. |
| Regelpräzision | Sind Timing, Kosten, Ziele, Limits und Auflösung vollständig bestimmt? | Offene Regelfragen werden vor Freigabe entschieden. |
| Technische Ausführbarkeit | Welche generische Engine-Fähigkeit und welcher KI-Owner sind zuständig? | Neuer Mechanikbedarf wird ausdrücklich benannt und generisch umgesetzt. |

Regelwidersprüche, Informationslecks, unbegrenzte Ressourcenschleifen und
nicht sinnvoll beantwortbare Sperren sind Ausschlussgründe. Sie lassen sich
nicht durch hohe Bewertungen für Thema, Grafik oder Originalität ausgleichen.

Verständlichkeit, die Zahl gleichzeitig zu beachtender Wechselwirkungen und
strategische Tiefe sind verschiedene Größen. Ein kurzer Text kann ein sehr
schwer überschaubares Spielfeld erzeugen. Das Set soll vor allem mehr Tiefe
aus verständlichen Entscheidungen gewinnen. Die Unterscheidung dieser
Komplexitätsarten wird auch in [New World Order](https://magic.wizards.com/en/news/making-magic/new-world-order-2011-12-05)
beschrieben; Seltenheitsmodelle daraus sind kein NETGRID-Balancingwerkzeug.

### Merklast und sichtbarer Spielzustand

Für die nächste Entwurfsiteration gilt der Blick auf den Kartentisch als
eigener Qualitätsmaßstab: Können beide Spieler nach einer kurzen Pause die
öffentlichen aktiven Wirkungen aus Kartenlage und wenigen eindeutigen
Markern erkennen, ohne frühere Ansagen oder einen Verlauf nachzulesen?

Ein sichtbarer endlicher Guthabenvorrat ist dafür meist günstiger als eine
Kombination aus gewählter Quelle, früher benanntem Server, zusätzlichem
ICE-Ziel, späterem Nutzungsfenster und separatem Verbrauchslimit. Auch
einzelne kurze Kartentexte können gemeinsam zu viele solche Zustände
erzeugen. Die Anzahl neuer Schlüsselwörter misst diesen Aufwand nicht.

Effekte für die aktuelle Begegnung oder den laufenden Run werden im ersten
Set bevorzugt. Zugübergreifende Vorteile benötigen einen klaren spielerischen
Mehrwert und eine einfache Darstellung direkt an den beteiligten Karten.
Die verbleibende Menge eines Vorrats und seine bereits erfolgte Nutzung im
aktuellen Zug sind unterschiedliche Zustände; ein Creditstapel allein zeigt
eine zusätzliche Zwei-pro-Zug-Grenze nicht an.

Automatische Buchhaltung verhindert im Computerspiel manche Bedienfehler.
Quelle, Ziel, Fälligkeit, Verbrauch und Abbruch müssen trotzdem verständlich
angezeigt werden. Eine technisch korrekt durchgesetzte Regel ist damit
noch nicht leicht zu überblicken. Erinnerungsanzeigen sind kein Ersatz für
die Vereinfachung eines zu aufwendigen Entwurfs. Verdeckte Korp-Karten
dürfen durch eine zusätzliche Zustandsmarkierung nicht identifizierbar werden.

Der aktuelle [Maintenance-Window-Pilot](wartungsfenster-pilot-card-designs.md)
setzt auf sichtbare Positionen und endliche Guthaben direkt auf den Karten.
Andere Effekte enden bei der aktuellen Begegnung oder beim laufenden Run.
Er benötigt keine frühere Zielansage, Quellenwahl oder separat gezählte
Nutzung pro Zug. Der dortige Zustandsvergleich macht die Merklast je Karte
prüfbar.

### Sprache und Namensgebung

Neue Kartentitel und der Setname des Piloten sind englisch; deutsche
Regeltexte und Erläuterungen bleiben erhalten. Bestehende Kartennamen werden
in ihrer originalen Schreibweise verwendet. Eine allgemeine Umbenennung
des bisherigen Pools ist ein eigenständiges Thema.

Im vorhandenen Pool sind Motivfamilien erkennbar: Cerberus, Mastiff und Rex
als Sentries; Riddler, Puzzle und Quandary als Code Gates; Data Wall,
Reinforced Wall und Wall of Static als Walls. Hinzu kommen technische
Titel und erkennbare Weiterentwicklungen wie Fang und Fang 2.0. Diese
Beobachtung ist keine verbindliche Namensregel.

Neue ICE sollen bevorzugt als eigenständige Sicherheitsprogramme, Wesen,
Rätsel oder Hindernisse vorstellbar sein. Der Name muss ihre Funktion nicht
zusammenfassen. Verwaltungs- und Prozessbezeichnungen passen eher zu
Operationen. Die englischen ICE-Titel des aktuellen Piloten sind Boreas und
Sibyl. Alle zwölf Titel wurden gegen die lokale Registry auf Namenskollisionen
geprüft; daraus folgt keine Aussage über alle außerhalb NETGRID existierenden
Kartennamen.

## Anforderungen nach Kartentyp

| Kartentyp | Besonders zu prüfen |
| --- | --- |
| Agenden | Entwicklungsaufwand, Punkte für beide Seiten, Wertungszeitfenster, Sofortwertung, Zusatznutzen und Punktedichte im Deck. |
| ICE | Rez- und Installationsaufwand, tatsächliche Kosten gegen verschiedene Breaker, Subroutinen, Typänderungen, Position und erneute Begegnungen. |
| Nodes beziehungsweise Assets | Zeit bis zum Ertrag, Vorfinanzierung, Trashpreis, Schutzbedarf und belegter Platz im Remote. |
| Upgrades | Serverbindung, Überraschungswirkung, Stapelung, Regionsgrenzen und Gesamtwirkung zusammen mit ICE. |
| Operationen | Gesamter Ressourcen- und Aktionsgewinn, Mindestliquidität, Wiederverwendung sowie Scoring- oder Schadenskombinationen. |
| Icebreaker als Programme | Installation, MU, Stärkeverlauf, Brechkosten, Stärkedauer, passende ICE und Zusammenspiel mit Unterstützern. |
| Sonstige Programme | MU als echter Preis, Zugriff auf Information, Wiederverwendung und veränderte Run- oder Installationslinien. |
| Hardware | Langfristige Amortisation, gleichzeitige Kopien, Synergie mit Breakern und Ersatz bereits guter Standardhardware. |
| Ressourcen | Wiederholbarer Ertrag, Schutzmöglichkeiten, Tag-Risiko, freiwilliges Entfernen und andere Karten, die den vorgesehenen Nachteil umgehen. |
| Preps beziehungsweise Events | Einmaliger Nutzen, Aktionskompression, zusätzliche Zugriffe, Run-Bedingungen und Rückholschleifen. |

Icebreaker sind eine Untergruppe der Programme, keine zusätzliche unabhängige
Kartentypquote. Im aktuellen Engine-Vertrag können Agenden unter bestimmten
Bedingungen Nodes in einem vollen Remote ersetzen. Node-Platzbedarf muss
deshalb mit der tatsächlich erlaubten Ersetzung bewertet werden.

## Balancing umfasst mehr als die gedruckten Zahlen

### Ressourcen und Zeitpunkt

Credits, Aktionen, Karten, MU, Installationsplätze, Information und Zeit sind
nicht zu einem universellen Wechselkurs austauschbar. Ein Credit, der genau
jetzt das letzte ICE oder den letzten Advance finanziert, kann eine ganze
Partie entscheiden. Geld für einen späteren Zug kann in derselben Stellung
wirkungslos sein. Vorräte mit Zweckbindung sind außerdem nicht frei
verfügbare Liquidität.

Accounts Receivable kostet im aktuellen Pool fünf Credits und bringt neun;
Credit Consolidation kostet zehn und bringt 15. Ein größerer Nettogewinn
rechtfertigt deshalb nicht automatisch, die höhere Anfangshürde zu
entfernen. Neue Economy wird jeweils bei Armut, normalem Aufbau und bereits
laufender Engine betrachtet. Installation, Ziehen, benötigte Aktionen,
Schutz und das Spielende vor der Amortisation gehören zur Rechnung.

Bei Breakern werden Kosten über Stärken und Subroutinenzahlen hinweg
verglichen. Bei ICE ist umgekehrt entscheidend, welche bestehenden Rigs es
tatsächlich belastet. Besonders starke allgemeine Breaker können den
Gestaltungsraum vieler neuer ICE zugleich verkleinern. Ein konkretes
Beispiel dieses Problems beschreibt die historische
[NSG-Balancingbegründung zu Cleaver](https://nullsignal.games/blog/standard-ban-list-25-04/).
Diese Analyse betrifft ein anderes Format; dessen Kartenwerte werden hier
nicht als NETGRID-Zielwerte übernommen.

### Funktionale zusätzliche Kopien

Eine Variante kann den Pool verstärken, obwohl sie im direkten Vergleich
keinen besseren Ertrag liefert: Sie erhöht die Zahl funktional ähnlicher
Karten, die zusammen ins Deck passen.

Ohne Mulligan oder gezielte Suche liegt die Wahrscheinlichkeit, unter den
ersten zehn Karten eines zufällig gemischten 45-Karten-Decks mindestens einen
bestimmten Effekt zu sehen, bei drei passenden Karten bei ungefähr 53,9
Prozent. Bei sechs passenden Karten sind es ungefähr 80,1 Prozent.

Die Rechnung lautet eins minus die Wahrscheinlichkeit, zehnmal eine der
anderen Karten zu ziehen. Sie beschreibt diese angenommene Startsituation,
keine gemessene Siegquote. Für neue Varianten folgt daraus: Auch Dichte,
Zuverlässigkeit, Suchmöglichkeiten und gemeinsam spielbare Kopien prüfen.

### Kartenkombinationen und neue Decks

Neben einzelnen Karten werden Pakete und Deckbauentscheidungen bewertet.
Besondere Suchfelder sind:

- zusätzliche Aktionen zusammen mit Geld- oder Zieheffekten;
- Kostenreduktion, gespeicherte Credits und freiwerdende Zweckmittel;
- verschiebbare Entwicklungsmarker und Wertung im selben Zug;
- wiederholte erfolgreiche Runs und zusätzliche Zugriffe;
- Rückholen, Selbstentfernung und erneut ausgelöste Installationseffekte;
- wiederholte Begegnungen, Serverumleitung und Typ- oder Stärkeänderungen;
- Schadenssteigerung, Vermeidung und Nachteile, die nur scheinbar Kosten sind;
- Sperren, die eine normale ökonomische Erholung verhindern.

Konkrete vorhandene Prüfkandidaten sind beispielsweise
Falsified-Transactions Expert und entwickelbare Markenspender, Shell Traders
und teure Installationen, Junkyard BBS und wiederholbare Einmaleffekte sowie
Clown oder Data Masons und Stärkeschwellen. Das sind Risikokandidaten für
Gegenproben, keine Behauptung fehlerhafter bestehender Kombinationen.

Schon bei 60 neuen Karten und 582 Bestandskarten ergeben sich rechnerisch
36.690 verschiedene Kartenpaare mit mindestens einer neuen Karte. Nicht
jedes Paar ist relevant; Dreierkombinationen kommen hinzu. Eine nach
Ressourcen, Auslösern und Wiederholungspfaden geordnete Prüfung ist deshalb
zweckmäßiger als der Versuch, nur möglichst viele beliebige Partien zu spielen.

## Größe und Zusammensetzung

| Umfang verschiedener Karten | Sinnvoller Anspruch |
| --- | --- |
| 12 | Mechanikpilot mit allen Haupttypen in Minimalbesetzung; noch kein belastbares vollständiges Erweiterungsset. |
| 24 bis 36 | Kleines Themenpaket mit einer klaren Idee und ausgewählten bestehenden Strategien. |
| 48 bis 60 | Breite Erweiterung mit allen Haupttypen und mehreren Deckideen; eine tragende neue Mechanik ist ausreichend. |
| 80 oder mehr | Mehr Raum für zwei oder drei neue Mechaniken, zugleich erheblich mehr Kombinationen und Bewertungsbedarf. |

Für 60 unterschiedliche Karten bietet sich dieser erste Arbeitszuschnitt an:

| Corp | Anzahl | Runner | Anzahl |
| --- | ---: | --- | ---: |
| Agenden | 5 | Icebreaker | 6 |
| ICE | 10 | Sonstige Programme | 4 |
| Nodes beziehungsweise Assets | 5 | Hardware | 6 |
| Upgrades | 4 | Ressourcen | 6 |
| Operationen | 6 | Preps beziehungsweise Events | 8 |
| Gesamt | 30 | Gesamt | 30 |

Die Verteilung ist ein Setgerüst, keine Deckliste. Die ICE-Auswahl benötigt
verschiedene Typen, Preisklassen und Aufgaben; die Breaker-Auswahl darf nicht
alle bisherigen Antworten pauschal verbilligen. Karten werden nicht nur zum
Auffüllen einer Quote erfunden. Als Funktionsmischung kommen etwa 18
Thementräger, 24 eigenständige Varianten, zwölf Verbindungen zu bestehenden
Deckideen und sechs flexible Antworten infrage. Diese Zuordnung ist eine
Redaktionshilfe, kein Nachweis ausgewogenen Spielverhaltens.

Für jede tragende Mechanik werden mehrere Entwürfe benötigt: eine einfache
Einführung, unterschiedliche sinnvolle Anwendungen, Unterstützung durch
alte Karten, angemessene Antworten und eine Karte mit größerem Deckbauanspruch.
Eine Regel, die nur eine einzelne spektakuläre Karte benötigt, muss nicht
gleich ein Set-Schlüsselwort werden.

## Gestaltungsräume und ihre Grenzen

Viele Grundbausteine sind im Pool bereits vorhanden. Shell Traders verbindet
Installation und Verzögerung, Government Contract bietet Zweckmittel, Rent-I-Con
tauscht Haltbarkeit gegen Nutzbarkeit, Dupré belohnt Serverbindung, und
Obfuscated Fortress verlangt eine öffentliche Ausgabenfestlegung. Ein neuer
Name für Verzögerung oder Marker ist daher noch kein neuer Spielraum.

| Idee | Zusätzliche Entscheidung | Hauptgefahr | Eignung für das erste Set |
| --- | --- | --- | --- |
| Zugübergreifende Zielansage | Heute ein Ziel für einen späteren Vorteil festlegen; der Gegner kann reagieren. | Mehrere Ziele, Fristen und Abbruchfälle erzeugen Merklast. | Im aktuellen Pilot wegen der Anforderungen am Tisch nicht enthalten. |
| Leistungsspitze und Reparatur | Eine Grundfunktion zeitweise für einen stärkeren Eingriff aufgeben und die Wiederherstellung bezahlen. | Wiederholte Installation oder kostenlose Reparatur umgeht den Preis. | Im ergänzenden Redline-/Override-Funktionsentwurf mit einem sichtbaren Wartungszustand ausgearbeitet; noch nicht spielerisch abgenommen. |
| Wechselnde Angriffsziele | Unterschiedliche Server statt derselben leichten Wiederholung belohnen. | Leere Server liefern kostenlose Auslöser; Umleitungen erzeugen unklare Zuordnung. | Gut als Thema mit präzisen Grenzen, oft ohne neues Regelsystem. |
| Zweckgebundene Reserven | Geld zwischen heutiger Vorbereitung und späterem tatsächlichem Bedarf abwägen. | Falsche Liquiditätsbewertung, Stapelung und dauerhaft billiger Schutz. | Gut als bestehender Regelbaustein mit neuer Kombination. |
| Begrenztes Recycling | Einen wertvollen zweiten Einsatz gegen echten Substanzverlust abwägen. | Geschlossene Rückholschleifen und höhere Konsistenz alter Spitzenkarten. | Einzelne Karten möglich; nicht der Kern des ersten Sets. |
| Zusätzliche Information | Gewissheit über ein Ziel gegen Geld, Zeit oder festgelegte Absicht tauschen. | Dauerhafte Vollinformation beseitigt Bluff; zusätzliche Sichtbarkeitsrisiken. | Behutsam einsetzen, Information nicht automatisch mit Zugriff verbinden. |
| Gemeinsamer Markt oder Auktion | Einen neuen Konflikt um begrenzt verfügbare Ressourcen schaffen. | Neue Spielzone, globale Wirtschaft, viele zusätzliche Entscheidungen. | Für einen ersten Versuch zu großer zusätzlicher Regelumfang. |
| Neue Siegbedingung | Ein alternatives Spielziel eröffnen. | Das Spiel wird umgangen oder der Gegner braucht eine ganz bestimmte Antwort. | Für das erste Set zurückstellen. |

Die Anzahl sinnvoller weiterer Varianten lässt sich nicht seriös beziffern.
Beim reinen Verhältnis von ICE-Stärke und Breakerkosten ist der Raum enger
als bei Timing, Zielbindung, Risiko und zeitlicher Verfügbarkeit. Ein Set
mit 48 bis 60 eigenständigen Entwürfen erscheint plausibel, ohne 48 bis 60
völlig neue Effekte zu benötigen. Ob alle Entwürfe ihren Platz verdienen,
entscheidet der Vergleich mit dem vollständigen Pool.

## Beispiel für eine Variante mit eigener Kostenkurve

Ein vorläufiger Decoder mit dem Arbeitsnamen Lattice könnte drei Credits
kosten, eine MU belegen und Stärke eins haben. Eine Code-Gate-Subroutine
kostet einen Credit; zwei Credits erhöhen seine Stärke für die aktuelle
Begegnung um drei.

Der folgende Vergleich betrachtet nur reguläre Credits zum Brechen aller
Subroutinen einer passenden Begegnung, ohne zusätzliche Modifikatoren.
Codecracker kostet zwei Credits bei der Installation, Skeleton Passkeys
und Lattice jeweils drei; alle drei belegen eine MU.

| ICE-Stärke | Zu brechende Subroutinen | Codecracker | Skeleton Passkeys | Lattice |
| --- | ---: | ---: | ---: | ---: |
| 1 | 1 | 1 | 0 | 1 |
| 4 | 1 | 4 | 3 | 3 |
| 5 | 1 | 5 | 3 | 5 |
| 6 | 1 | 6 | 6 | 5 |
| 6 | 3 | 6 | 6 | 7 |

Lattice gewinnt bestimmte einzelne Vergleiche und verliert andere. Damit hat
die Variante einen untersuchbaren Einsatzbereich. Das ist ein sinnvoller
erster Filter, noch keine Freigabe: Häufigkeit der passenden ICE,
Unterstützer, mehrere Begegnungen, Deckplätze und die zusätzliche funktionale
Kopie bleiben zu prüfen. Lattice ist ein Rechenentwurf, keine implementierte
oder durch Partien bestätigte Karte.

## Ein zusammenhängender Setvorschlag

Maintenance Window verbindet Netzarbeiten, sichtbare Verteidigungspositionen,
endliche Reserven und einmalige Werkzeuge. Entscheidungen betreffen die
aktuelle Installation, Begegnung oder den laufenden Run. Längerfristig
verbleiben nur unmittelbar erkennbare Guthaben auf ihren Quellen.

Die Korp wägt verteilten äußeren Schutz gegen tiefere Verteidigung ab und
kann endliche Guthaben für wichtige Rezkosten konzentrieren. Der Runner
wählt zwischen dauerhaftem Aufbau und einem verbrauchten Werkzeug für den
jetzigen Angriff. Diese Unterschiede bilden die bisherige Kartenbasis.
Der ergänzende Redline-/Override-Entwurf soll die zusätzliche spielerische
Entscheidung über Leistungsspitze, Ausfall und Reparatur tragen. Die
Anforderungen an sichtbaren Zustand und geringe Merklast gelten weiterhin.
Ein neues Schlüsselwort für einen bereits vorhandenen Effekt genügt dafür
nicht. Die Korp reagiert darin an bestimmten Punkten eines gegnerischen
Runs; der Runner überlastet seine Werkzeuge für eigene Angriffe und deren
Vorbereitung. Die zwölf zusätzlichen Funktionen liegen in einem eigenen
[Funktionsentwurf](maintenance-window-redline-failsafe-card-concepts.md).

### Zwölf Funktionen im aktuellen Pilot

Die vollständigen Werte und Regeltexte liegen ausschließlich im
[zwölfteiligen Pilotentwurf](wartungsfenster-pilot-card-designs.md).

| Seite | Typ | Englischer Titel | Funktion |
| --- | --- | --- | --- |
| Korp | Agenda | Contingency Reserve | Eine Wertung liefert einen endlichen Vorrat für ICE-Rezkosten. |
| Korp | ICE, Wall | Boreas | Ein Bonus an der sichtbaren äußersten Position, ohne Erinnerung an frühere Begegnungen. |
| Korp | ICE, Code Gate | Sibyl | Sofortige Entscheidung zwischen Zahlung und Run-Ende. |
| Korp | Node | Reserve Substation | Ein angreifbarer endlicher Rezvorrat ohne zusätzliche Nutzung pro Zug. |
| Korp | Upgrade | Pressure Valve | Einmalige Verstärkung des aktuellen ICE für eine Begegnung. |
| Korp | Operation | Switch It On, Please | Sofortiger günstiger Rez ohne später fälligen Auftrag. |
| Runner | Icebreaker | Lattice | Eine andere Kostenkurve innerhalb bestehender Breaker-Regeln. |
| Runner | Sonstiges Programm | Faultline | Selbsttrash für eine einmalige Stärkesenkung am aktuellen ICE. |
| Runner | Hardware | Aster B-3 | MU und ein kleiner endlicher Breaker-Vorrat ohne Auffüllung. |
| Runner | Ressource | Dr. Imani’s Backstreet Workshop | Ein sichtbarer Dauerrabatt für Programminstallationen aus der Hand. |
| Runner | Prep | Crosswire | Ein Run mit einfacher Stärkesenkung statt einer offenen Folgeaufgabe. |
| Runner | Prep | Cashout | Sofortige Wahl zwischen vollständigem Zugriff und begrenzter Auszahlung. |

Der Pilot prüft, ob die Kombination aus Positionen, Vorräten und
verbrauchbaren Werkzeugen ausreichend eigenständige Entscheidungen schafft.
Die Vereinfachung von Zuständen kann Vorteile stärker auf einen Zeitpunkt
konzentrieren. Deren Wert wird neu bewertet; die Zahlen des Piloten sind
keine bloße Umbenennung früherer Skizzen.

### Vor einer späteren Umsetzung zu prüfen

- Aktuelle ICE-Position einschließlich ungerezzter äußerer Karten muss
  sichtbar und ohne Identitätsleck berücksichtigt werden.
- Guthabenzwecke und Kostenreduktionen dürfen weder allgemeine Auszahlungen
  erzeugen noch dieselbe Zahlung doppelt finanzieren.
- Selbsttrash muss seinen bezahlten Effekt noch vollständig ausführen;
  das Begegnungsende beendet die Modifikation.
- Run-Effekte gelten für den tatsächlich laufenden Run, auch bei Umleitung,
  und werden nicht auf Zusatzruns übertragen.
- Installationsrabatte aus der Hand benötigen die tatsächliche Herkunftszone
  und den aktuellen Preis; kostenlose Installationen bleiben kostenlos.
- Spieler müssen ihre aktuelle öffentliche Situation aus Kartenlage und
  wenigen normalen Markern ohne Nachlesen des Verlaufs erkennen können.

## Vorgehen vom Entwurf zur spielbaren Erweiterung

1. **Referenzrahmen festhalten.** Pool, Regeln, KI-Stand und repräsentative
   Decks binden. Bestehende auffällige Strategien und offene KI-Fähigkeiten
   als Randbedingungen benennen, ohne sie durch neue Karten zu reparieren.
2. **Mehrere Setideen vergleichen.** Für jede Idee Spielversprechen,
   Beispiele, Gegenmöglichkeiten, Nähe zu alten Karten und Aufwand prüfen.
   Eine davon für den Pilot wählen.
3. **Mechanikpilot ausarbeiten.** Die zwölf Funktionen mit vorhandenen
   Trägerkarten zu echten Decks verbinden. Zuerst neue Entscheidung und
   Verständlichkeit untersuchen, danach Zahlen verfeinern. Normale
   Decklegalität bleibt für reguläre Vergleichspartien erhalten; gezielte
   Teststellungen werden als solche geführt.
4. **Regeln und generische Ausführung entwickeln.** Kartentext,
   deklarative CardSpec, LegalActions, Kostenquotes, Choices und
   Zustandsübergänge aufeinander abstimmen. Eine mechanische Neuheit zuerst
   als generischen Vertrag umsetzen. Der Text ist kein ausführbarer Parser.
5. **Gezielte Gegenproben durchführen.** Timing, Kopien, Kosten, verdeckte
   Information, Umleitung, Quelle verlässt das Spiel und Wiederholungspfade
   prüfen. Für die KI echte Engine-Angebote und passende Gegenaktionen
   verwenden. Ein negativer Befund führt zum Ursachen-Fix oder zum Entfernen
   des Entwurfs.
6. **Setgerüst füllen.** Bewährte Pilotfunktionen zu mehreren Deckideen
   ausbauen. Varianten, Unterstützung und Antworten mit konkreten Aufgaben
   entwerfen; überflüssige oder zu ähnliche Karten streichen.
7. **Deckbau und Balancing iterieren.** Einzeltausch, Mechanikpaket und
   optimierte neue Decks getrennt gegen alte und neue Gegner untersuchen.
   Jede überarbeitete Fassung erhält einen klaren Vergleichsstand.
8. **Breite Abnahme und eigene Darstellung.** Erst bei stabilem Regelniveau
   die erforderlichen Integrationsgates, menschliche Partien und größeren
   Vergleiche abschließen. Eigene Bilder und Kartengestaltung folgen den
   vorhandenen Assetgrenzen. Das experimentelle Set bleibt explizit wählbar,
   bis eine reguläre Poolfreigabe beschlossen und technisch geprüft ist.

Die CardSpec bleibt die kartenspezifische Autorenquelle. Engine-Ausführung,
PlayerViews, KI-Planung und UI besitzen ihre bestehenden Verantwortlichkeiten.
Neue Mechaniken benötigen vollständige Replay- und StateHash-Unterstützung;
Zufall verwendet ausschließlich den deterministischen Projektpfad.

Für jede produktive KI-Verhaltensänderung gilt vorab
[packages/ai/AGENTS.md](../../../packages/ai/AGENTS.md). Ein Katalogstatus
oder eine plausible Textbeschreibung erteilt keine Engine- oder KI-Freigabe.

Die Trennung von ideenreichem Entwurf und nachfolgender präziser Entwicklung
beschreibt auch [Null Signal Games](https://nullsignal.games/blog/a-change-of-roles-in-the-development-team/).
Für NETGRID dient sie als Arbeitsprinzip; eine eigenständige menschliche
Bewertung bleibt besonders bei Spielgefühl und ungewöhnlichem Deckbau wertvoll.

## Belastbare Balancingvergleiche

### Vier Vergleichsfelder

| | Runner ohne neue Karten | Runner mit neuen Karten |
| --- | --- | --- |
| Corp ohne neue Karten | Kontrollstand | Einfluss der neuen Runner-Werkzeuge |
| Corp mit neuen Karten | Einfluss der neuen Corp-Werkzeuge | Wechselwirkung beider Erweiterungshälften |

Nur die beiden neuen Themendecks gegeneinander zu spielen kann Überstärke
auf beiden Seiten verstecken. Bestehende Decks sind deshalb ein eigener
Abnahmeteil. Zusätzlich wird geprüft, welche alten Decks nach gezielter
Anpassung an das Set konkurrenzfähig bleiben. Beide Seiten erhalten
vergleichbaren Aufwand beim Deckbau. Eine unveränderte Referenzliste bleibt
die Kontrolle; ihre optimierte Fassung bildet eine getrennte Vergleichsfrage.

Der KI-Code bleibt innerhalb eines Kartenvergleichs gleich. Braucht die
neue Mechanik eine KI-Erweiterung, läuft auch die Kontrolle mit diesem
neuen KI-Stand. KI-Stärke, Kartenstärke, Deckqualität und Engine-Korrektheit
werden als verschiedene Ursachen betrachtet.

Seeds, Regeln, Decklisten, Quellstand und offene Arbeitsdateien werden
vorher gebunden. Gleiche Seeds erleichtern den Vergleich; nach einem anderen
Spielpfad garantieren sie keine identischen späteren Zufallsziehungen.
Entwurfsseeds und unberührte Bestätigungsseeds bleiben getrennt. Ein Ergebnis,
das erst nach Auswahl der günstigen Seeds erscheint, ist kein Freigabebeleg.

### Was gemessen werden sollte

- Siegquote pro Paarung und Veränderung gegenüber der Kontrolle;
- gewonnene und verlorene Agendapunkte sowie Wertungszeitfenster;
- erste sinnvolle Einsatzgelegenheit, tatsächlicher Einsatz und Wirkung;
- benötigte Vorfinanzierung, gewonnene Ressourcen und verdrängte Aktionen;
- Kosten vergleichbarer Runs, zusätzliche Zugriffe und beantwortete Drohungen;
- frühe spielentscheidende Kombinationen, Sperren, Flatlines und Deckouts;
- Zeitpunkt bis zur Amortisation und tote Karten auf der Hand;
- Häufigkeit gegnerischer Antworten und Ressourcen für diese Antworten;
- Verschiebung der Kartenauswahl zwischen verschiedenen Deckstrategien;
- menschliche Rückmeldung zu verständlichen Entscheidungen, Überraschung,
  Frust und Wiederholbarkeit.

Nutzung und Siegquote müssen gemeinsam mit den Gelegenheiten gelesen werden.
Eine nie gezogene oder von der KI nicht verstandene Karte ist kein Nachweis
einer schwachen Karte. Umgekehrt ist eine hohe Siegquote nach ihrem Ausspielen
kein sauberer Kausaleffekt: Gute Stellungen können erst ermöglichen, sie zu
spielen. Einzelne besonders auffällige Partien werden vollständig geprüft.

### Umfang und Grenzen der Statistik

Eine 40-Spiele-Serie ist ein brauchbarer Suchlauf. Bei genau 20 Siegen aus
40 unabhängigen Partien derselben festen Paarung liegt das ungefähre
95-Prozent-Wilsonintervall bei 35,2 bis 64,8 Prozent. Bei 200 Siegen aus
400 solchen Partien liegt es bei 45,1 bis 54,9 Prozent. Viele Partien mit
derselben fehlerhaften Strategie beseitigen deren systematischen Fehler
nicht. Unterschiedliche Deckpaarungen sind außerdem nicht ohne Weiteres
dieselbe statistische Population.

Ein automatisch angestrebter Gesamtwert von 50 Prozent wäre deshalb
unzureichend. Entscheidend sind vorab festgehaltene Erwartungen an konkrete
Strategien, praktisch relevante Verschiebungen, Unsicherheit und
Gegenmöglichkeiten. Grenzen wie ein maximal akzeptabler pauschaler
Stärkezuwachs werden vor dem Bestätigungslauf festgelegt und nach Risiko
bemessen, nicht nachträglich an ein günstiges Ergebnis angepasst.

Mit acht ausgewählten Corp- und acht Runner-Decks ergeben 40 Seeds je
Paarung schon 2.560 Spiele pro vollständiger Matrix. Ein risikoorientierter
Ablauf beginnt deshalb mit gezielten Stellungen und kleinen Suchläufen und
verbreitert nur dort, wo der Entwurf und die aktuelle KI aussagefähige
Vergleiche erlauben. Bestandskontrolle, neue Decks, Varianten und gezielte
Extremfälle behalten getrennte Nenner.

Technische Abbrüche und erreichte Aktionsgrenzen werden als Diagnosen
ausgewiesen. Sie verschwinden nicht aus dem Bericht und werden nicht als
reguläre Siege, Niederlagen oder nachträglich erfundene Unentschieden gezählt.
Reguläre Ergebnisse und ihre Unsicherheit bleiben davon getrennt.

### Voraussetzungen einer experimentellen Freigabe

- Regeltext und Ausführung stimmen überein; die wichtigen Gegenfälle sind
  durch passende Engine- und Integrationsprüfungen gesichert.
- Sichtbarkeit, LegalAction-Revalidierung und deterministisches Replay sind
  vollständig unterstützt.
- Die KI kann die tragende neue Entscheidung nachweislich nutzen und
  beantworten; offene Fähigkeiten sind konkret abgegrenzt.
- Neue Karten ersetzen gesunde allgemeine Werkzeuge nicht flächendeckend und
  setzen keine ausschließlich mit dem neuen Set lösbaren Pflichtprobleme.
- Auffällige Ressourcen- und Wiederholungskombinationen sind geprüft.
- Vergleichspartien erfüllen die vorher festgelegten Anforderungen an
  Wirkung, Gegenmöglichkeiten und Unsicherheit.
- Menschliche Partien bestätigen, dass die Mechanik erkennbar zum
  gewünschten Spielerlebnis beiträgt.

Ein grüner Engine-Test belegt korrekte Ausführung. Ein technischer
Selbstspiel-Smoke belegt Mehrzug-Integration. Keines von beiden allein
belegt ausgewogene Kartenstärke. Diese Trennung entspricht der vorhandenen
[Simulations- und Evidenzmatrix](../ai/simulation-test-matrix.md).

## Unterlagen pro Karte und nächster sinnvoller Auftrag

Jeder ernsthafte Kandidat erhält einen kurzen Entwurfsdatensatz:

- Zweck, Kartentyp, Kosten und vollständiger deutscher Regeltext;
- zwei oder drei Vergleichskarten und der beabsichtigte Unterschied;
- vorgesehene Decks, ersetzte Slots und funktional zusätzliche Kopien;
- eine starke und eine schwache typische Spielsituation;
- vorhandene Gegenmöglichkeiten und riskante Kombinationen;
- Timing-, Quellen-, Zonen- und Kopienregeln;
- benötigte generische Engine-Fähigkeit und zuständiger KI-Planowner;
- konkrete Behauptungen für Gegenproben und Status ihrer Nachweise.

Der [zwölfteilige Maintenance-Window-Pilot](wartungsfenster-pilot-card-designs.md)
konkretisiert inzwischen die ausgewählte Idee mit festen Startwerten,
Regeltexten, Vergleichskarten und Gegenproben. Eine Umsetzung und die
Spielabnahme sind davon getrennte Folgeaufgaben. Erst nach dem Pilot wird
entschieden, welche Mechanik trägt, wie groß das Set werden sollte und
welcher Teil der Umsetzung tatsächlich neue Engine- oder KI-Verträge
benötigt. Ein Auftrag über sofort 60 fertige und garantiert ausbalancierte
Karten würde Entwurf und Abnahme unzulässig gleichsetzen.

## Führende Projektquellen

- [Entwicklungsstatus](../../entwicklungsstatus.md)
- [Zentrale CardSpec-Architektur](../central-card-specification-and-registry-target-state-2026-08-09.md)
- [CardSpec-Verträge](../../../packages/cards/src/contracts.ts)
- [Generierter Registry-Einstieg](../../../packages/cards/src/generated/card-spec-import-index.ts)
- [Ability- und Effektverträge](../engine/ability-contract-structure.md)
- [Run-Runtime](../engine/run-runtime-architecture.md)
- [Access-Runtime](../engine/access-runtime-architecture.md)
- [Deckformat-Validierung](../deck-library/format-validation.md)
- [KI-Architektur](../ai/README.md)
- [KI-Evidenzstufen](../ai/simulation-test-matrix.md)
- [Selbstspiel-Evidence und lokale Berichte](../../runbooks/ai-selfplay-evidence-registry.md)

Die Rechenbeispiele sind theoretische Vergleiche des genannten Arbeitsstands.
Für diese Entwurfsgrundlage wurden keine neuen Karten freigeschaltet und
keine Testspiele mit den vorgeschlagenen Karten durchgeführt.
