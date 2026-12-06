# Maintenance Window Pilotkarten

Stand: 2026-11-27

Fassung: Entwurf 0.2. Zwölf Karten für einen Pilot mit Originalset, Proteus
und Classic. Die Werte sind feste Startwerte für spätere Gegenproben.
Die Karten sind nicht implementiert, freigeschaltet oder durch Partien
abgenommen.

Maintenance Window verbindet sichtbare Verteidigungspositionen, endliche
Reserven und einmalig eingesetzte Werkzeuge. Die sechs Korp- und sechs
Runner-Karten ergänzen bestehende Decks. Der Pilot benötigt keine neue
gemeinsame Schlüsselwortregel.

## Sprache und Gestaltung

Alle neuen Kartentitel und der Setname sind englisch. Die Regeltexte und
Erläuterungen bleiben deutsch. Vorhandene Kartennamen werden in ihrer
bestehenden Schreibweise verwendet. Eine allgemeine Umbenennung oder
Übersetzung des bisherigen Kartenpools ist kein Bestandteil dieses Entwurfs.

Die [Kartenmuster und Namensbegründungen](../../ui-designsets/maintenance-window/README.md)
zeigen diese unveränderte Fassung in eigenen, wiederverwendbaren Rahmen.

Für die Spielbarkeit am Tisch gelten diese Leitplanken:

- Keine Zielansage im vorherigen Zug und keine später fällige Bindung an
  eine ausgewählte Quelle oder einen früher gewählten Server.
- Längerfristiger Zusatzstatus besteht nur aus Credits direkt auf der
  betreffenden Karte. Es gibt weder Wiederaufladung am Zugbeginn noch
  zusätzliche Verbrauchsgrenzen pro Zug.
- Andere neue Modifikatoren gelten entweder ständig aus der sichtbaren
  Kartenlage oder nur für die aktuelle Begegnung beziehungsweise einen Run.
- Einmalige Werkzeuge verbrauchen ihre eigene Karte durch Trashing.
- Es muss kein erster Einsatz dieser Installation oder frühere Runfolge
  erinnert werden.

Die [Kriterien für eigene Erweiterungssets](custom-expansion-design-framework.md)
bleiben der Bewertungsrahmen. Weniger Buchhaltung ersetzt keine
Balancingprüfung; besonders die Konzentration bisher verteilter Vorteile
auf einen einzigen Zeitpunkt ist ein eigener Prüfpunkt.

## Werte und vorhandene Grundregeln

Alle Karten sind neutral. K1 bis K6 und R1 bis R6 sind Entwurfsbezeichnungen
und keine vergebenen CardDefinitionIds.

Normale Aktions-, Installations-, MU-, Rez- und Zugriffsregeln gelten
zusätzlich zum Kartentext. Der Trashpreis einer Korp-Karte wird vom Runner
beim Zugriff bezahlt. Selbsttrashing als Fähigkeitskosten bezahlt diesen
Preis nicht. Einzigartig verwendet die bestehende Regel für Karten gleichen
Namens; mehrere Exemplare im Deck bleiben nach dem normalen Kopienlimit
möglich.

Guthaben auf einer Karte bezahlt nur die gedruckten Zwecke und wird nicht
in die allgemeine Creditreserve ausgezahlt. Installierte Korp-Quellen
benötigen für ihre Fähigkeiten den normalen gerezzten Zustand. Die
Agendaquelle muss im Korp-Wertungsbereich liegen.

Es werden keine zusätzlichen Marker auf ungerezzte ICE gelegt. Deren
Identität bleibt verborgen. Beim neu entworfenen Wall-ICE genügt die
öffentlich sichtbare Position, sobald es bekannt ist.

## Übersicht

| Kennung | Englischer Titel | Seite und Typ | Feste Startwerte |
| --- | --- | --- | --- |
| K1 | Contingency Reserve | Korp, Agenda | Entwicklung 4, Punkte 2, Vorrat 3 |
| K2 | Boreas | Korp, ICE: Wall | Rez 3, Stärke 1; äußerstes ICE +2 |
| K3 | Sibyl | Korp, ICE: Code Gate | Rez 1, Stärke 3, Zahlungsalternative 2 |
| K4 | Reserve Substation | Korp, Node, einzigartig | Rez 2, Trash 3, Vorrat 5 |
| K5 | Pressure Valve | Korp, Upgrade, einzigartig | Rez 1, Trash 2, Aktivierung 1 plus Selbsttrash |
| K6 | Switch It On, Please | Korp, Operation | Spielen 0, sofortiger Rezrabatt 3 |
| R1 | Lattice | Runner, Programm: Icebreaker | Installation 3, MU 1, Stärke 1 |
| R2 | Faultline | Runner, Programm | Installation 2, MU 1, Selbsttrash für ICE-Stärke minus 3 |
| R3 | Aster B-3 | Runner, Hardware | Installation 3, MU plus 1, Vorrat 3 |
| R4 | Dr. Imani’s Backstreet Workshop | Runner, Ressource, einzigartig | Installation 2, Programminstallation aus der Hand minus 1 |
| R5 | Crosswire | Runner, Prep | Spielen 2, ein Run mit ICE-Stärke minus 1 |
| R6 | Cashout | Runner, Prep | Spielen 1, optionaler vollständiger Zugriffsersatz gegen 4 Credits |

## K1 Contingency Reserve

**Agenda. Entwicklungsbedarf 4. Agendapunkte 2. Kein zusätzlicher Subtyp.**

### Regeltext

> Wenn du Contingency Reserve wertest, lege 3 Credits aus der Bank auf diese
> Agenda.
>
> Du darfst diese Credits zum Bezahlen der Rezkosten deiner ICE verwenden.

### Vergleichskarten

[Project Venice](../../../packages/cards/src/specs/proteus/onr_proteus_007_project-venice.card-spec.ts)
ist ebenfalls 4/2 und kann über zusätzliche Entwicklung dauerhafte
Extra-Aktionen liefern.
[Hostile Takeover](../../../packages/cards/src/specs/originalset-v1/onr_v1_203_hostile-takeover.card-spec.ts)
ist 3/1 und bringt beim Werten fünf freie Credits.

### Balancing und Merklast

Drei endliche Zweckcredits belohnen eine normale Wertung. Der zusätzliche
Advance gegenüber einer einfachen 3/2-Agenda kostet Zeit und Geld. Dafür
kann die gesamte Reserve sofort in einen wichtigen Rez fließen. Die drei
auf der Agenda liegenden Credits zeigen den vollständigen Zusatzstatus;
ein separater Zähler für die Nutzung in diesem Zug entfällt.

Stehlen liefert dem Runner die normalen zwei Punkte und keinen Vorrat.
Leere Reserven füllen sich nicht automatisch auf. Mehrere gewertete Kopien
können ihre endlichen Guthaben kombinieren.

**Stark:** Eine Wertung ermöglicht den nächsten wichtigen Schutz.
**Schwach:** Die Korp benötigt Geld zum Entwickeln oder hat schon alles
gerezzt. Die Agenda beschleunigt die nächste Wertung nicht unmittelbar.

## K2 Boreas

**ICE: Wall. Rezkosten 3. Grundstärke 1. Eine Subroutine.**

### Regeltext

> Solange Boreas das äußerste ICE seines Datenforts ist, hat Boreas +2 Stärke.
>
> → Beende den Run.

### Vergleichskarten

[Wall of Static](../../../packages/cards/src/specs/originalset-v1/onr_v1_279_wall-of-static.card-spec.ts)
kostet drei und besitzt dauerhaft Stärke zwei.
[Data Wall 2.0](../../../packages/cards/src/specs/originalset-v1/onr_v1_238_data-wall-2-0.card-spec.ts)
kostet zwei und besitzt dauerhaft Stärke eins.

### Balancing und Merklast

Boreas erreicht außen Stärke drei und im Inneren Stärke eins. Der Bonus
bleibt vollständig aus der aktuellen Kartenlage ablesbar. Auch ungerezzte
äußere ICE zählen bei der Position mit. Bei nur einem ICE auf dem Datenfort
ist dieses das äußerste.

Eine zusätzliche äußere Installation schwächt Boreas. Umordnen kann den
Bonus wiederherstellen, weil die Position zählt; frühere Begegnungen,
Derezzen und Rezzahl spielen keine Rolle. Allein gegen Corrosion kostet
das Pumpen außen drei Credits statt der zwei bei Wall of Static, innen
einen statt zwei. Gegen andere Breaker können andere Schwellen wirken.

**Stark:** Günstiger äußerer Schutz und verteilte Verteidigung.
**Schwach:** Eine tief gestapelte Festung benötigt später eine neue äußere
Schicht und verliert dadurch den Bonus.

## K3 Sibyl

**ICE: Code Gate. Rezkosten 1. Stärke 3. Eine Subroutine.**

### Regeltext

> → Beende den Run, es sei denn, der Runner zahlt 2 Credits.

### Vergleichskarten

[Quandary](../../../packages/cards/src/specs/originalset-v1/onr_v1_261_quandary.card-spec.ts)
kostet zwei, besitzt Stärke zwei und bietet keine Zahlungsalternative.
[Misleading Access Menus](../../../packages/cards/src/specs/proteus/onr_proteus_032_misleading-access-menus.card-spec.ts)
hat Stärke eins und alternativ einen Credit Gebühr; sein kostenloser Rez
liefert zusätzlich drei Credits.

### Balancing und Merklast

Sibyl ist eine günstige Belastung, keine sichere Breaker-Sperre. Ohne
passenden Breaker kann der Runner für zwei freie Credits passieren.
Ein passender Breaker kann günstiger sein. Die Entscheidung wird direkt
bei der Subroutine getroffen; es bleibt kein Zusatzstatus zurück.

Eine Subroutinengebühr ist keine Icebreaker-Fähigkeit. Aster B-3 darf
sie nicht bezahlen. Lattice benötigt an Sibyl drei Breaker-Credits für
Pumpen und Brechen; die Alternative benötigt zwei frei verwendbare Credits.

**Stark:** Die Korp muss mehrere Ziele mit wenig Liquidität absichern.
**Schwach:** Ein passender Breaker oder genug freie Runnercredits machen
das Hindernis bezahlbar.

## K4 Reserve Substation

**Node. Einzigartig. Rezkosten 2. Trashpreis 3.**

### Regeltext

> Wenn du Reserve Substation rezzst, lege 5 Credits aus der Bank auf diese
> Karte.
>
> Du darfst diese Credits zum Bezahlen der Rezkosten deiner ICE verwenden.
>
> Wenn keine Credits mehr auf Reserve Substation liegen, trashe diese Karte.

### Vergleichskarten

[Government Contract](../../../packages/cards/src/specs/proteus/onr_proteus_059_government-contract.card-spec.ts)
kostet zwei zum Rezzen und liefert pro verbrauchtem Entwicklungsmarker drei
Credits für Installation oder Rezzen.
[Braindance Campaign](../../../packages/cards/src/specs/originalset-v1/onr_v1_311_braindance-campaign.card-spec.ts)
kostet sechs und verteilt zwölf freie Credits in Raten über eigene Züge.

### Balancing und Merklast

Nach dem Zwei-Credit-Rez bleiben höchstens drei Credits finanzieller
Vorteil, ausschließlich für ICE-Rezkosten. Der ganze Vorrat darf für einen
einzigen großen Rez verwendet werden. Eine Aktions- oder Zeitgrenze muss
nicht mitgezählt werden.

Die Node wirkt für ICE auf beliebigen Datenforts, kann selbst angegriffen
werden und verliert beim Trashing ihre Restcredits. Einzigartigkeit
verhindert mehrere gleichzeitig arbeitende Substations. Sie bezahlt weder
ihren eigenen Rez noch Advances, Upgrades oder Operationen.

**Stark:** Endlicher Nachschub für eine noch nicht vollständig gerezzte
Verteidigung. **Schwach:** Ein ungeschützter Vorrat oder Geldbedarf außerhalb
von ICE-Rezkosten. Ob der sofortige Zugriff auf fünf Zweckcredits zu gut
ist, gehört zu den vorrangigen Balancingfragen.

## K5 Pressure Valve

**Upgrade. Einzigartig. Rezkosten 1. Trashpreis 2.**

### Regeltext

> 1 Credit, trashe Pressure Valve: Das ICE auf diesem Datenfort, dem der
> Runner gerade begegnet, erhält bis zum Ende dieser Begegnung +2 Stärke.

### Vergleichskarten

[Sterdroid](../../../packages/cards/src/specs/classic/onr_classic_024_sterdroid.card-spec.ts)
kostet insgesamt drei Credits und Selbsttrash für eine bis Zugende
geltende Verdopplung, begrenzt auf Stärke zehn.
[Jerusalem City Grid](../../../packages/cards/src/specs/originalset-v1/onr_v1_360_jerusalem-city-grid.card-spec.ts)
kostet zwei zum Rezzen und verbessert Walls auf seinem Datenfort dauerhaft.

### Balancing und Merklast

Rez und Aktivierung kosten zusammen zwei Credits, außerdem werden eine
Karte und ihre Installation verbraucht. Die Verstärkung ist örtlich auf
das aktuelle ICE beschränkt. Ein +2-Marker bis Begegnungsende reicht als
Gedächtnisstütze. Danach ist die Karte bereits verbraucht und der Bonus weg.

Die Fähigkeit benötigt das gerezzte Upgrade und ein aktuelles passendes
ICE. Der Text erweitert keine normalen Rezfenster. Selbsttrash verhindert
den bezahlten Effekt nicht; eine erneute Begegnung erhält ihn nicht.
Gebrochene Subroutinen werden nicht wiederhergestellt.

**Stark:** Die zusätzlichen zwei Stärke überschreiten eine Pumpgrenze.
**Schwach:** Der Runnerbreaker ist ohnehin stark genug oder kann die
Mehrkosten problemlos zahlen.

## K6 Switch It On, Please

**Operation. Spielkosten 0. Eine normale Spielaktion.**

### Regeltext

> Rezze ein installiertes, ungerezztes ICE unter deiner Kontrolle. Verringere
> die Rezkosten für diesen Rez um 3 Credits, mindestens auf 0.

### Vergleichskarten

[Rent-to-Own Contract](../../../packages/cards/src/specs/proteus/onr_proteus_051_rent-to-own-contract.card-spec.ts)
rezzt für null Spielkosten ein ICE kostenlos, verlangt aber spätere
Zahlungen und Term-Counter.
[Night Shift](../../../packages/cards/src/specs/originalset-v1/onr_v1_295_night-shift.card-spec.ts)
liefert sofort zwei freie Credits und eine Karte.

### Balancing und Merklast

Switch It On, Please spart höchstens drei Credits und erlaubt den Rez sofort bei
Auflösung der Operation. Übrige Rezkosten müssen bezahlt werden.
Nicht-Credit-Kosten werden durch den Rabatt nicht reduziert. Danach
bleiben weder Frist noch Auftrag oder zusätzlicher Marker zurück.

Die Korp legt ihre Verteidigung früh offen, statt den Rez erst beim Angriff
zu entscheiden. Dafür können Rezeffekte schon im eigenen Zug eintreten.
Gerade ICE mit eigenem Rezertrag und weitere Rabatte brauchen Gegenproben.
Kostet ein ICE weniger als drei, verfällt die überschüssige Ersparnis.

**Stark:** Ein passendes ICE kann jetzt günstig vorbereitet werden oder hat
einen sinnvollen sofortigen Rezeffekt. **Schwach:** Geld wird für anderes
gebraucht oder die verdeckte Identität des ICE ist wichtig.

## R1 Lattice

**Programm: Icebreaker. Installation 3. MU 1. Grundstärke 1.**

### Regeltext

> 1 Credit: Brich eine Code-Gate-Subroutine.
>
> 2 Credits: +3 Stärke für die aktuelle Begegnung.

### Vergleichskarten

[Codecracker](../../../packages/cards/src/specs/originalset-v1/onr_v1_014_codecracker.card-spec.ts)
kostet zwei, besitzt Grundstärke null, bricht gratis und pumpt für einen
Credit um eins.
[Skeleton Passkeys](../../../packages/cards/src/specs/proteus/onr_proteus_095_skeleton-passkeys.card-spec.ts)
kostet drei, besitzt Grundstärke eins, bricht gratis und pumpt für drei
Credits um vier.

| ICE-Stärke | Subroutinen | Codecracker | Skeleton Passkeys | Lattice |
| --- | ---: | ---: | ---: | ---: |
| 1 | 1 | 1 | 0 | 1 |
| 4 | 1 | 4 | 3 | 3 |
| 5 | 1 | 5 | 3 | 5 |
| 6 | 1 | 6 | 6 | 5 |
| 6 | 3 | 6 | 6 | 7 |

### Balancing und Merklast

Die Tabelle enthält Pumpen und Brechen ohne weitere Effekte, nicht die
Installation. Lattice gewinnt bestimmte mittlere Stärkeschwellen mit
wenigen Subroutinen und verliert andere. Es ist keine allgemeine
Verbesserung beider Vergleichskarten.

Der zusätzliche Zustand ist nur die aktuell gepumpte Stärke, wie bei
vorhandenen Breakern. Außerhalb der Begegnung gilt wieder Grundstärke eins.

**Stark:** Stärke sechs oder sieben und wenige wichtige Subroutinen.
**Schwach:** Viele Subroutinen oder ungünstige Pumpgrenzen.

## R2 Faultline

**Programm. Installation 2. MU 1. Kein Icebreaker.**

### Regeltext

> Trashe Faultline: Das ICE, dem du gerade begegnest, erhält bis zum Ende
> dieser Begegnung −3 Stärke.

### Vergleichskarten

[Lockjaw](../../../packages/cards/src/specs/proteus/onr_proteus_091_lockjaw.card-spec.ts)
kostet null und eine MU und gibt einem Breaker durch Selbsttrash +2 Stärke
für den restlichen Run.
[Clown](../../../packages/cards/src/specs/originalset-v1/onr_v1_012_clown.card-spec.ts)
kostet vier und eine MU und senkt die Stärke aller angetroffenen ICE
dauerhaft um eins.

### Balancing und Merklast

Faultline erreicht an einem aktuellen ICE eine größere Senkung und hilft
allen dort verwendeten Breakern. Dafür kostet es zwei Credits und eine
Installation und wirkt nur in einer Begegnung. Lockjaw ist insbesondere
bei mehreren passenden ICE im selben Run oft die bessere Wahl.

Worm benötigt gegen Stärke sechs zwölf Pumpcredits. Faultline senkt das
ICE auf drei, sodass drei Pumpcredits genügen: neun brutto gespart, vor
Installationspreis und Aktion. Lockjaws +2 reduzieren denselben Aufwand
auf sechs und gelten anschließend weiter. Die größere einmalige Wirkung
ist bewusst ein anderer Einsatzbereich und eine hohe Balancingpriorität.

Der Selbsttrash gibt die MU frei; der bezahlte Stärkemodifikator bleibt
bis Begegnungsende bestehen. Eine spätere Begegnung erhält keine Senkung.
Negative ICE-Stärke bleibt nach den vorhandenen Regeln möglich.

**Stark:** Ein einzelnes hohes Hindernis und ein teuer pumpender Breaker.
**Schwach:** Mehrere passende Hindernisse oder ein schon ausreichend
starker Breaker. Rückholen und mehrere Kopien benötigen eigene Gegenproben.

## R3 Aster B-3

**Hardware. Installation 3. +1 MU. Kein Deck-Subtyp.**

### Regeltext

> Du hast +1 MU.
>
> Wenn du Aster B-3 installierst, lege 3 Credits aus der Bank darauf.
>
> Du darfst diese Credits zum Bezahlen der Fähigkeiten deiner Icebreaker
> verwenden.

### Vergleichskarten

[WuTech Mem Chip](../../../packages/cards/src/specs/originalset-v1/onr_v1_145_wutech-mem-chip.card-spec.ts)
kostet einen Credit und liefert eine MU.
[Parraline 5750](../../../packages/cards/src/specs/originalset-v1/onr_v1_137_parraline-5750.card-spec.ts)
kostet fünf und bietet eine MU plus einen wiederkehrenden Breaker-Credit,
belegt aber den Deck-Typ.

### Balancing und Merklast

Gegenüber WuTech bezahlt der Runner zwei zusätzliche Installationscredits
für drei endliche Zweckcredits. Erst bei vollständiger sinnvoller Nutzung
entsteht ein zusätzlicher Credit Gegenwert; freie Liquidität ist flexibler.
Es gibt keine Ladeaktion, Auffüllung, Ansage oder Verwendung pro Zug.

Die Credits bleiben sichtbar auf der Hardware. Bei leerem Vorrat bleibt
das +1 MU bestehen. Mehrere Kopien sind erlaubt, bezahlen aber jeweils drei
Credits und benötigen eine eigene Installation. Die Vorräte sind getrennt
und dürfen keine Gebühren, Trashpreise oder neuen Installationen bezahlen.

**Stark:** MU-Ausbau zusammen mit einem kleinen einmaligen Runbudget.
**Schwach:** Nur MU wird benötigt oder allgemeines Geld fehlt.
Gratisinstallationen, Wiederverwendung und Smith's Pawnshop sind Prüffälle.

## R4 Dr. Imani’s Backstreet Workshop

**Ressource. Einzigartig. Installation 2. Offen installiert.**

### Regeltext

> Die Installationskosten von Programmen, die du aus deiner Hand
> installierst, sind um 1 Credit reduziert, mindestens auf 0.

### Vergleichskarten

[Hijack](../../../packages/cards/src/specs/proteus/onr_proteus_110_hijack.card-spec.ts)
kostet einen Credit und unterstützt eine einzelne Programm- oder
Hardwareinstallation mit bis zu drei Credits.
[The Shell Traders](../../../packages/cards/src/specs/originalset-v1/onr_v1_176_the-shell-traders.card-spec.ts)
kostet null und ermöglicht verzögerte Programm- oder Hardwareinstallationen
über Shell-Counter und zusätzliche Zahlungen.

### Balancing und Merklast

Dr. Imani’s Backstreet Workshop liefert einen kleineren, sofort sichtbaren Dauerrabatt nur für
Programme aus der Hand. Zwei tatsächlich eingesparte Credits gleichen
den Installationspreis aus; ab der dritten sparenden Installation entsteht
ein positiver Crediteffekt. Hinzu kommen eine Karte und eine eigene
Installationsaktion. Das lohnt vor allem bei vielen Programmwechseln.

Einzigartigkeit verhindert drei gestapelte Rabatte. Kosten fallen nicht
unter null; ein bereits kostenloses Programm erzeugt keine Auszahlung.
Hardware wird nicht billiger. Das Beiseitelegen bei Shell Traders ist
keine Programminstallation aus der Hand. Die spätere kostenlose
Installation aus der beiseitegelegten Zone erhält keine Gutschrift.

Das normale Tag-Risiko einer Ressource bleibt erhalten. Ein alter Rabatt
muss nicht nachgehalten werden: Entscheidend sind die aktuell installierte
Ressource und der gerade stattfindende Installationsvorgang.

**Stark:** Ein häufig umgebautes Rig mit vielen bezahlten Installationen.
**Schwach:** Das Rig steht schon, oder nur wenige Programme werden gespielt.
Auch reine Bestandsdecks sollen von der Karte profitieren können.

## R5 Crosswire

**Prep. Spielkosten 2. Eine normale Spielaktion.**

### Regeltext

> Führe einen Run durch. Während dieses Runs begegnest du jedem ICE mit
> um 1 verminderter Stärke.

### Vergleichskarten

[Inside Job](../../../packages/cards/src/specs/originalset-v1/onr_v1_094_inside-job.card-spec.ts)
kostet zwei und überspringt das erste angetroffene ICE.
[Clown](../../../packages/cards/src/specs/originalset-v1/onr_v1_012_clown.card-spec.ts)
kostet vier und eine MU für eine dauerhafte Senkung aller angetroffenen ICE.

### Balancing und Merklast

Crosswire enthält einen normalen Run und erfordert keinen zusätzlichen
Installationsklick oder MU. Es hilft auf mehreren Schichten, bezahlt aber
für jeden Einsatz eine neue Karte und zwei Credits. Ein schwaches äußeres
ICE vor teuren inneren Schichten ist ein anderer Einsatzfall als bei
Inside Job.

Die gespielte Prep bezeichnet den aktuellen Run. Es gibt keinen Folge-Run,
keine Belohnung für eine spätere Reihenfolge und kein Limit gespielter
Kopien pro Zug. Jede Kopie erzeugt ihren eigenen Run mit eigenem Effekt.
Eine Umleitung bleibt Teil desselben Runs; die Senkung folgt ihm.

Das gleiche ICE erhält bei einer erneuten Begegnung wieder den einfachen
−1-Modifikator, keine zusätzlich gespeicherte Senkung. Mit dem Run endet
der Effekt vollständig. Durch andere Karten ausgelöste Zusatzruns erben
ihn nicht.

**Stark:** Ein Run über mehrere passende ICE mit relevanten Pumpgrenzen.
**Schwach:** Nur ein hohes Hindernis oder bereits ausreichende Breakerstärke.
Clown, Faultline und alte Erfolgstrigger bleiben wichtige Gegenproben.

## R6 Cashout

**Prep. Spielkosten 1. Eine normale Spielaktion.**

### Regeltext

> Wenn du Cashout spielst, entferne die Karte aus dem Spiel.
>
> Führe einen Run auf HQ oder R&D durch.
>
> Ist dieser Run auf HQ oder R&D erfolgreich, darfst du, bevor auf Karten
> zugegriffen wird, stattdessen auf sämtliche Zugriffe dieses Runs verzichten
> und 4 Credits erhalten.

### Vergleichskarten

[Edited Shipping Manifests](../../../packages/cards/src/specs/originalset-v1/onr_v1_084_edited-shipping-manifests.card-spec.ts)
kostet einen Credit und kann zehn liefern, verzichtet auf HQ-Zugriffe
und gibt dem Runner unter weiteren Bedingungen einen Tag.
[Livewire’s Contacts](../../../packages/cards/src/specs/originalset-v1/onr_v1_097_livewires-contacts.card-spec.ts)
liefert ohne Runbedingung drei freie Credits.

### Balancing und Merklast

Cashout liefert vor Runaufwand ebenfalls drei netto. Sein besonderer Wert
ist die Wahl zwischen regulärem Zugriff und Geld. Die Wahl erfolgt vor dem
ersten Zugriff und umfasst alle Zusatz- und Root-Zugriffe. Ein Blick auf
eine Karte mit anschließendem Wechsel zur Prämie ist ausgeschlossen.

Entscheidend ist die aktuelle erfolgreiche Zentrale, nicht eine frühere
Zielansage: Eine Umleitung zwischen HQ und R&D erlaubt die Prämie; eine
Umleitung mit Erfolg auf einem Remote nicht. Der Run bleibt erfolgreich,
und andere normale Erfolgstrigger folgen ihren bestehenden Regeln.
Die gleichen Zugriffe können nicht zusätzlich ein zweites Mal ersetzt
werden.

Die Karte wird auch bei Misserfolg oder normalen Zugriffen entfernt.
Gewöhnliches Rückholen aus dem Trash erlaubt deshalb keine Wiederholung
derselben Kopie. Nach Ende dieses Runs bleibt keine Aufgabe offen.

**Stark:** Erreichbare Zentrale und Bedarf an Geld; der Zugriff bleibt
eine echte Alternative. **Schwach:** Ein teurer Run oder ein entscheidender
Zugriff machen die Prämie unattraktiv.

## Spielzustand am Tisch

| Karten | Dauerhafter Zusatzstatus | Zeitlich begrenzter Zusatzstatus |
| --- | --- | --- |
| Contingency Reserve | Verbleibende Credits auf der gewerteten Agenda | Keiner |
| Boreas | Keiner; Position ist bereits sichtbar | Keiner |
| Sibyl | Keiner | Entscheidung bei Auflösung der Subroutine |
| Reserve Substation | Verbleibende Credits auf der Node | Keiner |
| Pressure Valve | Keiner | +2 am aktuellen ICE bis Begegnungsende |
| Switch It On, Please | Keiner | Sofortige Auflösung |
| Lattice | Keiner | Aktuelle Pumpstärke wie bei bestehenden Breakern |
| Faultline | Keiner | −3 am aktuellen ICE bis Begegnungsende |
| Aster B-3 | Verbleibende Credits auf der Hardware | Keiner |
| Dr. Imani’s Backstreet Workshop | Keiner; installierte Quelle ist sichtbar | Rabatt beim aktuellen Installieren |
| Crosswire | Keiner | −1 für die Begegnungen des laufenden Runs |
| Cashout | Keiner | Entscheidung vor den Zugriffen des laufenden Runs |

Die drei Guthabenarten verwenden normale Credits auf der jeweiligen Karte.
Ihr Zweck steht auf der Karte; ein weiterer Fälligkeits-, Quellen- oder
Verbrauchsmarker ist nicht erforderlich. Temporäre Stärkemarker werden
beim angegebenen Begegnungsende entfernt. Es entsteht keine zusätzliche
Aufräumaufgabe am Beginn des nächsten Zugs.

## Wichtige gemeinsame Balancingfragen

**Korp-Reserve und sofortiger Rabatt.** Contingency Reserve kann drei,
Reserve Substation fünf und Switch It On, Please drei Credits zu einer passenden
Finanzierung beitragen. Bei einem ICE mit zehn Credit-Rezkosten kann
Switch It On, Please drei sparen; drei Agenda-Credits und vier Node-Credits bezahlen
die restlichen sieben. Der eine nicht benötigte Node-Credit bleibt liegen.
Diese Konzentration ist erlaubt und muss gegen die zuvor bezahlten
Installationen, Node-Rezkosten, Agenda-Wertung und Karten bewertet werden.

**Switch It On, Please und Rezerträge.** Ein ohnehin kostenloses Misleading Access
Menus erhält durch den Rabatt kein Geld. Seine eigene Rezfähigkeit kann
trotzdem drei Credits liefern. Der Effekt ist getrennt von der
Kostenreduktion zu zählen und darf nicht doppelt berechnet werden.

**Dr. Imani’s Backstreet Workshop und Wiederverwendung.** Wiederholtes Zurückholen auf die Hand
kann den Rabatt mehrfach nutzen, benötigt aber seine normalen Aktionen und
Kosten. Umgekehrt dürfen kostenlose Installationen keine negativen Preise
oder Guthabenauszahlungen erzeugen. Das Programm aus einer anderen Zone
fällt nicht unter den Handrabatt.

**Faultline und Pumpkurven.** Die Senkung kann erheblich mehr als drei
Credits sparen. Mehrere verbrauchte Kopien sind möglich, kosten aber
mehrere Karten und Installationen. Lockjaw und Clown bilden wichtige
bestehende Alternativen; pauschale Wertvergleiche ohne konkrete Begegnung
reichen nicht.

**Aster B-3 und Installationseffekte.** Es gibt drei Credits pro
Installation, keine turnusmäßige Erneuerung. Neuinstallation verliert
vorheriges Restguthaben und zahlt ihre normalen Kosten. Gratisinstallation
und Wiederverwendung werden ausdrücklich mit vorhandenen Karten geprüft.

**Funktionale zusätzliche Kopien.** Auch einfache Varianten erhöhen die
Verfügbarkeit bestimmter Werkzeuge im Gesamtpool. Der Verzicht auf eine
neue Schlüsselwortregel macht die Karten nicht automatisch ausgewogen.

## Grenzen und spätere Abnahme

Eine Prüfung am Tisch muss insbesondere zeigen, ob Guthabenzwecke,
Boreas' äußere Position und die kurzen Stärkemodifikatoren ohne
Verlaufsrekonstruktion erkennbar bleiben. Es gibt keine mathematische
Garantie für ausgewogene Decks aus diesen Entwurfswerten.

Für eine mögliche spätere Umsetzung bleiben die bestehenden
[CardSpec-Grenzen](../central-card-specification-and-registry-target-state-2026-08-09.md),
die [Run-Verträge](../engine/run-runtime-architecture.md), die
[Access-Verträge](../engine/access-runtime-architecture.md) und der
[KI-Architektur-Preflight](../../../packages/ai/AGENTS.md) maßgeblich.
Kartentext allein ist keine ausführbare Regeldefinition.

Neue Vergleichspartien müssten dieselben Regeln und denselben KI-Stand
verwenden und alte wie neue Gegner abdecken. Die technische Integration
wäre getrennt von Kartenstärke und menschlichem Spielgefühl zu beurteilen.

Für diese Entwurfsfassung wurden Vergleichskarten und Rechenbeispiele
geprüft. Es wurden keine produktiven Karten, Decks, Spielregeln, KI-Module
oder Laufzeitdaten geändert und keine Partien mit diesen Entwürfen gespielt.
