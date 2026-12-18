# Wartungsfenster am Spieltisch

Stand 18.12.2026 · [Entwurf für 166 Karten](cost-curve-draft.md) · theoretische Prüfung ohne Partien

Geprüft wurden die 154 [CardSpecs](../../../../packages/cards/src/generated/card-spec-import-index.ts) aus dem [Funktionsvergleich](functional-comparison.md) mit 60 geänderten Fassungen und 12 Neuzugängen. Die zehn Funktionsänderungen, Mikas neuer Titel, elf Vereinfachungen und die neuen Fassungen von MW-C30 und MW-C36 stehen im Entwurf. Der letzte Vorschlag zur zweiten Wirbelsäule ist noch nicht in der Funktionsanalyse enthalten.

**Prüffrage nach einer Pause** · Kann die Gegenseite die Entscheidung aus der Auslage, dem aktuellen Vorgang und sichtbaren Markern nachvollziehen? Besonders ungünstig sind rückwirkende Fragen aus der Hand. Niemand weiß vorher, ob das Ereignis wichtig wird. Eine Markierung nur dann zu setzen, wenn man die passende Karte hält, verrät private Informationen.

## Namen der zehn geänderten Karten

| Karte | Empfehlung | Motiv und Wirkung |
| --- | --- | --- |
| MW-C70 Mika Noll, Pfändungsdienst / Mika Noll, Repo Agent | Übernommen | Mika verwertet ausgemustertes ICE. Wer an das gesicherte Inventar geht, riskiert einen Kontozugriff. Die Entwicklungsmarker zeigen die Höhe der drohenden Pfändung. Wareneingang erklärte das alte Sichten und Sortieren besser. |
| MW-C19 Aktentresor / Records Vault | Behalten | Beim Öffnen wird der Eindringling identifiziert. Der Tresor schützt außerdem HQ-Unterlagen. |
| MW-C22 Sicherheitszone / Security Zone | Behalten | Das Eindringen verteuert den Zugriff auf Einrichtungen. Ihre Zerstörung löst eine Gegenwehr aus. |
| MW-C37 In einem Aufwasch / While We're at It | Behalten | Wenn schon zwei Systeme offen sind, lässt sich die Reparatur miterledigen. |
| MW-C60 Stichprobe / Spot Check | Behalten | Der Würfel entscheidet, wie gefährlich die Kontrolle ausfällt. |
| MW-C73 Revisor / Auditor | Behalten | Er wertet die vorherige Sicherheitsprüfung aus. Bei Wegfall dieses Rückblicks den Namen mitprüfen. |
| MW-R14 Vesper H-4 / Vesper H-4 | Behalten | Das Speichermodell dient als opferbarer Puffer. Der Verlust der Handkapazität macht das Opfer sichtbar. |
| MW-R22 Du warst nie hier / You Were Never Here | Behalten | Der Schutz für den ganzen verbleibenden Run passt zum Versprechen besser als der alte Kartenzug. |
| MW-R37 Wieder am Netz / Back Online | Behalten | Die erste Handlung nach der Wartung ist ein Run. |
| MW-R45 Koffer für alle Fälle / Just-in-Case Kit | Behalten | Werkzeug und medizinische Notreserve konkurrieren um denselben Koffer. |

Mika bleibt eine Figur. „Pfandhaus“ würde einen Ort nahelegen und an Gideons Pfandhaus und Smiths Pfandhaus erinnern. „Inkasso“ liegt nahe bei Forderungseinzug. Die neue Funktionsbezeichnung kollidiert in DE oder EN mit keinem Titel der 964 lokalen Karten oder den übrigen Entwürfen. Die Credits des Runners gehen verloren, die Korp erhält daraus keine Zahlung. Für das Motiv eignen sich ein versiegeltes Lager und eine gesperrte Kontokarte.

## Rückblicke im historischen Kartenpool

Die [Zufallsbeobachtung](../../../../packages/cards/src/specs/originalset-v1/onr_v1_284_chance-observation.card-spec.ts) (Originalset 284) und die [Menschenjagd](../../../../packages/cards/src/specs/proteus/onr_proteus_050_manhunt.card-spec.ts) (Proteus P050) verlangen mindestens einen Runversuch im vorherigen Runnerzug. Erfolg ist nicht erforderlich. Die [Verbindungsdatenprüfung](../../../../packages/cards/src/specs/originalset-v1/onr_v1_283_audit-of-call-records.card-spec.ts) (Originalset 283) verlangt mindestens zwei. Satellitenüberwachung (Classic C021) würfelt für jeden Run des letzten Runnerzugs.

Die vier Beispiele unterscheiden sich in der Merklast. Ein Ja oder Nein fällt leichter als ein Schwellenwert oder eine vollständige Zählung. Bei den drei Operationen ist die relevante Karte oft noch unsichtbar. Eine offene Satellitenüberwachung kündigt den Zählbedarf an.

Bei MW-C36 ersetzt die Nemesis-Abwehrzentrale die bisherige Operation „Danke für Ihren Besuch“. Der erfolgreiche Run löst die Entscheidung sofort aus. Der Verschleiß bleibt sichtbar. Schützt nur ein gerezztes ICE mit Stärke 1 das Fort, senkt die erste Reaktion seine Stärke auf 0. Eine zweite Zentrale kann dieses ICE dann nicht mehr nutzen.

## Sechs übernommene Vereinfachungen

| Karte | Sichtbar oder sofort überprüfbar | Geänderte Entscheidung |
| --- | --- | --- |
| MW-R36 Falsch zugestellt | Ungerezztes ICE und mindestens 2 Credits | Auch ältere Installationen zählen. Ein gerade installiertes und sofort gerezztes ICE allein genügt nicht. |
| MW-C57 Einsatzprotokoll | Verschleiß auf eigenem ICE | Die Korp kann den Bonus durch eigene Effekte vorbereiten. |
| MW-C45 Rechenzeit zu vermieten | Ertrag liegt bis zum Erfolg oder zur Auszahlung auf dem Datenknoten. | Spätes Rezzen nach dem gegnerischen Zug erzeugt keine rückwirkende Zahlung. |
| MW-R47 Lena zahlt pünktlich | Der erste Run mit leerer Karte legt 1 Credit bereit. | Ein Run vor der Installation zählt nicht. |
| MW-R77 Fremdwartung | Sofort nach normaler Wartung Selbsttrash für 2 Verschleißmarker | Der vollständige ICE-Bruch entfällt. Mehrere Kopien und freie Zielwahl prüfen. |
| Dreibrücken | Drei sichtbare Creditfelder für die Zentralforts | Sofortige Finanzierung weiterer Runs. Keine Auszahlung für Nebenforts, kein Selbsttrash bei einem ruhigen Zug. |

Von den sieben Rückblicken auf frühere Züge entfällt mit MW-C30 der letzte. Fremdwartung war eine Rückfrage innerhalb des laufenden Zuges.

## MW-C30 · Wir kennen deine Freunde · 2 Credits

Die Korp wählt beim Spielen zwischen dem Trash eines offen installierten Kontakts oder Cyberpunks und dem Blick in die Runnerhand. Für den zweiten Modus braucht sie kein Trashziel. Nur die Korp sieht die Hand. Die Karten bleiben in der Hand, es gibt keine anhaltende Offenlegung. Der [Entwurf](cost-curve-draft.md) ersetzt die bisherige Runbedingung vollständig. Die erwogene Schwelle von drei offenen Ressourcen entfällt ebenfalls.

## MW-C50 · Kern & Söhne · Rez 3 · übernommen

> Fülle beim Rezzen und zu Beginn deines Zuges das Guthaben dieser Karte auf 2 Credits auf. Du darfst es nur für die Grundaktion Entwickeln verwenden.
>
> Überlastung zu Beginn deines Zuges – Zahle 2 Credits und verzichte auf deine erste Aktion. Lege 2 Entwicklungsmarker auf 1 eigene, bereits zu Zugbeginn installierte entwickelbare Karte.
>
> Wartung – 1 Aktion und 2 Credits.

Die Bank stellt das Guthaben bereit. Entwickeln kostet regulär 1 Credit. Der freiwillige Zusatzmarker von Linie Neun und die Überlastung sind eigene Zahlungen. Die Überlastung löst Linie Neun nicht aus. Für das Ziel zählt die Auslage vor den Effekten zu Zugbeginn. Eine erst durch einen solchen Effekt installierte Karte kommt nicht infrage.

Die Überlastung sperrt das Guthaben für die folgenden Aktionen bis zur Wartung ab. Anders als beim bisherigen Rabatt können mehrere Exemplare auch die dritte Grundaktion finanzieren. Erneutes Rezzen kann den Vorrat auffüllen. Bei der Gegenprobe den dritten Marker nach Überlastung aus eigenen Credits bezahlen und getrennt prüfen, ob eine weitere aktive Kopie den Unterschied macht.

## MW-R62 · Spindel S-2 · Installation 4 · übernommen

> Immer wenn du Hardware installierst, erhält Spindel S-2 bis Zugende +2 Stärke.

Pro Hardwareinstallation einen +2-Marker auf jede bereits installierte Spindel legen. Zwei Installationen erhöhen die Grundstärke von 2 auf 6. Frühere Installationen zählen nicht rückwirkend. Am Zugende alle diese Marker entfernen. Brechkosten und Stärkeverbesserung für die einzelne Begegnung bleiben erhalten.

## MW-R70 · Frisch zusammengesteckt · Doppel-Prep · 1 Credit · übernommen

> Installiere 1 Programm oder 1 Hardwarekarte aus deiner Hand. Führe anschließend einen Run auf HQ oder F&E durch. Greife bei Erfolg auf 2 zusätzliche Karten zu.

Die beiden aufeinanderfolgenden Aktionen der Doppel-Prep decken Installation und Run ab. Die Installationskosten bleiben fällig. Eine frühere Installation ist unerheblich. Bei Umleitung zählt das tatsächliche Erfolgsziel. Prüfen, ob beim Wechsel von HQ nach F&E die zwei zusätzlichen Zugriffe in F&E erfolgen. Eine so installierte Hardware stärkt eine bereits installierte Spindel S-2 vor dem Run. Die Reihenfolge mit der Zusatzaktion der zweiten Wirbelsäule bleibt zu prüfen.

## MW-R48 · Nur eine Kleinigkeit · 0 Credits · übernommen

> Erhalte 1 Credit und ziehe 1 Karte. Du darfst 1 eigene überlastete Karte kostenlos warten.

Die Prep bleibt ohne Wartungsziel spielbar. Die optionale Wartung kostet weder eine weitere Aktion noch Credits. Als Wiederherstellung durch eine andere Karte zählt sie nach dem [Wartungsvertrag](../../../architecture/card-rules/maintenance-state.md) nicht als normale Wartungsaktion. Sie löst daher weder Wieder am Netz noch Fremdwartung aus. Der frühere Rückblick und die Auszahlung von 3 Credits entfallen.

## MW-C39 · Atlas · Rez 5 · übernommen

> **Überlastung bei Runbeginn auf diesem Fort**
>
> Jedes andere ICE an diesem Fort hat für diesen Run +3 Stärke.

Atlas muss bei Runbeginn bereits aktiv sein. Die Korp darf ihn auch als einziges ICE überlasten. Ein +3-Hinweis am ursprünglichen Fort genügt bis Runende. Der Bonus bleibt an diesem Fort, auch wenn Atlas verschoben wird. Atlas selbst erhält seinen eigenen Bonus nie. Subroutine und Wartung bleiben erhalten.

## Letzter Vorschlag zur Entscheidung

### Priorität 2 · Die zweite Wirbelsäule · Installation 8

> Höchstens 1 aktives Exemplar. Überlastung unmittelbar nach einer abgeschlossenen Installationsaktion im eigenen Zug: Erhalte 1 zusätzliche Aktion. Höchstens einmal pro eigenem Zug über alle Exemplare.
>
> Nach mindestens 1 überlebtem Netzwerkschaden während eines Runs darfst du den Überlastungsmarker von dieser Karte entfernen. Diese Wiederherstellung ist auch im überlasteten Zustand verfügbar. Wartung wie bisher.

Die Hardware schaltet sich vor der Zusatzaktion ab. Ein Run mit dieser Aktion kann sie bereits reaktivieren. Die gemeinsame Grenze bleibt nötig, damit eine zweite Installation nach Wiederherstellung keine Kette erzeugt. Eine einzige sichtbare Nutzungsanzeige bis Zugende genügt. Die Ausnahme zur Abschaltung muss vor Produktion mit dem Wartungsvertrag abgestimmt werden.

## Weitere Beobachtungen im laufenden Zug

| Karten | Was verloren gehen kann | Empfehlung |
| --- | --- | --- |
| MW-R59 Rückholfaden, MW-C76 Austauschlager | Dem Ersatzteil sieht man sein Alter nicht an. | Frische Teile quer, einsatzbereite aufrecht. Beim Austauschlager prüfen, ob der reguläre Zugbeginn die Altersbedingung bereits ersetzt. Gleichzeitige Auslöser beachten. |
| MW-R19 Dr. Imanis Hinterhofwerkstatt, MW-R37 Wieder am Netz, MW-C77 Notbetrieb | Wurde das erste Ereignis bereits verbraucht, bevor die Quelle ins Spiel kam? Mehrere Kopien dürfen keinen neuen ersten Zeitpunkt erzeugen. | Für R37 und C77 möglichst dasselbe sichtbare Wartungszeichen verwenden. Bei R19 die erste Programminstallation aus der Hand getrennt behandeln. Einmal pro Exemplar wäre eine Regeländerung. |
| MW-C02, C51, C53, C64, MW-R52, R54, R64, Restpostenbörse, Elster | Erste Überlastung, erste Entwicklung im Fort, erster Tag, erster erfolgloser Run auf das Fort, erster Schaden, erster Erfolg, erste Wiederinstallation oder eine Nutzung. | Bei offen ausliegender Quelle die verbrauchte Gelegenheit markieren, auch wenn der optionale Bonus abgelehnt wurde. „Erstes Ereignis“ und „einmal nach Wahl“ unterscheiden. C51 und C64 gelten fortbezogen. Bei später Installation oder spätem Rez bleiben echte Rückfragen möglich. |

## Im Run und über mehrere Aktionen

| Karten | Befund und kleinster praktikabler Eingriff |
| --- | --- |
| MW-C73 Revisor | Die letzte Passage betrifft genau das vorige ICE, auch wenn es verdeckt blieb oder umgangen wurde. Wenn es dafür einen eigenen Marker braucht, lieber den zweiten Effekt auf den sichtbaren Zustand eines benachbarten ICE beziehen. |
| MW-C39 Atlas, MW-C23 Stellwerk, MW-C48 Kreuzkupplung | Im Entwurf erhält ein hineingetauschtes ICE sofort den Bonus und ein wegbewegtes verliert ihn. Im spielbaren Bestand behalten die bei Aktivierung bestimmten ICE den Bonus bei einem Wechsel des Forts. |
| MW-C65 Einzelabfertigung, MW-R22 Du warst nie hier, MW-R24 Auszahlung | Wirkungen bestehen nach Trash oder Entfernung fort. Einen Hinweis beim angegriffenen Fort bis Runende liegen lassen. Die Karte selbst muss in der korrekten Zone bleiben. Bei R22 ausdrücklich klären, wie gleichzeitig eintreffende Tags aus Aktentresor behandelt werden. |
| MW-C22 Sicherheitszone, MW-C21 Lastregler, MW-R44 Kavitation, MW-R68 Ungeeichter Prüfadapter, Möbius, Lazarus IX | Das erste Ereignis oder die Nutzung gilt für einen Run. Bei Möbius zählt die erste Begegnung auch dann, wenn die betreffende Subroutine gebrochen wurde. Bei Lazarus zählt der erste drohende Verlust auch bei Verzicht. Für die Sicherheitszone gilt die gemeinsame Grenze. |
| MW-R35 Bis es raucht, MW-R74 Wo ist die Lieferung? | Die Prep bis Runende sichtbar lassen und den erfüllten Auslöser beziehungsweise das gewählte Ersatzteil kennzeichnen. Eine bereits überlastete Karte allein belegt den Auslöser von R35 nicht. |
| MW-C72 Vorschaltrelais, MW-C74 Notsteg, MW-R66 Puls L-2 | Zielkarte statt Position markieren. Bei Puls kann die Messung über mehrere Züge offenbleiben. Vereinfachung durch sofort anschließenden Run erwägen. |
| Geisterstadt | Für jedes ausgegebene Markerpaar einen sichtbaren Umgehungsmarker auf den Run legen. Nicht verbrauchte Umgehungen verfallen am Runende. |
| Prometheus, Tribunal, MW-R32 Narkose, MW-R44 Kavitation, MW-R77 Fremdwartung | Den vollständigen Bruch vor dem Abräumen der Begegnung feststellen. Prometheus muss selbst alle Subroutinen gebrochen haben. Mehrere Brecher und übersprungene ICE sind die kritischen Fälle. |
| Die zweite Wirbelsäule | Die Zusatzaktion kann ein ganzer Run sein. Schaden darin liegt vor der anschließenden Überlastung. Wartung und Wiederherstellung im abgeschalteten Zustand sind zusätzlich offen. Vereinfachung prüfen, bei der die Überlastung unmittelbar als Kosten bezahlt wird. Dann kann schon der zusätzliche Run die Karte wiederherstellen. |
| MW-C24 Kalibrierstation | Die beim Rezzen gewählte Sorte gilt dauerhaft. Drei Symbole zum Markieren der Wahl vermeiden eine lange Gedächtnisaufgabe. |

## Bewertung für die nächste Runde

Die zehn Änderungen benötigen keinen neuen Rückblick auf einen früheren Zug. Mika Nolls Entwicklungsmarker und die Credits des Koffers zeigen ihren Zustand direkt. Die größte neue Merklast entsteht durch MW-R22 nach dem Trash und MW-C22 bei mehreren Zugriffen. MW-R37 und Revisor behalten bereits vorhandene Rückblicke.

**Nächste Gegenprobe.** Prüfe MW-C30 gegen einen einzelnen teuren Kontakt, eine verdeckte Ressource und eine Hand ohne sinnvolles Trashziel. Bei MW-C50 und der zweiten Wirbelsäule besonders auf zusätzliche Aktionen und vorzeitige Wertungen achten. Die übrigen Karten sind überwiegend mit normalen offenen Markern, geordnetem Abhandeln oder einem kurzen Hinweis bis Runende handhabbar. Die Prüfung deckt keine echte Tischpartie ab.

Für eine Gegenprobe mitten im Zug pausieren, die andere Seite die noch gültigen Effekte erklären lassen und erst dann fortsetzen. Besonders aussagekräftig sind eine spät gezogene Operation, ein zweimal angegriffenes Fort, ein ausgetauschtes ICE und ein getrashter Schutz mit fortbestehender Wirkung.
