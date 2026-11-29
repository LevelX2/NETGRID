# Maintenance Window: Redline und Override

Stand: 2026-11-28

Fassung: Funktionsentwurf 0.2 mit vollständigen Startwerten und
Namensprüfung für zwölf zusätzliche Karten. Dies ist keine neue Fassung
der bisherigen zwölf Pilotkarten. Der
[bisherige Entwurf 0.2](wartungsfenster-pilot-card-designs.md) und seine
bebilderten Ausgaben bleiben als eigenständige Setkandidaten erhalten.

Der Nutzer hat den Zyklus aus schwacher Grundfunktion, freiwilliger
Leistungsspitze, Ausfall und bezahlter Wiederherstellung als Entwurfsbasis
bestätigt. Namen, Seitenzuschnitt und die zwölf folgenden Kartenfunktionen
sind Vorschläge zur Beurteilung. Die Zahlen machen die Funktionen konkret;
sie sind Arbeitswerte und kein Nachweis ausgewogener Kartenstärke.

Der aktuelle Auftrag endet bei der Vorstellung der Funktionen. Kartenbilder,
Kartenlayouts, neue Druckfassungen und eine Spielimplementierung folgen erst
auf die jeweilige ausdrückliche Freigabe beziehungsweise Beauftragung.

## Namen und Asymmetrie

**Maintenance Window**, deutsch **Wartungsfenster**, bleibt mein bevorzugter
Setname. In der IT bezeichnet das Bild einen vorgesehenen Zeitraum für
Wartungsarbeiten. Hier schafft der eigene Hauptzug die Gelegenheit, die
überbeanspruchten Systeme wieder bereitzustellen. Das ist ein thematischer
Bezug; am Zugbeginn wird keine automatische Reparatur eingeführt. Peak Load
würde nur die Leistungsspitze betonen, Outage hauptsächlich den Ausfall.
Maintenance Window trägt den gesamten Zyklus besser.
[Begriffsbeispiel: AWS Systems Manager Maintenance Windows](https://docs.aws.amazon.com/systems-manager/latest/userguide/maintenance-windows.html).

**Redline**, deutscher Vorschlag **Überlasten**, ist der bevorzugte
Runner-Begriff. Das Wort bezeichnet unter anderem die rote Markierung einer
Sicherheits- oder Belastungsgrenze. Der Runner beansprucht sein Werkzeug
für den jetzigen Angriff besonders stark und muss es danach instand setzen.
Das ist eine gestalterische Übertragung des Begriffs auf den Spielzyklus.
[Begriffsbedeutung: Merriam-Webster](https://www.merriam-webster.com/dictionary/redline).

Geprüfte Alternativen sind Overdrive und Burnout. Overdrive klingt ebenfalls
kräftig, macht die einmalige Grenzbeanspruchung aber weniger deutlich;
Burnout beschreibt eher den anschließenden Ausfall. Redline bleibt deshalb
meine Empfehlung. Die deutsche Fassung Überlasten beschreibt die Handlung
verständlicher als die wörtliche Form Rote Linie.

**Override**, deutscher Vorschlag **Notfallprotokoll**, ist der bevorzugte
Korp-Begriff. Override kann das Übersteuern einer automatischen Steuerung
bezeichnen. Hier wird der gewöhnliche Betriebsmodus der eigenen Karte
zeitweise übersteuert; es ist keine Erlaubnis zum Umgehen von Spielregeln.
Der genaue Auslöser steht auf der Karte und gehört zum laufenden
gegnerischen Run. [Begriffsbedeutung: Merriam-Webster](https://www.merriam-webster.com/dictionary/override).

Der zuvor erwogene Name Failsafe betont die Absicherung gegen einen
Fehlerfall. Das passt grundsätzlich zum Schutzgedanken, beschreibt aber
den bewusst aktivierten und anschließend verschleißenden Eingriff weniger
genau. Auch Contingency benennt vor allem die Vorsorge. Ich bevorzuge daher
Override. Notfallprotokoll ist eine freie deutsche Lokalisierung; die
wörtlichere Form Übersteuerung klingt für HQ-Austausch und Rückholung zu
stark nach reiner Regeltechnik.
[Begriffsbedeutung von fail-safe: Merriam-Webster](https://www.merriam-webster.com/dictionary/fail-safe).

Der gemeinsame Unterbau ist ein Zyklus, keine zweite zusätzliche globale
Mechanik. Die unterschiedlichen Namen müssen durch Timing und Spielzweck
getragen werden: Runner-Initiative und Vorbereitung auf der einen Seite,
an konkrete Angriffsereignisse gebundene Korp-Reaktionen auf der anderen.
Die Korp erhält in diesem Vorschlag keinen frei verwendbaren Redline-Modus
für ihren eigenen Hauptzug.

Gemeinsame Grundmechaniken sind dem vorhandenen Pool nicht fremd:
[Invisibility](../../../packages/cards/src/specs/originalset-v1/onr_v1_035_invisibility.card-spec.ts)
erneuert Runner-Mittel für Breaker,
[Krumz](../../../packages/cards/src/specs/originalset-v1/onr_v1_330_krumz.card-spec.ts)
Korp-Mittel für Traces. Das begründet aber keine Pflicht zur spiegelgleichen
Anwendung der neuen Setmechanik.

## Der gemeinsame Zyklus

1. **Betriebsbereit:** Die Grundfunktion ist verfügbar. Die Karte kann
   zusätzlich ihre einmalige Redline- beziehungsweise Override-Funktion
   auslösen, wenn deren Timing und Kosten erfüllt sind.
2. **Auslösen:** Die Kosten werden vollständig bezahlt; dazu gehört der
   Wechsel in Wartung. Der gebundene starke Effekt wird anschließend
   ausgeführt. Eine gegnerische Antwort oder ein erfolgloser Trace gibt
   den Einsatz nicht zurück.
3. **In Wartung:** Ein sichtbarer Marker kennzeichnet den Zustand. Die
   Grundfunktion, andere Fähigkeiten und ein weiterer Sondereinsatz sind
   abgeschaltet. Bereits ausgelöste Effekte werden für ihre ausdrücklich
   angegebene Dauer beziehungsweise ihr Ereignis fertig aufgelöst.
4. **Reparatur:** Im eigenen Hauptzug kann der Besitzer eine Aktion und
   die aufgedruckten Reparaturcredits bezahlen. Der Marker wird entfernt;
   die normale Funktion und ein neuer Sondereinsatz sind wieder verfügbar.

Die Reparatur ist eine Regel des Zustands und bleibt verfügbar, obwohl der
eigentliche Kartentext in Wartung nicht wirkt. Sie ist keine Aktivierungs-
oder Rezfähigkeit der abgeschalteten Karte.

### Zustands- und Kostenregeln für diese Entwürfe

- Alle zwölf Karten bleiben im Spiel. Programme belegen auch in Wartung
  ihre normalen MU; installierte Karten bleiben angreifbar. Kartentyp,
  gedruckte Werte und Einzigartigkeit bleiben erhalten.
- Eine ICE in Wartung besitzt keine aktiven Subroutinen. Sie wird nach
  den normalen Run-Fenstern passiert. Wartung darf keinen unsichtbaren
  zusätzlichen Run-Abbruch erzeugen.
- Nur bereits gerezzte Korp-Karten können Override auslösen. Der Marker
  entsteht deshalb niemals auf einer bislang unbekannten verdeckten Karte.
  Wartung ist nicht dasselbe wie Derezzen. Derezzen und erneutes Rezzen
  entfernen den Wartungszustand nicht.
- Der Marker zeigt einen Zustand, keinen verbrauchbaren Credit-, Virus-
  oder Entwicklungszähler. Es gibt keine automatische Erholung am Zugbeginn
  und keine zusätzlich zu erinnernde Nutzung pro Zug.
- Normale Reparaturen sind während eines Runs oder im gegnerischen Zug
  nicht erlaubt. Ausdrückliche kartenspezifische Reparatureffekte können
  innerhalb ihres eigenen Timings davon abweichen.
- Verlässt eine Karte ihre Installation in Richtung Hand, Trash oder
  einer anderen nicht installierten Zone, endet der Zustand nach den
  normalen Instanzregeln. Eine spätere Neuinstallation ist ein neuer
  Einsatz und benötigt ihre normalen Kosten. Verschieben innerhalb der
  installierten Kartenlage entfernt den Zustand nicht. Ein zusätzlicher
  Defektverlauf über Hand, Trash und Neuinstallation wird nicht eingeführt.
  Rückhol- und Gratisinstallationswege sind damit notwendige Gegenproben.
- Ersetzungen und Zuschläge für ein aktuelles Ereignis gelten nur dort.
  Es gibt keine früher gewählten Server, später fälligen Ziele oder
  dauerhaft zu merkenden Fortsetzungen.

## Die zwölf Funktionen

OV-C1 bis OV-C6 und RL-R1 bis RL-R6 sind redaktionelle Kennungen und keine
CardDefinitionIds. Alle Karten sind für das bisherige neutrale Format
gedacht. Die zusätzlichen Entwürfe müssen keine zweite vollständige
Kartentypquote erfüllen; Agenden, Operationen und Preps sind bereits in
der ersten Kandidatengruppe vertreten.

### Vollständige Startwerte

A bedeutet eine Aktion; alle Zahlenwerte für Geld sind Credits. Die
Reparaturspalte enthält bereits die Aktion und die zusätzlichen Credits.
Jeder Sondereinsatz versetzt seine Quelle zusätzlich in Wartung.
Ein Strich bedeutet, dass ein Wert für den Kartentyp nicht vorgesehen ist.

Für Nodes und Upgrades gibt es keinen zusätzlichen aufgedruckten
Installationspreis: Die normale Installation kostet ihre Aktion. Den
Rezpreis bezahlt die Korp beim tatsächlichen Rezzen. Den gedruckten
Trashpreis bezahlt der Runner, wenn er die Karte beim Zugriff trasht.
Bei ICE kommen die normalen positionsabhängigen Installationskosten hinzu.
Preisänderungen anderer Karten gelten nach den bestehenden Regeln.

| Kennung | Korp-Karte | Rez | Trashpreis | Stärke | Zusätzliche Kosten des Override | Reparatur |
| --- | --- | ---: | ---: | ---: | --- | --- |
| OV-C1 | Priority Relay | 3 | 3 | — | Ein anderes betriebsbereites ICE eines anderen Forts derezzen | A + 2 |
| OV-C2 | Records Vault | 2 | 3 | — | 0 | A + 2 |
| OV-C3 | Argus | 1 | — | 3 | 0; normale Tracegebote werden separat bezahlt | A + 2 |
| OV-C4 | Floodgate | 1 | 3 | — | 0 | A + 2 |
| OV-C5 | Switchyard | 2 | 2 | — | 2 | A + 3 |
| OV-C6 | Cold Storage | 2 | 3 | — | 1 | A + 2 |

| Kennung | Runner-Karte | Installation | MU | Stärke | Zusätzliche Kosten des Redline | Reparatur |
| --- | --- | ---: | ---: | ---: | --- | --- |
| RL-R1 | Nightjar | 3 | 1 | 1 | 1 | A + 2 |
| RL-R2 | Arc Lamp | 2 | 1 | — | 1 | A + 1 |
| RL-R3 | Hot-Plug Bay | 3 | — | — | Normale Installationskosten des gewählten Programms | A + 1 |
| RL-R4 | Crash Cart | 2 | — | — | 1 | A + 2 |
| RL-R5 | Front Money | 4 | — | — | A | A + 3 |
| RL-R6 | Pit Crew | 2 | — | — | A und die aufgedruckten Reparaturcredits aller gewählten Ziele | A + 2 |

Beim normalen Installieren einer Runner-Karte ist neben ihrem Creditpreis
die übliche Installationsaktion nötig. Die Aktion von Front Moneys Redline
enthält den Run bereits. Pit Crews Redline benötigt eine Aktion insgesamt,
keine zusätzliche Reparaturaktion je Ziel. Hot-Plug Bay spart nur die
Installationsaktion des Zielprogramms, nicht dessen Creditpreis oder MU.
Die Werte gelten auch als klare Ausgangspreise für spätere Gegenproben;
eine Funktionsfreigabe ist noch keine Balancingabnahme.

### Maßstab für die Namensprüfung

Für jeden Titel werden tatsächliche Wortbedeutung beziehungsweise Herkunft,
Bezug zur Funktion, Eignung für den Kartentyp, Klang, Bildvorstellung und
Alternativen betrachtet. Der Bezug zum Spiel ist häufig eine Metapher und
wird dann als solche behandelt. Die bevorzugte Fassung ist eine begründete
redaktionelle Entscheidung, kein objektiver Beweis für den bestmöglichen
Namen. Die deutschen Titel sind Lokalisierungsvorschläge.

| Kennung | Titel | Typ | Besonderer Spielraum |
| --- | --- | --- | --- |
| OV-C1 | Priority Relay | Korp, Node, einzigartig | Vorhandenen Schutz für den gerade benötigten Rez aufgeben. |
| OV-C2 | Records Vault | Korp, Node, einzigartig | Unter einem HQ-Angriff die Hand austauschen, mit erneutem Ziehrisiko. |
| OV-C3 | Argus | Korp, ICE: Sentry | Eine normale Gebühr in eine einmalige Trace-Drohung verwandeln. |
| OV-C4 | Floodgate | Korp, Upgrade, einzigartig | Eine bestimmte Zugriffskarte teurer schützen und dafür den Dauerschutz verlieren. |
| OV-C5 | Switchyard | Korp, Upgrade, einzigartig | Bekannten Schutz von einem anderen Fort in den laufenden Angriff verlagern. |
| OV-C6 | Cold Storage | Korp, Node | Eine gerade getrashte Installation in die Hand retten, ohne ihre Entfernung zu verhindern. |
| RL-R1 | Nightjar | Runner, Programm: Icebreaker | Eine einzelne gefährliche Sentry-Subroutine unabhängig von Stärke brechen. |
| RL-R2 | Arc Lamp | Runner, Programm | Einen Angriff ohne vorherige Scout-Aktion über bis zu zwei ICE aufklären. |
| RL-R3 | Hot-Plug Bay | Runner, Hardware, einzigartig | Ein vorbereitetes Programm erst am bekannten Hindernis installieren. |
| RL-R4 | Crash Cart | Runner, Hardware | Beim eigenen Run einen begrenzten Schadenstoß abfangen. |
| RL-R5 | Front Money | Runner, Ressource, einzigartig | Geld und Run in einer Aktion bündeln, gegen teure spätere Erholung. |
| RL-R6 | Pit Crew | Runner, Ressource, einzigartig | Wartung verbilligen oder zwei Reparaturen zeitlich zusammenziehen. |

## OV-C1 Priority Relay

**Deutscher Titelvorschlag:** Vorrangrelais.

**Herleitung und Effektbezug:** Priority bedeutet Vorrang, relay Relais.
Die Bildidee orientiert sich an einer Vorrangschaltung: Ein weniger
wichtiger Verbraucher wird abgeschaltet, um den dringlichen zu versorgen.
Im Spiel wird dafür vorhandenes ICE derezzt. Als greifbares Bauteil passt
der Name zu einer Node. Die normale Economy ist eine spielerische
Abstraktion ihrer Effizienz.
[Technischer Bezug: Eaton, Lastabwurfrelais und Vorrangschaltung](https://www.eaton.com/content/dam/eaton/support/eaton-xpole-accessories-ca019015en-en-us.pdf).

**Alternativen und Urteil:** Load Balancer bezeichnet im Netzwerkbereich
vor allem die Verteilung von Verkehr. Hier ist das bewusste Abschalten
der wichtige Preis. Load Shedding wäre sachlich nah, klingt jedoch eher
nach einer Operation. Ich bevorzuge Priority Relay: ein vorstellbares
Gerät mit zwei gut sprechbaren Wörtern. Vorrangrelais trägt dieses Bild
präziser als die frühere Übersetzung Lastverteiler.
[Begriff Load Balancing: IBM](https://www.ibm.com/think/topics/load-balancing).

**Preisbegründung:** Rez 3 bezahlt Economy und Notfalleingriff gemeinsam.
Trash 3 hält die Quelle bezahlbar entfernbar. Zur Reparatur kommen
gegebenenfalls die normalen Rezkosten des zuvor abgeschalteten ICE.

**Grundfunktion:** Eine Aktion: Erhalte 2 Credits.

**Override:** Ausschließlich beim Bezahlen eines legalen ICE-Rez im
laufenden Runner-Run darf die Korp ein anderes betriebsbereites, gerezztes
ICE auf einem anderen Fort derezzen. Die Rezkosten des gewählten ICE sinken um
bis zu 4 Credits, jedoch höchstens um die gedruckten Rezkosten des
derezzierten ICE und niemals unter 0. Priority Relay geht in Wartung.
Es entstehen weder freie Credits noch ein später einzulösender Rabatt.

**Reparatur:** Eine Aktion und 2 Credits. Das derezzte ICE muss davon
unabhängig zu seinen normalen Kosten wieder gerezzt werden.

**Entscheidung:** Die Korp kann eine aktuelle Bedrohung finanzieren,
bezahlt aber mit einem anderen Verteidigungsort und dem Ausfall ihrer
eigenen Economy-Quelle. Der Runner kann anschließend den geschwächten
anderen Fort angreifen.

**Abgrenzung:** Reserve Substation aus der ersten Kandidatengruppe hat
einen endlichen Geldvorrat. Priority Relay verwertet dagegen bereits
vorhandene, öffentlich bekannte Verteidigung. Government Contract und
Olivia Salazar sind vorhandene Vergleichsachsen für Zweckfinanzierung
und zeitweise aktive ICE.

**Kritische Gegenproben:** Rezrabatte, ICE mit Rezertrag, tatsächliche
Zulässigkeit des Derezzen, positive gedruckte Rezkosten und erneutes
Rezzing. Ein kostenloses Misleading Access Menus erzeugt keinen Rabatt
für ein anderes ICE. Quelle, Opfer und Ziel sind drei verschiedene Karten.

## OV-C2 Records Vault

**Deutscher Titelvorschlag:** Aktentresor.

**Herleitung und Effektbezug:** Records sind Akten oder Datensätze; vault
bezeichnet hier einen gesicherten Aufbewahrungsraum. Die normale Funktion
bearbeitet den Aktenbestand; der Notfall verlagert besonders heikle
Unterlagen aus dem angegriffenen HQ in die Tiefe von R&D. Der Name
bebildert die Verlagerung und verspricht keinen vollständigen Zugriffsschutz.
[Begriff vault: Merriam-Webster](https://www.merriam-webster.com/dictionary/vault).

**Alternativen und Urteil:** Glasshouse bezeichnet unter anderem ein
Gewächshaus und im britischen Gebrauch ein Militärgefängnis. Das Glasbild
vermittelt mir hier eher Durchsichtigkeit als geschützte Aktenverlagerung.
Clean Desk wäre funktional verständlich, klingt aber nach einer
Arbeitsanweisung. Records Vault ist meine bevorzugte Korp-Einrichtung;
Aktentresor ist dabei näher und verständlicher als Aktenbunker.
[Begriff glasshouse: Merriam-Webster](https://www.merriam-webster.com/dictionary/glasshouse).

**Preisbegründung:** Gegenüber ESA Contract mit Rez 0 und Trash 3 bezahlt
Rez 2 vor allem die zusätzliche HQ-Reaktion. Der normale Draw ist
schwächer; die Quelle bleibt für denselben Trashpreis angreifbar.

**Grundfunktion:** Eine Aktion: Ziehe 2 Karten und wirf danach eine Karte
aus HQ ab. Es gelten die normalen Zieh- und Abwurfregeln.

**Override:** Bei einem erfolgreichen Run auf HQ, vor dem ersten Zugriff,
darf die Korp eine oder zwei Karten aus HQ verdeckt unter R&D legen und
danach genau ebenso viele Karten ziehen. Records Vault geht in Wartung.
Die neue Hand wird anschließend ganz normal angegriffen.

**Reparatur:** Eine Aktion und 2 Credits.

**Entscheidung:** Eine gefährliche HQ-Zusammensetzung kann kurzfristig
verändert werden. Der Ersatz ist aber unbekannt und kann erneut Agenden
enthalten. Die Karte verhindert weder den Run noch die Zugriffe.

**Abgrenzung:** ESA Contract liefert für eine Aktion zwei Karten ohne
anschließenden Abwurf. Records Vault tauscht diesen besseren normalen Draw
gegen eine gezielte, einmalige Krisenreaktion. Simon Francisco verändert
die Zugriffszahl; Records Vault verändert den angegriffenen Handbestand.

**Kritische Gegenproben:** HQ-Multiaccess, kleines oder leeres R&D,
weitere erfolgreiche Runs und die Reihenfolge anderer Vorzugriffseffekte.
Kartenzahl und Zonenwechsel sind öffentlich; die abgelegten Identitäten
und die private Reihenfolge werden dem Runner nicht mitgeteilt.
Einzigartigkeit begrenzt gestapelte Austausche im selben HQ-Angriff.

## OV-C3 Argus

**Deutscher Titelvorschlag:** Argus; der Eigenname wird beibehalten.

**Herleitung und Effektbezug:** Gemeint ist Argus der Allsehende, der
vieläugige Wächter aus der griechischen Mythologie. Wachsamkeit ist ein
passendes Bild für eine Sentry, die einen Eindringling verfolgt und
markiert. Der Name gibt der Karte keine zusätzliche Sicht auf verdeckte
Daten. Als kurzer Eigenname passt er neben Cerberus oder Minotaur.
[Primärtext: Apollodor, Bibliotheke 2.1](https://beta.perseus.tufts.edu/urn:cts:greekLit:tlg0548.tlg001.perseus-eng2:2.1/).

**Alternativen und Urteil:** Keres führt in die Todes- und Schicksalsbildwelt.
Für eine Karte ohne eigenen Schaden ist das eine unnötig lose Herleitung.
Watchman wäre verständlich, bleibt aber eine allgemeine Rollenbezeichnung.
Ich bevorzuge Argus als präziseres Wächterbild und gut aussprechbaren Namen.
[Herkunft der Keres: Hesiod, Theogonie](https://www.theoi.com/Text/HesiodTheogony.html).

**Preisbegründung:** Rez 1 und Stärke 3 setzen unter Hunter mit Rez 2 und
Stärke 5 an. Der einmalige Trace 4 ist weniger stark als Hunters dauerhafter
Trace 5, kann jedoch zusätzlich Credits nehmen. ICE besitzt keinen
regulären gedruckten Trashpreis.

**Grundfunktion:** Eine Sentry mit genau einer brechbaren Subroutine:
Der Runner verliert 1 Credit, soweit vorhanden. Der Run endet dadurch nicht.

**Override:** Bei der Auflösung dieser ungebrochenen Subroutine darf die
Korp statt des normalen Creditverlusts Override wählen: Trace 4. Bei
Erfolg erhält der Runner einen Tag und verliert 2 Credits, soweit
vorhanden. Argus geht bereits für diesen Versuch in Wartung. Scheitert
der Trace, entstehen weder Tag noch Creditverlust; der Einsatz bleibt
verbraucht.

**Reparatur:** Eine Aktion und 2 Credits.

**Entscheidung:** Der Runner weiß vor dem Brechen um die mögliche
Eskalation. Die Korp entscheidet erst nach dem Nichtbrechen, ob ihr die
Tag-Chance den Ausfall wert ist. Im nächsten Run ist Argus ohne Reparatur
kein Schutz mehr.

**Abgrenzung:** Hunter ist im aktuellen Pool für 2 Rezkosten, Stärke 5
und Trace 5 eine starke dauerhafte Tag-Referenz. Argus darf deshalb nicht
als bloß schwächerer Hunter bepreist werden. Sein zusätzlicher Creditdruck
und ein niedriger Rezpreis sind die zu prüfende eigene Rolle.

**Kritische Gegenproben:** Die Startwerte Rez 1 und Stärke 3 sind noch
kein freigegebenes Druckdesign.
Tracezahlungen, Tag-Vermeidung und der Creditverlust bleiben normale
Regelpfade. Override ist ausdrücklich keine zusätzliche bezahlte Fähigkeit,
die eine gebrochene Subroutine ersetzen oder umgehen dürfte.

## OV-C4 Floodgate

**Deutscher Titelvorschlag:** Flutschott.

**Herleitung und Effektbezug:** Ein floodgate reguliert oder sperrt einen
Wasserstrom. Hier ist der gegnerische Zugriff der Ansturm, die geschützte
Installation liegt hinter dem Schott. Kleiner Dauerschutz und ein einmalig
stärkeres Schließen bilden eine zusammenhängende Metapher. Der Preis steigt;
es entsteht weder ein Trashing-Verbot noch ein Run-Ende.
[Begriff floodgate: Merriam-Webster](https://www.merriam-webster.com/dictionary/floodgate).

**Alternativen und Urteil:** Paywall ließe eher eine Zugangsgebühr erwarten.
Lockdown klingt nach einer vollständigen Sperre. Floodgate bleibt meine
Empfehlung für abgestuften Widerstand. Flutschütz wäre die technisch nähere
deutsche Form; Flutschott ist mein griffigerer freier Titelvorschlag.

**Preisbegründung:** Rez 1 und Trash 3 beginnen beim Rezpreis von New
Galveston City Grid, bleiben aber unter dessen Trashpreis 4. Der normale
Zuschlag ist kleiner; der einzelne große Zuschlag verlangt anschließend
Wartung. Floodgate schützt sich nicht selbst.

**Grundfunktion:** Andere Nodes und Upgrades auf diesem Fort kosten den
Runner beim Zugriff 1 Credit mehr zum Trashing. Floodgate schützt sich
selbst nicht; Agenden und ICE sind nicht betroffen.

**Override:** Sobald eine dieser anderen Karten zugegriffen wird, bevor
der Runner über das Trashing entscheidet, darf die Korp den Zuschlag für
diesen einzelnen Zugriff auf 4 Credits setzen. Dies ersetzt den normalen
Zuschlag von 1; es addiert sich nicht dazu. Floodgate geht in Wartung.
Andere folgende Zugriffskarten erhalten seinen normalen Schutz nicht mehr.

**Reparatur:** Eine Aktion und 2 Credits.

**Entscheidung:** Die Korp kann eine bestimmte wertvolle Installation
schwerer entfernbar machen, gibt dafür aber die laufende kleine Absicherung
des restlichen Forts auf. Der Runner kann bezahlen, auf das Trashing
verzichten oder Floodgate zuerst angehen, soweit seine Zugriffswahl dies
nach den normalen Regeln erlaubt.

**Abgrenzung:** New Galveston City Grid ist die stärkere dauerhafte
Trashpreis-Referenz. Red Herrings betrifft dagegen das Stehlen von Agenden;
Floodgate soll diese Agenda-Sperrwirkung ausdrücklich nicht verdoppeln.

**Kritische Gegenproben:** Kein nachträglicher Preiswechsel nach einer
bereits bestätigten Zahlung. Die Quelle muss zum Auslösen bereits gerezzt
und betriebsbereit sein. Aktueller Zugriffszuschlag, spätere Zugriffe,
weitere Preisquellen und Zugriff auf Floodgate selbst sind getrennte Fälle.

## OV-C5 Switchyard

**Deutscher Titelvorschlag:** Stellwerk.

**Herleitung und Effektbezug:** Switchyard bezeichnet einen Schaltbereich,
etwa die Schaltanlage eines Kraftwerks. Das Bild ist die örtliche
Zuordnung vorhandener Leitungen und Wege. Im Spiel erleichtert das Upgrade
zunächst Installationen und verlagert im Notfall einen vorhandenen
Verteidiger. Es gibt eine klare Vorstellung einer lokalen Steueranlage.
[Begriff switchyard: Merriam-Webster](https://www.merriam-webster.com/dictionary/switchyard).

**Alternativen und Urteil:** Relay Hub wäre zu wenig eigenständig neben
Priority Relay. Switchboard betont für mich eher Kommunikationsvermittlung.
Switchyard bleibt die Empfehlung. Stellwerk ist eine freie deutsche
Übertragung mit Eisenbahnbild; Schaltanlage wäre die wörtlichere
technische Alternative. Für die anschauliche Umlenkung bevorzuge ich Stellwerk.

**Preisbegründung:** Zum ersten Eingriff gehören Rez 2 und weitere
2 Aktivierungscredits. Trash 2 macht den Steuerpunkt angreifbar. Reparatur 3
bezahlt weitere Eingriffe. Jenny Jett mit Rez 1 und Trash 1 sowie Fortress
Architects mit Rez 0 und Trash 3 sind getrennte Referenzen für Eingriff und
Installationsrabatt.

**Grundfunktion:** Die Creditkosten für ICE-Installationen auf diesem Fort
sind um 1 reduziert, mindestens auf 0. Es geht um Installationskosten,
nicht um Rezkosten.

**Override:** Nachdem der Runner das letzte ICE dieses Forts passiert hat,
aber bevor der Run erfolgreich wird, darf die Korp 2 Credits bezahlen und
ein betriebsbereites, gerezztes ICE von einem anderen eigenen Fort an die innerste
Position verschieben. Der Runner nähert sich nun diesem ICE mit den
normalen Fenstern und Ausstiegsmöglichkeiten. Switchyard geht in Wartung.

**Reparatur:** Eine Aktion und 3 Credits.

**Entscheidung:** Ein bekannter Schutz wird an die akute Bedrohung
verlegt. Der alte Fort verliert ihn. Die Korp bekommt kein kostenloses
neues ICE, keine versteckte Ersatzkarte und keinen Zugriff auf HQ-ICE.

**Abgrenzung:** Jenny Jett installiert aus HQ, Dr. Dreff erzeugt eine
temporäre HQ-Begegnung, Omni Kismet tauscht ein ungerezztes ICE aus.
Switchyard verlagert dagegen eine bereits bezahlte, öffentlich bekannte
dauerhafte Installation zwischen zwei Orten.

**Kritische Gegenproben:** Der reine Runstart auf einem Fort ohne ICE
erfüllt den Auslöser nicht. Verschieben ist keine Neuinstallation und
löst keine Installations- oder Rezbelohnung aus. Hosts, positionsabhängige
Effekte und bereits laufende Run-Effekte müssen mit dem tatsächlichen
Zonenwechsel zwischen den Forts konsistent bleiben. Die Einzigartigkeit
und der Wartungszustand verhindern eine Wiederholung derselben Quelle
innerhalb dieses Runs.

## OV-C6 Cold Storage

**Deutscher Titelvorschlag:** Kaltarchiv.

**Herleitung und Effektbezug:** Cold Storage ruft kühle Lagerung und
selten genutzte Datenbestände auf. Technisch finden sich kalte Daten etwa
in Archiven und Langzeitsicherungen. Die Grundfunktion legt Material tief
zurück; der Notfall sichert ein gerade entferntes Bauteil für den späteren
Wiederaufbau. Die schnelle Rettung ist die besondere Kartenfähigkeit,
keine Aussage über die Geschwindigkeit realer Archivspeicher.
[Technischer Bezug: IBM, Speicherplanung](https://www.ibm.com/docs/SSBS6K_3.2.0/manage_cluster/plan_storage.html).

**Alternativen und Urteil:** Salvage Depot betont die Bergung aus dem Trash,
verdeutlicht aber das Zurücklegen weniger gut. Recovery Vault würde das
Vault-Bild von Records Vault wiederholen. Cold Storage bleibt deshalb meine
Empfehlung. Kaltarchiv ist eine freie technische Lokalisierung; Kühlhaus
würde das Bild stärker in Richtung Lebensmittellager verschieben.

**Preisbegründung:** Rez 2 bezahlt die begrenzte Wiederverwendbarkeit,
Trash 3 hält die Quelle entfernbar. Zum Notfallpreis von 1 Credit und der
Reparatur kommen die normalen Kosten des Wiederaufbaus der geretteten Karte.

**Grundfunktion:** Eine Aktion: Lege eine offenliegende Nichtagenda aus
Archives unter R&D. Es wird nicht gemischt und keine Karte gezogen.

**Override:** Wenn der Runner bei einem Zugriff gerade eine andere Node
oder ein anderes Upgrade getrasht hat, darf die Korp 1 Credit bezahlen und
genau diese Karte unmittelbar aus Archives nach HQ nehmen. Cold Storage
geht in Wartung. Die Karte muss zu diesem Zeitpunkt noch in Archives liegen.

**Reparatur:** Eine Aktion und 2 Credits.

**Entscheidung:** Die verlorene Installation lässt sich später wieder
aufbauen. Der Runner hat sie aber tatsächlich entfernt: Trashpreis,
Trash-Ereignis und alle regulären Folgen bleiben bestehen. Eine erneute
Installation und gegebenenfalls ihr Rez sind normal zu bezahlen.

**Abgrenzung:** Reclamation-Effekte und Junkyard BBS liefern Bezugspunkte
für Rückholung. Cold Storage wählt beim Notfall keinen beliebigen Schatz
aus Archives, sondern nur das konkrete gerade entstandene Opfer.

**Kritische Gegenproben:** Die Quelle rettet sich nicht selbst, rettet
keine gestohlene Agenda und reagiert nicht auf das Selbsttrashing der
Korp. Der normale Recyclingweg kann keine Agenda vom Runner-Wertungsbereich
zurückholen. Rückhol- und Installationsfolgen werden nicht übersprungen.

## RL-R1 Nightjar

**Deutscher Titelvorschlag:** Nachtschwalbe.

**Herleitung und Effektbezug:** Nightjar bezeichnet einen realen
dämmerungs- und nachtaktiven Vogel. Der Ziegenmelker heißt auf Deutsch
auch Nachtschwalbe. Er fängt Beute im Flug. Daraus stammt das Bild des
unscheinbaren, präzisen Abfangens einer Bedrohung. Diese Metapher gibt der
Karte weder Tarnung noch eine besondere Noisy-Regel.
[Englisches Vogelporträt: RSPB](https://www.rspb.org.uk/birds-and-wildlife/identifying-birds/all-about-nightjars),
[deutsche Benennung: NABU](https://www.nabu.de/natur-und-artenwissen/voegel/vogelportraets/ziegenmelker-nachtschwalbe).

**Alternativen und Urteil:** Peregrine wäre ein kräftiges Falkenbild,
läge aber näher am bereits vorhandenen Raubvogelmotiv Raptor. Blackbird
trägt den Abfanggedanken weniger gut. Nightjar bleibt mein bevorzugter
Programm-Codename. Nachtschwalbe ist sachlich vertretbar und als Titel
klanglich passender als Ziegenmelker.

**Preisbegründung:** Installation 3, MU 1 und Stärke 1 entsprechen den
regulären Werten von Raptor mit 2 zusätzlichen Installationscredits für
den Sondereinsatz. Gegen Stärke 5 und eine Subroutine kosten die normalen
unmodifizierten Fähigkeiten 6 Credits. Redline kostet 1 Credit jetzt,
bei Wiederherstellung weitere 2 Credits und eine Aktion. Weitere Sentries
auf demselben Run bleiben ein echtes Problem.

**Grundfunktion:** Ein Sentry-Icebreaker mit eher teuren regulären
Brechkosten: 2 Credits für eine Sentry-Subroutine; 1 Credit für +1 Stärke
in der aktuellen Begegnung.

**Redline:** Während einer Sentry-Begegnung: Bezahle 1 Credit und brich
genau eine noch ungebrochene Sentry-Subroutine ohne Stärkevergleich.
Nightjar geht in Wartung und kann die restlichen Subroutinen dieses ICE
nicht mehr selbst brechen.

**Reparatur:** Eine Aktion und 2 Credits.

**Entscheidung:** Ein einzelner gefährlicher Effekt eines starken Sentry
lässt sich günstig abschalten. Mehrere weitere Subroutinen oder ein
weiterer Sentry auf demselben Run bleiben ein echtes Problem. Der Runner
kann andere Routinen zuvor normal brechen und Redline für die letzte
aufheben.

**Abgrenzung:** Raptor ist die günstige reguläre Sentry-Referenz; Blink
erkauft einzelne beliebige Brechversuche mit Zufalls- und Schadensrisiko.
Nightjar tauscht dieses Risiko gegen einen sicheren, eng begrenzten
Spezialeinsatz und anschließenden Werkzeugverlust.

**Kritische Gegenproben:** Nur der Stärkevergleich entfällt. Kartentyp, Timing und
ausdrückliche Brechverbote gelten weiter. Mehrere installierte Kopien
bezahlen weiterhin eigene Karten, MU, Installations- und Reparaturkosten.

## RL-R2 Arc Lamp

**Deutscher Titelvorschlag:** Lichtbogenlampe.

**Herleitung und Effektbezug:** Eine arc lamp erzeugt Licht durch einen
elektrischen Lichtbogen. Das technische Bild wird auf Aufklärung übertragen:
Die Lampe erhellt unbekannte ICE. Der starke kurze Einsatz passt zum
Aufdecken mehrerer Verteidiger beim Runbeginn. Licht ist hier Information,
kein Schaden.
[Begriff arc lamp: Merriam-Webster](https://www.merriam-webster.com/dictionary/arc%20lamp).

**Alternativen und Urteil:** Searchlight wäre verständlich, aber allgemeiner.
Arc Flash betont den kurzen Impuls und trägt die normale wiederholbare
Funktion weniger gut. Arc Lamp bleibt meine Empfehlung. Lichtbogenlampe
ist länger als Bogenlampe, vermeidet aber das mögliche Bild einer bloß
gebogenen Stehlampe.

**Preisbegründung:** Installation 2 und MU 1 verlangen Geld und einen
dauerhaft belegten Programmplatz. Beide Einsatzarten kosten zusätzlich
1 Credit. Die günstige Reparatur passt dazu, dass Information allein
weder ICE überwindet noch Geld oder Zugriffe liefert.

**Grundfunktion:** Eine Aktion und 1 Credit: Expose ein ungerezztes ICE.
Das Ziel wird jetzt gewählt; eine spätere Bindung entsteht nicht.

**Redline:** Unmittelbar nachdem du einen Run begonnen hast, vor der
ersten ICE-Annäherung: Bezahle 1 Credit und expose ein oder zwei
ungerezzte ICE auf dem angegriffenen Fort. Arc Lamp geht in Wartung.

**Reparatur:** Eine Aktion und 1 Credit.

**Entscheidung:** Du kannst einen Angriff beginnen und erst dann mehrere
unbekannte Verteidiger aufklären, statt vorher Scout-Aktionen aufzuwenden.
Die Information bezahlt aber weder einen Breaker noch den Run. Neu
hinzukommende ICE werden nicht nachträglich mit aufgedeckt.

**Abgrenzung:** Ein Aufklärungseffekt liefert bewusst regelgemäß neue
Information. Arc Lamp sieht keine Handkarten, Agenden oder Nodes und
erzeugt weder einen Zugriff noch das Überspringen eines ICE.

**Kritische Gegenproben:** Mindestens ein gültiges Ziel ist erforderlich.
Expose und späteres Rezzen sind verschiedene Vorgänge. Der Kartenname
wird nur durch den tatsächlichen Engine-Expose bekannt.

## RL-R3 Hot-Plug Bay

**Deutscher Titelvorschlag:** Wechselschacht.

**Herleitung und Effektbezug:** Hot-plugging bezeichnet das Hinzufügen,
Entfernen oder Ersetzen unterstützter Komponenten bei laufendem System;
bay meint hier den Geräteschacht. Die Karte ergänzt ein Programm im
laufenden Run. Das Bild des laufenden Systems trifft ihre Funktion direkt.
[Technischer Bezug: Oracle, Managing Devices, Hot-Plugging](https://docs.oracle.com/cd/E36784_01/pdf/E36834.pdf).

**Alternativen und Urteil:** Hot Spare bezeichnet einen bereitgehaltenen
Ersatz für ein ausgefallenes oder ausfallendes Gerät. Hier muss aber kein
Vorgänger ausgefallen sein. Hot-Swap Bay würde den Austausch stärker
betonen; ein altes Programm muss nicht entfernt werden. Ich bevorzuge
Hot-Plug Bay. Wechselschacht ist die lesbarere freie deutsche Fassung;
Hot-Plug-Schacht wäre genauer, aber sperriger.
[Begriff hot spare: Microsoft](https://learn.microsoft.com/en-us/windows/win32/vds/hot-sparing).

**Preisbegründung:** Installation 3 bezahlt Handkapazität und den besonderen
Installationszeitpunkt. Die Hardware belegt kein MU; Zielpreis und Ziel-MU
bleiben erhalten. Die günstige Reparatur nimmt durch ihre Aktion einen
Teil der zuvor gewonnenen Zeit wieder weg.

**Grundfunktion:** Deine maximale Handgröße ist um 1 erhöht.

**Redline:** Während deines Runs, nach der Annäherung an ein gerezztes
ICE und vor Beginn der Begegnung: Installiere ein Programm aus deiner
Hand. Bezahle seine normalen Installationskosten und erfülle die normalen
MU- und Hostbedingungen. Die Installation kostet keine zusätzliche Aktion.
Hot-Plug Bay geht in Wartung.

**Reparatur:** Eine Aktion und 1 Credit.

**Entscheidung:** Ein vorbereitetes Ersatzprogramm darf in der Hand
bleiben, bis das konkrete Hindernis bekannt ist. Der Runner braucht aber
die richtige Karte und das nötige Geld bereits dort. Nach dem Einsatz
fehlt ihm die zusätzliche Handkapazität.

**Abgrenzung:** Self-Modifying Code sucht aus dem Stack und verbraucht
sich; Shell Traders bindet eine Installation früh und verzögert sie.
Hot-Plug Bay arbeitet nur mit der aktuellen Hand und dem bekannten
bevorstehenden Encounter. Es gibt weder Suche noch Installationsrabatt.

**Kritische Gegenproben:** Keine Rettungsinstallation erst während der
Auflösung einer Subroutine. Die Hardware liefert kein zusätzliches MU,
das durch ihr Abschalten verschwinden könnte. Handlimitprüfung findet
weiterhin nur zu ihren normalen Zeitpunkten statt.

## RL-R4 Crash Cart

**Deutscher Titelvorschlag:** Notfallwagen.

**Herleitung und Effektbezug:** Ein crash cart ist ein Wagen mit
medizinischer Notfallausrüstung. Das erklärt die Schadensbegrenzung.
Crash lässt sich zusätzlich als Computerabsturz lesen; diese zweite
Lesart ist das gewählte Cyberpunk-Wortspiel. Das gedachte Gerät steht
beim physischen Runner, nicht als Wagen im virtuellen Fort.
[Begriff crash cart: Merriam-Webster](https://www.merriam-webster.com/dictionary/crash%20cart).

**Alternativen und Urteil:** Trauma Kit wäre handlicher, verliert aber das
Computer-Wortspiel. Shock Buffer klingt nach elektrischer Abschirmung und
trägt Fleischschaden weniger gut. Crash Cart bleibt meine Empfehlung.
Notfallwagen ist weiter gefasst als Reanimationswagen und suggeriert
weniger stark, eine bereits eingetretene Flatline rückgängig zu machen.
Diese Karte kann keine Flatline rückgängig machen.

**Preisbegründung:** Installation 2 bezahlt Schutz ohne Programm-MU.
Shield und Green Knight Surge Buffers sind billige Vergleichskarten.
Hier kosten normale Prävention, starker Einsatz und Wiederherstellung
zusätzlich Geld. Gehirnschaden und der starke Schutz im Korp-Hauptzug
bleiben ausgeschlossen.

**Grundfunktion:** Bezahle 2 Credits: Verhindere 1 Netzschaden aus dem
aktuellen Schadenspaket. Die Fähigkeit kann innerhalb der normalen
Präventionsregeln erneut bezahlt werden, solange die Karte betriebsbereit ist.

**Redline:** Während deines eigenen Runs: Bezahle 1 Credit und verhindere
bis zu 3 Netz- oder Fleischschaden aus genau einem aktuellen Schadenspaket.
Crash Cart geht in Wartung. Gehirnschaden ist nicht eingeschlossen.

**Reparatur:** Eine Aktion und 2 Credits.

**Entscheidung:** Du kannst einen gefährlichen Zugriff oder eine
Schadenssubroutine überstehen, verlierst anschließend aber auch den
teuren kleinen Grundschutz für spätere Schadenspakete.

**Abgrenzung:** Green Knight Surge Buffers und Shield verhindern begrenzten
Netzschaden ohne laufende Creditkosten; Skullcap verhindert durch Selbsttrash
beliebig viel Netz- oder Gehirnschaden. Crash Cart ist weder kostenloser
Dauerschutz noch ein unbegrenzter Notausgang.

**Kritische Gegenproben:** Nur bereits anstehender, verhinderbarer Schaden;
keine Auszahlung ungenutzter Prävention. Der starke Modus ist nicht gegen
Schaden im Korp-Hauptzug verfügbar. Mehr als drei Schaden oder mehrere
aufeinanderfolgende Pakete können weiterhin tödlich sein. Der Marktpreis
der Installation muss gegen vorhandene billige Schutzkarten geprüft werden.

## RL-R5 Front Money

**Deutscher Titelvorschlag:** Vorschuss.

**Herleitung und Effektbezug:** Front money bezeichnet eine Vorauszahlung
für eine zugesagte Leistung oder Ware. Hier kommt das Geld vor dem
Angriff, und der Runner beginnt im selben Vorgang den Run. Der Name
trifft den Zeitpunkt der Finanzierung unmittelbar. Die Reparatur steht
bei dieser Ressource für erneute Bereitstellung der Finanzierung; sie
ist keine zusätzliche Pflichtschuld nach einem gescheiterten Run.
[Begriff front money: Merriam-Webster](https://www.merriam-webster.com/dictionary/front%20money).

**Alternativen und Urteil:** Night Market ist ein stimmungsvolles
Cyberpunk-Bild, die Karte handelt jedoch weder mit Karten noch vermittelt
sie einen Markt. Run Sponsor wäre ebenfalls passend, betont stärker die
Geldgeberfigur. Ich bevorzuge Front Money für die kurze, direkte Verbindung
von Vorfinanzierung und Auftrag. Vorschuss ist verständlicher und
griffiger als Vorfinanzierung.

**Preisbegründung:** Installation 4 liegt unter Newsgroup Filters 5 Credits
und spart dessen 2 MU. Dafür ist eine Ressource bei Tags regulär angreifbar.
Der vollständige Zyklus ist ohne andere Preisänderungen langfristig
weniger effizient als ihre normale Economy-Aktion plus separater Run.

**Grundfunktion:** Eine Aktion: Erhalte 2 Credits.

**Redline:** Eine Aktion: Erhalte 4 Credits und beginne einen legalen
Run. Die normalen Runstartkosten und Zielbeschränkungen gelten; das neue
Geld darf nach seinem Erhalt für diesen Run verwendet werden. Front Money
geht in Wartung. Der Geldgewinn hängt nicht vom Erfolg ab.

**Reparatur:** Eine Aktion und 3 Credits.

**Entscheidung:** Du erhältst jetzt genug Liquidität und sparst die
separate Run-Aktion, gibst aber deine gewöhnliche Geldquelle auf und
bezahlst später eine relativ teure Wiederherstellung.

**Abgrenzung:** Newsgroup Filter ist die installierte Zwei-Credit-pro-
Aktion-Referenz. Livewire's Contacts liefert einmalig drei Credits,
Cashout aus der ersten Gruppe verlangt für seine Auszahlung Zugriffverzicht.
Front Money bezahlt vor dem Angriff und komprimiert Geldbeschaffung und
Run, ohne Zugriffe zu ersetzen.

**Kritische Gegenproben:** Ohne weitere Preisänderungen benötigt ein
vollständiger Zyklus aus Redline und Reparatur zwei Aktionen und liefert
netto nur 1 Credit plus den
Run. Zwei normale Aktionen für Economy und Run würden bei aktiver Quelle
2 Credits plus Run liefern. Die Spitze kostet also später Effizienz.
Der Startpreis beträgt 4 Credits; Einzigartigkeit ist vorgesehen.
Abbruch nach dem frühesten legalen Ausstieg bleibt erlaubt und darf keine
unbegrenzte Geldschleife erzeugen. Ohne legalen Run gibt es keine Aktivierung.

## RL-R6 Pit Crew

**Deutscher Titelvorschlag:** Boxenteam.

**Herleitung und Effektbezug:** Eine pit crew setzt einen Rennwagen während
des Rennens instand und versorgt ihn. Das Bild ist die koordinierte kurze
Unterbrechung, nach der ein Werkzeug wieder eingesetzt werden kann.
Regelmäßige günstigere Wartung und die gebündelte schnelle Wiederherstellung
passen beide dazu. Der eigene Wartungszustand steht bei dieser Ressource
für den anschließenden Erholungs- und Organisationsbedarf des Teams.
[Begriff pit crew: Merriam-Webster](https://www.merriam-webster.com/dictionary/pit%20crew).

**Alternativen und Urteil:** Repair Crew wäre verständlich, aber eine reine
Tätigkeitsbeschreibung. Field Techs vermittelt mobile Fachkräfte, betont
das gemeinsame schnelle Arbeiten weniger. Pit Crew bleibt meine
Empfehlung. Boxenteam ist ein natürlicher deutscher Titel; Boxencrew wäre
eine mögliche, stärker am englischen Klang orientierte Alternative.

**Preisbegründung:** Zwei tatsächlich eingesparte Credits gleichen den
Installationspreis 2 aus; Installationsaktion und Deckplatz bleiben zu
bezahlen. Die Redline-Funktion spart vorübergehend eine Aktion bei zwei
Zielen, verlangt aber deren volle Creditpreise und die spätere eigene
Wiederherstellung. Einzigartigkeit begrenzt Rabattstapelung.

**Grundfunktion:** Die Creditkosten für die normale Reparatur einer
anderen eigenen Karte sind um 1 reduziert, mindestens auf 1 Credit.
Aktionskosten werden nicht reduziert.

**Redline:** Eine Aktion: Repariere ein oder zwei andere eigene Karten
in Wartung. Bezahle für jede ihre aufgedruckten Reparaturcredits; die
zusätzliche Aktion pro Ziel entfällt. Die Grundermäßigung von Pit Crew
wird für diesen Sondereinsatz nicht zusätzlich angewendet. Pit Crew geht
selbst in Wartung.

**Reparatur:** Eine Aktion und 2 Credits.

**Entscheidung:** Die Mannschaft kann regelmäßige Reparaturen etwas
billiger machen oder mehrere wichtige Werkzeuge sofort gemeinsam
bereitstellen. Die eiliger ausgeführte Reparatur kostet mehr Geld; nach
ihr fehlen die normalen Vergünstigungen der Mannschaft.

**Abgrenzung:** Dies ist der eine bewusst auf das neue Set angewiesene
Unterstützer. Die übrigen elf Karten können ihre Grund- oder starken
Funktionen auch mit bestehenden Deckkarten verwenden. Pit Crew gibt
weder freie allgemeine Aktionen noch zusätzliche Credits aus.

**Kritische Gegenproben:** Einzigartig; keine Selbstreparatur durch die
eigene Fähigkeit und kein Zielwechsel auf gegnerische Karten. Mindestens
ein Ziel ist nötig. Alle Credits sind vor Ausführung für die gesamte
gewählte Reparatur zu bezahlen. Der Sondereinsatz funktioniert nur im
eigenen Hauptzug. Zwei Reparaturen werden zeitlich gebündelt; beliebig
viele kostenlose Wiederholungen oder Reparaturen während eines Runs
entstehen daraus nicht.

## Gemeinsame Gegenproben vor einer Umsetzung

Die Funktionsfreigabe entscheidet zunächst, welche Karten weiter verfolgt
werden. Vor einer spielbaren Fassung sind insbesondere diese Aussagen zu
prüfen:

- **Tatsächlicher Ausfall:** Kein passiver Bonus, keine Subroutine und kein
  normaler Zahlungsweg der Quelle wirkt in Wartung weiter. Der Marker
  muss in PlayerView und Darstellung eindeutig erkennbar sein.
- **Fortgesetzter Effekt:** Ein bereits bezahlter Trace, die aktuelle
  Prävention oder ein Zugriffszuschlag geht durch das Abschalten seiner
  Quelle nicht verloren. Er bekommt aber keine längere Dauer.
- **Kopien und andere Karten:** Mehrere Exemplare, fremde Preisänderungen,
  zusätzliche Aktionen, kostenlose Installationen und erneutes Rezzen
  dürfen den beabsichtigten Preis nicht unbemerkt entfernen.
- **Reparaturen:** Pit Crew erhält keine Selbst- oder wechselseitige
  Gratisreparaturschleife. Nach dem Bezahlen müssen alle Zustandswechsel
  atomar und an dieselben aktuellen Ziele gebunden sein.
- **Keine geliehene Legalität:** Nightjar bricht nur erlaubte Routinen;
  Argus benötigt die ungebrochene Subroutine; Switchyard bewahrt die
  normalen Annäherungs- und Ausstiegsfenster; Hot-Plug Bay hält Installations-
  und MU-Regeln ein. Front Money setzt einen wirklich legalen Run voraus.
- **Verdeckte Information:** Records Vault-Auswahl und private Kartendaten
  verbleiben auf der Korpseite. Arc Lamp veröffentlicht ausschließlich
  durch seine ausdrücklich erlaubten Expose-Effekte neue Information.
- **Gegenspiel ohne neue Karten:** Zweite Runs gegen abgeschaltete Quellen,
  Angriff auf den verlassenen Fort, normales Brechen, Bezahlen, Traces
  beantworten und das Trashing der aktiven Unterstützung bleiben echte
  vorhandene Antworten.

Bei einer späteren Implementierung bleiben die Rules Engine und ihre
LegalActions die einzige Regelautorität. Der neue Wartungszustand und
seine zeitlich gebundenen Effekte benötigen deterministisches Replay,
StateHash und korrekte Kosten-/Zielquotes. UI oder KI dürfen den Zustand
nicht selbst durch angenommene Ersatzwerte reparieren. Der produktive
KI-Architektur-Preflight gilt erst vor einer entsprechenden Verhaltensänderung;
dieser reine Funktionsentwurf ändert kein KI-Verhalten.

## Prüfstand dieses Dokuments

Die zwölf Titel wurden gegen die lokale CardSpec-Registry und die Titel
der ersten Kandidatengruppe geprüft. Es wurden keine Namenskollisionen
gefunden. Dies ist keine weltweite Titel- oder Markenprüfung.

Die angeführten Vergleichsfunktionen und Referenzpreise wurden aus den
aktuellen lokalen CardSpecs gelesen. Die Herleitungen verwenden die jeweils
verlinkten Wörterbuch-, Fach- und Primärquellen. Die Bevorzugung eines Namens
und die freien deutschen Lokalisierungen sind redaktionelle Urteile.
Die Betrachtung von Front Moneys Aktions- und
Creditbilanz ist eine theoretische Rechnung. Für keine dieser zwölf
Karten wurden Spielstärke, Nutzbarkeit oder Engine-Unterstützung durch
Partien nachgewiesen.

Führender Bewertungsrahmen bleibt
[Kriterien und Vorgehen für eigene Erweiterungssets](custom-expansion-design-framework.md).
