# Chrysalid Matrix: vier Original-Upgrades

Diese Quellnotiz hält die Originaltexte und ihre NETGRID-Auslegung für
Mother Hen, lady@butterfield.bm, Remote Retinal Scan und Berlin City Grid fest.
Originaltitel, Mechanik, Zahlenwerte und Raritäten bleiben verbindlich.
Die aktuellen CardSpecs führen die spielbare Umsetzung; den Übernahme- und
Prüfstand führt die [Übernahmeliste](../../../runbooks/imported-expansion-cards.md).

Führende Originalquelle: lokale Ausgabe 1.1e2, Korp-PDF, Seite 2 unter
`docs/source/PrivateScans/expansions/chrysalid-matrix/originals/`.
Die CardSpecs enthalten den englischen Kartentext mit den vorhandenen
NETGRID-Regelbegriffen und Symbolen sowie eine gleichbedeutende deutsche Fassung.
Eigennamen bleiben in beiden Sprachen erhalten.

| Quelle | Definition | Printing-ID | Rarität | Rez | Trash |
| --- | ---: | --- | --- | ---: | ---: |
| CM-C015 | 1015 | chrysalid_matrix_cm-c015 | uncommon | 1 | 2 |
| CM-C016 | 1016 | chrysalid_matrix_cm-c016 | rare | 2 | 3 |
| CM-C017 | 1017 | chrysalid_matrix_cm-c017 | common | 3 | 1 |
| CM-C018 | 1018 | chrysalid_matrix_cm-c018 | rare | 3 | 1 |

Alle vier sind Korp-Upgrades. Originalbilder sind vollständige englische
Kartenbilder einschließlich Urheberangaben. Ihre PNG-Quellen und SHA-256
sind im jeweiligen Studioauftrag exakt gebunden und der persönlichen
Collection zugeordnet. Die später erstellten eigenen NETGRID-Illustrationen
und Vollkarten führt der
[Bildvertrag](../../../architecture/card-asset-retention-2026-07-10.md#chrysalid-matrix).

## Mother Hen

Originaltext:

> Install Mother Hen only in R&D or HQ.
> All nodes and upgrades stored in this fort get +2 trash cost, even during the run in which Mother Hen is trashed.

Upgrade ohne weiteren Untertyp. „Stored in this fort“ anhand der bestehenden
klassischen Fort-/Zugriffsregeln auslegen; insbesondere nicht still auf andere
installierte Karten reduzieren. Den Geltungsbereich für HQ-/R&D-Inhalte und
installierte Upgrades konkret prüfen. Die Quelle selbst ist nicht ausgenommen.
Eine aktive Wirkung bleibt beim Trashen der Quelle bis zum Ende desselben
Runs erhalten; daraus entsteht keine dauerhafte spätere Runwirkung. Normale
Aktivitäts- und Sichtbarkeitsregeln bleiben maßgeblich.

## lady@butterfield.bm

Untertyp Sysop. Originaltext (`[n]` bezeichnet Credits, `A` eine Aktion):

> Install lady@butterfield.bm only in HQ.
> Take up to [2] from lady@butterfield.bm, if it has any bits, at the start of each of your turns.
> If a Runner card effect forces you to lose bits from your bit pool, put from the bank an equal number of bits on lady@butterfield.bm.
> A: For every [5] in your bit pool, put [1] from the bank on lady@butterfield.bm.

Erzwungenen tatsächlichen Creditverlust durch Runner-Karteneffekte anhand
seiner Ursache weiterreichen. Normale Zahlungen und eigene Kosten sind kein
solcher Verlust. Geld kommt von der Bank auf die Karte. Die Aktion lädt für
jede volle Fünfergruppe im eigenen Creditpool einen Credit auf; diese
Poolcredits werden dadurch nicht ausgegeben. Die Startzugnahme umfasst
höchstens zwei der tatsächlich gehosteten Credits und die zulässigen Mengen.

## Remote Retinal Scan

Untertyp Ambush. Originaltext:

> If Runner accesses Remote Retinal Scan, Runner may not run on this fort for the remainder of the turn.

Der Zugriff sperrt weitere Runstarts auf dasselbe Fort bis Zugende. Er beendet
den laufenden Run nicht. Das Original nennt keine Beschränkung auf installierte
oder gerezzte Karten; Zugriffe aus zentralen Forts entsprechend prüfen.
Vorzeitiges öffentliches Offenlegen der Falle oder eines verdeckten Inhalts
vermeiden. Die Runstartangebote müssen die ausgelöste Sperre übernehmen.

## Berlin City Grid

Untertyp Region. Originaltext:

> [4], trash a card installed in or on this fort: Put an advancement counter on a card in this fort that can be advanced.
> Rez a region when you install it. Install a region only if you can pay to rez it.
> Only one region may be installed in each fort. Trash older ones.

Die Aktivierung kostet vier Credits und eine lokale installierte Karte, keine
Aktion. „In or on“ schließt das ICE dieses Forts ein. Quellen-Trash ist nicht
ausgeschlossen, wenn ein zulässiges Entwicklungsziel nach vollständigen Kosten
übrig bleibt. Ziele nach den Kosten erneut validieren. Die gedruckte
Regionsregel mit Rez bei Installation, zahlbaren vollständigen Kosten und
Entfernung älterer Regionen über den gemeinsamen Owner umsetzen und an
anderen betroffenen Regionen prüfen.

## Umsetzung

Alle vier Karten sind regulär im Kartenpool registriert, einschließlich nativer
KI-Handhabung und persönlicher Originalbilder. Die CardSpecs und die in der
[Übernahmeliste](../../../runbooks/imported-expansion-cards.md) genannten
Regelanschlüsse und Prüfstellen führen die weitere Pflege.
