# Ziehrichtung, lokale Rezkosten und Einkommen aus installierten Ressourcen

## Korp-Ziehungen von unten / Corp bottom draw

`draw_cards.deckEnd: "bottom"` ändert nur die Entnahmeseite der Basiskarten von
F&E. Die normale Korp-Ziehtransaktion, Niederlage bei leerem F&E und
die gemeinsame Ziehersatzlogik bleiben zuständig. Normale Zusatzziehungen
aus einem Ziehersatz kommen weiterhin von oben. Auch die nächste Pflichtziehung
verwendet unverändert ihren eigenen Vertrag. Der Handmanagement-Owner
konsumiert die gebundene Ziehmenge und Reservequote, nie die Identität einer
verdeckten Karte aus F&E. Die Spielchronik zeigt Position und Menge, nicht die
gezogene Identität.

## Rezkosten im gleichen Fort / same-fort rez discounts

Ein rezzter, aktiver Root-Modifikator kann ICE, Nodes oder Upgrades durch
separat deklarierte Zieltypen rabattieren. Ein Rabatt mit gleicher
Fortbindung gilt für tatsächlich in oder an diesem Fort installierte Ziele
oder für das explizit gequotete Installationsfort. Der Quellentext erteilt
keine zusätzliche Rezerlaubnis. Bei automatischem Regionsrez wird der aktuelle
Preis vor dem Entfernen der älteren Region bezahlt; die neue Region
rabattiert ihren eigenen Eintritt nicht. Die untere Preisgrenze bleibt null.
Normaler Rez, Installationsangebot und Verteidigungsentscheidung verwenden
die Enginepreise; die Chronik zeigt den angewendeten Rabatt und seine
öffentlichen Quellen.

## Einkommen je installierter Ressource / income per installed resource

Der Credit-Effekt behält Creditmenge pro Karte und Ressourcensubtyp als
unabhängige Parameter. Er zählt aktuelle installierte Ressourcen des
Runner-Controllers, nicht Karten auf der Hand, im Heap oder auf dem Stack.
Null Treffer sind möglich. Kosten und vorangehende Effekte werden vor der
Berechnung aufgelöst. Die KI erhält den aktuell gebundenen Creditgewinn
aus der Engine, nicht einen fixen Hinweiswert.

## Verpflichtender Run nach Installation / mandatory installation run

Eine bezahlte, abgeschlossene Installation mit dem öffentlichen
`on_install.make_run`-Profil `chosen_server` bindet die Quellinstanz. Der nächste
freie Runner-Entscheidungspunkt gehört dieser Folge. Ein bereits laufender Run
oder eine umschließende Engine-Auflösung wird nicht durch einen verschachtelten
Run überschrieben. Nach der Installation stehen nur tatsächlich erlaubte und
anschließend bezahlbare Forts zur Wahl; für den Start wird kein weiterer Klick
verbraucht. Alle normalen Run-Startkosten, Verluste und Reaktionen gelten.
Ist kein Versuch möglich, wird die Pflicht ohne Run oder Zahlung explizit
abgeschlossen. Weder der Decoder noch seine Regeln ändern sich durch die
Pflicht. Die Engine bietet und revalidiert jedes Fort einzeln;
`runner.convert_run_window` ordnet die aktuellen Angebote anhand sichtbarer
Run-Fakten. Die öffentliche Chronik nennt Quelle, gewähltes Fort oder
Unmöglichkeit und verrät keine verdeckten Karten.

## RIP-Marker nach Begegnungsnutzung

RIP-Marker sind öffentliche Marker auf installierten Icebreakern, keine
Virus- oder Verschleißmarker. Die Engine wertet die Bedingung erst bei der
Subroutine aus; auch eine wirkungslose Subroutine bleibt regulär brechbar.
Ein Fort-Run-Effekt mit `mark_used_icebreakers_after_encounter` markiert jeden
tatsächlich benutzten, noch installierten Icebreaker genau einmal. Auch die
bezahlte Stärkeerhöhung zählt als Nutzung. Die nachgelagerte Markierung
ändert nicht rückwirkend die bereits ausgewertete Subroutine. Die Entfernung
zahlt einen Klick und einen Credit und betrifft genau einen Marker. KI und
Chronik beziehen sich auf aktuelle, öffentliche Quotes und Mutationen.
