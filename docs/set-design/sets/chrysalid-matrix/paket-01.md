# Chrysalid Matrix · Paket 1

Basis: veröffentlichtes `main` bei `b541ebabf5140e60f848bb38bd730a25c53c104d`.
Kanonische Druckquellen: [kuratiertes Repository-Spoiler](../../../spoiler/chrysalid-matrix.md).
Die privaten Original-PDFs wurden hier nicht eingesehen. Die Ausgabe der
Vollkarten einschließlich Impact sowie deren Aktivierung bleibt lokales
Codex-Arbeitspaket. Alle vorhandenen Vollkarten bleiben unverändert.

## Gruppe 1 · Zugriff, Marker und Schutz

| Quellkennung | App-ID | Printing-ID                | Titel                      | Illustrationsquelle                                                                                |
| ------------ | -----: | -------------------------- | -------------------------- | -------------------------------------------------------------------------------------------------- |
| CM-C004      |   1004 | `chrysalid_matrix_cm-c004` | Hirnriss / Lobe Yank       | [Natives Original](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-c004.png) |
| CM-C005      |   1005 | `chrysalid_matrix_cm-c005` | Verstrickung / Tangled Web | [Natives Original](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-c005.png) |

CM-C004 vergibt einen öffentlich zählbaren Hirnrissmarker auf der
Runner-Identität, auch bei ungerezzter Installation oder Zugriff aus HQ/F&E.
Ein Zugriff aus dem Archiv ist ausdrücklich ausgenommen; bei F&E wird nur
die betroffene Karte gezeigt. Der Marker erzeugt pro Runstart ein
eigenständiges verhinderbares Hirnschaden-Ereignis. Er wird dabei nicht
verbraucht und besitzt keinen erfundenen Preis zur vorzeitigen Entfernung.
Die vorhandene Schadensfortsetzung verarbeitet mehrere Marker; der
tatsächliche Zugabschluss entfernt die auslaufenden Marker über den
normalen Counter-Mutationspfad.

CM-C005 vergibt nach derselben Zonenregel einen anderen Marker. Je Marker
beginnt jeder Run mit einem eigenen Paket aus drei verhinderbaren
Netzwerkschäden. Das gemeinsame kontrollierte Testspiel hat den
Verstrickungsmarker tatsächlich erlangt, einen unabhängigen Hirnrissmarker
für die Teststellung gesetzt und beide Pakete über einen Run, Replay und
Zugverfall verfolgt (vier entfernte Handkarten, ein Punkt Kernschaden).

Die nativen KI-Fortsetzungsnachweise für beide Karten verwenden den ersten
bereits legalen F&E-Zugriff über `buildAiDecisionInput` und `chooseAiAction`,
wenden die Wahl an und prüfen das Resultat samt Replay. Sie belegen keine
freie Planwahl für einen noch nicht gestarteten Run.
