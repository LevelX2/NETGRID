# Lokalisierte Ausführungstexte für Kartenfähigkeiten

Status: umgesetzt; Vollständigkeitsgate aktiv
Stand: 2026-11-29

## Geltungsbereich

Unterschiedliche ausführbare Fähigkeiten derselben Karte bleiben in Deutsch,
Englisch und Französisch unterscheidbar. Die Weboberfläche wählt ihre Texte
über die kanonische numerische `CanonicalCapabilityId`, nicht über Kartentitel,
Aktionstyp oder geparste Autorenlabels.

Die aktuelle öffentliche CardSpec-Projektion enthält 23 Karten mit insgesamt
50 `capabilityText`-Einträgen. Originalset, Classic und Proteus stellen davon
21 Karten mit 46 Einträgen. Wartungsfenster ergänzt die beiden Fähigkeiten von
Vorschuss/Front Money und Lichtbogenlampe/Arc Lamp mit vier weiteren Einträgen.

## Sprachquellen und Darstellung

`apps/web/i18n/card-capability-action-translations.ts` enthält bestätigte
Ausführungstexte je kanonischer Fähigkeits-ID. Aktionsliste und Kartenmenü
verwenden denselben Resolver.

- Die älteren CardSpecs führen deutsche Autorenlabels. Diese bleiben der
  bestehende deutsche Anzeigetext.
- Neue zweisprachige Sets führen Englisch in den primären Textfeldern und
  Deutsch unter `text.localizations.de`. Die vier Wartungsfenster-Fähigkeiten
  besitzen deshalb auch explizite deutsche Aktionsübersetzungen. Der
  Regressionstest gleicht sie mit der veröffentlichten deutschen CardSpec ab.
- Englisch und Französisch decken alle 50 Mehrfachfähigkeiten im Katalog ab.
  Geldeinnahme und Runstart beziehungsweise einzelnes Expose und Runstart-
  Expose bleiben jeweils eigenständig benannt.
- Die Oberflächensprache bestimmt diese Aktionslabels unabhängig von Karten-
  und Tooltip-Sprache.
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
Mehrfachfähigkeiten sind Gate-Fehler; die Prüfung wird bei neuen Karten
zusammen mit deren tatsächlichen Sprachfassungen erweitert.

## Nachweise

`apps/web/i18n/card-capability-action-translations.test.ts` leitet das Inventar
mit `listPublicCardViews()` direkt aus den CardSpecs ab und prüft alle
kanonischen Bindungen, die beiden nichtdeutschen Kataloge und unterschiedliche
Labels je Fähigkeit. Die erwarteten 23 Karten und 50 Einträge binden den
aktuellen Umfang; zusätzliche Mehrfachfähigkeiten benötigen eigene Texte und
eine bewusste Aktualisierung dieses Umfangs.

Eigene Präsentationsregressionen prüfen Broker, BBS-Auszahlungen, Data Fort
Remapping sowie beide Wartungsfenster-Karten. Für Vorschuss und Lichtbogenlampe
werden Aktionsliste und Kartenmenü in DE/EN/FR geprüft, einschließlich
unveränderter Aktionsdaten. Bei Änderungen an diesem Sprachvertrag folgen
fokussierte Webtests, der Web-Typecheck und `git diff --check`.
