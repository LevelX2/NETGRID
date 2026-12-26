# NETGRID · Projektblatt · Chronik-Rework

Stand 26.12.2026 · [Umsetzungsplan](Umsetzungsplan.md) · [Startprompt für den neuen Chat](Startprompt.md) · [Fortschrittsvorlage](Fortschritt-Vorlage.md)

---

**In Planung.** Die Gesamtumstellung ist vorbereitet. Die Dokumentation allein startet weder die Umsetzung noch einen Dot-Auftrag. Für Integration, Push, Release und Deployment gelten die jeweiligen ausdrücklichen Aufträge.

**Ergebnis des Doppelreviews vom 26.12.2026.** CHR-01 erfasst die Ausgangsbasis und den Pilot D getrennt. Beim anschließenden Abgleich im gemeinsamen Arbeitsbranch sind neben den sieben bekannten Dateikonflikten die Typfehler im öffentlichen Ereignisvertrag zu behandeln.

## Ziel und Nutzen

Die Chronik soll öffentliche Spielereignisse vollständig, verständlich und über alle Mechaniken konsistent darstellen. Ablaufzuordnung, Fortschritt, Abschluss und das Sammeln unabhängiger Ergebnisse werden gemeinsam verarbeitet. Neue Karten verwenden bestehende Faktenarten; eigene Karten- oder Familienformatter sind nur bei belegter fachlicher Besonderheit nötig. Der Hauptnutzen ist bessere Wartbarkeit und weniger verlorene oder doppelte Ergebnisse. Weniger übertragene Daten oder kürzere Laufzeiten sind keine bereits nachgewiesenen Vorteile.

Dieses Blatt führt den Projektumfang und die Paketfolge. Die gültigen technischen Verträge bleiben in `docs/architecture/localization/engine-presentation-boundaries.md`, den betroffenen Paketregeln und `docs/runbooks/testing.md`. Reviews und Lieferberichte belegen jeweils ihren ausdrücklich genannten Commit; sie ersetzen keine aktuelle Abnahme.

## Ausgangsstand und Pilot

DOT-005 · [Draft-PR #66](https://github.com/LevelX2/NETGRID/pull/66) · Branch `codex/dot-005`. Zwei produktive Pilotfamilien sind umgesetzt: Angel Gibsons bezahlte private HQ-Einsicht und die Suche mit optionaler Installation des Ersatzteilkatalogs. Das ist noch keine vollständige Migration der Chronik.

Am Stand C (`ce13ac0f89`) bestanden 58 vorhandene Tests. Zusätzliche Gegenproben zeigten Ergebnisverluste. Claude ergänzte C1 und C2. Dot lieferte die Korrekturen für C1, C2 und D1–D3 im Space. Codex reproduzierte lokal 106 Fehler in 158 Gegenproben auf dem Ausgangsstand. Mit D bestanden alle 222 vereinbarten und 42 zusätzlichen Webtests sowie der Web-Typecheck.

**DOT-005 D ist lokal abgenommen und in PR #66 enthalten.** [Geprüfter Commit `c567325660`](https://github.com/LevelX2/NETGRID/commit/c5673256603a0b2fff241b18b2daed91aeacec91) · [Lokale Abnahme und Lieferbericht](https://github.com/LevelX2/NETGRID/pull/66#issuecomment-8078907178). Der PR ist **GELIEFERT**, offen und Draft. Beim Vergleich mit `origin/main` (`b7535d9ed8`) bestanden vor und nach D dieselben sieben Konfliktdateien. Der geprüfte Stand umfasst den PR-Branch. Ein späterer Abgleich erfordert eine gezielte Prüfung der Konfliktstellen.

Die Gesamtumstellung erfolgt in einem eigenen Worktree auf Basis des zum Start gewählten Stands. Die passenden Produktänderungen aus D und seinen Vorstufen fließen dort ein. Der Pilot bleibt als eigener Prüfstand erhalten. Ein vorgezogener Merge nach `main` ist nicht vorgesehen.

### Was beim Abgleich von Pilot D zu prüfen ist

**Stand vom 26.12.2026.** Der Vergleich von D (`c567325660`) mit `main` (`71b2b8307d`, nachgeprüft auf `8bcf8de266`) bestätigt sieben Konfliktdateien. Im Web betreffen sie den Angel-Gibson-Test, die Lokalisierung und die Chroniktypen. In der Engine betreffen sie Ereignisbau, Suchbeginn, Suchauswahl und Installation nach dem Ziehen.

**Zusätzlicher Typfehler ohne Textkonflikt.** Der [Sammler in D](https://github.com/LevelX2/NETGRID/blob/c5673256603a0b2fff241b18b2daed91aeacec91/apps/web/features/chronicle/model/chronicle-sequences.ts#L62) liest zweimal `stateHashAfter`. Die gezielte Typprüfung mit den zusammengeführten öffentlichen Typen meldet an beiden Stellen `TS2339`. Auf `main` bleibt der Hash im internen Journal und dient der Replayprüfung. Für die Spieleransicht gelten `historyRevision` und `eventId` aus `packages/shared/src/match-chronicle.ts`. Diese Grenze beim Abgleich erhalten und die Fälle aus CHR-03 zu Wiederholung und Undo gezielt prüfen. Die bisherige Abnahme gilt für den eigenständigen Pilotstand.

## Bestätigte Entscheidungen

- Die Zieloberfläche verwendet Stichpunkte: Kartenname beziehungsweise Quelle als Kopf, jedes öffentliche Ergebnis darunter als eigener Punkt. Einfache Ereignisse bleiben eine Zeile.

- Es soll nur eine Chronikdarstellung geben. Die Umschaltung „Kurz / Mit Details / Mit Regeln“ einschließlich der entsprechenden Optionen entfällt später.

- Zuerst müssen alle relevanten Ergebnisse in der neuen Darstellung vollständig sichtbar sein; erst danach dürfen die bisherigen Modi entfallen.

- Kleine, fachlich zusammengehörige Schritte werden einzeln getestet, geprüft und im gemeinsamen Arbeitsbranch committed.

- Nach jedem fachlichen Schritt und jedem Teilpaket prüft ein neuer, unabhängiger Subagent den konkreten Stand ausschließlich lesend. Bestätigte Mängel werden behoben und nachgeprüft.

- Die CHR-Kennungen bezeichnen Arbeitsschritte im selben Gesamtauftrag.

[Dokumentierte Darstellungsentscheidung](https://github.com/LevelX2/NETGRID/pull/66#issuecomment-7961450638). Die Entscheidung gilt als Ziel für Folgearbeit und erweitert Nacharbeit D nicht.

## Technisches Zielbild zur weiteren Ausarbeitung

**Navigation und Darstellung.** Zug, Run und Handlung strukturieren die beschlossene Einzelansicht. Ein Run-Kopf zeigt das angegriffene Fort, den offenen oder abgeschlossenen Zustand und das belegte Ergebnis. Zwei Runs auf dasselbe Fort bleiben unterscheidbar. Handlungen außerhalb eines Runs stehen direkt im Zug.

Die Quelle bildet den Kopf einer Handlung, darunter steht jede öffentliche Folge als eigener Punkt. Offene Auswahlen bleiben bis zum zugehörigen Ergebnis erkennbar. Reaktionen des Gegenübers bleiben eigenständig. Die bisherigen Detailstufen dienen nur dem Übergang bis CHR-14. Ergänzende Karteninformationen dürfen aufklappbar bleiben.

Die bevorzugte Richtung aus dem Claude-Review ist ein neutraler Ablaufumschlag mit öffentlichem Ursprung, Schritt, Status, Quelle und Spielseite. Ein Ereignis kann mehrere Ablaufbezüge tragen, etwa Abschluss A und Beginn B. Die fachlichen Ergebnisse werden als allgemeine typisierte Fakten auf Grundlage der vorhandenen öffentlichen Ergebnisstrukturen gesammelt. `resolvedEffects` ist dabei der erste zu prüfende gemeinsame Anschluss; ein zweites konkurrierendes Faktenvokabular soll vermieden werden.

Ein gemeinsamer Sammler erhält Quelle, Sichtbarkeit, Reihenfolge und tatsächliche Werte jeder unabhängigen Folge. Ein gemeinsamer Renderer übersetzt Faktenarten und stellt sie als Punkte dar. Gruppierung und Filterung hängen weder an Karten-IDs noch an übersetzten Texten. Lokalisierung bekommt vollständige öffentliche Fakten; sie leitet Spielregeln und Kosten nicht selbst ab. Eine neue Kombination bereits unterstützter Fakten soll ohne neuen Kartenformatter darstellbar sein.

**Reihenfolge der Verarbeitung.** Zuerst für den jeweiligen Empfänger den gültigen Verlauf bestimmen. Dann wiederholte Lieferungen klären, bevor ein Schritt Ereignisse zusammenfasst oder ausblendet. Anschließend Zug, Run, Handlung und einzelne Folgen zuordnen. Live und Replay verwenden dafür dieselbe Zuordnungslogik. Erst am Ende entstehen übersetzte Texte.

Dies ist ein **technischer Entwurf**, keine bereits vollständig implementierte oder abschließend freigegebene Spezifikation. Vor einer dritten Familie sind C3 (heute nur ein Ablaufbezug je Ereignis) und C4 (Familienwissen im Kern) zu bearbeiten. Die bisherige Aussage, eine weitere Familie brauche nur Faktenliste und Sprachvorlage, trifft auf den Pilotstand noch nicht vollständig zu.

## Abgrenzung

- Der Rework ändert Chronikverträge, nötige Producer-/Projektionsanschlüsse, Darstellung, Sprachvorlagen und ihre direkt betroffenen Prüfungen. Spielregeln, angebotene Aktionen und KI-Entscheidungen bleiben eigene Zuständigkeiten.

- Sichtgrenzen, deterministisches Replay, StateHash und die Originalereignisse bleiben verbindlich. Keine pauschale Verdichtung oder Löschung des technischen Journals und keine automatische Reparatur historischer Abläufe.

- Der Pilot erhält noch keine neue Listenoberfläche oder entfernten Modi. C3–C5, französische Gruppentitel, allgemeine Fakten und weitere Familien bleiben Folgearbeit.

- Bis zur ausdrücklichen Paketfreigabe keine Implementierung, Dot-Aktivierung, neue Branches/PRs, großen CI-Läufe oder Betriebsänderungen aus diesem Blatt ableiten.

## Kleine Folgepakete

Die folgenden Pakete legen die fachlichen Ergebnisse fest. Der [Umsetzungsplan](Umsetzungsplan.md) teilt sie nach Abhängigkeiten und Gegenproben auf. Für jedes weitere Teilpaket vor der Bearbeitung Basis, zuständige Dateien, Prüfung und Abnahmekriterien bestimmen.

### CHR-01 · Bestand und Migrationskarte

Für `main` und Pilot D je einen nachvollziehbaren Weg von der Engine bis zur sichtbaren Meldung erfassen. Ausgangspunkte sind `PublicEventPayload`, `resolvedEffects`, Choice-Progress, bestehende Formatter und Reviews. Vorverarbeitung, Zugkontext im Server, Live-Ausschnitt, Wiedereinstieg, Replay, Aktionshinweise, Kartenverweise, Einkommensgruppen und bisher nur in Details sichtbare Texte einschließen.

**Abnahme.** Jeder Pfad hat einen zuständigen Erzeuger und eine Darstellungsfunktion. Empfänger, Migrationsschritt und Gegenprobe sind benannt. Einfache Einzelereignisse bleiben eigenständig. Zusätzliche Wege werden als Teilpakete im selben Gesamtauftrag erfasst.

### CHR-02 · Zuggrenzen und Gruppen sprachunabhängig bestimmen

Nach CHR-01 die Fortschreibung von Zugnummer und Zugseite zwischen Server und Web vereinheitlichen. Die bekannte deutsche Textabfrage in der Projektion sowie die Erkennung von Zug- und Rungruppen über Beschriftungen durch strukturierte Merkmale ersetzen. Nur dadurch tatsächlich unbenutzte Altpfade zur Entfernung ausweisen.

**Aubrey · mit Engine und gerendertem Panel reproduziert.** Der Runner zahlt in Zug 2 mit `end_turn` für zwei Runs auf das Archiv. Der Server ordnet beide Runs bereits Korp-Zug 3 zu. Beim Zuklappen von Runner-Zug 2 bleiben im gerenderten Panel mit Live-Daten beide sichtbar, im Replay verschwinden beide. Der Befund gilt für beide Sichten in DE, EN und FR.

**Abnahme der Zuggrenze.** Beide Runs gehören zu Runner-Zug 2 und klappen in beiden Ansichten mit ihm ein. Gespeicherten und neu berechneten Kontext sowie einen Ausschnitt ab dem ersten Run vergleichen. Zahlung, wirklichen Zugabschluss, Abwurf am Zugende und erste Wirkungen des nächsten Zuges getrennt prüfen. `turnSerial` nach der Aktion allein ordnet die Folgen eines Übergangs nicht eindeutig zu.

**Abnahme der Schalter.** Im selben Runner-Zug einen Credit nehmen, HQ angreifen, abbrechen und wieder einen Credit nehmen. Die kontrollierte Eingabe erzeugte auf Französisch zwei gleichlautende Zugschalter. Erwartet werden in DE, EN und FR je ein Zug- und ein Run-Schalter. Ohne Run bleibt genau ein Zugschalter. Sprachwechsel dürfen Gruppierung, Filter, Klappzustand und sichtbare Ergebnisse nicht ändern. Die Wortwahl folgt in CHR-13.

### CHR-03 · Neutraler Ablaufvertrag mit mehreren Bezügen

Nach CHR-01 und fachlicher Prüfung des Vertragsentwurfs C3 und C4 lösen. Ereignis, Ablauf und einzelne Folge unterscheidbar binden. Öffentlicher Ursprung, Schritt, Status und Reihenfolge bleiben unabhängig von `family/data`. Die öffentliche `effectId` gilt innerhalb des Ursprungsereignisses. Beim Filtern dürfen sichtbare Effekte keine neue Identität erhalten.

**Mehrere Bezüge.** Ein natives Ereignis beendet A und öffnet B. Beide Übergänge erscheinen genau einmal. Dafür `creditGainReplacement.resolved` und `creditGainReplacement.opened` bei unterbrochenen Creditgewinnen prüfen. Zusätzlich zwei gleichzeitig beginnende Abläufe derselben Quelle unterscheiden. Fehlender Anfang, interne Lücke, verschachtelter Vorgang und abgebrochener Ablauf bleiben erkennbar.

**Wiederholung und Undo.** Eine identische Neuzustellung innerhalb des gültigen Verlaufs nur einmal auswerten. Widersprüchliche Angaben zur selben Identität sichtbar diagnostizieren. Nach Undo darf ein gültiger älterer Anfang mit einem neuen Ende verbunden sein. Die wiederverwendete Ereignisnummer darf den verworfenen Abschluss nicht zurückholen.

**Gegenprobe mit Gefälschten Startbefehlen.** Beim [nativen Ausspielen und Wählen des ersten ICE vor F&E](https://github.com/LevelX2/NETGRID/blob/c5673256603a0b2fff241b18b2daed91aeacec91/apps/web/features/chronicle/chronicle-forced-rez.test.tsx#L34) im Panel jeweils eine identische Kopie des ersten oder zweiten Ereignisses ergänzen. In D verschwand im ersten Fall das Ziel, im zweiten erschien eine zweite Zeile. Erwartet werden jeweils eine Zeile, eine Aktionsmarke und das konkrete ICE-Ziel. Zwei tatsächlich getrennte gleiche Aktionen bleiben erhalten. Die Wiederholung wurde künstlich eingefügt. Eine reguläre Doppellieferung des Servers ist damit nicht belegt.

### CHR-04 · Zahlungs- und Creditfakten

Nach CHR-03 Zahlungen aus Pool, Kartenguthaben, temporären Quellen und Bad-Publicity-Credits sowie unabhängige Gewinne und Verluste dem jeweiligen Vorgang zuordnen. Wiederkehrende Credits können bereits im Kartenguthaben enthalten sein. Ein Markerabgang kann dieselbe Zahlung belegen. Verdeckte Quellen bleiben geschützt. Aus zusammengefassten Beträgen keine Aufteilung auf einzelne Kartenkopien ableiten.

**Abnahme.** Eine Installation mit acht Poolcredits und zwei Kartencredits erzeugt keinen Gewinn. Eine wiederkehrende Zahlung mit Markerabgang zählt einmal. Ein zusätzlicher nativer Gewinn erscheint genau einmal, zwei eigenständige Gewinne in gleicher Höhe erscheinen beide. Den Publicity-Fall aus CHR-12 schon hier als Gegenprobe verwenden. Summen und Salden gezielt in Tests und Audits abgleichen. Keine pauschale Laufzeitprüfung je Aktion ergänzen.

### CHR-05 · Gemeinsamer Faktenrenderer und beide Piloten

Nach CHR-03/04 und fachlicher Prüfung der Spezifikation beide Pilotfamilien auf den gemeinsamen Vertrag und die Punktdarstellung umstellen. Den Nachweis zu C5 für den Ersatzteilkatalog bereits hier führen. Alle bisherigen Beschreibungsergebnisse zuordnen. Gruppierer und die für Ergänzungen zuständige Funktion kommen ohne Familienausnahmen aus. C1/C2 und D1/D2 bleiben behoben.

**Abnahme mit zwei Funden.** Im [Pico-Fall](https://github.com/LevelX2/NETGRID/blob/c5673256603a0b2fff241b18b2daed91aeacec91/tests/maintenance-window/spare-parts-catalogue/engine.test.ts#L250) bestätigten Engine und Replay die Installation und den Verbleib der anderen Karte auf der Hand. Im zusammengefassten Titel von D blieb dieser Verbleib offen. Die anschließende private Inspektion ist nur für den Runner sichtbar. Die öffentliche Suche ist damit abgeschlossen.

**Beispiel für die öffentliche Chronik**

**Ersatzteilkatalog**

- 1 Credit für die Suche bezahlt.

- Pico T-5 und F&E-Schnittstelle vorgezeigt und auf die Hand genommen.

- Stack gemischt.

- Pico T-5 kostenlos und ohne zusätzliche Aktion installiert.

- Die F&E-Schnittstelle bleibt auf der Hand.

**Prüfumfang.** Für beide Pilotfamilien offene und abgeschlossene Zustände, Verzicht und Abbruch aus beiden Sichten in DE, EN und FR mit nativem Verlauf und Replay vergleichen. Bei Angel Gibson bleibt die private HQ-Einsicht geschützt. Beim [Ein-Fund-Test](https://github.com/LevelX2/NETGRID/blob/c5673256603a0b2fff241b18b2daed91aeacec91/apps/web/app/spare-parts-catalogue.test.tsx#L274) wich der neue Titel in allen drei Sprachen vom erwarteten Satz ab. Die Installationsmöglichkeit war enthalten. Geänderten Wortlaut und tatsächlich fehlende Ergebnisse getrennt bewerten.

### CHR-06 · Suche, Vorzeigen und Mischen

Nach CHR-05 weitere Such- und Aufdeckungswege über gemeinsame Faktenarten führen. Je nach zuständigem Suchmodul weiter aufteilen. Den Zwei-Fund-Fall aus CHR-05 auf die übrigen C5-Mengenfälle erweitern.

**Abnahme.** Null, ein oder mehrere Funde, Behalten, offene Auswahl und der Verbleib jedes öffentlich bekannten Fundes stimmen. Mit CHR-07 die [parametrisierte Installation ohne öffentliches Vorzeigen](https://github.com/LevelX2/NETGRID/blob/c5673256603a0b2fff241b18b2daed91aeacec91/tests/maintenance-window/spare-parts-catalogue/parameters.test.ts#L97) prüfen. Solange der Fund verdeckt ist, darf seine Identität nicht in öffentliche Angaben gelangen. Dieser Prüffall belegt keine weitere produktive Karte.

### CHR-07 · Installation und Zonenwechsel

Nach CHR-04/05 und den nötigen Suchanschlüssen aus CHR-06 gemeinsame Fakten für Installation, erlaubte Zonenwechsel und öffentlich sichtbare Ersatz- und MU-Folgen verwenden. Auch bei einer Suche ohne Vorzeigen den zulässigen Installationsstatus und die tatsächlichen Kosten prüfen. Öffentliches Ziel, Zahlung, unmögliche Installation und Verzicht bleiben unterscheidbar. Jede Bewegung und Begleitfolge erscheint genau einmal.

### CHR-08 · Markermutationen

Ergebnis: strukturierte Markeränderungen über gemeinsamen Sammler und Darstellung führen. Abnahme: Markerart, Ziel, Zu-/Abnahme und tatsächlicher Bestand bleiben korrekt; mehrere Markerfolgen zusammen mit Zahlung oder Auszahlung erscheinen jeweils einmal. Voraussetzung: CHR-05; vorhandene Mutations- und Sichtverträge nutzen.

### CHR-09 · Ziehen und Ablegen

Ergebnis: öffentliche Mengen, Quellen und abgeschlossene Zieh-/Ablagefolgen vereinheitlichen. Abnahme: Teilmengen, leere Zonen, offene Wahlen und zusätzliche Wirkungen bleiben richtig; private Kartenidentitäten bleiben ausschließlich in ihrer erlaubten Sicht. Voraussetzung: CHR-05. Unterbrechungen mit eigener Fortsetzung bei Bedarf als separates Paket schneiden.

### CHR-10 · Schaden und Prävention

Ergebnis: Schaden, geöffnete Verhinderung, tatsächlicher Verbrauch und Rest als gemeinsame Fakten darstellen. Abnahme: offenes Fenster behauptet keinen bereits eingetretenen Schaden; Schutz, Quellentrash und Restschaden erscheinen genau einmal aus beiden Sichten. Voraussetzung: CHR-05; keine Änderung der Präventionsregeln.

### CHR-11 · Tags

Ergebnis: Taggewinn, -entfernung und die zugehörigen offenen Entscheidungen auf gemeinsame Fakten führen. Abnahme: ursprüngliche Menge, tatsächliche Änderung, Kosten und gegebenenfalls Verhinderung bleiben unterscheidbar. Voraussetzung: CHR-04/05; Gegenfälle mit gleichzeitigem Creditgewinn.

### CHR-12 · Publicity

Nach CHR-04/05 öffentliche Publicity-Änderungen und Tauschfolgen vereinheitlichen. Die tatsächliche Gegenleistung und die Änderung erscheinen neben weiteren Ergebnissen vollständig und jeweils einmal. Bestehende Tausch- und Markerproben weiterverwenden.

**Kontrollierte Gegenprobe aus D.** In einer Kopie der [Suchfolge](https://github.com/LevelX2/NETGRID/blob/c5673256603a0b2fff241b18b2daed91aeacec91/apps/web/app/chronicle-dot005-review-extra.test.tsx#L90) am Zwischenschritt einen Tausch von zwei Publicity gegen sechs Credits als öffentliche Felder ergänzen. Mit einem zusätzlichen Poolbeleg von 4 auf 10 zeigte der ausführliche deutsche Runner-Titel die sechs Credits zweimal. Der [Saldovergleich](https://github.com/LevelX2/NETGRID/blob/c5673256603a0b2fff241b18b2daed91aeacec91/apps/web/features/chronicle/model/event-supplements.ts#L1692) muss beide Belege demselben Gewinn zuordnen. Als Kontrolle einen tatsächlich unabhängigen zweiten Gewinn von sechs Credits prüfen. Die künstlich ergänzte Kombination belegt einen Darstellungsfehler. Eine doppelte Auszahlung der Engine wurde nicht beobachtet.

### Noch anhand von CHR-01 einzeln zu schneiden

Run-/ICE-Ergebnisse, Zugriffe, Wertung, Wartung und weitere heute vorhandene Sonderpfade brauchen jeweils eigene kleine Pakete, soweit CHR-01 dafür noch eigenständige Fakten oder Übergänge identifiziert. Für jeden Eintrag sind Ergebnis, Owner, Voraussetzung und gezielter Nachweis vor Umsetzung zu ergänzen. Dies ist eine erkennbare Planungslücke, kein Sammelauftrag und keine Behauptung, CHR-01 bis CHR-12 deckten schon den gesamten Bestand ab.

### CHR-13 · Französisch und Mengenformulierungen

Ergebnis: die drei gemeldeten französischen Gruppentitel mit Aktionsmenüs/Kartentexten abgleichen und die nach der Migration noch benötigten Singular-/Pluraltexte bereinigen. Abnahme: Zug, Run und Agenda verwenden die richtigen Spielbegriffe; null/ein/mehrere Ergebnisse in DE/EN/FR stimmen. Voraussetzung: strukturierte Gruppen aus CHR-02 und betroffene neue Darstellung. Ungenutzte Schlüssel nur nach bestätigter Nichtverwendung zur Entfernung übernehmen.

### CHR-14 · Eine Darstellung, bisherige Modi entfernen

Erst nach vollständiger Ergebnisabdeckung aller betroffenen Ansichten und der aus CHR-01 hervorgegangenen Pakete Umschalter, Optionen sowie Typen, Speicherung und Replay auf die eine Darstellung umstellen. Für jedes früher nur in Details sichtbare öffentliche Ergebnis den neuen Platz oder eine ausdrückliche fachliche Entscheidung festhalten. Keine pauschale Kompatibilitäts- oder Datenmigration einführen.

**Abnahme im Browser.** Live und Replay zeigen keine verwaisten Modusoptionen. Kartenlinks, aufklappbare Informationen, Tastaturfokus und Leseposition auch bei schmaler Breite prüfen. Geht eine offene Meldung im Ergebnis auf, soll die Leseposition der zugehörigen Handlung folgen. Beim Nachladen, beim Verschieben des Ereignisfensters und nach Undo darf sie nicht zu einer fremden Aktion springen. Ein solcher Sprung ist ein Prüfverdacht aus der Codeanalyse.

### CHR-15 · Abschlussaudit und Übergabe

Ergebnis: Migrationskarte abschließen und verbliebene Sonderfälle, Nachweise sowie aktuelle Architektur abgleichen. Abnahme: kein unzugeordneter alter Erkennungsweg, keine doppelte neue/alte Ausgabe, keine allein von übersetztem Text gesteuerte Logik; begründete Sonderfälle sind eng dokumentiert. Vorher/nachher dieselben Szenarien für Datenmenge, Renderzeit und Bestand vergleichen. Voraussetzung: alle freigegebenen Migrationspakete abgeschlossen. Kein automatischer Gesamttest oder Release.

## Reihenfolge und Wechselpunkte

1. Den Ausgangsstand und Pilot D in CHR-01 vergleichen. Konfliktstellen, öffentlichen Ereignisvertrag, Undo und Wiederholungen gezielt prüfen.

2. Die Zugzuordnung mit Aubrey und die sprachunabhängigen Gruppen in CHR-02 prüfen. Den neutralen Vertrag in CHR-03 anhand der Gegenfälle absichern, bevor eine dritte Familie hinzukommt.

3. In CHR-04 Zahlungen und eigenständige Gewinne unterscheiden. In CHR-05 den gemeinsamen Renderer mit beiden Piloten einschließlich Pico abnehmen.

4. Familien und Faktenarten gemäß Migrationskarte im selben Arbeitsbranch einzeln umstellen und abnehmen.

5. Erst nach vollständiger Ergebnisdarstellung die Modi entfernen und das Abschlussaudit durchführen.

Nach jedem abgenommenen Schritt den geprüften Commit, seine Nachweise und den nächsten Schritt lokal festhalten. Die [Vorlage](Fortschritt-Vorlage.md) dient der Wiederaufnahme.

## Gemeinsame Abnahmekriterien

- **Vollständigkeit:** Start, Zwischenschritt und Abschluss behalten jede unabhängige öffentliche Folge mit richtiger Quelle, Ziel und Reihenfolge. Derselbe Sachverhalt wird genau einmal ausgegeben.

- **Fenster und Wiederholung.** Den vollständigen Ablauf mit einem Ausschnitt aus dem Live-Fenster von bis zu 80 Ereignissen vergleichen. Schrittverschiebungen, Lücken, Duplikate, mehrere Abläufe und Undo dürfen vorhandene Fakten weder verlieren noch vervielfachen. Einen nachweislich abgeschnittenen Anfang kenntlich machen. Fehlende Ursachen, Preise und Ergebnisse bleiben offen.

- **Kosten und Wirkung:** Tatsächliche Pool-/Kartenzahlungen, Erträge, Marker und Zonenänderungen mit nativen LegalActions/applyAction gegen die Bestände prüfen; Darstellung liefert keinen eigenen Sollwert.

- **Sichtschutz und Determinismus.** Für zwei intern unterschiedliche Stellungen mit gleichem öffentlichem Wissen die für jeden Empfänger zulässigen Angaben einschließlich Kartenverweisen prüfen. Engine-Sicht, WebSocket-Vollstand und Delta, Wiedereinstieg, Zuschauer und Replay einbeziehen. Keine zusätzlichen verdeckten Daten über neue Felder ausgeben. Native Ausführung und Replay müssen im selben Stand intern denselben Endhash liefern.

- **Sprachen und Bedienung.** Beide Spielersichten in DE, EN und FR für Live und Replay prüfen, jeweils mit null, einem und mehreren Ergebnissen. Gruppen, Schalter und Filter bleiben sprachunabhängig. Schmale Breite und Tastaturbedienung im Browser prüfen.

- **Ursächliche Korrektur:** Producer, Vertrag und zuständigen Sammler berichtigen. Keine Karten-ID-Sonderbehandlung, zweite wachsende Feldliste oder stiller Ersatzpfad für fehlende Daten.

- **Prüftiefe:** nur direkt betroffene Funktionen und Fehlerpfade lokal prüfen; gültige Nachweise/Caches erhalten, einen nötigen vollständigen Web-Typecheck nach zusammengehörigen Änderungen bündeln. Breite Läufe ausschließlich nach ausdrücklichem Auftrag.

- **Laufzeit:** Eingaben, Berechtigungen, Regeln und Sichtgrenzen weiterhin prüfen. Eigene Programmierfehler durch Zuständigkeiten/Typen und gezielte Tests/Audits absichern; keine routinemäßige Gesamtzustands- oder Credit-Gesamtprüfung in jeder Spielaktion oder KI-Simulation neu einführen.

## Messung und Abschlussgrenze

CHR-01 legt vergleichbare Szenarien und eine begrenzte Baseline fest. Später je Paket ersetzte Sonderpfade, verbleibende Payload-/Textschlüssel und nötige Ausnahmen dokumentieren; keine starren Zeilen-/Schlüsselzahlen als Ersatz für Korrektheit verwenden. Aufbau neuer gemeinsamer Infrastruktur kann den Bestand vorübergehend erhöhen. Weniger sichtbare Zeilen sind kein Nachweis für weniger gespeicherte oder übertragene Bytes.

Claudes Zahlen zu Codeumfang, Textzahl und Node-Renderzeiten sind am C-Stand erhobene Näherungen mit begrenzter Umgebung. Sie sind weder eine aktuelle VPS-Lastmessung noch eine Prozent- oder Termin-Zusage. Weitere Sprachen sind im Design mitzudenken, ihre vollständige Übersetzung ist kein bereits beauftragter Umfang.

Das Gesamtprojekt ist fachlich abgeschlossen, wenn die Migrationskarte vollständig zugeordnet und abgearbeitet ist, die eine Darstellung alle vereinbarten Ergebnisse erhält, ersetzte Sonderpfade entfernt sind und die passenden Nachweise vorliegen. Umsetzung, lokale Abnahme, Integration, GitHub-Veröffentlichung und VPS-Release bleiben getrennte Schritte mit ihren jeweiligen Freigaben.

## Offene Entscheidungen vor Umsetzung

- Wie lassen sich Ablauf, einzelne Folge und Zahlungsbeleg mit `resolvedEffects` verbinden? Den Entwurf an den gleichzeitigen Übergängen aus CHR-03 und den Mehrfachbelegen aus CHR-04 prüfen.

- Reicht eine gemeinsame Berechnung der Zuggrenzen für Server und Web, oder muss die Engine den tatsächlichen Zugwechsel ausdrücklich veröffentlichen? Die Gegenproben zu Aubrey, Abwurf und Folgewirkungen in CHR-02 entscheiden darüber.

- Grenze zwischen einem Fakt, einer Folge aus mehreren Fakten und einer tatsächlich notwendigen speziellen Formulierung.

- Detaillierter Bestand und Zuschnitt der weiteren Run-/ICE-/Zugriffs-/Wertungs-/Wartungspakete nach CHR-01.

- Welche zusätzlichen Teilpakete ergeben sich aus dem Abgleich mit der gewählten Ausgangsbasis und welche Reihenfolge erfordern ihre Abhängigkeiten?

- Welche Teile der drei Produktstände sind auf der gewählten Basis bereits vorhanden? Auftragsunterlagen, Übernahmecommits und CI-Änderungen aus dem Pilotbranch bleiben getrennt.

## Quellen und Übergabe

**Unabhängige Reviews vom 26.12.2026.** A entwickelte ohne Projektblatt einen Entwurf aus dem Spielablauf. B prüfte die Planung gegen den Code von `main` und Pilot D. Die Empfehlung verbindet die Navigation aus A mit der Zuordnung jeder öffentlichen Folge aus B. Die anschließenden Gegenproben nutzten die Engine, Replays, Serverfunktionen und als statisches HTML gerenderte Panels. Die vollständige WebSocket-Verbindung, Browserbedienung und Laufzeit wurden dabei nicht geprüft.

[Entwurf A](A-Blindentwurf-71b2b8307d.md) · [Konzeptkritik B](B-Konzeptkritik-71b2b8307d.md) · [Vergleich und praktische Gegenproben](Vergleich-71b2b8307d.md). Die drei Prüfberichte bestimmen die offenen Gegenproben und die Abnahmekriterien der Umstellung.

- [PR #66 · Code, Lieferungen und Inline-Reviews](https://github.com/LevelX2/NETGRID/pull/66)

- [Codex-Review D1/D2 mit ausführbaren Gegenproben](https://github.com/LevelX2/NETGRID/pull/66#issuecomment-7960007999)

- [Unabhängiges Claude-Review C1–C5 / D1–D3](https://github.com/LevelX2/NETGRID/pull/66#pullrequestreview-6465235496)

- [Claude · langfristiges Design, allgemeine Fakten und Grenzen der Messung](https://github.com/LevelX2/NETGRID/pull/66#issuecomment-7961098724)

- [Dokumentierte Darstellungsentscheidung](https://github.com/LevelX2/NETGRID/pull/66#issuecomment-7961450638)

- [Französische Gruppentitel · separater Nebenbefund](https://github.com/LevelX2/NETGRID/pull/66#issuecomment-7961530854)

Neue Chats beginnen mit diesem Projektblatt, prüfen danach DOT-005 beziehungsweise den gerade betroffenen Paketstand und die aktuellen Repositoryverträge. Neue belastbare Entscheidungen hier nachführen; technische Spezifikationen im Repository führen und verlinken, statt sie parallel widersprüchlich zu pflegen.
