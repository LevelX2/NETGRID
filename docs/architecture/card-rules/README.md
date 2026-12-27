# Kartenregel-Architektur

`docs/architecture/card-rules/` bündelt releaseübergreifende Regel-, Resolver-, Timing- und Coverage-Artefakte.

## Gemeinsame Grundlage für Kartenarbeit

Der [Quellenkatalog](card-authoring-sources.json) benennt dieselben aktuellen
Design-, Regel-, Set-, Bild- und Rahmenquellen für normale Kartenaufträge und
das Studio. [Quellenbindung und Verwendung](card-authoring-context.md)
beschreiben Inhalt, Phasen und die Trennung von Quell- und Werkzeugcheckout.

## Gemeinsame Kartenmechaniken

- [Schlechte Publicity durch den Runner](runner-bad-publicity.md) regelt
  Sonderrez, Prävention, Gutschrift und gleichzeitige Flatline.

Neue wiederverwendbare Kartenmechaniken erhalten hier einen aktuellen
Fachvertrag, auf den ihre Karten und Setquellen verweisen. Er entsteht
zusammen mit ihrer ersten Ausarbeitung und hält die gemeinsame Regel fest:

- Begriffe und Keywordschreibweise in Deutsch und Englisch;
- Quellen, Nutzungsfenster, Ziele, Choices und vollständige Kosten;
- Wirkung, Abschaltung oder andere Zustandsänderung und deren Dauer;
- Wiederherstellung, wiederholte Nutzung, mehrere Kopien und Zonenwechsel;
- Geltungsbereich anderer Karten, Darstellung und zugehörige Engineowner.

Einzelkarten drucken ihre eigenen Werte und Wirkungen sowie nötige kurze
Erinnerungen. Die gemeinsame Regel muss nicht vollständig auf jeder Karte
wiederholt werden. Derselbe Begriff hat auf beiden Seiten dieselbe Bedeutung;
abweichende Kartenparameter werden ausdrücklich genannt. Neue Erkenntnisse
oder geänderte Designentscheidungen ergänzen beziehungsweise ersetzen den
aktuellen Vertrag und werden mit den betroffenen CardSpecs und fokussierten
Nachweisen abgeglichen. Die Engine bleibt die ausführbare Regelautorität.

Aktuelle gemeinsame Mechaniken:

- [Ziehrichtung, lokale Rezkosten und Ressourcen-Einkommen](card-zone-pricing-and-draw.md): gemeinsame Transaktionen und zustandsgebundene Preise und Erträge.

- [Einkommen nach aktuellem Creditstand](current-credit-income.md): geordnete
  Kosten, unabhängige Schwellen und Erträge sowie aktuelle Engine-Ressourcenquoten.
- [RIP-Marker: Bruchpreis und Nutzung](rip-marker-pricing-and-targets.md):
  gemeinsamer Bruchpreis aus öffentlichen Markern und gebundene Zahlung.
- [Fester Rezaufschlag während eines Runs](run-rez-surcharges.md): alle ICE,
  unabhängiger Preis, normale Rabatte und gebundene Runlebensdauer.
- [Runner-Rabatte auf Trashkosten](runner-trash-cost-reductions.md): kombinierte
  Preise, aktiver Quellenlebenszyklus und bezahlter verhinderbarer Korp-Quellentrash.

- [Wertungssperre im Installationszug und unverhinderbarer Subroutinenschaden](score-timing-and-printed-damage.md):
  private Installationsbelege, zeitgebundene Score-Prognosen und vollständige
  Weitergabe der Schadensverhinderbarkeit durch Engine, KI und Chronik.

- [Stack-Suche mit optionaler Installation des Ergebnisses](search-found-grip-install.md):
  unabhängige Suchfilter und Offenlegung, genaue Zielinstanz und gewöhnliche bezahlte Installation.

- [Zugriffsschutz im Datenfort](../engine/access-runtime-architecture.md#zugriffsschutz-im-datenfort)
  begrenzt Zugriffe auf den Fortinhalt und schützt die übrigen installierten
  Upgrades bis zum Runende.

- [Begrenzte Stack-Sichtung](top-stack-inspection.md): unabhängige Typfilter,
  Aufnahmegrenzen und Preise, private Restreihenfolge oder Mischen sowie
  gemeinsame Installations-, Spiel- und Aktivierungseinstiege.

- [Gedeckte Creditfelder nach erfolgreichem Run](central-run-credit-banks.md): getrennte Zentralfortfelder, öffentliche Einnahmen und zuggebundener Verfall.

- [Einkommen nach erfolglosen Runs](unsuccessful-run-income.md): örtlicher Erstnachweis,
  unabhängige Quellen und fortsetzbare Gewinne über den gemeinsamen Credit-Owner.
- [Vorbereitete ICE-Begegnungen](prepared-ice-encounters.md): quellengebundene
  Messung, nächster tatsächlicher Run, einmalige signierte Begegnungswirkung
  und unveränderte gemeinsame Aufdeckung.

- [Gerezzte Upgrades austauschen](upgrade-exchange.md): private F&E-Ersatzsuche,
  vollständige Vorgängerfolgen, normale Installation und gebundene Fortlebensdauer.

- [Belohnung nach Wiederinstallation](runner-installation-rewards.md): gemeinsames
  Erstereignis für Programme und Hardware aus Heap oder eigener offener Ersatzteilablage,
  unabhängige Quellen und normale fortsetzbare Ziehung.

- [W6-Erträge und freie ICE-Installationspositionen](printed-die-rewards-and-ice-placement.md):
  unabhängige Positionszulassung, zufälliger Credit- oder optionaler Ziehertrag,
  vollständige Fortprojektion und gebundene Hand-Entscheidung.

- [ICE-Passagen und bedingtes Runende](ice-passage-history.md): eingefrorene letzte
  Passage, optionale Ziehung und getrennte Vorbereitung beziehungsweise aktuelle Sperre.

- [Instanzgebundener Rezrabatt](next-approach-rez-discount.md): nächster innerer
  Nachbar, genau eine Annäherung, gemeinsame variable Rezkosten und Ablauf.

- [Offene ICE-Ersatzteile](ice-reserves.md): Bereitstellung aus Archives,
  innere Installation vor Runerfolg und getrennte Rezkosten; native Defense-Vorbereitung.

- [Offene Programmreserven](open-program-reserves.md): erfolgreiche zentrale Runs,
  konkrete Heap-Programme, getrennte Quellen und rabattierte spätere Installation.

- [Offene Ersatzteile mit verzögerter Handelswahl](reserve-trade.md): Handkarte
  vorbereiten, am nächsten Zugbeginn verkaufen oder vergünstigt installieren,
  unabhängige Quellen und fortsetzbare Installation.

- [Icebreaker-Stärkevergleich und eigene Stealth-Vorräte](icebreaker-strength-payment.md):
  exakter Vergleich, signierte Anpassungen und Ersatz tatsächlich bezahlter Credits.

- [Permanente −1-Stärkemarker auf Icebreakern](icebreaker-strength-counters.md):
  gezielte Subroutinen, gebundene Korp-Auswahl und bestehender Counter-Lebenszyklus.

- [Übertragene Stärkemarker](strength-transfer-counters.md): getrennte Puzzle-, Acid- und Leech-Marker,
  tatsächliche Breaker-Nutzung, Runner-Alternativen und unverhinderbarer Selbsttrash.

- [Kartenreserven und erzwungener Creditverlust](hosted-credit-reserves.md):
  poolabhängige Bankaufladung, begrenzte Startzugentnahme und ursachengebundener Verlustausgleich.
- [Exklusive Operationseffekte beim Ausspielen](../engine/ability-contract-structure.md#exklusive-operationseffekte-beim-ausspielen):
  Wahl eines kanonisch gebundenen Effekts vor Zahlung und Ausführung.
- [Netzschaden als zusätzlicher Spielpreis](../engine/damage-runtime-architecture.md#netzschaden-als-zusätzlicher-spielpreis):
  unverhinderbarer Schaden nach dem Ausspielen der Quelle und vor ihren Effekten,
  unabhängig von zusätzlichen Aktionen und ohne Mindesthandgröße.
- [Nachziehen nach dem ersten erlittenen Schaden](first-damage-draw.md):
  erster tatsächlicher Schaden je Seitenzug, unabhängige Kopien und fortsetzbare Ziehung.
- [Freiwillige Tagentfernung](optional-tag-removal.md): Mengenauswahl am Anfang
  einer Prep-Folge oder nach vollständig abgeschlossenen vorausgehenden Effekten.
- [Entwicklungsmarker platzieren](advancement-counter-placement.md): vollständige
  Verteilungen einschließlich genau zweier Ziele, getrennt von der Grundaktion Entwickeln.
- [Grundentwicklung und durchgehende Installation](../engine/turn-runtime-architecture.md#grundentwicklung-und-durchgehende-installation):
  zugweite Rabatte auf tatsächliche Grundaktionen und eingeschränkte Markerplatzierung.

- [Handkarten als geordnete Wirkung abwerfen](hand-discard-effects.md): gesamte aktuelle Hand,
  vollständige Ziehfortsetzung, Pflichtmenge und bezahlte Folgeeffekte.

- [Ziehen, danach freiwillig installieren](draw-optional-grip-install.md):
  vollständiger Ziehvorgang vor einer normalen Installation aus der aktuellen Hand.

- [Überlastung und Wartung](maintenance-state.md): Leistungsspitze mit
  Abschaltung als Preis, Überlastungsmarker und bezahlte Wiederherstellung bei
  Runner und Korp; Kurzfassung nach Argus und Lichtbogenlampe.
- [Verschleiß und Reparatur](ice-strain.md): stapelbarer Stärkeverlust auf ICE
  und ausdrückliche Markerentfernung, erstmals bei Lastregler; die betroffene
  Karte bleibt funktionsfähig.

## Enthaltene Artefakte

- `card-effect-generic-resolver-analysis-2026-05-17.md`
- `card-rule-text-formatting-spec.md`
- `effect-event-chronicle-visibility-audit-2026-05-17.md`
- `engine-hard-timeout-contract-2026-05-17.md`
- `mechanics-coverage-matrix.md`
- `trace-open-bidding-alignment-plan-2026-05-16.md`

Installierte Node-Zugriffseffekte und deren Rez-Anforderung stehen im
[Access-Vertrag](../engine/access-runtime-architecture.md#aktivierungszustand-von-zugriffseffekten).
Abgeschlossene Kartenfix- und Implementierungsprozesse werden nach Rückführung
in CardSpec, Regressionen und aktuelle Fachverträge entfernt.

## Regel

Diese Dokumente beschreiben Regeln, Gates und Architekturgrenzen. Kartenpromotionen und Releasefreigaben bleiben an konkrete Releaseartefakte, Datenänderungen und Tests gebunden.

## Entwurfsgrundlagen

- [Kriterien und Vorgehen für eigene Erweiterungssets](custom-expansion-design-framework.md):
  Vorschlag für Setzuschnitt, Kartendesign, Mechanikpilot und Balancing;
  keine bestehende Karten- oder Mechanikfreigabe.
- [Maintenance Window Pilotkarten](wartungsfenster-pilot-card-designs.md):
  zwölf englisch benannte Entwürfe mit deutschen Regeltexten, Werten und
  Vergleichskarten als Grundlage der Layout- und Druckstudie. Der
  [Laufzeitvertrag](maintenance-window-pilot-contract.md) führt den spielbaren
  Kartenstand.
- [Maintenance Window: Redline und Override](maintenance-window-redline-failsafe-card-concepts.md):
  zwölf zusätzliche Funktionsentwürfe mit Grundfunktion, Leistungsspitze,
  Ausfall und Reparatur; unterschiedliche Ausgestaltung für Runner und Korp,
  zur Beurteilung vor Bildern, Kartenlayouts und Umsetzung.
- [Maintenance Window Kartenmuster](../../ui-designsets/maintenance-window/README.md):
  wiederverwendbare Rahmen und gesetzte Karten zur visuellen Beurteilung,
  mit Namens- und Motivbegründungen.
