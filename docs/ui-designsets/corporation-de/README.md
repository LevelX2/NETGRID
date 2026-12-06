# Deutsche Corporation-Karten

Alle 291 Corporation-Karten aus Originalset, Proteus und Classic besitzen eigene
Illustrationen und vollständige deutsche Vollkarten. Der Bestand umfasst 47 Agenden,
44 Upgrades, 106 ICE, 56 Nodes und 38 Operations: Originalset 187, Proteus 77, Classic 27.

Die [Design- und Sprachübersicht](../card-design-inventory.md) führt zusätzlich
Runner-Karten, Wartungsfenster, Deutsch/Englisch/Französisch und die manuell
geladenen Originalbilder. Sie unterscheidet den erstellten Bestand vom Hauptcheckout.

Die [englische Agenda-Galerie](../corporation-agendas/gallery.html) zeigt alle
47 Agenden mit den vorhandenen Illustrationen und Rahmen sowie den deutschen
Fassungen zum Vergleich. Der [Satzvertrag](../corporation-agendas/README.md)
führt Quellenbindung, Produktion und Einbindung.

Die [englische Upgrade-Galerie](../corporation-upgrades/gallery.html) zeigt
alle 44 Upgrades mit denselben Illustrationen und Rahmen. Der
[Satzvertrag](../corporation-upgrades/README.md) führt vollständige Texte,
Regionshinweise, Produktion und Einbindung.

Die [englische Operations-Galerie](../corporation-operations/gallery.html)
zeigt alle 38 Operations mit den vorhandenen Illustrationen und dem
Kupferrahmen. Der [Satzvertrag](../corporation-operations/README.md) führt
vollständige Texte, Stimmungstext, Kostenmodelle und Prüfungen.

## Die 32 ergänzten Agenden und Upgrades

Die Ergänzungen schließen Proteus mit zehn Agenden und 13 Upgrades sowie Classic
mit vier Agenden und fünf Upgrades ab. Namen, vollständige Texte, Typen und Werte
stammen aus den aktuellen CardSpecs. Die deutschen Tooltipkataloge verwenden
denselben Wortlaut. Die vorhandenen acht aktivierten Fähigkeiten behalten ihre
Capability-IDs; ihre deutschen Menütexte nennen die Aktion ohne den eigenen
Kartennamen. Projekt Venedig und Projekt Zürich behalten ihre Counter-IDs.

| Set | Definition | Deutscher Titel | Typ | Entwicklung / Punkte oder Rez / Trash |
| --- | --- | --- | --- | --- |
| Proteus | 59 | KI-Vorstandsmitglied | Agenda | 5 / 3 |
| Proteus | 60 | Stiftungsübernahme | Agenda | 4 / 1 |
| Proteus | 61 | Konzern-Kopfgeldjäger | Agenda | 5 / 3 |
| Proteus | 62 | Embryonale KI | Agenda | 5 / 3 |
| Proteus | 63 | Markierte Konten | Agenda | 4 / 2 |
| Proteus | 64 | Bitte niemanden würgen | Agenda | 4 / 2 |
| Proteus | 65 | Projekt Venedig | Agenda | 4 / 2 |
| Proteus | 66 | Projekt Zürich | Agenda | 3 / 2 |
| Proteus | 67 | Virus-Brutstätte | Agenda | 4 / 2 |
| Proteus | 68 | Weltherrschaft | Agenda | 12 / 3 |
| Proteus | 118 | Herman Revista | Upgrade | 1 / 4 |
| Proteus | 120 | Lesley Major | Upgrade | 0 / 0 |
| Proteus | 121 | Lisa Blight | Upgrade | 0 / 2 |
| Proteus | 122 | Marcel DeSoleil | Upgrade | 0 / 2 |
| Proteus | 123 | Vernetzte Zentrale | Upgrade | 4 / 3 |
| Proteus | 124 | Verschleierte Festung | Upgrade | 4 / 0 |
| Proteus | 125 | Alarmknopf | Upgrade | 1 / 4 |
| Proteus | 127 | Pavit Bharat | Upgrade | 2 / 0 |
| Proteus | 128 | Rasmin Bridger | Upgrade | 4 / 2 |
| Proteus | 129 | Raymond Ellison | Upgrade | 0 / 2 |
| Proteus | 130 | Forschungsbunker | Upgrade | 4 / 3 |
| Proteus | 131 | Simon Francisco | Upgrade | 3 / 3 |
| Proteus | 135 | Waffendepot | Upgrade | 4 / 3 |
| Classic | 5 | Datenfort-Neukartierung | Agenda | 4 / 2 |
| Classic | 6 | Superserum | Agenda | 3 / 2 |
| Classic | 7 | Unregistriertes Labor | Agenda | 3 / 2 |
| Classic | 8 | Theorembeweis | Agenda | 5 / 3 |
| Classic | 24 | Stadtnetz London | Upgrade | 3 / 6 |
| Classic | 26 | Selbstzerstörung | Upgrade | 2 / 0 |
| Classic | 27 | Schocktherapie | Upgrade | 2 / 5 |
| Classic | 28 | Sterdroid | Upgrade | 0 / 0 |
| Classic | 30 | Straßen-Vollstrecker | Upgrade | 1 / 3 |

## Bilder und Satz

Die 32 neuen Bilder sind eigene ImageGen-Illustrationen. Prompts, Erzeugungsdatum
und SHA-256 der tatsächlich gebundenen Bilddateien stehen im
[Bildmanifest](../../../data/card-assets/localized/de/cards.de.json).

Der gemeinsame Stil verbindet die Karten; jedes Motiv braucht zusätzlich eine
eigene Silhouette, einen klaren Blickfang und einen bewussten Farbakzent. Eine
einheitliche braune, graugrüne oder türkise Überfärbung darf diese Unterschiede
nicht aufheben. Benannte Personen unterscheiden sich in Alter, Erscheinung,
Kleidung, Haltung und Umgebung. Wiederkehrende nahezu gleiche Gesichter sind
kein verbindendes Setmotiv. Diese Merkmale sind auch in kleinen Kartenansichten
zu prüfen.

Köpfe, Hände und entscheidende Bauteile erhalten echten Umgebungsraum. Der obere
Titelüberhang darf keine wichtigen Gesichtsteile verdecken. Die Bildfläche bleibt
mit `xMidYMid slice` vollständig gefüllt; zusätzliche schwarze Ränder gehören
nicht zum Motiv.

Die Ergänzungen verwenden unverändert die gemeinsamen blauen Agenda- und silbernen
Upgrade-Rahmen aus
[frames.mjs](../maintenance-window/frames.mjs), gebunden über den
[gemeinsamen Renderer](../../../scripts/lib/corp-card-renderer.mjs).
Alle Hauptregeltexte passen mit mindestens 28 px, alle Titel mit mindestens 38 px
in den normalen Rahmen. Der vollständige Region-Hinweis steht gesondert in kleinerer
Serifenschrift. Gedruckte Nullkosten bleiben sichtbar; Weltherrschaft behält drei
gedruckte Agendapunkte und vier zusätzliche Punkte im Fähigkeitstext.

## Reproduzierbare Galerien und Prüfungen

`node docs/ui-designsets/corporation-de/render-gallery.mjs` erzeugt lokal:

- [32 neue Karten mit Einzelansicht](../../../data/card-assets/localized/de/rendered/review/corporation-complete/index.html)
- [Alle 291 Corporation-Karten](../../../data/card-assets/localized/de/rendered/review/corporation-complete/all-corporation.html)
- [Übersicht der 32 Ergänzungen](../../../data/card-assets/localized/de/rendered/review/corporation-complete/overview.png)
- Vier größere Kontaktbögen unter `review-1.png` bis `review-4.png` im selben Ordner.

Die Gesamtgalerie lädt Bilder beim Scrollen und vermeidet gleichzeitiges Dekodieren
aller 291 Vollbilder. Der Generator prüft die neuen Bilddateien, Einzelansicht,
Tastaturnavigation und die Übergänge der drei Sets. Die Ausgabe ist lokal und wird
aus den versionierten Vollbildern neu erzeugt.

`scripts/lib/localized-expansion-corp-card-renderer.test.mjs` prüft den vollständigen
Bestand, kanonische Texte und Werte, eindeutige Titel und Bilddateien, Provenienz,
Regelzeichen, Mindestschriftgrößen, vollständige Region-Hinweise und sichtbare Kosten.
Die bestehenden Renderer-Regressionen erhalten die 259 zuvor fertigen Karten.
Quellenbindung führt `scripts/generate-localized-card-skin-data.mjs --check-source`,
Dateibindung führt `scripts/check-card-asset-retention.mjs`. Bildauswahl,
Aktionstexte und Chronik besitzen eigene fokussierte Webregressionen.
