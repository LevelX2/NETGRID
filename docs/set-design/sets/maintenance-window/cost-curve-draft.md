# Wartungsfenster – Entwurf für 166 Karten

Historischer Entwurf. Den heutigen Kartenbestand beschreibt der [Setbrief](brief.md).

Stand 18.12.2026 · Grunddesign zur Prüfung · keine Produktionsfreigabe

Ausgangspunkt sind die 154 Karten im [CardSpec-Index](../../../../packages/cards/src/generated/card-spec-import-index.ts) bei Git-Stand `9244c07545`. 92 bleiben unverändert. Die folgenden 62 Änderungen und 12 neuen Karten bilden gemeinsam den Vorschlag. Für bestehende Karten gelten alle unerwähnten Werte, Bedingungen und Regeln ihrer CardSpec weiter. Neue Namen sind Arbeitstitel. Die Vergleiche sind theoretisch, Spieltests stehen aus.

Der [Funktionsvergleich aller sechs Sets](functional-comparison.md) stellt
diesem Entwurf den spielbaren Bestand gegenüber und nennt offene Fragen
zu Spielfluss, Rabatten und Gegenmaßnahmen.

Die [Tischprüfung und Namensredaktion](tabletop-review.md) erläutert die übernommenen
Vereinfachungen. Alle sieben Einzelentscheidungen dieser Runde sind getroffen.
Die [Subtypprüfung aller 166 Karten](subtype-review.md) dokumentiert die neun übernommenen Typänderungen, die Doppel-Prep MW-R70 und die offenen Alternativen.

## MW-C36 · Nemesis-Abwehrzentrale / Nemesis Defense Center

**Datenknoten · Anlage · Rezkosten 2 · Trashkosten 3 · nicht einzigartig**

Nach einem erfolgreichen Run darfst du vor dem ersten Zugriff 1 Verschleißmarker auf ein gerezztes ICE mit mindestens 1 Stärke legen, das das angegriffene Datenfort schützt. Falls du das tust, wähle eines:

- Der Runner verliert 2 Credits.
- Aufspüren 3. Bei Erfolg erhält der Runner 1 Tag.

*„Danke für Ihren Besuch. Wir wissen jetzt, wo wir Sie finden.“*

Die Zentrale überwacht HQ, F&E, Archiv und alle Nebenforts unabhängig von ihrem Installationsort. Es gelten die normalen Rezfenster. Jede bei Runerfolg bereits gerezzte Zentrale darf einmal reagieren. Prüfe für jedes Exemplar die aktuelle Stärke erneut. Ohne geeignetes ICE am angegriffenen Fort entfällt die Reaktion.

## Kostenverteilung

Von 166 Karten haben 154 feste Spiel-, Installations- oder Rezkosten. Die 12 Agenden bleiben außerhalb der Berechnung. 39 Karten kosten 0 Credits (25,3 %). Davon entfallen 18 auf die Korp (18 von 71, 25,4 %) und 21 auf den Runner (21 von 83, 25,3 %). Der Durchschnitt beträgt 2,73 Credits.

| Credits | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Karten | 39 | 22 | 27 | 20 | 16 | 9 | 6 | 5 | 2 | 3 | 0 | 2 | 2 | 0 | 0 | 1 |

Bei leerer Kasse liefern MW-C27 und MW-R26 jeweils zwei Karten ohne Voraussetzung. MW-C34 bringt auch ohne ICE Geld. MW-R58 lässt sich kostenlos vorbereiten, benötigt zum Brechen aber weiterhin 2 Credits. Die Quote allein sagt daher wenig über einzelne Hände aus.

## Änderungen am Bestand

### 23 Vergünstigungen auf 0 Credits

| Kennung | Karte | Credits | Vorgeschlagene Fassung oder Änderung |
| --- | --- | --- | --- |
| MW-C16 | Altes Serverrack / Old Server Rack | 2 → 0 | Die Einzigartigkeit entfällt. Lege beim Rezzen 3 Credits aus der Bank auf diese Karte. Du darfst diese Credits nur für die Rezkosten deiner ICE verwenden. Sobald keine Credits mehr auf dieser Karte liegen, trashe sie. *„Nicht entsorgen. Netzteil geht noch.“* |
| MW-C27 | Wir brauchen Verstärkung / Send Backup | 1 → 0 | Ziehe 2 Karten. Falls du mindestens 1 eigene installierte überlastete Karte hast, ziehe 2 weitere Karten. |
| MW-C32 | Einmal durchwischen | 1 → 0 | Im zweiten Modus ziehe 2 Karten und lege danach 1 Karte aus HQ verdeckt unter F&E. Der Virusmodus bleibt erhalten. |
| MW-C34 | Sicherheit zahlt sich aus | 1 → 0 | Erhalte 2 Credits. Falls du mindestens 1 installiertes ungerezztes ICE hast, erhalte stattdessen 4 Credits. |
| MW-C70 | Mika Noll, Pfändungsdienst / Mika Noll, Repo Agent | 1 → 0 | Datenknoten mit Hinterhalt. Vor und nach dem Rezzen entwickelbar. Beim Zugriff auf die installierte Karte darfst du alle Entwicklungsmarker von ihr entfernen, auch ungerezzt. Der Runner verliert je entferntem Marker 2 Credits, soweit vorhanden. Für 1 Aktion wirfst du 1 ICE aus HQ ab und erhältst 3 Credits. |
| MW-C63 | Ersatz laut Stückliste | 1 → 0 | Nur Spielkosten senken. Subtyp, Austausch und Zahlung für den Ersatz bleiben erforderlich. |
| MW-C76 | Austauschlager | 1 → 0 | Nur Rezkosten senken. Vorbereitung und Installationsrabatt bleiben erhalten. |
| MW-C57 | Einsatzprotokoll | 1 → 0 | Erhalte 2 Credits. Falls mindestens 1 eigenes ICE einen Verschleißmarker hat, darfst du Aufspüren 3 durchführen. Bei Erfolg erhält der Runner 1 Tag. |
| MW-C31 | Tessa Ried, Disposition | 1 → 0 | Sieh dir für 1 Aktion die obersten 3 Karten von F&E an, ordne sie beliebig oben an und ziehe 1 Karte. |
| MW-C20 | Kaltarchiv | 2 → 0 | Anlage statt des Subtyps `node`. Die Überlastungsfähigkeit kostet 2 Credits. Archivaktion und Wartung bleiben erhalten. |
| MW-C67 | Rückrufcontainer | 2 → 0 | Für 1 Aktion und Selbsttrash erhältst du 2 Credits. Die Hardwarefalle bleibt erhalten. |
| MW-R26 | Unter der Ladentheke / Under the Counter | 1 → 0 | Ziehe 2 Karten. Du darfst danach 1 Hardwarekarte aus deiner Hand vorzeigen. Tust du das, erhalte 1 Credit und ziehe 1 weitere Karte. |
| MW-R24 | Auszahlung | 1 → 0 | Für den vollständigen Zugriffsverzicht erhältst du 3 Credits. Entferne die Prep wie bisher beim Spielen aus dem Spiel. |
| MW-R27 | Spurenverwischung | 1 → 0 | Entferne bis zu 2 Tags. |
| MW-R45 | Koffer für alle Fälle | 1 → 0 | Lege bei Installation 2 Wartungscredits auf die Hardware. Nutze sie nur für normale Wartungsaktionen. Würdest du Fleischschaden erleiden, darfst du den Koffer trashen, um 1 davon zu verhindern. Trashe ihn sofort, sobald er leer ist. Kein Kartenzug. |
| MW-R60 | Belegschaftskasse | 1 → 0 | Lege bei Installation 8 Credits auf die Ressource. Nimm weiterhin bis zu 3 pro Aktion. |
| MW-R63 | Reißleine / Ripcord | 1 → 0 | Installiere diese Ressource verdeckt. Würdest du während eines Runs einen Tag erhalten, darfst du sie trashen. Vermeide dann 1 dieser Tags und beende den Run. Der Kartenzug entfällt. |
| MW-R07 | Bruchlinie | 2 → 0 | Selbsttrash senkt die Stärke des aktuellen ICE für diese Begegnung um 2. |
| MW-R34 | Briefkasten Null | 2 → 0 | Die Überlastungsaktion zieht 3 Karten. Der Handgrößenbonus und die Wartung bleiben erhalten. |
| MW-R58 | Blindstecker | 1 → 0 | Nur Installation vergünstigen. Der einmalige Bruch ohne Stärkevergleich kostet weiterhin 2 Credits und Selbsttrash. |
| MW-R67 | Pico T-5, Sortierkartusche | 1 → 0 | Prüfe bei Installation die obersten 4 Karten des Stacks. Hardwareauswahl und Ablage der übrigen Karten unter dem Stack bleiben erhalten. |
| MW-R74 | Wo ist die Lieferung? | 1 → 0 | Führe einen Run durch. Erhalte bei Erfolg 2 Credits. Du darfst dann 1 offenes Ersatzteil [verwerten](brief.md#ersatzteile-verwerten-im-entwurf), um 1 zusätzlichen Credit zu erhalten. |
| MW-R75 | Sita Linkchip / Sita Link Chip | 2 → 0 | Für 0 Credits Basislink 1, für 2 Credits +1 Link. Pro Aufspürversuch nur eine Basislinkkarte. |

### 7 Vergünstigungen auf 1 Credit

| Kennung | Karte | Credits | Vorgeschlagene Fassung oder Änderung |
| --- | --- | --- | --- |
| MW-C47 | Mara Voss, Außendienst | 2 → 1 | Nur Rezkosten senken. Die Reparatur kostet weiterhin 1 Aktion und 2 Credits. |
| MW-C23 | Stellwerk | 2 → 1 | Nur Rezkosten senken. Jede Verschiebung kostet weiterhin 2 Credits. |
| MW-C62 | Servicebucht | 2 → 1 | Nur Rezkosten senken. Das ICE muss weiterhin als Ersatzteil aus dem Archiv vorbereitet werden. |
| MW-R43 | Dr. Keens Diagnose | 2 → 1 | Nur Installation vergünstigen. Der Stärkebonus setzt weiterhin Verschleiß voraus. |
| MW-R59 | Rückholfaden | 2 → 1 | Nur Installation vergünstigen. Archivrun, Wartezeit und Installationsaktion bleiben erhalten. |
| MW-R66 | Puls L-2, Logikanalysator | 2 → 1 | Nur Installation vergünstigen. Die Messung kostet weiterhin 1 Aktion und 1 Credit. |
| MW-R77 | Fremdwartung | 2 → 1 | Unmittelbar nach Abschluss einer normalen Wartungsaktion darfst du Fremdwartung trashen, um 2 Verschleißmarker auf 1 gerezztes ICE deiner Wahl zu legen. Ersetzt die bisherige Fähigkeit vollständig. |

### 13 höhere Investitionen

| Kennung | Karte | Credits | Vorgeschlagene Fassung oder Änderung |
| --- | --- | --- | --- |
| MW-C06 | Boreas | 3 → 5 | Als äußerstes ICE weiterhin +3 Stärke. Subroutinen in Reihenfolge → Runner verliert bis zu 2 Credits. → Beende den Run. → Beende den Run. |
| MW-C44 | Sanduhr | 3 → 5 | → Runner verliert 1 verbleibende Aktion, falls möglich. → Korp wählt zwischen dem Verlust von bis zu 2 Runnercredits und Überlastung zum Beenden des Runs. Wartung bleibt bei 1 Aktion und 2 Credits. |
| MW-C22 | Sicherheitszone | 3 → 5 | Andere Datenknoten und Upgrades auf diesem Fort kosten beim Zugriff 3 Credits mehr zum Trashen. Wenn der Runner in einem Run erstmals eine andere installierte Karte auf diesem Fort trasht, darfst du 1 Credit zahlen, um 1 Netzwerkschaden zu verursachen. Nur einmal pro Run über alle Exemplare. |
| MW-C18 | Helix R-4 | 3 → 6 | Für 1 Aktion erhältst du 3 Credits. Die Obergrenze des Rezrabatts durch Überlastung und Derezzen eines ICE an einem anderen Fort steigt auf 7 Credits. |
| MW-C48 | Kreuzkupplung | 3 → 4 | Der Tausch der beiden gerezzten ICE bei Runbeginn kostet 1 Credit. |
| MW-C24 | Kalibrierstation | 2 → 4 | Höchstens 1 Kalibrierstation pro Fort. Wähle beim Rezzen Mauer, Wächter oder Code-Tor. ICE dieser Sorte kostet auf diesem Fort beim Rezzen 2 Credits weniger, mindestens 0. Zu Beginn deines Zuges darfst du 1 Verschleißmarker von 1 ICE dieser Sorte auf diesem Fort entfernen. |
| MW-C36 | Nemesis-Abwehrzentrale | 0 → 2 | Ersetzt die Operation „Danke für Ihren Besuch“ vollständig. Der Datenknoten reagiert auf erfolgreiche Runs und bringt der Korp kein Geld. Vollständiger Kartentext oben. |
| MW-R15 | Wechselschacht | 3 → 5 | +1 maximale Handgröße. Beim Installieren über die Überlastungsfähigkeit zahlst du 3 Credits weniger, mindestens 0. Der Handgrößenbonus entfällt bei Überlastung bis zur Wartung. Das löst keinen sofortigen Abwurf aus. |
| MW-R44 | Kavitation | 3 → 5 | Die 2 Verschleißmarker kosten keine Credits mehr. Vollständiger Bruch, Passage und Begrenzung auf einmal pro Run bleiben erhalten. |
| MW-R04 | Nachtschwalbe | 3 → 6 | 1 Credit pro Wächter-Subroutine. 1 Credit für +1 Stärke in dieser Begegnung. Überlastung und 1 Credit brechen bis zu 2 Wächter-Subroutinen ohne Stärkevergleich. Wartung unverändert. |
| MW-R14 | Vesper H-4 | 3 → 4 | Behalte +4 maximale Handgröße. Würdest du Netzwerkschaden erleiden, darfst du diese Hardware trashen, um bis zu 3 davon zu verhindern. |
| MW-R38 | Die Wände haben Ohren | 3 → 4 | Beim Verzicht auf sämtliche Zugriffe nach erfolgreichem Archivrun siehst du alle HQ-Karten privat an und erhältst 2 Credits. |
| MW-R19 | Dr. Imanis Hinterhofwerkstatt | 2 → 4 | Das erste in jedem eigenen Zug aus der Hand installierte Programm kostet 3 Credits weniger, mindestens 0. Der Rabatt gilt über alle Exemplare zusammen nur einmal. |

### 16 Funktionsänderungen bei unveränderten Kosten

| Kennung | Karte | Credits | Vorgeschlagene Fassung oder Änderung |
| --- | --- | --- | --- |
| MW-C19 | Aktentresor | 2 → 2 | Datenknoten mit Hinterhalt. Die Ziehaktion entfällt. Greift der Runner auf den installierten Aktentresor zu, darfst du auch ungerezzt 2 Credits bezahlen, um ihm 2 Tags zu geben. Überlastung zum Austausch von bis zu 2 HQ-Karten vor dem ersten HQ-Zugriff und Wartung bleiben erhalten. |
| MW-C30 | Wir kennen deine Freunde / We Know Your Friends | 2 → 2 | Graue Operation. Wähle einen der folgenden Effekte. • Trashe 1 offen installierte Ressource des Runners mit dem Subtyp Kontakt oder Cyberpunk deiner Wahl. • Sieh dir die Hand des Runners an. Die bisherige Runbedingung entfällt. |
| MW-C37 | In einem Aufwasch | 0 → 0 | Wähle 1 oder 2 verschiedene eigene installierte überlastete Karten mit gedruckten Wartungscreditkosten. Bezahle deren Summe ohne Kostenänderungen. Entferne ihre Überlastungsmarker. Hast du so 2 Karten wiederhergestellt, darfst du 1 Verschleißmarker von 1 eigenen ICE entfernen. Der Kartenzug entfällt. |
| MW-C39 | Atlas | 5 → 5 | **Überlastung bei Runbeginn auf diesem Fort**<br>Jedes andere ICE an diesem Fort hat für diesen Run +3 Stärke.<br>→ Beende den Run.<br>**Wartung:** 1 Aktion + 3 Credits. |
| MW-C50 | Kern & Söhne | 3 → 3 | Fülle beim Rezzen und zu Beginn deines Zuges das Guthaben dieser Karte auf 2 Credits auf. Du darfst es nur für die Grundaktion Entwickeln verwenden. **Überlastung:** Zahle zu Beginn deines Zuges 2 Credits und verzichte auf deine erste Aktion. Lege 2 Entwicklungsmarker auf 1 eigene, bereits zu Zugbeginn installierte entwickelbare Karte. **Wartung:** 1 Aktion und 2 Credits. |
| MW-C60 | Stichprobe | 3 → 3 | Freie Position bei normaler Installation aus HQ bleibt. → Wirf einen W6. Bei 1–3 erhältst du 2 Credits. Bei 4–6 verursache 2 Netzwerkschaden. → Beende den Run. |
| MW-C73 | Revisor | 3 → 3 | Wächter, AP. Freie Position bei normaler Installation aus HQ bleibt. → Verursache 1 Netzwerkschaden. → Beende den Run, falls bei der letzten ICE-Passage dieses Runs vor dieser Begegnung mindestens 1 Subroutine ausgeführt wurde. Ungerezztes oder umgangenes ICE zählt als Passage ohne ausgeführte Subroutine. |
| MW-R22 | Du warst nie hier | 2 → 2 | Wenn du während deines Runs einen oder mehrere Tags erhältst, darfst du diese Ressource trashen, um genau 1 Tag zu entfernen. Der Kartenzug entfällt. |
| MW-R37 | Wieder am Netz | 2 → 2 | Unmittelbar nach deiner ersten abgeschlossenen normalen Wartungsaktion im eigenen Zug darfst du ohne zusätzliche Aktion einen Run beginnen. Nur einmal pro Zug über alle Exemplare. Der Kartenzug entfällt. |
| MW-C45 | Rechenzeit zu vermieten | 2 → 2 | Zu Beginn des Runnerzugs lege 2 Credits aus der Bank auf diese Karte. Nach jedem erfolgreichen Run auf dieses Fort entferne alle Credits von dieser Karte. Zu Beginn deines Zuges nimm alle Credits von ihr in deinen Vorrat. |
| MW-R36 | Falsch zugestellt | 0 → 0 | Nur spielbar, wenn die Korp mindestens 2 Credits hat und mindestens 1 ihrer installierten ICE ungerezzt ist. Sie verliert 2 Credits. Du erhältst 2 Credits. |
| MW-R47 | Lena zahlt pünktlich | 1 → 1 | Wenn du einen Run beginnst und auf Lena keine Credits liegen, lege 1 Credit aus der Bank auf sie. Zu Beginn deines Zuges nimm diesen Credit in deinen Vorrat, falls vorhanden. |
| MW-R42 | Leibwächter | 5 → 5 | 1 Credit: Brich 1 Wächter-Subroutine.<br>2 Credits: +2 Stärke für diese Begegnung.<br>**Überlastung:** 1 Credit: Verhindere während deines Runs das Trashen eines deiner installierten Programme.<br>**Wartung:** 1 Aktion + 2 Credits. |
| MW-R48 | Nur eine Kleinigkeit | 0 → 0 | Erhalte 1 Credit und ziehe 1 Karte. Du darfst 1 eigene überlastete Karte kostenlos warten. |
| MW-R62 | Spindel S-2 | 4 → 4 | Immer wenn du Hardware installierst, erhält Spindel S-2 bis Zugende +2 Stärke. 1 Credit: Brich 1 Code-Tor-Subroutine. 1 Credit: +1 Stärke für diese Begegnung. |
| MW-R70 | Frisch zusammengesteckt / Freshly Rigged | 1 → 1 | Prep – Double. Installiere 1 Programm oder 1 Hardwarekarte aus deiner Hand. Führe anschließend einen Run auf HQ oder F&E durch. Greife bei Erfolg auf 2 zusätzliche Karten zu. *(Doppel-Prep: Das Ausspielen kostet 2 aufeinanderfolgende Aktionen statt 1.)* |

Die Installation durch MW-R70 kostet die üblichen Installationscredits und keine weitere Aktion. Nach einer Umleitung gelten die zusätzlichen Zugriffe am tatsächlich erfolgreich angegriffenen Fort, soweit dort möglich.

### 1 sprachliche Änderung bei unveränderter Wirkung

| Kennung | Karte | Credits | Neuer Kartentext |
| --- | --- | --- | --- |
| MW-R53 | Splitterfänger | 2 → 2 | +2 maximale Handgröße.<br>**Überlastung:** Wenn du Netzwerk- oder Fleischschaden erleiden würdest, verhindere bis zu 2 davon.<br>**Wartung:** 1 Aktion + 1 Credit. |

### 2 reine Subtypänderungen

| Kennung | Karte | Credits | Änderung |
| --- | --- | --- | --- |
| MW-R17 | Ein paar gute Kunden | 4 → 4 | Ressource, Kontakt. Damit ein weiteres mögliches Ziel für MW-C30. |
| MW-R30 | Flankenangriff | 2 → 2 | Prep, Sabotage. |

## Abgrenzung der sechs überarbeiteten Bestandsentwürfe

| Karte | Vergleich | Entscheidung und offene Prüfung |
| --- | --- | --- |
| MW-C27 | Jahresgespräche (Originalset 282) | Zwei oder vier Karten statt konstant drei. Prüfen, ob absichtlich aufgeschobene Wartung zu viel Kartennachschub erzeugt. |
| MW-R26 | Jack ’n’ Joe (Originalset 095) | Die dritte Karte und das Geld kosten Information. Prüfen, ob dieselbe vorgezeigte Hardware mehrere Kopien zu zuverlässig aufwertet. |
| MW-R63 | Sündenbock (Originalset 161), Entbehrlicher Verwandter (Proteus P140) | Verdeckter Schutz ohne Creditkosten kostet den laufenden Run. Die Alternativen bleiben auch außerhalb eines Runs einsetzbar. |
| MW-C34 | Effizienzexperten (Originalset 290) | Ohne ungerezztes ICE schwächer, mit ICE stärker. Gemeinsame Verfügbarkeit beider Einnahmequellen prüfen. |
| MW-C24 | Stadtnetz Jerusalem (Originalset 360), Datenmaurer (Originalset 317) | Die Sortenwahl bestimmt Rabatt und Reparatur. Die Vergleichskarten stärken Mauern auch ohne Verschleiß. Kumulierte Rabatte prüfen. |
| MW-C22 | Stadtnetz New Galveston (Originalset 362), Mother Hen (Chrysalid Matrix CM-C015) | Der erste Trash einer anderen installierten Karte kann Netzwerkschaden auslösen. Zusammen mit Bitte ausweisen und Hinterhalten die Gesamtkosten des Zugriffs prüfen. |

## Sechs neue Korp-Karten

### Jormungand · Mauer · Rez 15 · Stärke 10

Zu Beginn deines Zuges darfst du Jormungand ganz nach außen an ein anderes Fort verschieben. Du darfst das unmittelbar dahinter installierte ICE mitnehmen und unmittelbar hinter Jormungand installieren. Lege für jedes bewegte ICE einschließlich Jormungand 2 Verschleißmarker auf Jormungand.

- → Beende den Run.
- → Beende den Run.
- → Beende den Run.

Reparatur kostet 1 Aktion und 3 Credits und entfernt alle Verschleißmarker von Jormungand.

Gletscher (Classic C011) und Wasserspeier (Chrysalid Matrix CM-C028) reagieren bei Runbeginn. Hier plant die Korp vorab und bezahlt den Transport des zweiten ICE mit insgesamt 4 Verschleißmarkern. Prüfen, ob eine anschließende Reparatur diese Entscheidung zu billig macht.

### Tribunal · Wächter, Killer, AP · Rez 11 · Stärke 6

- → Der Runner wählt 1 eigenes installiertes Programm und trasht es.
- → Der Runner wählt 1 eigene installierte Hardware und trasht sie.
- → Verursache 2 Netzwerkschaden.
- → Beende den Run.

Bricht der Runner in einer Begegnung alle Subroutinen dieses ICE, erhält es danach 2 Verschleißmarker. Anders als bei Tausendfüßler (MW-C15) bestimmt der Runner die Verluste. Vollständiges Brechen erleichtert spätere Angriffe.

### Möbius · Code-Tor, Deflector · Rez 9 · Stärke 5

- → Der Runner verliert bis zu 2 Credits.
- → Nur bei der ersten Begegnung mit diesem Möbius im laufenden Run muss der Runner ausstöpseln oder diesen Run vor dem äußersten ICE desselben Forts fortsetzen. Beim Zurückspringen endet die aktuelle Begegnung sofort. Überspringe die verbleibende Subroutine dieser Begegnung.
- → Beende den Run.

Im Gegensatz zu Vakuumverbindung (Originalset 275) und Stadtnetz von Shanghai (Repeat Intrusion Patterns RIP-C076) ist der Rücksprung vorhersehbar und gezielt brechbar. Prüfe getrennt den zweiten Besuch, zwei Exemplare und Möbius als einziges ICE.

### Schrottfresser · Wächter, Killer · Rez 7 · Stärke 3

Lege beim Rezzen bis zu 4 ICE aus dem Archiv offen unter Schrottfresser. Jedes davon gibt ihm +1 Stärke.

- → Du darfst 1 darunter liegendes ICE aus dem Spiel entfernen, um 1 installiertes Runnerprogramm deiner Wahl zu trashen.
- → Beende den Run.

Verlässt Schrottfresser die Installation, lege die verbliebenen ICE offen ins Archiv. Jedes verbrauchte ICE schwächt ihn und fehlt als Ersatzteil für Servicebucht (MW-C62).

### Wir bauen das Netz neu · Operation · Kosten 8

Verteile bis zu 4 eigene installierte ICE in beliebiger Reihenfolge auf bestehende eigene Forts. Zahle keine Installationskosten. Der Rezstatus bleibt dabei erhalten. Entferne alle Verschleißmarker von diesen ICE. Danach darfst du 1 dieser ICE für 6 Credits weniger rezzen, mindestens für 0 Credits.

Frisches Blut (Originalset 294) und Mikromanagement von oben (Chrysalid Matrix CM-C032) tauschen Positionen. Hier kann die Korp auch die Anzahl der ICE pro Fort ändern. Das rechtfertigt zusammen mit Reparatur und Inbetriebnahme den höheren Preis. Kombination mit weiteren Rezrabatten prüfen.

### Restpostenbörse · Datenknoten, Transaktion · Rez 0 · Trash 3

Einmal pro Zug darfst du für 1 Aktion 1 Karte aus HQ abwerfen, 2 Credits erhalten und 1 Karte ziehen. Die Börse finanziert den nächsten Zug und füllt das Archiv für Schrottfresser. Mika Noll (MW-C70) verlangt dafür ausdrücklich ICE und zahlt 3 Credits ohne Kartenzug.

## Sechs neue Runnerkarten

### Prometheus · Programm, ICE-Brecher · Installation 12 · 3 MU · Stärke 5

Für 1 Credit brichst du 1 Subroutine eines beliebigen ICE. Für 1 Credit erhält Prometheus +2 Stärke für diese Begegnung. Hast du mit Prometheus sämtliche Subroutinen eines ICE gebrochen, lege am Ende dieser Begegnung 1 Verschleißmarker darauf.

Bartmoss' Gedenkbrecher (Originalset 005) ist günstiger und riskiert Selbstzerstörung. Hier amortisiert sich die Investition durch wiederholte Angriffe. Den Verschleiß zusammen mit Kavitation und Fremdwartung prüfen.

### Geisterstadt · Programm, Virus · Installation 9 · 2 MU

Nach jedem erfolgreichen Archivrun erhält Geisterstadt 1 Virusmarker. Gib zu Beginn eines Runs auf ein anderes Fort beliebig viele Markerpaare aus. Pro Paar darfst du bei der Annäherung 1 ICE in diesem Run umgehen.

Müllcontainerkamera (Chrysalid Matrix CM-R011) nutzt Archivbesuche zur Informationsgewinnung. Hier finanzieren sie einen Durchbruch. Die Wände haben Ohren (MW-R38) kann dieselben Runs zusätzlich belohnen.

### Elster / Magpie · Programm · Installation 7 · 2 MU

Einmal pro Zug darfst du ein anderes eigenes installiertes Programm beim Trashen offen als Ersatzteil hier ablegen, höchstens 3 gleichzeitig. Zu Beginn deines Zuges darfst du 1 davon ohne Aktion für 3 Credits weniger installieren, mindestens für 0 Credits. Verlässt das Lager die Installation, kommen die Teile in deine Ablage.

Rückholfaden (MW-R59) holt Programme nach einem Archivrun zurück. Das Lager fängt sie schon beim Verlust auf. Wiederholte Nutzung von Blindstecker und Bruchlinie prüfen.

### Lazarus IX · Hardware, Deck · Installation 11

+4 MU.

Lege bei der Installation 3 Notstrommarker auf Lazarus IX.

Entferne 1 Notstrommarker: Verhindere während eines Runs das Trashen eines deiner installierten Programme oder einer deiner installierten Hardwarekarten. Beende den Run.

*„Dreimal darfst du sterben.“*

Morrow M-4 (MW-R12) bietet den Speicher günstiger. Lazarus IX schützt wie die Rundumversicherung (Originalset 186) eine einzelne Karte. Jede Notabschaltung verbraucht einen Marker und beendet den Run. Die +4 MU bleiben auch ohne Marker erhalten.

### Die zweite Wirbelsäule · Hardware, Cybernetik · Installation 8 · Einzigartig

Zu Beginn deines Zuges darfst du ein Programm oder eine Hardwarekarte aus deiner Hand installieren, ohne eine Aktion dafür auszugeben.

**Überlastung:** Unmittelbar nach dieser Installation erhältst du 1 zusätzliche Aktion.

**Wartung:** 1 Aktion + 2 Credits.

Die üblichen Installationskosten bleiben fällig. Nur die Installation durch diese Fähigkeit eröffnet die freiwillige Überlastung. Nach einer Wartung im laufenden Zug entsteht kein neuer Zugbeginn. Anders als bei Gottesanbeterin (Originalset 171) und Lucidrine-Tropfinfusion (Proteus P144) hängt die Zusatzaktion von der Installation ab. Prüfen, wie oft Nur eine Kleinigkeit (MW-R48) die Wartung übernimmt.

### Dreibrücken / Three Bridges · Ressource, Ort · Installation 7

Zu Beginn deines Zuges lege aus der Bank je 2 Credits auf die drei Felder HQ, F&E und Archiv dieser Karte. Nach einem erfolgreichen Run auf eines dieser Forts nimm alle Credits vom entsprechenden Feld. Entferne am Ende deines Zuges alle verbliebenen Credits von Dreibrücken.

Lena zahlt pünktlich (MW-R47) belohnt schon den ersten Versuch. Dreibrücken zahlt sofort für unterschiedliche Zentralforts. Nach der Installation füllen sich die Felder erstmals zu Beginn des nächsten eigenen Zuges. Nebenforts bringen nichts. Die Selbsttrashregel entfällt. Prüfen, wie oft die erste Auszahlung bereits den zweiten Run finanziert.
