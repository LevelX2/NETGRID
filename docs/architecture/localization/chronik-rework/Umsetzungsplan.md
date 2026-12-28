# NETGRID · Gesamtumstellung der Spielchronik

**Laufender Umsetzungsplan · Reihenfolge nach Architekturprüfung vom 27.12.2026**

Das Ziel ist eine vollständige, geprüfte Chronik im bestehenden Arbeitsbranch `codex/chronik-rework`. Der [Startprompt](Startprompt.md) dokumentiert den Erststart. Für die Fortsetzung gelten die nachstehende Paketfolge, die [Migrationskarte](Migrationskarte.md) und der lokale Arbeitsstand. Die Integration nach `main` bleibt eine eigene Entscheidung.

## Was ein Spieler am Ende sieht

Ein Zug enthält Handlungen und einzelne Runs. Auch zwei Runs auf dasselbe Fort bleiben unterscheidbar. Ein Run zeigt Fort, Status und das belegte Ergebnis. Die handelnde Seite kann vom Besitzer des Zuges abweichen. Eine offene Entscheidung bleibt bis zur Auflösung erkennbar. Eigenständige Reaktionen des Gegenübers behalten ihren Platz.

Eine einfache Meldung passt in eine Zeile. Bei mehreren Ergebnissen steht die Quelle über den einzelnen öffentlichen Folgen. Beispiel aus der nativen Zwei-Fund-Probe mit zwei Credits vor der Suche und einem danach.

**Ersatzteilkatalog**

- 1 Credit für die Suche bezahlt.
- Pico T-5 und F&E-Schnittstelle vorgezeigt und auf die Hand genommen.
- Stack gemischt.
- Pico T-5 kostenlos und ohne zusätzliche Aktion installiert.
- Die F&E-Schnittstelle bleibt auf der Hand.

Die anschließende private Inspektion sieht nur der Runner. Ein Aufklappen darf zusätzliche Karteninformationen zeigen. Alle relevanten öffentlichen Ergebnisse bleiben in der einen Darstellung sichtbar. „Kurz“, „Mit Details“ und „Mit Regeln“ entfallen erst nach dem Vollständigkeitsnachweis.

## Unterlagen und Geltung

- Das [Projektblatt](Projektblatt.md) beschreibt das Zielbild, technische Entscheidungen und die Abnahme für CHR-01 bis CHR-15. Dieser Plan legt Ablauf und Prüfung der Teilpakete fest.
- [A · Perspektive der Spielenden](A-Blindentwurf-71b2b8307d.md), [B · technische Konzeptkritik](B-Konzeptkritik-71b2b8307d.md), [Vergleich · Gegenproben und Grenzen](Vergleich-71b2b8307d.md). Die Gegenproben stammen von `71b2b8307d`, teils von `8bcf8de266`, und dem separaten Pilotstand D. Im neuen Worktree erneut am tatsächlichen Ausgangsstand prüfen.
- [Pilot und Reviews in PR #66](https://github.com/LevelX2/NETGRID/pull/66) und [lokale Abnahme von D](https://github.com/LevelX2/NETGRID/pull/66#issuecomment-8078907178). Die 264 bestandenen Tests und der Web-Typecheck gelten für den isolierten D-Stand. Die 106 damaligen Fehlschläge waren Varianten von vier Ursachen vor D. Weder diese Zahl noch die 264 Tests sind ein Abnahmeziel für den neuen Stand.
- Im jeweiligen Checkout führen die aktuellen Verträge. Zuerst `AGENTS.md`, Hauptcheckout-`AGENTS.local.md`, `docs/codex/CODEX_STATUS.md`, `docs/runbooks/testing.md` und die Regeln für beteiligte Pakete lesen. Besonders relevant sind [öffentliche Ereignisse](../../engine/public-event-payload-architecture.md), [Sichtschutz](../../engine/hidden-information-architecture.md), [Präsentation](../engine-presentation-boundaries.md), [UI](../../ui/ui-structure-guide.md) und [Testqualität](../../test-tiers-and-package-boundaries-2026-07-10.md). Vor Änderungen an gemeinsamen Schnittstellen die [Spielerisolation](../../engine/player-contract.md) und die [Stapelverarbeitung](../../engine/execution-stack.md) prüfen.
- Alle Unterlagen liegen unter `docs/architecture/localization/chronik-rework/`. Falls die gewählte Releasebasis älter ist, die Unterlagen aus dem Hauptcheckout lesen. Private Arbeitsprotokolle bleiben lokal. Fachliche Verträge, Migrationskarte und relevante Entscheidungen im Arbeitsbranch als Projektdokumentation pflegen.

Der ausdrückliche Umsetzungsauftrag umfasst die CHR-Pakete und die innerhalb des Chronikumfangs entdeckten Teilpakete. Dafür sind ein lokaler Arbeitsbranch, eigene Paketcommits und unabhängige Reviews vorgesehen. Ältere Aufträge für Dot und Kommentare im Pilot-PR dienen als Quellen.

## Start und Arbeitsbereich

1. Im Hauptcheckout `git worktree list --porcelain`, `git status -sb`, `git rev-parse main` und die vorhandenen Branches lesen. Bei ausdrücklich genanntem Release-Commit diesen als Basis nehmen, sonst den beim Start aktuellen **lokalen** `main`-Commit. Den aufgelösten SHA festhalten und einen etwaigen Abstand zum Release ausweisen. Keine uncommitteten Änderungen mitnehmen. Kein Warten auf einen Releasejob, wenn der Start bereits beauftragt wurde.
2. Prüfen, ob ein früherer Lauf zum selben Ziel existiert. Nur den eindeutig eigenen Stand fortsetzen. Einen fremden Worktree oder Branch weder ersetzen noch übernehmen. Bei Erststart aus dem Hauptcheckout mit dem Projektskript anlegen und dem neuen Chat zuordnen.

```powershell
$basis = git rev-parse --verify "main^{commit}"
if ($LASTEXITCODE -ne 0) { throw "Lokale Basis nicht auflösbar" }
./scripts/new-netgrid-worktree.ps1 -Name chronik-rework -Profile Web -Base $basis
```

Bei einer abweichend beauftragten Basis den ersten Befehl entsprechend anpassen. Das Skript erstellt den Branch `codex/chronik-rework`. Das Profil Web deckt die geplanten Karten- und Browserprüfungen ab. Danach tatsächlichen Pfad, Branch und Basis verifizieren. Alle Änderungen und Tests dort ausführen. Bestehende Pilot-Worktrees bleiben unverändert.

3. Die drei Produktstände aus der Git-Historie lesen. Zuerst für jeden Commit prüfen, was im Ausgangsstand bereits enthalten ist. Den Unterschied zwischen vorhandenen, zu übernehmenden und inzwischen überholten Anteilen dokumentieren.

| Gegenstand | Commit |
|---|---|
| Gemeinsamer Kern und zwei Piloten | `8506e00d4500b3b6f411f7ac54594c5532709044` |
| C · Hauptmeldung und Zusatzwirkung | `ce13ac0f89d4e44292c8b3c87babf928ba1f263e` |
| D · Fenster, unabhängige Ergebnisse und Poolanteil | `c5673256603a0b2fff241b18b2daed91aeacec91` |

Der geschlossene PR #66 bleibt als Nachweis verfügbar. Den Pilot aus dem erhaltenen Git-Verlauf fachlich entlang CHR-01 bis CHR-05 übernehmen. Die drei Diffs bauen aufeinander auf. D allein ist kein vollständiger Pilot. Die relevanten Teile an den aktuellen Stand anpassen, gültige Tests bewahren und die Integration je Teil nachweisen. Keine pauschale Übernahme von PR #66, seiner Auftragsunterlagen, Übernahmecommits oder CI-Änderungen. Den aktuellen Produktstand und offene Paralleländerungen anhand der Quellen beurteilen. Die sieben bekannten Konfliktpfade sind im [Vergleich](Vergleich-71b2b8307d.md) aufgelistet. Die Konfliktliste zum Start erneuern, auch sauber anwendbare Diffs auf fachliche und technische Verträglichkeit prüfen.

4. Vor den Etappenprüfungen den Abstand zum aktuellen lokalen `main` und Überschneidungen mit anderen Projekten lesen. Basis und Arbeitsbranch bleiben nachvollziehbar. Ohne gesonderten Auftrag keine fremden Änderungen einmischen. Am Ende einen Abgleichbericht mit konkreten Konfliktstellen und betroffenen Prüfungen liefern.

## Fachliche Leitentscheidungen

**Verlauf zuerst.** Pro Partie und erlaubter Sicht zählt der autoritativ angenommene Verlauf. In diesem Verlauf die bestehende Identität aus `historyRevision` und `eventId` über `publicEventIdentity` bzw. `samePublicEvent` nutzen. Bei Undo den verworfenen Abschnitt ausschließen. Ein älterer gültiger Beginn kann mit einem jüngeren Ende zusammengehören. Die gesamte Folge auf dieselbe Revision festzulegen wäre falsch. Identische Lieferungen vor der ersten Vorverarbeitung vereinigen, auch vor der erzwungenen Rez-Auswahl. Tatsächlich verschiedene gleichlautende Handlungen behalten. Widersprüche bei identischer Identität sicher diagnostizieren und keine Scheinergebnisse erzeugen. `stateHashAfter` bleibt ausschließlich im internen Journal. Das D-Modul `chronicle-sequences.ts` greift darauf zu und ist in dieser Form mit dem heutigen öffentlichen Typ unverträglich.

**Zug und Run vor Text.** Ein gemeinsamer reiner Berechnungsweg für Server und Web bildet den ersten Ansatz. Wenn Aubrey, Abwurf und die ersten Wirkungen des nächsten Zuges damit aus den erlaubten Daten nicht eindeutig auflösbar sind, den tatsächlichen Übergang am zuständigen Engine-Erzeuger explizit veröffentlichen und die Schnittstellen mitprüfen. Nur erforderliche öffentliche Fakten ergänzen. Ein Aktionsname oder die Zugnummer nach einer Aktion reicht als alleinige Entscheidungsgrundlage nicht aus. Gruppen, Filter und Klappzustand verwenden strukturierte Identitäten. Fort-Symbole, ältester Eintrag im React-Schlüssel und Bedienung der gesamten Überschrift gemäß UI-Vertrag bewahren.

**Getrennte Identitäten.** Jede Lieferung bezieht sich auf ein Ereignis. Ein Ereignis kann mehrere Abläufe beginnen, fortsetzen oder abschließen. Zwei Starts derselben Quelle im gleichen Ereignis bleiben unterscheidbar. Eine einzelne Folge hat eine stabile Herkunft, etwa Ursprungsereignis mit lokaler `effectId`. Nach Sichtfilterung nie aus der neuen Arrayposition ableiten. Vorhandene `resolvedEffects` zuerst nutzen und nur fachlich fehlende Angaben typisiert am zuständigen Erzeuger ergänzen. Vor dem Ausbau an einer dritten Familie C3 und C4 aus dem Claude-Review nachweislich lösen. Dokumentieren, welche typisierten Daten, Zulässigkeitsprüfung und Übersetzungen eine neue Mechanik noch braucht.

**Eine Wirkung, mehrere Belege.** Der Erzeuger ordnet Zahlung, Saldo und etwaige Marker demselben Vorgang zu. Identische Beträge sind kein Identitätsnachweis. Ein wiederkehrender Teil kann schon im Kartenguthaben stecken. Den Poolanteil für die Pooländerung verwenden. Keine Zuordnung verdeckter Geldgeber erfinden. Alle unabhängigen Fakten einschließlich öffentlicher Reaktionen bleiben in nachvollziehbarer Reihenfolge erhalten. Bekannte Kombinationen brauchen keine Karten-ID-Ausnahme. Eine spezielle Formulierung ist nur mit dokumentierter fachlicher Begründung zulässig.

**Eine Projektion für Live und Replay.** Aus den je Empfänger erlaubten Ereignissen entstehen geordnete Einträge mit Herkunft, danach die Übersetzung. Private Auswahl und öffentlicher Abschluss bleiben getrennt. Das technische Journal bleibt erhalten. Bei einem fehlenden Anfang die verfügbaren Fakten mit höchstens einem Hinweis zeigen, keine Suchkosten ergänzen. Bei einer mittleren Lücke Einzelquittungen statt einer künstlich vollständigen Zusammenfassung. Widersprüchliche Bindungen, fehlende Pflichtdaten und ein regulär abgeschnittenes Fenster sind verschiedene Fälle.

Diese Leitentscheidungen geben die Richtung vor. Die konkrete Datenstruktur und Zuständigkeit anhand der genannten Gegenproben und des fachlichen Subagentenreviews festlegen. Das Ergebnis im aktuellen Architekturvertrag festhalten. Entscheidungen über neue Spielregeln, veränderte Sichtrechte oder andere Produktziele liegen außerhalb dieses Auftrags.

## Paketfolge und Abnahme

### Vorgezogene Arbeiten während CHR-04a

Nach `04a.12.4g.4e.2c.2a.2` gilt die folgende Reihenfolge als Ausnahme zur regulären Tabellenfolge. CHR-03 hat die getrennten öffentlichen Identitäten, mehrere Bezüge je Ereignis und die geordnete Projektion bereitgestellt. Damit können die bereits gebundenen Ergebnisse vor den übrigen Zahlungen verarbeitet werden. Die Abnahme aller Zahlungsquellen und Gewinne bleibt Voraussetzung für den Abschluss von 05a. Die Nummer 12.9 bezeichnet hier Aktionshinweise, `04a.12.9` bleibt ein eigener Zahlungsfall.

| Schritt | Arbeit | Gegenprobe und Abnahme |
|---|---|---|
| CHR-12.9a · Testgrundlage | Öffentliche Titel und vollständigen Zugriffskontext im Lokalisierungskorpus verwenden. | 358, 417 und 418 in DE/EN/FR fachlich prüfen. Bei 416 nur den erlaubten Schaden ohne unbestätigte Quelle anzeigen. |
| CHR-12.9b · Live-Hinweise | Art, Sicht und Ton erzwungener Folgen aus strukturierten Angaben bestimmen. Doppelten Aufruf der Effektformatierung und Auswertung deutscher Beschriftungen in `action-cues.ts` ablösen. | „Offene Rechnung“ mit Annahme, Ablehnung, Schutz und Reaktion aus beiden Sichten. Auch beim Zusammenfassen bleibt der erforderliche Hinweis erhalten. Keine doppelte Wirkung oder Tonbestätigung. Zugriffsschaden, Tags, Begegnungskosten und verdeckte Quellen gegenprüfen. |
| CHR-05a.1 · Geordnete Ergebnisse | `projectChronicleSequences` für Entnahme und Gewinn verwenden. Die Paarregel in `event-detail.ts` und die getrennte Buchführung über erledigte Fragen in `sequence-presentation.ts` ablösen. | Beide Wechselrichtungen. Nur die jeweils erledigte Frage entfällt. Unabhängige Ergebnisse und eine Aktionsmarke bleiben erhalten. Offener, abgeschnittener und widersprüchlicher Verlauf, doppelte Lieferung und Undo. Eine zusätzliche Kombination bekannter Folgen allein durch einen Test belegen. |
| CHR-05a.2 · Gemeinsame Ergebnisliste | Einzel-Expose samt Prävention/Review und freie Wartung samt Ziehunterbrechung über vorhandene Receipt-/Cursor-/Projektionsowner. | Native DE/EN/FR, beide Seiten/Beobachter, HTML-Liste in simple/medium/full, tatsächliche Kosten, Replay-Endhash, gemischte Folge ohne Kartenzweig und getrennte Reaktionen. Weitere Familien bleiben offen. |
| CHR-04a.12.4g.4e.2c.2a.3 und gezielte 04b-Belege | Die offene Anzeige zu Schocktherapie als weiteren Verbraucher prüfen. Bei mehreren Belegen die Herkunft am Erzeuger klären. | Hardware und Programme korrekt unterscheiden. Unmittelbarer Verlust, Schutz und späterer Abgang mit dem Halter bleiben nachvollziehbar. Tausch plus Saldo gegenüber zwei gleich hohen Gewinnen unterscheiden. |
| CHR-12.9c · Rückbau | Vor dem breiten Ausbau weitere deutsche Direktaufrufe und die Erkennung sichtbarer Entscheidungen über `prepareEvent` und `describeChoice` schrittweise ablösen. Den Tonpfad in `useActionCueEvents.ts` einbeziehen. | Betroffene Fachtexte, Sichtgrenzen, Gruppierung, Kartenverweise, Aktionsnummern und Töne gezielt vergleichen. Ersetzte Zweige samt ihren ungenutzten Hilfen im jeweiligen Schritt entfernen. |

**Übernahmepunkte und Pause.** Die vorgezogenen Kerne 12.9a/b und 05a.1
sowie der Choice-Rückbau 12.9c.5b.7 sind umgesetzt; ihre Nachweise führt die
Migrationskarte. An weiteren beauftragten Übernahmepunkten nach den
Einzelabnahmen den Gesamtstand seit dem letzten Abgleich unabhängig prüfen,
den Codeumfang vergleichen und den Arbeitsstand sichern. Nur bei ausdrücklichem
Integrationsauftrag aktuelles lokales `main` in den Arbeitsbranch übernehmen,
betroffene Zusammenführungspfade prüfen und den geprüften Stand lokal zurück
integrieren. Eine beauftragte Pause hat Vorrang vor der automatischen Fortsetzung.
Nach Wiederaufnahme die verbleibenden Fachwege aus 04a/b und den weiteren
Familien entlang der Migrationskarte abarbeiten. Die Zeilen 05a und 12.9 behalten
die Abnahme für den gesamten jeweiligen Umfang. Bereits erbrachte Nachweise
wiederverwenden. 05b/c und der Entfall der Ansichten in 14b behalten ihre Voraussetzungen.

**Kontrolle des Rückbaus.** Am Stand `78e01b64bb` umfasste `apps/web/features/chronicle/model` 29.105 Produktzeilen gegenüber 25.677 zu Beginn. An Übernahmepunkten dieselben physischen TS/TSX-Zeilen einschließlich Leerzeilen und Kommentaren zählen. Produktänderung je Paket und insgesamt über alle Schichten, Tests samt Hilfen, Kataloge und Dokumentation getrennt ausweisen. Ersetzte Entscheidungen und verbleibende Aufrufer benennen. Eine Verlagerung von Code zählt nicht als Einsparung. Bei neuen Paarzweigen oder ausbleibendem Rückbau zuerst die verbliebenen Abhängigkeiten klären. Das erste Ziel ist ein kleinerer Modellbestand als zu Beginn bei vollständiger Abdeckung.

### Reguläre Paketfolge

Ein Paket ist ein überprüfbarer Arbeitsschritt. Die Reihenfolge unten konkretisiert das Projektblatt. Außer bei den vorgezogenen Arbeiten hat jede Tabellenzeile die vorhergehende abgenommene Zeile als regulären Einstieg. Bezeichnet eine Zeile mehrere fachlich eigenständige Wege, vor ihrer Umsetzung kleine nummerierte Teilpakete bilden. Jedes erhält eigene Voraussetzungen, betroffene Dateien, Gegenprobe, Abnahme, Subagentenreview und Commit. Für Commitbetreff und Fortschritt das Schema `CHR-<Nummer> <kurzes fachliches Ergebnis>` verwenden, etwa `CHR-02a Aubrey-Runs bis zum Zugabschluss beim Runner belassen`.

| Schritt | Arbeit und wichtigste Stellen | Nachweis für den Abschluss |
|---|---|---|
| CHR-01a · Bestand | Releasebasis und D getrennt verfolgen. Von Engine, `PublicEventPayload` und `resolvedEffects` über Server, Sichtfilter, Vollstand, Delta, Wiedereinstieg, Replay und Vorverarbeitung bis zum Panel. Auch Aktionshinweise, Kartenverweise, Einkommensgruppen, Spieloptionen und Detailtexte erfassen. | Durchgängige Beispiele für Aubrey, Angel Gibson und Ersatzteilkatalog. Jeder bestehende Anzeigeweg erhält einen Eintrag in der Migrationskarte. Pilotunterschiede und Konflikte sind benannt. |
| CHR-01b · Messung und Zuschnitt | Für die erfassten Wege direkte Prüfungen und realistische Szenarien bestimmen. Zusatzpakete verbindlich vor CHR-13 einplanen. | Reproduzierbare Ausgangsmessung, klar zugeordnete Schritte und ein berichteter Bestand offener Pfade. Kein ungeplanter Sammelrest. |
| CHR-02a · Zuggrenze | `apps/server/src/chronicle-turn-context.ts`, Webprojektion und gemeinsamen Vertrag prüfen. Aubrey mit zwei Credits, null regulären Klicks und zweimal Archiv nachstellen. | Beide Runs gehören zum Runner-Zug 2 und klappen mit diesem ein. Gespeicherter und berechneter Kontext, Ausschnitt ab erstem Run, Wiedereinstieg und Replay stimmen überein. Echte Beendigung, später Abwurf und nächster Pflichtzug separat geprüft. |
| CHR-02b · Navigation | `ChroniclePanel.tsx`, `model/projection.ts`, `model/grouping.ts` und Run-Zuordnung auf strukturierte Daten stützen. | Credit, HQ-Run, Abbruch, Credit ergeben in DE/EN/FR für beide Sichten genau einen Zug- und einen Run-Schalter. Ohne Run gibt es einen Zugschalter. Sprachwechsel und verspätet geladene Kartendetails ändern weder Gruppen noch Klappzustand. |
| CHR-03a · Lieferung und Undo | Gültigen Verlauf am Eingang der Projektion bestimmen. Öffentliche Identität, Zusatzdaten und Widersprüche vor jeder Zusammenfassung behandeln. D ohne Zugriff auf den internen Hash anpassen. | Typprüfung mit den aktuellen öffentlichen Typen. Bei Karte 298 Ausspielen oder Zielwahl einzeln doppelt zustellen. Je eine Zeile, eine Aktionsmarke und das konkrete ICE vor F&E. Zwei echte Aktionen bleiben zwei. Widerspruch und wiederverwendete Nummer nach Undo getrennt prüfen. |
| CHR-03b · Ablauf und Folge | Strukturentwurf gegen die vorhandenen Verträge prüfen lassen. Mehrfachbezüge und stabile Herkunft an Shared, Engine und Projektion implementieren. Finale technische Entscheidung dokumentieren. | Ein Ereignis schließt A und öffnet B, etwa `creditGainReplacement.resolved` und `.opened`. Zwei Starts derselben Quelle, verschachtelte Abläufe, Verzicht, Abbruch, fehlender Anfang, Lücke und widersprüchliche Bindung bleiben unterscheidbar. |
| CHR-03c · Sicht und Transport | Alle neuen bzw. geänderten Felder über `public-event-view.ts`, `event-projection.ts`, `multiplayer-payload.ts`, Zuschauer und Replay prüfen. | Zwei intern verschiedene Zustände mit gleichem öffentlichen Wissen liefern je Empfänger dieselben erlaubten Angaben einschließlich Kartenverweisen. Kein privater Hash, Seed oder verdeckter Verweis. Vollstand, Delta, Undo und Wiedereinstieg über eine isolierte Verbindung nachweisen. |
| CHR-04a · Zahlungsquellen | Pool, Kartenguthaben, wiederkehrende, temporäre und Bad-Publicity-Credits samt etwaigen Markerabgängen zuordnen. | Interface Upgrade mit 8 Pool und 2 Karte kostet 10 ohne fiktiven Gewinn. Wiederkehrende Zahlung mit Markerabgang zählt einmal. Verdeckte oder zusammengefasste Quellen werden nicht auf erfundene Einzelkopien verteilt. |
| CHR-04b · Gewinne | Gemeinsamen Sammler und öffentliche Zahlungsbelege an den Gewinnfällen prüfen. | WuTech +1 und Insider Trading je einmal. Kontrollierter Tausch von 2 Publicity gegen 6 Credits plus Saldo 4 → 10 zeigt einen Gewinn. Zwei eigenständige Gewinne zu je 6 bleiben zwei. Den synthetischen Tausch als solchen kennzeichnen. |
| CHR-05a · Darstellung | Gemeinsame Projektion und Übersetzung der Fakten. Zusatzfolgen vor und nach der ersetzten Hauptmeldung erhalten. | Alle bisherigen relevanten Ergebnisse in ihrem vorgesehenen Eintrag, jeweils einmal. Kein zweiter Feldkatalog. Neue Kombination bekannter Fakten funktioniert ohne neuen Zweig im Gruppierer. C1, D1 und D2 an Anfang, Mitte und Ende, auch ohne Ablaufbindung. |
| CHR-05b · Angel Gibson | Öffentliche Quittungen und private HQ-Einsicht auf den neuen Vertrag übertragen. | Thane Kent mit Druckpreis 5 bei 0, 1 und 2 HQ-Karten. Anzahl und Preis bleiben erkennbar, private Identitäten bleiben geschützt. Native Abläufe, offenes Fenster, Abschluss, Replay und verschobenes 80er-Fenster. |
| CHR-05c · Ersatzteilkatalog | Suche, Angebot und Installation einschließlich Zwei-Fund-Fall und privater Pico-Folge übertragen. | Beispiel oben inklusive Verbleib der zweiten Karte. Behalten, unmögliche Installation, leere Suche, offenes Angebot und tatsächliche Zahlung. C2 bei jeder Verschiebung des 80er-Fensters. Im Ein-Fund-Test die angebotene Möglichkeit semantisch prüfen. |
| CHR-06 · Suche | Weitere Such-, Aufdeck- und Mischwege aus der Migrationskarte umstellen. | Null, ein, mehrere Funde und Verbleib jedes öffentlich bekannten Fundes. C5 auf weitere Mengen ausdehnen. Die parametrisierte Suche ohne Vorzeigen auch zusammen mit CHR-07 prüfen. |
| CHR-07 · Installation | Installation, öffentliche Zonenwechsel, Ersetzung und Speicherplatzfolgen an gemeinsame Fakten anschließen. | Ziel, tatsächlicher Preis, Verzicht, Unmöglichkeit und Ersatzkarten je einmal. Verdeckte Funde bis zur zulässigen Veröffentlichung geheim halten. |
| CHR-08 · Marker | Mutationen und ihre Verbindung zu Zahlungen und eigenständigen Reaktionen erfassen. | Art, Ziel, Zu- und Abnahme, Bestand sowie mehrere gleichzeitige Folgen stimmen. Eine unabhängige Bugmarkerfolge bleibt neben einer Auszahlung sichtbar. |
| CHR-09 · Ziehen und Ablegen | Erzeuger der Handänderungen einschließlich Teilmengen und offener Entscheidungen umstellen. | Mengen, Quelle, leere Zone, Auflösung und Nebeneffekte korrekt. Keine privaten Identitäten in gegnerischen oder öffentlichen Ansichten. |
| CHR-10 · Schaden | Schaden, Prävention, Ersatz, Verbrauch und verbleibende Wirkung zusammenführen. | Vor der Wahl kein vorweggenommenes Ergebnis. Nach Abschluss tatsächliche Werte und mögliche Quellentrash-Folge je einmal. |
| CHR-11 · Tags | Gewinn, Entfernung, Prävention und Entscheidungen einschließlich Creditfolgen abdecken. | Verlangte und tatsächliche Menge sowie Zahlung und freiwilliger Verzicht stimmen für beide Seiten. |
| CHR-12 · Publicity | Öffentliche Änderungen und beide Tauschrichtungen auf gemeinsame Fakten umstellen. | Gegenleistung und weitere Folgen genau einmal, einschließlich Nullfall, Marker und Gegenproben aus CHR-04b. |
| CHR-12.x · weitere Familien | Alle bei CHR-01 ermittelten zusätzlichen Wege einzeln abarbeiten. Die nachfolgenden Mindestfragen dienen zur Aufteilung. | Jedes Teilpaket hat eine eigene Gegenprobe und einen Commit. Kein zugeordneter Pfad wartet noch auf Umsetzung. |
| CHR-13 · Sprachen | Französische Zug-, Run- und Agenda-Begriffe mit Menüs und Kartentexten abgleichen. Mengen und verbleibende Texte in DE/EN/FR prüfen. | Null, Singular und Plural sind natürlich und inhaltlich gleichwertig. Keine Steuerung anhand von Sprachtexten. Bei geänderten Katalogen direkt betroffene I18n-Prüfungen. |
| CHR-14a · Bedienung | Im stummen Firefox Live und Replay, breite und schmale Ansicht, Fokus, Kartenlinks, Tooltips, Klappzustand und Leseposition prüfen. | Die Leseposition folgt der zugehörigen Handlung beim Ersetzen. Nachladen, rollendes Fenster und Undo springen zu keiner fremden Aktion. Alle vormals nur in Details enthaltenen öffentlichen Ergebnisse sind zugeordnet. |
| CHR-14b · Eine Ansicht | Erst nach vollständiger fachlicher Abdeckung alte Umschalter, Optionen und ausschließlich dafür benötigte Typ-, Speicher- und Replaypfade ablösen. | Keine verwaisten Moduseinstellungen. Alle Ergebnisse, Kartenlinks und Bedienwege bleiben erreichbar. Betroffene Browserfälle erneut prüfen. Keine Migration privater Nutzerdaten. |
| CHR-15 · Schlussprüfung | Bestand unabhängig neu erheben, mit Migrationskarte und tatsächlichem Diff abgleichen. Messung aus CHR-01b wiederholen. Verträge und Restpunkte prüfen. | Keine ungeklärten Wege oder doppelten Ausgaben. Abnahmen und unabhängiges Gesamtreview belegt. Vergleich mit aktuellem main, Commitliste und Integrationshinweise vorgelegt. |

### Zuschnitt der weiteren Familien

Für jeden belegten Weg aus CHR-01 einen konkreten Schritt zuweisen. Bei Bedarf weitere IDs unter CHR-12.x oder Unterpakete der fachlich zuständigen Zeile bilden. Die Ziffernfolge begrenzt den Umfang nicht. Bereits durch andere Pakete abgedeckte Pfade auf deren Nachweis verweisen.

- **Runs** mit getrennten Ausführungen auf dasselbe Fort, Umleitung, Abbruch und Erfolg.
- **ICE** mit Begegnung, Brecherzahlung, Position und tatsächlichem Ergebnis der Subroutinen.
- **Zugriffe** mit tatsächlichem Zugriffsziel, offenem Ersatz, Trash oder Übernahme sowie verdeckten Alternativen.
- **Wertung** mit Agenda, Punkteänderung, Tausch und eigenständigen Reaktionen.
- **Wartung und Zugbeginn** mit geordneten Einkünften, Zahlungen und Wirkungen an der Zuggrenze.
- **Weitere Wege** aus der Aufnahme, etwa bislang eigenständige Darstellungen von Trace, Entscheidungen, Systemereignissen oder Kartenreaktionen. Keine neue Mechanik erfinden, um eine Kategorie zu füllen.

Für jede Zeile der Migrationskarte festhalten, welcher Erzeuger welches öffentliche Ergebnis auslöst, wem es wann zusteht, wo es aktuell erscheint, wie es gruppiert und übersetzt wird, welcher Schritt es übernimmt und mit welchem Test die neue Ausgabe belegt ist. Eins-zu-eins-Meldungen brauchen keine künstlichen Abläufe. Der Abschluss verlangt auch für begründet unveränderte Pfade eine nachvollziehbare Zuordnung.

## Ausführung und unabhängige Reviews

Der Hauptagent hält ein einziges persistentes Goal für die Gesamtumsetzung aktiv. Jedes fachliche Paket einschließlich Bestandsaufnahme, Entwurf, nachträglich zugeschnittener Teilschritte und Abschlussaudit erhält ein unabhängiges Review. Einzelschritte wie ein Dateiaufruf oder ein Testkommando bilden kein eigenes Paket.

1. **Eingrenzen.** Genau einen Schritt aktiv führen. Ausgangscommit, Abhängigkeiten, betroffene Dateien, Gegenfall und erwartetes Verhalten festhalten. Bei einem Fehler möglichst zuerst eine reproduzierbare rote Gegenprobe liefern. Bestehende gültige Nachweise für unveränderte Pfade erhalten.
2. **Umsetzen und prüfen.** Fachliche Ursache an der zuständigen Stelle korrigieren. Keine Spielregeln, LegalActions, KI-Strategie, fremde Paketaufträge oder CI-Auslöser ändern. Nur die zum Schritt gehörenden Änderungen gezielt stagen. `git diff --cached --check`, Diff einschließlich neuer Dateien und den mit `git write-tree` erhaltenen Kandidaten prüfen. Vor dem Review sicherstellen, dass der Teststand dem Kandidaten entspricht.
3. **Review beauftragen.** Für jeden Schritt einen frischen, unabhängigen Subagenten in rein lesender Rolle mit eigenem Kontext einsetzen. Pfad zum Worktree, Basis-SHA, Kandidatenbaum, Auftragsziel, Quellen und Testnachweise mitgeben. Keine parallelen Schreibzugriffe. Der Hauptagent arbeitet währenddessen nur an offenen Prüfungen desselben Schrittes.
4. **Befunde entscheiden.** Jede Beanstandung anhand von Code, Spielablauf oder Vertrag bewerten. Belegte Mängel im Schritt beheben. Widerspruch mit konkreter Quelle festhalten. Nach jeder fachlichen Änderung erneut gezielt prüfen und den geänderten Stand durch den Reviewer nachprüfen lassen. Bei einem neuen Reviewer die bisherige Befundliste mitgeben. Ohne unabhängige Prüfung keine Abnahme. Eine echte Lücke in einem späteren Pflichtpaket dort mit Abhängigkeit erfassen.
5. **Sichern.** Nach positiver Abnahme nur den geprüften Paketinhalt committen. Baum des Commits gegen den abgenommenen Baum prüfen. Lokales Fortschrittsprotokoll mit SHA, Prüfergebnis und nächstem Schritt fortschreiben. Fortschritt kurz melden und außer bei einem beauftragten Halt im selben Goal selbstständig weiterarbeiten. Keine Routinefreigabe nach jedem Paket.
6. **Etappen überprüfen.** Nach CHR-03c, CHR-05c, vor dem Entfall der Modi und am Ende zusätzlich den Gesamtzusammenhang seit der letzten Etappe prüfen lassen. Dabei Zuständigkeiten, Sichtgrenzen, Abdeckung und mögliche neu entstandene Sonderlogik bewerten. Das jeweilige Paketreview kann diese Perspektive übernehmen, sofern der Prüfer den gesamten relevanten Stand erhält.

### Auftrag an den Reviewer

> Prüfe den genannten Schritt unabhängig und ausschließlich lesend. Prüfe zuerst, ob der gestagte Baum der genannten Fassung entspricht. Vergleiche den tatsächlichen Diff zur angegebenen Basis mit den Abnahmekriterien, den geltenden Fachverträgen und dem sichtbaren Verhalten. Suche gezielt nach einer Gegenprobe, die das Ergebnis trotz grüner Tests widerlegen würde. Achte je nach Änderung auf doppelte oder fehlende Ergebnisse, private Informationen, Undo, abgeschnittene Fenster, Kosten, Live/Replay, Sprachabhängigkeit und Bedienung. Prüfe, ob die Tests den fachlichen Umstand belegen. Bei Planungsaufgaben gleiche die Zuordnungen mit echten Codepfaden ab. Melde je Befund Schwere, Datei und Stelle, konkrete Auswirkung, Beleg oder Reproduktionsweg und erwartetes Verhalten. Trenne reproduzierte Fehler, Risiken und offene Prüflücken. Nenne abschließend die geprüfte Fassung, dein Urteil und die verbleibenden Grenzen. Keine Änderungen, keine weiteren Agenten, keine Veröffentlichung.

### Prüfungen zielgerichtet ableiten

- **Native Abläufe** über echte LegalActions und `applyAction` bis zur erlaubten Sicht und gerenderten Chronik verfolgen. Interne Endhashes zwischen nativem Verlauf und Replay desselben Stands vergleichen. Keine fest verdrahteten Referenzhashes zwischen verschiedenen Builds. Synthetische Eingaben kennzeichnen. Beim Test der Anzeige Münzsymbole über die zugängliche Darstellung auswerten. Kein Austausch einer fehlenden Ergebnisprüfung durch eine reine Text-, ID- oder Zeilenprüfung.
- **Direkte Einstiege** sind `apps/server/src/chronicle-turn-context.test.ts`, `apps/server/src/event-projection.test.ts`, `apps/server/src/spectator-view.test.ts`, unter `apps/web/` die Dateien `features/chronicle/chrysalid-matrix-aubrey-run-pair.test.tsx`, `features/chronicle/chronicle-forced-rez.test.tsx`, `features/chronicle/turn-start-income.test.tsx`, `app/action-cues.test.ts`, `app/spare-parts-catalogue.test.tsx`, die betroffenen Pilotfälle aus dem [D-Bericht](https://github.com/LevelX2/NETGRID/pull/66#issuecomment-8078907178) sowie `tests/maintenance-window/spare-parts-catalogue/`. Für die Bedienung `tests/e2e/chronicle-tooltip-interactions.spec.ts` und die Leseposition in `apps/web/features/match-rail/reading-position.ts` heranziehen. Bei fehlender Abdeckung gezielte Fälle ergänzen. Pfade auf der neuen Basis verifizieren.
- **Beispiel für CHR-02a** nach Prüfung des aktuellen Test-Runbooks und des lokalen Windows-Teststarters. Dateipfade für Vitest sind relativ zum jeweiligen Paket. Der Teststarter hat bei Vorhandensein Vorrang.

```powershell
corepack pnpm --filter @netgrid/server exec vitest run src/chronicle-turn-context.test.ts --maxWorkers=1
corepack pnpm --filter @netgrid/web exec vitest run features/chronicle/chrysalid-matrix-aubrey-run-pair.test.tsx --maxWorkers=1
```

- **Prüftiefe** nach Auswirkung bestimmen. DE/EN/FR, beide Seiten, Live und Replay für geänderte Chronikmechaniken. Bis zur Ablösung die betroffenen bisherigen Modi mitprüfen. Typ-, Struktur-, Sicht- und Sprachprüfungen für direkt berührte Verträge. Den Web-Typecheck nach zusammengehörigen Änderungen bündeln und vorhandene Caches weiterverwenden. Keine großen CI-, Build-, Paket-, Workspace-, KI- oder E2E-Gesamtläufe.
- **Browser** nur in isolierter, stummer Firefox-Testumgebung. Die Projektregeln zu Teststart, LAN-Adressen, freien Ports und eigenen Datenbanken einhalten. Für den Worktree niemals die Hauptinstanz oder die reservierten Ports 3100 und 8787 benutzen. Nur eigene Testprozesse beenden. Statisches HTML belegt keine WebSocket-Verbindung oder Tastaturbedienung.
- **Vorher und nachher** dieselben definierten Szenarien bei gleicher Umgebung und identischem Messverfahren vergleichen. Beispielsweise Anzahl öffentlicher Ereignisse, unkomprimierte Bytes der tatsächlich übertragenen Vollstände und Deltas, Zeit für Projektion und Darstellung nach Aufwärmen sowie verbliebene Sonderpfade dokumentieren. Stichprobengröße und Schwankungen nennen. Weniger Zeilen sind kein Nachweis für geringeren Traffic. Keine pauschale Komplettprüfung des Spielzustands je Aktion oder Simulation einführen.

## Wiederaufnahme und Abschluss

Beim ersten Start im **neuen Worktree** die [Fortschrittsvorlage](Fortschritt-Vorlage.md) nach `docs/Berichte/Chronik-Rework/Arbeitsstand.md` kopieren, sofern dort noch kein Arbeitsstand existiert. Sie bleibt lokal und unversioniert. Auf jeder Wiederaufnahme zuerst tatsächlichen Branch, `git status`, letzten Commit, Migrationskarte und Protokoll abgleichen. Bereits geprüfte Arbeit erhalten. Einen laufenden Schritt aus seinem Diff und den Nachweisen rekonstruieren. Bei geändertem Baum gelten vorherige Reviews nur für unveränderte Teile. Einen im Git-Verlauf belegten Commit bei fehlendem Protokolleintrag nachtragen.

Regulärer Ablauf je Paket ist **geplant → aktiv → geprüft → Review → gegebenenfalls Nacharbeit und erneutes Review → abgenommen → committed**. Ein bloßer Zwischenbericht beendet das Goal nicht. Wenn ein Schritt tatsächlich blockiert ist, Ursache, fehlende Entscheidung, Wiederaufnahmepunkt und betroffene Abhängigkeiten belegen. Unabhängige freigegebene Arbeiten im Gesamtumfang fortsetzen, jeweils nur eine aktiv. Offene Schritte anschließend wieder aufnehmen. Weder Lücken noch ausgefallene Reviews als erledigt verbuchen. Erst wenn keine zulässige Arbeit verbleibt, einen echten externen Blocker melden.

Das Goal endet erfolgreich, wenn alle Migrationswege und Pflichtpakete einschließlich aller abgeleiteten Teilpakete abgenommen sind, die Einzelansicht vollständig funktioniert, die ersetzten Sonderpfade und Modusoptionen entfallen sind, die relevanten Nachweise vorliegen und der Abschlussreview keine ungelösten auftragsrelevanten Mängel enthält. Bei Abweichungen nacharbeiten. Am Ende lokale Commitliste, aktuellen SHA, sauberen Arbeitsstand, Prüfergebnisse, Messvergleich und offenen Integrationsbedarf berichten. Kein automatischer Merge, Push, Release, Deployment, Zeitplan, Aufräumen oder Löschen von Worktree, Branch oder Daten. Der Arbeitsstand bleibt zur späteren Übernahme erhalten.
