# Echte Quellenbrücke für den gebundenen Vier-Spiel-Vergleich

Die zwei experimentellen CardSpecs unter
`packages/cards/src/experimental/neutral-operations/` referenzieren exakt
die zuvor unabhängig geprüfte F7fb-Mechanik. Sie ergänzen ausschließlich
deutsche Originaltexte, Testset-Drucke und die exakten Studio-Revisionsbezüge.
Sie liegen außerhalb der produktiven Discovery und bleiben experimentell.

Der Adapter wählt diese echten Quellen für einen isolierten Testprozess aus.
Definitionen, PublicCardView, vollständige DE-/EN-Texte, normale PlayerViews,
Deckvalidierung, LegalActions und Engine-Captures entstehen anschließend durch
ihre unveränderten normalen Owner. Es gibt keine gemockte View und keinen
ersetzten Deckvalidator. Die lokale AI-Testzulassung verwendet den nativen
Hintcompiler und ändert keine persistente Supportdatei.

Die Locale-Verträge, ihre Validierung und die normale Textprojektion wurden
gezielt aus dem angenommenen C22-P6-Quellarchiv übernommen:
Manifest `3a87f65af6b65e64a0ea018f5bd03172b337b848487e1b3baf58835615738996`,
Archiv `9c5857218990b678428a54489a8b999091180e5e4a52f52b40dfc2e4bb0d2430`.
Keine P7-, Wartungs-, Quote- oder KI-Verhaltensänderung gehört zur Brücke.
Der lokale Herkunftsnachweis führt die Vorher-/Nachherhashes je Datei.

`bridge.native.test.ts` prüft die unveränderte Mechanik, echte DE-/EN-Sicht,
Studio-/AST-/Druckbindung, verborgene Handkarten und normale legale 45er-
Decksnapshots mit 20 Korp-Agendapunkten. Er startet keine Vergleichspartie.
Die ursprünglichen F7fb-Prototyptests bleiben getrennt ausführbar.

Die konkreten Jobdateien liegen lokal unter
`docs/Berichte/Setdesign-Neutral-Operations-Four-Game-2026-11-29/`.
Nur der dort ausdrücklich gebundene Runner darf nach angenommenem Zusatzpeer
und freigegebenem Registryfenster genau zwei Seeds mit Kontrolle/Kandidat
spielen. Root hat die beiden C22-Originalseeds ausdrücklich wiederverwendet;
es gibt keinen Holdoutanspruch und keinen Ersatzlauf.
