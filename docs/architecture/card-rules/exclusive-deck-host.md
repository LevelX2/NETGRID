# Deck-Host mit verdecktem Stellplatz

Ein bereitgestellter `exclusive_deck_host` bindet normale Deck-Installationen an
einen passenden, nicht vollen Host. Bei mehreren Hosts wird der beabsichtigte
Host im normalen Installationsangebot gebunden. Der bestehende Deck-Grundsatz
trasht gegebenenfalls das ältere *aktive* Deck, aber niemals ein geparktes Deck
nur wegen einer neuen Standardinstallation. Die Reichweite des laufenden
Einbaurabatts kommt aus dem CardSpec-Installationskostenmodifikator.

Die Aktivierung zahlt exakt eine Aktion und parkt das momentan offene Deck
an genau diesem Host. Die bindende Folgeauswahl kommt erst nach der tatsächlichen
Außer-Spiel-Bewegung und gegebenenfalls ihren Reaktionen. Jetzt wählt der Runner
aus aktuellen, legalen und bezahlbaren Möglichkeiten: ein neues Deck aus der
Hand einbauen oder eines der nun verdeckten Decks aufdecken. Letzteres ist kein
erneuter Einbau und löst keine Einbau-Effekte aus. Der Einbau löst dagegen alle
normalen Kosten und Einbau-Effekte aus, benötigt aber keine zweite Aktion. In
dieser obligatorischen Folge bleibt ein vorübergehender MU-Engpass gebunden; der
endgültige Zustand wird nach der Auswahl erneut gegen die MU-Regeln geprüft.
Ein Aufdecken lädt keine neuen Credits und enttappt nicht: Marker und
Tap-Ausrichtung bleiben am selben physischen Deck, sind aber während des
Parkens für keine installierte Fähigkeit verfügbar.

Ein offenes Deck liegt im Hardware-Rig und bindet sich über `hostedOn`. Ein
geparktes Deck liegt tatsächlich außerhalb des Rigs in `special.set_aside`,
verweist noch auf denselben Host und hat nur für den Runner eine sichtbare
Identität. Es speist keine installierten Karteneffekte, Kostenquellen, MU oder
allgemeinen Installationsziele. Der Gegner sieht allein die belegten offenen
und verdeckten Plätze; beim Verlassen des Hosts gehen beide Kategorien über
ihre jeweilige kanonische Zonenbewegung offen in den Heap. Nur bereits offene
oder tatsächlich aufgedeckte bzw. getrashte Karten werden in der öffentlichen
Chronik namentlich genannt.
