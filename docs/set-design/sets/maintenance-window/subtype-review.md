# Subtypprüfung für Wartungsfenster

18.12.2026 · [Entwurf](cost-curve-draft.md) mit 56 geänderten Karten und 12 Neuzugängen · [Funktionsvergleich](functional-comparison.md)

**Im Entwurf übernommen sind die neue Fähigkeit von MW-C30 und die neun Änderungen der Typzeilen.** Die übrigen fünf Sets bleiben unverändert. Der Vergleich nutzt die 964 regulären [CardSpecs](../../../../packages/cards/src/generated/card-spec-import-index.ts) aus dem Funktionsvergleich (8d2391b031), davon 154 aus Wartungsfenster. Der Entwurf ersetzt diese 154 durch 166 Karten. Geprüft sind Texte und mögliche Spielzüge, keine Partien.

## Wir kennen deine Freunde

Die Graue Operation kostet 2 Credits. Die Korp wählt entweder den Trash eines offen installierten Kontakts oder Cyberpunks oder den privaten Blick in die Runnerhand. Die Korp kann die Hand auch ohne passendes Trashziel ansehen. Diese Wahl gibt ihr weder einen Tag noch das Recht, anschließend mit derselben Karte zu trashen. Der Informationsgewinn kann etwa vor dem Bau eines neuen Forts helfen, wenn die Korp die verfügbaren Brecher einschätzen will. Bei leerer Hand und fehlendem Ziel bleibt die Karte ohne Nutzen.

| Set | Ressourcen | Kontakt | Cyberpunk | Davon mit Hidden | Ohne Hidden, passender Subtyp |
| --- | ---: | ---: | ---: | ---: | ---: |
| Originalset | 40 | 8 | 0 | 0 | 8 |
| Proteus | 21 | 2 | 0 | 2 | 0 |
| Classic | 5 | 3 | 0 | 1 | 2 |
| Chrysalid Matrix | 12 | 7 | 0 | 0 | 7 |
| Repeat Intrusion Patterns | 31 | 0 | 17 | 0 | 17 |
| Wartungsfenster, Bestand | 18 | 6 | 0 | 0 | 6 |
| **Sechs Sets, Bestand** | **127** | **26** | **17** | **3** | **40** |
| **Sechs Sets mit Entwurf statt Bestand von Wartungsfenster** | **128** | **27** | **17** | **3** | **41** |

Die drei verdeckten Kontakte sind Chefarchivar, Auf zum Schlagabtausch und Simulakrum. Für die Spielentscheidung zählt, ob die Ressource offen installiert ist. Die Tabelle zählt Karten mit passendem Aufdruck vor Schutzwirkungen. Sie sagt nichts über die Häufigkeit auf dem Tisch aus. Eine Figur im Bild oder ein Personenname reicht nicht.

**Wichtigster Härtefall.** Bootstrap (RIP-R050) kann die Korp normalerweise über seine eigene Fähigkeit für eine Aktion und 6 Credits auf die Hand zurückgeben. MW-C30 kostet eine Handkarte, eine Aktion und 2 Credits und kann ihn ohne Tag trashen. Nash (RIP-R065) schützt andere Ressourcen, solange er liegt. Der Runner kann auch mit Zeit zum Kassieren (P153) eingreifen. Im Vergleich dazu benötigt die Konzern-Detektei (286) einen Tag, trifft für 1 Credit aber bis zu zwei Ressourcen. Unterweltspitzel (P053) fragt nach der letzten Installation und verlangt einen erfolgreichen Aufspürversuch. Kontakte zur Unterwelt (RIP-C056) erfasst nur einzigartige offene Ressourcen und hat einen zweiten Modus. Die neue Karte hat einen eigenen Einsatzbereich. Vor einer Preisanpassung getrennt prüfen, wie oft sie eine teure Figur trifft und wie oft die Korp für die Information tatsächlich 2 Credits ausgibt.

## Neun übernommene Änderungen der Typzeilen

Die Kürzel C und R stehen für MW-C und MW-R. E1 bis E12 folgen dem Funktionsvergleich. Ein Plus ergänzt die übrigen Subtypen. Ein Pfeil ersetzt die angegebene Zuordnung.

| Karte | Änderung | Warum und mit welcher Folge |
| --- | --- | --- |
| R17 Ein paar gute Kunden | + Kontakt (`connection`) | Die Stammkunden finanzieren den Runner. Nomadenverbündete (170) belegen, dass auch eine Gruppe ein Kontakt sein kann. MW-C30 erhält damit im Entwurf ein siebtes Ziel unter 19 Ressourcen. |
| C36 Nemesis-Abwehrzentrale | + Anlage (`asset`) | Eine feste Einrichtung wie die Peilzentrale. Sie überwacht mehrere Forts. Zugriffsschutz würde hier die lokale Rolle der Upgrades verwischen. Der Kartentyp bleibt Datenknoten. |
| C20 Kaltarchiv | `node` → Anlage (`asset`) | Das Archiv hält Infrastruktur zur Wiederherstellung vor, ähnlich dem Austauschlager. Der Effekt reagiert auf den Trash einer anderen Karte, daher kein Hinterhalt. |
| E6 Restpostenbörse | + Transaktion (`transactions`) | Tauscht wiederholt HQ-Karten gegen Geld und Nachschub. Wie Börse am Südring kann sie dem Runner nach dem Zugriffstrash mit Auf der Überholspur (P114) 6 Credits ermöglichen. Bei Trashkosten 3 ist das ein echter Anreiz. |
| R30 Flankenangriff | + Sabotage (`sabotage`) | Der Run verteuert gezielt das Rezzen. Das passt zur Störung des ICE-Betriebs durch Querverdrahtung. Keine zusätzlichen Aktionskosten. |
| C73 Revisor | + `ap` | Der Angriff auf den Runner ist garantiert, wenn die erste Subroutine ausgeführt wird. AP-Gegenspiel wird möglich. |
| E2 Tribunal | + `killer`, + `ap` | Es trasht Programme und verursacht Netzwerkschaden. Schönling (RIP-C039) verbindet beide Rollen. Der Runner wählt bei Tribunal die Verluste. |
| E4 Schrottfresser | + `killer` | Der Programmtrash braucht eine Karte unter dem ICE. Auch Mungo trägt Killer trotz bedingtem Trash. |
| E3 Möbius | + `deflector` | Der Rücksprung an den äußeren Rand verändert die Begegnungsfolge wie die Umlenkungen der Classic-Code-Tore. Keine zusätzliche Umleitung aus dem Subtyp ableiten. |

Durch die neun Änderungen steigt die Zahl der Karten mit mindestens einer Zuordnung von 106 auf 110. Die Zahl der regulär offen installierbaren Kontakte und Cyberpunks im gemeinsamen Pool steigt von 40 auf 41. Die Kostenkurve bleibt gleich.

### Was ich vor einer Änderung ausprobieren würde

- **C60 Stichprobe mit oder ohne AP.** Wie Glühdraht ist sie eine Mauer, doch nur die Hälfte der Würfe verursacht Schaden. AP macht die Karte schon vor dem Wurf für Simulakrum (P149) passierbar. Auch Flak (027) und Enthüllungsrun (RIP-R025) profitieren. Im ersten Entwurf bei Mauer und Zufall bleiben. Die Gegenprobe mit AP zeigt, ob der Schadenszweig genug Antworten hat. Bei Tribunal ist der Effekt noch größer, weil das Passieren auch die beiden Trash-Subroutinen umgeht.
- **R46 Kestrel M-2 als Deck.** Die Kombination von 2 MU und Programmwechsel passt zu einem eigenständigen Deck. Dann konkurriert Kestrel mit Lazarus IX und älteren Decks, deren Austausch Programme gefährden kann. Die Schnittstellenerweiterung (RIP-R041) könnte die gesamten 4 Installationscredits übernehmen. Zunächst als Zusatzgerät belassen und diese zwei Aufbauten vergleichen. Aster B-3 und Rückkanal liefern Hilfsspeicher und zweckgebundene Credits. Allein dafür würde ich ihnen keinen Deckstatus geben.
- **Orte als Familie.** E12 Dreibrücken ist als Ort skizziert. R52 Nachtapotheke, R69 Graumarkt am Ring und R71 Werkstatt unter Gleis vier sind die besten weiteren Kandidaten. Ein möglicher gemeinsamer Zweck wäre, dass eine spätere Karte gezielt einen Ort sucht. Im Bestand der 127 Ressourcen fehlt diese Familie. Bis es einen solchen Effekt gibt, würde ich „Ort“ als Motiv führen und keine neue technische ID einführen. Territorien haben eigene Schutzregeln. Eine Werkstatt allein ist weder ein Territorium noch ein BBS.
- **R19 Dr. Imanis Hinterhofwerkstatt als Kontakt behalten.** Die persönliche Hilfe erklärt den Rabatt. Ein Tausch gegen Ort würde eines der sieben Ziele entfernen. Entscheidend für die Illustration ist, dass Dr. Imani den Einbau übernimmt.

### Warum die übrigen Typzeilen weitgehend bleiben können

- **Kontakte.** Boxenteam, Du warst nie hier, Lena zahlt pünktlich, Oskar Lehn und Nuri Fenn bleiben neben Dr. Imani die fünf weiteren Kontakte. R22 zeigt einen Helfer durch sein Alibi. R63 Reißleine ist dagegen ein verdeckter Ausweg. Die Einordnung als Kontakt ermöglicht Vergiftetes Trinkwasser (P117), die Pflichten und Erträge des Schulleiters (CM-R024) und die temporäre Gratisinstallation über Ein Freund eines Freundes eines Freundes (CM-R036). R17 zahlt erst bei Zugbeginn, daher lohnt sich diese letzte Kombination im laufenden Zug kaum. Bei R19 kann sie sofort 3 Credits sparen. Cyberpunk würde dagegen Gerüchte von der Straße und Teamarbeit aus RIP stärken. Einen technischen Beruf allein würde ich dafür nicht genügen lassen.
- **Upgrades.** Ersatz laut Stückliste (C63) tauscht gegen ein andersnamiges Upgrade mit gemeinsamem Subtyp. Die fünf Leittechniken und vier Zugriffsschutzkarten ermöglichen im Set zusammen 16 verschiedene ungeordnete Paare vor weiteren Bedingungen. Stellwerk, Linie Neun und Anika Pell stehen in ihrer jeweiligen Gruppe allein. Stellwerk zusätzlich zur Region als Leittechnik zu führen, würde fünf neue Paarungen und damit Zugriffe auf eine Region mit Pflicht-Rez öffnen. Ich würde die Trennung erhalten.
- **Datenknoten.** Aktentresor und Mika Noll sind im Entwurf bereits Hinterhalte, ebenso wie Versiegelte Lieferung und Rückrufcontainer. Der Zugriff auf die Quelle löst die Gefahr aus. Nemesis reagiert dagegen auch bei Erfolg an anderen Forts. Altes Serverrack behält den bisherigen Typzusatz `node`. Seine gebundenen ICE-Credits sind kein Handel. Mika bleibt trotz ihrer ICE-Verwertung beim Hinterhalt, damit der Zugriffstrash nicht zusätzlich P114 finanziert.
- **Operationen und Preps.** Die Geldkarten C26, C28 und C34 bleiben Transaktionen. Bei C57 ist das Aufspüren Teil des Auftrags. C30 bleibt wegen der gezielten Einschüchterung eine Graue Operation. C56 bleibt schwarz und kann Untergeschoben (P109) begünstigen. E5 ordnet ICE neu und repariert sie, ohne Geld auszuzahlen. R70 im aktuellen Entwurf verlangt eine frühere Installation. Erst bei Übernahme der [Variante mit zwei Aktionen](tabletop-review.md) den Zusatz Double und die Kosten gemeinsam prüfen, damit die Zusatzaktion nur einmal bezahlt wird.
- **Programme.** R02, R05 und R40 brechen Mauern, R03, R04 und R42 Wächter. Die sechs anderen bisherigen Brecher und Prometheus brauchen keinen weiteren Spezialtyp. Killer auf einem Programm kann durch Corolla- und ZZ22-Beschleunigerchip finanziert werden. R07 senkt nur Stärke, R43 verbessert andere Brecher. E9 Elster lagert Programme als Ersatzteile und betreibt sie dort nicht. Kein Daemon. E8 Geisterstadt bleibt Virus. Ob die allgemeine Virusentfernung die Marker auf dem Programm erreicht, bleibt separat zu klären.
- **Hardware.** Morrow M-4, Pico T-5 und Sita Linkchip sind die drei Ziele für den Chiprabatt von Adaptek 2100 (RIP-R037). Ein Sockeladapter ist kein zusätzlicher Speicherchip. Der Notfallwagen ist ohne bestätigtes Fahrzeugmotiv kein Anlass für Vehicle. Für Lazarus IX und Die zweite Wirbelsäule die Entwurfsbegriffe Cyberdeck und Cyberware auf die vorhandenen IDs `deck` und `cybernetics` abbilden. Bei Lazarus den Speicher im überlasteten Zustand klären. Die Wirbelsäule ist vor Stromnetzüberlastung (299) geschützt, eröffnet aber Cyberpsychose (RIP-C048).
- **ICE.** Alle 26 haben genau eine Grundklasse. Die beiden Bluthunde Argus und Schleiereule vergeben über Aufspüren Tags. Für Jormungand genügt die Mauer. Das Verschieben zwischen Forts geschieht vor dem Run. Ein Killer-Zusatz auf ICE beschreibt Programmtrash und gibt dem Runner keinen Anspruch auf Credits für Killer-Programme.

## Agenden und Wertungsfenster

Alle zwölf Zuordnungen beibehalten. Die Werte in Klammern sind Entwicklung und Punkte. Bei einer Installation und zwei regulären Entwicklungsaktionen reicht eine Anforderung von 2 für eine Wertung im selben Zug. Unterstellt sind ausreichende Credits und ein bereits wirksamer Rabatt.

| Karten und Motiv | Typ | Konkrete Folge |
| --- | --- | --- |
| C01 Auf Abruf (4/2), C04 Aus den Resten (5/2), C69 Reservehalle Delta (4/2) stellen Kapazitäten für Rez, Wiederaufbau und Ersatzteile bereit. | `asset` | Ihre Wertung ermöglicht Insiderhandel (CM-R030). Dessen Auszahlung berücksichtigt sämtliche im betreffenden Zug gewerteten Punkte. |
| C02 Wir nennen das Effizienz (4/2), C03 An allen Fronten (4/2), C05 Für eine bessere Zukunft (6/4) organisieren Prämien, Netzausbau und Personalnachschub. | `gray_ops` | Führungskräfte-Extraktion (201) oder Vernetzte Zentrale (P065) allein reicht bei keiner für das Fenster. Zwei passende Rabatte bringen C02 und C03 auf 2. |
| C68 Konzession für den Nachtbetrieb (3/1) erteilt die betriebliche Freigabe. | `gray_ops` | Ein einzelner passender Rabatt genügt. Die Wertung eröffnet zusätzlich eine wiederholbare Geldaktion. |
| C38 Bauplan nach Maß (4/2) und C41 Betrieb auf Verschleiß (5/3) erproben Fertigung und Belastungsgrenzen. | `research` | Genetikpionier-Abwerbung (202) und Forschungsbunker (P072) senken den Bedarf. Erst zusammen erreichen sie für C38 die Schwelle 2. Beide Agenden können C71 vorbereiten. |
| C71 Vom Versuch in die Serie (3/2) überführt einen Prototyp in den Einsatz. | `research` | Ein Rabatt genügt für 2 Punkte im Installationszug. Die freie ICE-Position verlangt schon vor der Wertung eine Forschungsagenda im Punktebereich. Der Forschungsbunker allein erfüllt diese zweite Bedingung nicht. |
| C53 Notfallvollmacht (5/3) erlaubt gewaltsame Reaktionen auf Tags. | `black_ops` | KI-Sicherheitsdirektoren (189) und Waffendepot (P077) zusammen lassen 3 Entwicklung übrig. Bei Diebstahl auch P109 beachten. |
| C33 Der nächste Großauftrag (3/1) zahlt abhängig vom aktuellen Punktestand. | keine | Der [bewusste Verzicht](../../../architecture/card-rules/maintenance-window-pilot-contract.md#agenda-subtypen) hält den Einzelrabatt von dieser Geldquelle fern. |

Bei Diebstahl einer grauen, schwarzen oder Forschungsagenda kann die passend eingestellte Infocomp-Lizenz (RIP-R059) dem Runner 1 zusätzlichen Punkt geben. **C71 zuerst gegenprüfen.** Zwei Punkte und eine ICE-Installation in einem Zug sind im Vergleich mit C68 die größere unmittelbare Belohnung. Beobachten, ob der Runner den Rabattgeber vor der Wertung angreifen kann.

## Register aller 166 Karten

Grundlage sind die [Studio-Vorgaben](../../knowledge/set-design-defaults.md#kartensubtypen) und der [Vertrag zum Bestand](../../../architecture/card-rules/maintenance-window-pilot-contract.md#agenda-subtypen). Das Register enthält alle neun Änderungen. Die Subtypen sind für die Zählung nach Karten gruppiert. „Ort“ steht nur als Motiv im Grundentwurf. Ohne dieses Motiv sind 109 Karten mit bestehenden Subtypen belegt. Ein Strich bezeichnet eine leere Typzeile.

### Agenden · 12

| Subtypen | Karten |
| --- | --- |
| asset | C01 Auf Abruf · C04 Aus den Resten · C69 Reservehalle Delta |
| gray_ops | C02 Wir nennen das Effizienz · C03 An allen Fronten · C05 Für eine bessere Zukunft · C68 Konzession für den Nachtbetrieb |
| — | C33 Der nächste Großauftrag |
| research | C38 Bauplan nach Maß · C41 Betrieb auf Verschleiß · C71 Vom Versuch in die Serie |
| black_ops | C53 Notfallvollmacht |

### ICE · 26

| Subtypen | Karten |
| --- | --- |
| wall | C06 Boreas · C09 Bastion · C14 Schichtwall · C39 Atlas · C42 Spundwand · E1 Jormungand |
| code_gate | C07 Sibyl · C10 Charon · C12 Iris · C43 Der Zöllner · C44 Sanduhr · C72 Vorschaltrelais · C74 Notsteg · C77 Notbetrieb |
| sentry, killer | C08 Mungo · C15 Tausendfüßler · C35 Maultier · E4 Schrottfresser |
| sentry, bloodhound | C11 Argus · C58 Schleiereule |
| sentry | C13 Waran |
| wall, ap | C59 Glühdraht |
| wall, random | C60 Stichprobe |
| sentry, ap | C73 Revisor |
| sentry, killer, ap | E2 Tribunal |
| code_gate, deflector | E3 Möbius |

### Datenknoten · 19

| Subtypen | Karten |
| --- | --- |
| node | C16 Altes Serverrack · C18 Helix R-4 · C31 Tessa Ried, Disposition · C47 Mara Voss, Außendienst · C50 Kern & Söhne |
| node, transactions | C17 Börse am Südring |
| node, ambush | C19 Aktentresor |
| asset | C20 Kaltarchiv · C46 Bauhof Sieben · C55 Peilzentrale · C75 Wartungsrücklage · C76 Austauschlager · C36 Nemesis-Abwehrzentrale |
| transactions | C45 Rechenzeit zu vermieten · C61 Nordkai Leasing · E6 Restpostenbörse |
| ambush | C52 Versiegelte Lieferung · C67 Rückrufcontainer · C70 Mika Noll, Pfändungsdienst |

### Upgrades · 12

| Subtypen | Karten |
| --- | --- |
| control_system | C21 Lastregler · C24 Kalibrierstation · C48 Kreuzkupplung · C62 Servicebucht · C66 Gegenlager |
| access_control | C22 Sicherheitszone · C40 Hinterausgang · C54 Bitte ausweisen · C65 Einzelabfertigung |
| region | C23 Stellwerk |
| asset | C51 Linie Neun |
| sysop | C64 Anika Pell, Sicherheitsdienst |

### Operationen · 14

| Subtypen | Karten |
| --- | --- |
| — | C25 Einmal einschalten, bitte · C27 Wir brauchen Verstärkung · C29 Generalüberholung · C32 Einmal durchwischen · C37 In einem Aufwasch · C49 Ein Stempel reicht · E5 Wir bauen das Netz neu |
| transactions | C26 Die Zentrale springt ein · C28 Der Vorstand sagt Ja · C34 Sicherheit zahlt sich aus |
| gray_ops | C30 Wir kennen deine Freunde · C57 Einsatzprotokoll · C63 Ersatz laut Stückliste |
| black_ops | C56 Außendienstbudget |

### Programme · 25

| Subtypen | Karten |
| --- | --- |
| icebreaker | R01 Flechtwerk · R06 Generalschlüssel · R41 Stimmgabel · R57 Bauchredner · R58 Blindstecker · R62 Spindel S-2 · E7 Prometheus |
| icebreaker, worm | R02 Keil · R05 Tiefenbohrer · R40 Brechstange |
| icebreaker, killer | R03 Fechter · R04 Nachtschwalbe · R42 Leibwächter |
| — | R07 Bruchlinie · R09 Ariadnes Faden · R10 Nachbild · R32 Narkose · R39 Panorama 2.0 · R43 Dr. Keens Diagnose · R44 Kavitation · R59 Rückholfaden · E9 Elster |
| detection | R08 Lichtbogenlampe |
| virus | R33 Störenfried · E8 Geisterstadt |

### Hardware · 18

| Subtypen | Karten |
| --- | --- |
| — | R11 Aster B-3 · R13 Notfallwagen · R14 Vesper H-4 · R15 Wechselschacht · R16 Phantomsender · R34 Briefkasten Null · R45 Koffer für alle Fälle · R46 Kestrel M-2 · R53 Splitterfänger · R55 Rückkanal · R65 Sockeladapter K-2 · R66 Puls L-2, Logikanalysator |
| chip | R12 Morrow M-4 · R67 Pico T-5, Sortierkartusche |
| random | R68 Ungeeichter Prüfadapter |
| chip, base link | R75 Sita Linkchip |
| deck | E10 Lazarus IX |
| cybernetics | E11 Die zweite Wirbelsäule |

### Ressourcen · 19

| Subtypen | Karten |
| --- | --- |
| connection | R17 Ein paar gute Kunden · R19 Dr. Imanis Hinterhofwerkstatt · R20 Boxenteam · R22 Du warst nie hier · R47 Lena zahlt pünktlich · R64 Oskar Lehn, Teilekundler · R72 Nuri Fenn, Teileprüfer |
| — | R18 Die Stadt schläft nie · R21 Vorschuss · R37 Wieder am Netz · R38 Die Wände haben Ohren · R52 Nachtapotheke · R54 Offene Rechnung · R60 Belegschaftskasse · R69 Graumarkt am Ring · R71 Werkstatt unter Gleis vier · R77 Fremdwartung |
| hidden | R63 Reißleine |
| Ort | E12 Dreibrücken |

### Preps · 21

| Subtypen | Karten |
| --- | --- |
| sabotage | R23 Querverdrahtung · R30 Flankenangriff · R36 Falsch zugestellt · R74 Wo ist die Lieferung? |
| — | R24 Auszahlung · R25 Für geleistete Dienste · R26 Unter der Ladentheke · R27 Spurenverwischung · R28 Nur noch eine Datei · R29 Modulwechsel · R31 In dieser Reihenfolge · R35 Bis es raucht · R48 Nur eine Kleinigkeit · R49 Das lag hier noch · R50 Bezahlter Stresstest · R51 Durch die Funken · R56 Einen Schritt voraus · R61 Hat noch Restwert · R70 Frisch zusammengesteckt · R73 Ersatzteilkatalog · R76 Materialprobe |
