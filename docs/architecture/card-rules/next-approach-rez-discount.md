# Instanzgebundener Rezrabatt bei der nächsten Annäherung

`reduce_next_inner_ice_rez_cost` ist eine gedruckte Subroutine mit einem
unabhängigen ganzzahligen Betrag `amount >= 0`. Der gemeinsame Validator
`nextApproachRezReduction` führt diese Grenze in beiden CardSpec-Projektionen
und im ausführenden Owner. Es entsteht kein Creditgewinn und keine Rezpflicht.

Bei Auflösung bindet `mechanics/next-approach-rez-discount.ts` den unmittelbar
inneren Nachbarn, das Fort, den Run, Quelle und Zustandsversion. Ob das Ziel
gerade gerezzt ist, entscheidet die Bindung nicht. Ein innerstes ICE oder eine
ausdrücklich temporäre Begegnung ohne installierte Position erzeugt keinen
Rabatt. Fehlende Begegnungsgeometrie ist kein behaupteter leerer Nachbar.

Der nächste Rez genau dieser Instanz ist nur während ihrer nächsten
Annäherung im selben Run und am gebundenen Fort begünstigt. Umordnung bindet
kein neues Ziel; die Quelle muss weder aktiv noch weiter installiert sein.
Die ursprüngliche Installation des Ziels muss bestehen bleiben. Ein echter
Zonenwechsel entfernt die Bindung; bloße Umordnung im Fort tut das nicht.

## Gemeinsame Owner und Aufrufpfade

- `encounter-printed-nontrace-effects.ts` verwendet den Bindungsowner; die
  zweite Runende-Subroutine behält ihren bestehenden Ergebnisowner.
- `quoteCorpRezCost` verrechnet den Rabatt mit anderen Modifikatoren und
  variablen Zusatzkosten, mindestens null. Native Varianten und erneute
  Kostenprüfung lesen dieselbe Quote. Die Variantenaufzählung berücksichtigt
  auch den noch nicht durch die Grundkosten ausgeschöpften Rabatt.
- `rezCard`, `recordCorpRezState` und die bestehende
  `ice-rez-payment-choice` halten den Rabatt bis zur vollständig bezahlten
  Fortsetzung offen. Erst der tatsächliche Rez verbraucht ihn. Auch
  effektgetriebenes kostenloses Rezzen verbraucht ihn, ohne Credits auszuzahlen.
- Begegnungseintritt, Passieren ohne Rez und Runende räumen die Bindung auf.
  Ein ausgelassenes Annäherungsfenster wird nicht aufgespart.
- Die kompakte variable Vorschau mit linearer Grundpreis-plus-X-Form kann
  einen am Grundpreis gesättigten Rabatt nicht ausdrücken. Sie meldet
  ausdrücklich `complete: false`; tatsächliche Varianten bleiben exakt
  quotiert. Ein alter Grundpreis ist kein Beweis des späteren variablen Preises.
- `corp.defend_servers` bleibt Owner für Installation, aktuelle Rezentscheidung
  und deren Zahlung. Hints beschreiben den bedingten endlichen Rabatt;
  er ist weder allgemeines Einkommen noch ein vorzeitig verfügbares Guthaben.
  Die eigene normale HQ-Positionsberechtigung verwendet unverändert
  [den vorhandenen Platzierungsvertrag](printed-die-rewards-and-ice-placement.md).

Öffentliche Ergebnisse nennen Quelle, Fort, öffentliche Position, Betrag,
tatsächlich genutzten Rabatt und Ablauf. Der gebundene verdeckte Zielname und
seine interne Instanz-ID werden nicht veröffentlicht. Der nach erfolgreichem
Rez öffentliche Name darf im Verbrauchsergebnis erscheinen.
Die gemeinsame Chronik führt diese Ergebnisse in DE/EN/FR.

Der [Integrationsprüfplan](../../../tests/maintenance-window/README.md)
bindet die nativen Engine-, KI- und Darstellungsszenarien. Sie sind keine
Balancepartien und behaupten keine optimale langfristige Rabattstrategie.
