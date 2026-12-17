# RIP-Marker: Bruchpreis und Nutzung

Der Bruchpreis pro Subroutine kann durch das ICE selbst steigen: im
gerezzten installierten Zustand oder in seiner aktuell gebundenen,
öffentlichen temporären Begegnung (etwa durch Dr. Dreff). Temporäres ICE
ist dabei weder gerezzt noch installiert; andere Karten und ihre
Rez- oder Installationseffekte werden nicht aktiviert.
Beim Variablen Zugangscode gilt ein Credit pro RIP-Marker auf den sichtbaren,
installierten Icebreakern des Runners. Marker auf anderen Programmen zählen
hier nicht. Maßgeblich ist der Zustand bei Preisanfrage und Ausführung,
nicht der Zustand zu Runbeginn. Mehrere gleichzeitig gebrochene Subroutinen
multiplizieren den vollständigen Aufschlag; Verstärkungsfähigkeiten zahlen ihn
nicht. Eine zweite Kopie besteuert nur ihre eigenen Subroutinen.

Der vorhandene Engine-Kostenowner `quoteBreakSubroutineCostModifiers`
liefert dieselbe Quote für sichtbare ICE-Projektionen, Angebote und Bezahlung.
Der Satz im CardSpec ist kein Fixpreis. Die KI übernimmt die sichtbare Quote
und bewertet verbleibendes Guthaben gegen die unerledigten Runfolgen.
Eine neue RIP-Markierung entsteht wie bei anderen RIP-ICE erst bei
Begegnungsabschluss; Auswahl und Zahlung arbeiten vorher mit der alten Summe.
Bereits angebotene Aktionen sind an ihre Zustandsversion gebunden. Der
Runner kann genau einen solchen Marker für eine Aktion und einen Credit
entfernen.

## Programmtrash beim Zugriff

Hat ein installiertes, offen sichtbares Runner-Programm mindestens den
vorgegebenen RIP-Bestand, darf es als Ziel des entsprechenden Zugriffstrashs
angeboten werden. Es muss kein Icebreaker sein. Die Korp trifft bei Geist
(Ghost) die Pflichtwahl als Controller selbst dann, wenn nur ein Ziel
zulässig ist. Ohne Ziel findet kein Trash statt. Der Effekt ist nur beim
Zugriff auf die aktuell gerezzte installierte Instanz aktiv. Kopien mit
gleichem Titel bleiben getrennte Instanzen. Auswahlbindung, Quellen-Rez und
der aktuelle Markerbestand werden vor der Ausführung erneut geprüft.
Programmverluste und etwaige Prävention gehören dem bestehenden Trash-Owner.
Der Ambush-Owner bewertet nur aus der Engine-Wahl und der bekannten
sichtbaren Zielmenge bindbare Programme, ohne verdeckte Karten zu lesen.

## Schadensmenge aus öffentlichen RIP-Markern

Eine gedruckte Schadenssubroutine kann die Schadensmenge pro RIP-Marker
deklarieren. Der positive Multiplikator bezieht sich auf alle installierten,
aufgedeckten und vom Runner kontrollierten Icebreaker, nicht nur auf den
gegenwärtig benutzten. Die gemeinsame Begegnungsableitung bindet bei
normalen und vorübergehenden Begegnungen dieselbe Menge für Ausführung,
PlayerView und Planung. Null Marker bedeuten null Schaden, ohne
Schadenspräventionsfenster oder Zufallszugriff; eine separate Runende-
Subroutine bleibt wirksam. Die Markierung der verwendeten Icebreaker
geschieht weiterhin erst nach der Begegnung.

Labyrinth besitzt zwei unabhängig brechbare Runende-Subroutinen. Jede
prüft beim Auflösen den bereits vorhandenen öffentlichen RIP-Markerbestand.
Der für jeden Bruch separat quotierte Preis fällt bei gleichen aktuellen
Markern für jede Subroutine erneut an. Solange eine ganze offene
RIP-Runende-Gruppe inaktiv ist und der Break selbst keine weiteren
positiven Wirkungen auslöst, kennzeichnet die Engine den Bruch als unnötig.
Die reguläre Begegnungsmarkierung verändert die gerade aufgelöste
Bedingung nicht rückwirkend.

## Gezielte Marker in offenen Begegnungen

Possibility Vortex stellt Stärke aus der öffentlichen RIP-Summe bereit,
auch als eigene, ausdrücklich deklarierte Stärke im gebundenen temporären
Encounter. Das installiert oder rezzt die Quelle nicht; Fremdeffekte und
Anschlüsse an Installationspositionen werden dadurch nicht aktiviert.
Die erste Subroutine prüft vorhandene öffentliche RIP-Marker auf den
Icebreakern bei Auflösung. Falls keiner vorhanden ist, gibt es keine
Auswahl und keine Markierung. Sonst wählt die Korp genau einen öffentlichen
installierten Icebreaker, auch wenn dieser noch unmarkiert ist.
Die Auswahl bindet den aktuellen Run, das ICE, die Subroutine, den
Markerbetrag und die konkrete Zielinstanz. Sie prüft ihre Bindung, die
Zielgültigkeit und das Markerprädikat erneut. Danach setzt der Runner
die Begegnung fort; erst an deren Ende folgt die reguläre Benutzungsmarkierung.

## Gruppenbezogener Programmtrash

Virtual Firestorm ermittelt bei Auflösung die gesamte öffentliche RIP-Summe,
begrenzt die verbindliche Auswahl auf die Zahl der öffentlich installierten
Programme und gibt sie als eine Wahl an die Korp. Die Engine prüft Zahl,
Eindeutigkeit, Aktualität und fortbestehende Zielbindung vor der gemeinsamen
Trash-Prävention. Geschützte Ziele bleiben bestehen; die anderen werden
regulär getrasht. Null Marker bedeuten keine Wahl und keinen Programmtrash;
das getrennte Runende bleibt wirksam.

## Tarnungsvorräte und Runstärke

Pudel verliert keine Credits aus dem allgemeinen Runnerpool. Die zweite
Subroutine entzieht jeder aktiven aufgedeckten Tarnungsquelle unabhängig bis
zu einen gehosteten Credit. Leere Quellen bleiben unverändert. Der Verlust
verwendet den bestehenden Gegenbesitz-/Vorratsbesitzer und gilt nicht als
Zahlung der betreffenden Quelle; er erzeugt keinen Ersatzbeleg für verbrauchte
Zahlungscredits. Die erste Subroutine und die eigene RIP-Stärke bleiben
getrennte Wirkungen. Die KI vermeidet einen bezahlten Bruch einer wirkungslosen
letzten Folge oder eines Verlusts von null Credits.

## Dynamischer Jack-out-Preis

Signal Lock hinterlegt beim Auflösen den Multiplikator für den laufenden
Run, nicht den zu diesem Zeitpunkt angezeigten Preis. Die zentrale
Jack-out-Quote und das bezahlte LegalAction-Angebot lesen dieselbe aktuelle
RIP-Summe samt Markern, die zwischen Auflösung und Ausstöpseln durch die
Begegnungsmarkierung hinzukommen. Weitere Aufschläge addieren sich; mit
Runende entfällt der Multiplikator. Die Chronik unterscheidet den
Preis pro Marker von der tatsächlich bezahlten Summe.

Gravekeeper binds the installed source, access step, advancement-scaled amount,
and Engine state version when it opens the single-target choice. Zero advancement
opens no choice. A changed advancement total or removed target cannot reuse the
old choice. The ordinary rezzed-only, one-marker access choice stays compatible.
The Corp plan binds the actual option and prioritizes marking another operating
breaker before piling markers onto an already marked equivalent.

Bender Harlow's public fort-root modifier is evaluated against the actual selected
subroutine types, both when building and rechecking an action. Grouped breaks
charge each selected trace, not each trace on the ICE or each selected routine.
The temporary Dr. Dreff encounter uses the attacked fort. Effective public
subroutines carry only their own surcharge; the native cost comparison sums those
amounts instead of applying a flat rate to a mixed group.

JI3's HQ/R&D root admission reuses the ordinary install constraint; the paid
activation is not limited to the source fort. Each numbered offer binds one
public virus pool or installed copy and its current count before charging.
The resulting mutation describes quantity and remainder and does not identify
hidden ICE. The Corp virus-pressure owner can use a selective paid removal
to preserve a valid upcoming mandatory draw rather than purging unrelated
markers or wasting credits.

Icepick Prototype's rebate is a normal install lifecycle effect. Its return is
a successful-break consequence, not a payment or trash. It frees installed
capacity after the recorded subroutine break and is absent as a source on any
later action. Its native path quote allows exactly one use and removes it from
later projected coverage; on verified immediate winning access, the encounter
owner does not spend that use blocking an irrelevant jack-out-only fee.

Programmer's Toolkit binds each activation to a face-up installed Icebreaker
and the current marker count. Removing a RIP marker costs one action only;
adding a permanent strength marker costs one action and six credits. The
positive marker has a separate counter kind and affects offers and public
strength without being confused with the card's own power-counter mechanics.
The native development owner invests only when the exact marked copy opens
an otherwise unreachable visible terminal access.

Surveillance uses the Runner's actual run-start count for the turn, not the
distinct-fort or successful-run histories. The payout sums all still-active
copies, with separate sources, once during normal Runner end-turn settlement
before the count resets. Invalid starts and the Corp's end turn do not pay.

Amateur Hack's Prep target must be an unmarked, face-up installed Icebreaker.
Hack markers give their own +1 contribution and do not touch permanent Toolkit
markers. Each run completion queues one mandatory decay; the single possible
target resolves immediately, otherwise the Runner chooses one current
program. The choice waits behind any existing continuation instead of
overwriting it.

Soft Reset selects only active public Stealth sources from the same
turn-start hosted-credit refresh rules used on a normal Runner turn.
It honors each source's refill mode, clears its recorded spent-credit
balance, and does not execute unrelated start-of-turn abilities or
run-start-only refreshes. The native proof evaluates paid, renewed pools
separately from ordinary spendable cash.

## Optionale Hardwareinstallation und Einzelrabatt

RIP-R035 (True-Value Hardware Bundle) öffnet bis zu fünf unmittelbar aufeinanderfolgende optionale Installationen ohne zusätzliche Aktion. Die Angebote verwenden gewöhnliche Hardware-Voraussetzungen sowie dieselbe Engine-Zahlung und dieselben Installationsfolgen wie gewöhnliche Hardware. Für eine konkrete Kopie kann der Runner ausdrücklich das einmalig rabattierte Angebot wählen: Der individuell festgelegte Installationspreis sinkt um zwei bis mindestens null. Ein reguläres Angebot lässt den Rabatt verfügbar. Ein erfolgreicher rabattierter Einbau verbraucht den Rabatt; Nichtauswahl beendet das Paket. Gleiche Titel, veraltete Angebote, Nullzahlung, ausgeführte Installationen und Restmenge werden getrennt gebunden. Die Korp sieht die Handoptionen nicht; nach der Installation sind Ziel, tatsächlicher Preis und Rabatt öffentlich.

## Mehrfachsuche nach Cyberpunk-Ressourcen

RIP-R036 (Word on the Street) verwendet die vorhandene private Stack-Suche. Wählbar bleiben ausschließlich Ressourcen mit Untertyp Cyberpunk, bis zur gedruckten Obergrenze von drei. Die Instanzen werden bei Bestätigung erneut am aktuellen Stack und an der gespielten Quelle validiert. Nur gewählte Karten erscheinen öffentlich mit Menge und Titel, auch bei mehrfach gleichem Titel. Der Stack wird danach deterministisch neu gemischt, selbst ohne Treffer oder wenn der Runner keine Karte nimmt.

## Kontinuierlicher Preisnachlass für Chip-Hardware

RIP-R037 (Adaptekt 2100) gewährt als installiertes Deck +1 effektive MU. Die gewöhnliche Engine-Preisbildung vergünstigt Hardware mit Untertyp Chip, solange sie nicht auch Kybernetik ist. Bei normaler oder gewährter Installation wird zuerst der kontinuierliche Rabatt von bis zu drei angewandt, dann gegebenenfalls der Einzelrabatt einer ausdrücklich gewählten Installation; der tatsächliche Preis kann nicht negativ werden. Für jedes Angebot wird der Rabatt erneut am installierten Zustand der Quelle geprüft. Die öffentliche Chronik nennt den tatsächlich beobachteten Preis, den Chip, die aktiven Quellen und die Einsparung.

## Fragile Hardware und Abgang einer anderen Installation

RIP-R045 (WuTech Memory Prototype) gibt bei erfolgreicher Installation einen Credit und erhöht als aktiver Chip das effektive MU-Limit um zwei. Ein Abgang wird an der wirklichen Veränderung des Runner-Rigs erkannt, nicht an einer Handkartenbewegung und nicht nur beim Entfernen aus dem gesamten Spiel. Ein nur umgehängtes beziehungsweise in derselben atomaren Aktion noch installiertes Programm ist kein Abgang. Identische betroffene Chip-Exemplare bleiben als einzelne Ziele gebunden. Die gewöhnliche Trash-Prävention greift für diesen Folgeeffekt, ohne einen bereits erfolgten Abgang zurückzunehmen.

Der ZZ37 Speed Chip Prototype (RIP-R046) verwendet den gleichen Abgangstrigger und die vorhandene, separate Killer-Zahlungsquelle. Der Installationscredit geht in den allgemeinen Pool; zusätzlich wird genau ein zweckgebundener Credit auf den Chip gelegt. Nur ein Killer während eines Runs kann ihn ausgeben. Die Wiederauffüllung findet erst am folgenden Runner-Zugbeginn statt und setzt weiter voraus, dass der Chip noch installiert ist. Die fortlaufenden App-IDs 1222 und 1223 sind bereits belegt; RIP-R045/R046 behalten ihre gedruckten Sammlernummern mit separaten App-IDs 1259 und 1260.

## Innerste ICE-Installation durch eine Operation

RIP-C049 (Fortress Restructuring) kostet vier Credits und eine Aktion. Der separate Einbau ist frei, setzt kein Rez voraus und behält die normalen statischen ICE-Einschränkungen. Wählbar sind zusammen die konkrete ICE-Instanz aus dem HQ und ein vorhandenes Datenfort. Bestehende äußere ICE behalten ihre Reihenfolge. Die Korp sieht konkrete Instanzen im Menü; öffentlich sind nur Herkunft, gewähltes Datenfort, innerste Position und null Installationskosten, nicht die Identität des verdeckten ICE.

## Private Reihenfolge von HQ-Karten oben auf F&E

RIP-C054 (Statistical Analysis) schließt erst den regulären Ziehvorgang samt Ersetzungen ab. Danach wählt die Korp in einer privaten, geordneten Auswahl zwei beliebige aktuelle HQ-Instanzen. Auswahlposition 1 wird die nächste oberste Karte; Position 2 liegt unmittelbar darunter. Beide Karten werden verdeckt auf den Stapel gelegt, nicht gemischt. Öffentliche Chronik enthält nur Quelle, Ziehzahl und Platzierzahl. Eine Niederlage durch erschöpftes F&E lässt keine weitere Auswahl offen.

### Beginning-of-turn debit from Corp advancement

Falsified Debit uses the common public root rez quote and the execution-side
rez guard. Its tag requirement is only for rezzing; removing the Runner's
last tag does not derez the Node. Ordinary advancement and other effects
asking for an advanceable target use the same rezzed-only predicate.

The beginning of each Runner turn collects one ordinary Runner credit per
advancement counter on each installed, rezzed source. If the balance is
insufficient, the Runner spends the available credits, never a negative
balance. The Corp gains nothing. There is no lingering debt, no consumption
of advancement counters, and no use of run-only or breaker-only credits.
The same public event identifies the source and actual amount paid.

### Private Runner start inspections

Check the first live copy of each source in deterministic instance order
and resolve that source once. Each live copy contributes its printed
amount. Chuck Lie lets the Corp choose distinct cards actually still in
HQ; no slot, title, or private selection appears in the public chronicle.
Weasel emits an immutable preview of the exact available Stack prefix.
Neither preview draws, rearranges, shuffles, or changes RNG state. An
empty zone creates no private window.

Weasel permits the next Runner decision to use the confirmed preview
alongside ordinary hand, coverage, and credit constraints. The owner-only
projection requires the same action ordinal, RNG cursor, and actual Stack
prefix. Spending a click, mutating the prefix, or shuffling invalidates
it. It is never part of the Corp view or the public chronicle. Chuck
and Weasel can occur in either order alongside other start effects.
