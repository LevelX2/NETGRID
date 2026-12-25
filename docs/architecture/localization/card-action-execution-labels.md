# Lokalisierte Ausführungstexte für Kartenfähigkeiten

Status: umgesetzt; Vollständigkeitsgate aktiv
Stand: 2026-12-25

## Geltungsbereich

Unterschiedliche ausführbare Fähigkeiten derselben Karte bleiben in Deutsch,
Englisch und Französisch unterscheidbar. Die Weboberfläche wählt ihre Texte
über die kanonische numerische `CanonicalCapabilityId`, nicht über Kartentitel,
Aktionstyp oder geparste Autorenlabels.

Die öffentliche CardSpec-Projektion enthält 24 Karten mit mehreren benannten
Fähigkeiten und insgesamt 52 `capabilityText`-Einträgen. Originalset, Classic und Proteus stellen davon
21 Karten mit 46 Einträgen. Wartungsfenster ergänzt die beiden Fähigkeiten von
Vorschuss/Front Money und Lichtbogenlampe/Arc Lamp sowie die beiden
Lastregler-/Load-Regulator-Aktionen mit insgesamt sechs weiteren Einträgen.
Das Sprachgate erfasst außerdem sämtliche einzeln benannten Fähigkeiten von
Wartungsfenster. Damit sind im neuen Set 23 Karten mit 26 benannten Fähigkeiten
abgedeckt. Die Zahl der Fähigkeiten einer Karte entscheidet nicht über ihre
Sprachabdeckung.

## Sprachquellen und Darstellung

`apps/web/i18n/card-capability-action-translations.ts` enthält bestätigte
Ausführungstexte je kanonischer Fähigkeits-ID. Aktionsliste und Kartenmenü
verwenden denselben Resolver.

- Die älteren CardSpecs führen deutsche Autorenlabels. Diese bleiben der
  bestehende deutsche Anzeigetext.
- Neue zweisprachige Sets führen Englisch in den primären Textfeldern und
  Deutsch unter `text.localizations.de`. Alle 26 benannten Wartungsfenster-Fähigkeiten
  besitzen deshalb auch explizite deutsche Aktionsübersetzungen. Der
  Regressionstest gleicht sie mit der veröffentlichten deutschen CardSpec ab.
- Englisch und Französisch decken jede Fähigkeit ab, die im deutschen
  Katalog steht, auch bei Karten mit nur einer Fähigkeit. Die Texte stammen
  aus dem CardSpec; ein fehlender Eintrag ist ein Gate-Fehler und darf nicht
  als allgemeines „Use card ability“ erscheinen.
  Geldeinnahme und Runstart beziehungsweise einzelnes Expose und Runstart-
  Expose sowie Lastreglers Stärkeschub und örtlicher Verschleißabbau bleiben
  jeweils eigenständig benannt.
- Die Oberflächensprache bestimmt diese Aktionslabels unabhängig von Karten-
  und Tooltip-Sprache.
- Die Kürzung des eigenen Kartennamens im Menü verändert keine fremdsprachigen
  Fachbegriffe. Insbesondere bleibt englisches und französisches `Archives`
  erhalten; die deutsche Begriffsnormierung gilt nur bei deutscher Oberfläche.
- Konkrete Installationsangebote behalten ihre gemeinsame Host-, Zahlungs-
  und Variantenpräsentation. Eine statische Fähigkeitsbeschreibung darf sie
  nicht ersetzen. Programmtausch-Menüs ergänzen beide gebundenen Programme
  sowie Host- und Austauschvarianten aus der eigenen PlayerView und der
  LegalAction. Run-Events ergänzen ihren gebundenen Zielserver ebenfalls in
  der Oberflächensprache.
- Standardaktionen im Menü auf einer Karte wiederholen ihren eigenen
  Kartennamen in keiner Sprache. Insbesondere verwenden `rez_card` und
  `rez_ice` den gemeinsamen Rez-Formatter; neue Karten benötigen dafür keine
  eigenen Texte. Rezvarianten, fremde Ziele und Rabattquellen bleiben
  unterscheidbar. Außerhalb des Kartenmenüs folgt der Zielname der Kartensprache
  und das Aktionsverb der Oberflächensprache. Der verbindliche Menüvertrag steht im
  [UI Structure Guide](../ui/ui-structure-guide.md#kartenaktionsmenüs).
- Dynamische Ziel-, Kosten- oder Mengenparameter stammen ausschließlich aus
  strukturierten, side-sicheren LegalAction-Daten. BBS Whispering Campaigns
  Auszahlungslabel verwendet beispielsweise `hostedCreditTakeAmount` und
  weist eine fehlende oder ungültige Bindung ausdrücklich zurück.

## Verbindliche Grenzen

`abilityRef.sourceAbilityId` und ein vorhandenes
`payload.cardImplementationAbilityId` müssen dieselbe kanonische Fähigkeit
bezeichnen. Lokalisierung verändert weder die LegalAction noch ihre
`actionId`, Legalität, Ausführung oder den Replayzustand. Engine und CardSpec
bleiben die jeweiligen mechanischen Autoritäten.

Verdeckte Kartendaten werden weder als Übersetzungsschlüssel noch als
Interpolationswerte verwendet. Fehlende Übersetzungen für die geprüften
Fähigkeiten sind Gate-Fehler; die Prüfung wird bei neuen Karten
zusammen mit deren tatsächlichen Sprachfassungen erweitert.

## Nachweise

`apps/web/i18n/card-capability-action-translations.test.ts` leitet das Inventar
mit `listPublicCardViews()` direkt aus den CardSpecs ab und prüft alle
kanonischen Bindungen, die beiden nichtdeutschen Kataloge und unterschiedliche
Labels je Fähigkeit. Die Bestandszahlen sind Mindestabdeckungen; der Test
prüft daneben jede aktuelle öffentliche Mehrfachfähigkeit. Neue Karten
benötigen vollständige Texte, ohne dass ihr bloßes Hinzukommen einen
historischen Inventarzähler ungültig macht.

Für Deutsch prüft derselbe Test jede veröffentlichte Fähigkeit gegen ihren
CardSpec-Text. Englisch und Französisch müssen alle Fähigkeits-IDs des
deutschen Katalogs enthalten. Damit gilt die Vollständigkeit in allen drei
Sprachen. Ein echtes Engine-Angebot von Short-Term Contract prüft Kartenmenü
und Aktionsliste.

`apps/web/i18n/maintenance-window-action-translations.test.ts` entdeckt alle
benannten Fähigkeiten des neuen Sets über ihre öffentlichen Printings und
prüft DE gegen die veröffentlichte deutsche CardSpec, EN gegen die Primärtexte
sowie die FR-Abdeckung. Aktionsliste und Kartenmenü werden mit denselben
englischen Ausgangsdaten in allen drei Oberflächensprachen geprüft. Ein echtes
Engine-Angebot von Helix R-4 sichert den gemeldeten Fehler ab; Zielserver,
Standardinstallationsvarianten und Programmtausch bleiben unterscheidbar.

Weitere Präsentationsregressionen prüfen Broker, BBS-Auszahlungen, Data Fort
Remapping sowie die Mehrfachfähigkeiten von Lastregler, Vorschuss und
Lichtbogenlampe einschließlich unveränderter Aktionsdaten. Bei Änderungen an diesem Sprachvertrag folgen
fokussierte Webtests, der Web-Typecheck und `git diff --check`.

Überlastung und Wartung verwenden auch in Aktionsmenüs, Kostenchips,
Schadens-/Subroutinen- und Rückholwahlen dieselben Begriffe wie auf den
Wartungsfenster-Karten. Boxenteams Fähigkeitslabel nennt Wartung;
`repair_card` wird als „Wartung durchführen / Perform maintenance / Effectuer
la maintenance“ angezeigt. Der öffentliche Zustand heißt „Überlastet /
Overloaded / En surcharge“. Verschleißabbau bleibt ausdrücklich Reparatur.
Die Aktionsliste bindet den gewarteten Kartennamen an die bekannte Quelle
der aktuellen PlayerView; das Kartenmenü verwendet den kurzen Standardtext.
Die nativen Menüregressionen in `features/cards/maintenance-state.test.tsx`
prüfen normale Wartung und Boxenteam samt unveränderten unterschiedlichen
Creditkosten, Abschaltungskosten und Aktionsdaten.
