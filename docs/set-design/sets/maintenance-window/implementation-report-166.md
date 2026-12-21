# Wartungsfenster 166: Umsetzungs- und Prüfbericht

Basis `8ddc8722618300180bcd44b3a3499eef849d2aac`, freigegebener Entwurf
`847233424b09f75f301362ba7086cfe38c5f5eaf`. Set-ID und Definitionen sowie
Printing-IDs aller 154 bestehenden Karten bleiben erhalten. Die zwölf neuen
Karten belegen IDs 1316–1327 und die Slots MW-C78–C83 bzw. MW-R78–R83.
92 bestehende CardSpecs und die CardSpecs der fünf anderen Sets stimmen
bytegenau mit der Basis überein. Das prüft nicht jede denkbare Interaktion
gemeinsamer Mechaniken; dafür gibt es native Regressionen.

## Lokale Abnahme am 18.12.2026

Ausgangspunkt war der Dot-Commit `057285fd83befb44a427d0528c109c39059220b5`.
Die folgenden Ergebnisse gelten für den lokal korrigierten Stand im Branch
`codex/wartungsfenster-166-lokal`.

- Der Abgleich mit dem Entwurf bestätigt 62 Änderungen und zwölf neue Karten,
  die unten angegebene Kostenkurve sowie 92 unveränderte Karten und fünf
  unveränderte Fremdsets. Die [Spoilerliste](../../../spoiler/maintenance-window.md)
  führt alle 166 Karten mit Katalogwerten und beiden Regeltexten.
- Für alle 74 Drucke wurden die deutsche und englische Vollkarte mit
  nachgewiesener Impact-Titelschrift gesetzt und visuell geprüft. Nach
  Korrekturen an Untertypen, Zeilenumbrüchen und Textabständen reproduzierte
  der letzte Durchlauf alle 148 geprüften WebP-Dateien bytegleich
  (756 × 1056 Pixel, Regeltext und Symbole mindestens 28 Pixel).
- `assets:activate` und `check:display-assets` bestätigen 976 Karten in zwölf
  Bildfamilien. Die 92 übrigen Drucke und die französische Argus-Fassung
  blieben erhalten. Die [Runner-Galerie](../../../ui-designsets/runner-frames/gallery.html)
  enthält 83 Karten in beiden Sprachen.
- In Firefox wurden im Katalog des lokalen Builds Vorschau und SHA-256 der
  Vollkarte auf Deutsch und Englisch für Nemesis-Abwehrzentrale, Jormungand,
  Möbius, Wechselschacht, Geisterstadt, Lazarus IX und Dreibrücken geprüft.
- Nach Korrekturen an den Bindungen von Engine, KI und Oberfläche liefen
  `corepack pnpm build` und `corepack pnpm typecheck` einschließlich der
  E2E-Typprüfung vollständig durch. `check:card-spec-decision-checkpoints`
  bestand mit 365 Prüfpunkten und 73 Zusagen ohne ungültige Einträge.
- Die ausgewählten Testdateien bestanden mit 328 Engine-, 189 KI- und
  73 Webtests. Dazu kamen 21 Skript- und Satztests. Die Strukturprüfungen
  für Engine und KI, die generierten KI-Hinweise und die Web-Sprachprüfung
  bestanden ebenfalls. Für die abschließende Zuordnung der Trash-Belohnung
  als Regeleffekt bestanden 13 gezielte Nachtests, darunter die Auszahlung
  bei einem Trash außerhalb eines Runs.

Die lokalen Prüfungen umfassen keine neue Spielserie. Die beiden unten
beschriebenen Stichproben stammen aus der Cloud und erlauben keine
belastbare Aussage zur Balance des aktualisierten Sets.

## Struktur und Bildquellen bei der Cloud-Übergabe

- 166 Karten: 83 Korp und 83 Runner. 12 Agenden, 154 feste Preise, 39 Nullpreise
  (18 Korp und 21 Runner). Kurve für 0–15 Credits:
  `39, 22, 27, 20, 16, 9, 6, 5, 2, 3, 0, 2, 2, 0, 0, 1`.
- Neue Karten behalten das vorhandene Druckschema. „Ort“ bei Dreibrücken
  beschreibt gemäß Subtypprüfung das Motiv, nicht einen neuen Regel-Subtyp.
  Wo der Entwurf keine Seltenheit vorgab, wurde sie für die Druckdaten nach
  Komplexität und Setrolle gesetzt. Das ändert keine Spielregel.
- 74 Rohquellen verifiziert, darunter 20 neue sprachunabhängige Motive und
  54 bewährte. Die Quellen besitzen PNG- und Prompt-Bindungen mit SHA-256.
  Der bisherige aktive Bildsatz bleibt bei 154. Kein Platzhalter, kein
  Vollkartenrender und keine Änderung am aktiven Manifest oder Browserindex.
- Lokal mit dem [Impact-Runbook](../../../ui-designsets/maintenance-window-studio/maintenance-window-166-render-handoff.md)
  148 DE/EN-Fassungen neu setzen, prüfen und freigeben. Die anderen 92 Drucke
  bleiben samt bisheriger Bilder und positiver Bindungen bestehen.

## Prüfungen in der Cloud

| Prüfung | Beobachtung |
|---|---|
| `node --import tsx scripts/check-maintenance-window-166.mts` | 166 / 83 + 83 / zwölf Agenden, exakte Kosten, Identitäten und Drucke. 92 unverändert und keine Änderungen an den fünf anderen Sets. |
| `check:card-spec-import-index`, `check:card-capability-ids`, `node --import tsx scripts/generate-card-spec-ai-hints.mts --check` | Aktuelle, generierte Artefakte. Vergleich des AI-Hint-Artefakts: 73 kartenspezifische Einträge geändert oder hinzugefügt, keiner außerhalb des Auftrags. |
| Engine-/Cards-Struktur, Package-Grenzen, Engine-Architektur, Credit-Grenze, Release-Index, Produktgrenze | Bestandene separate Strukturprüfungen. Neu betroffene Regelpfade sind an die vorgesehenen Engine-Ports angebunden; keine Ausnahme in den Checkern hinzugefügt. |
| `node --import tsx scripts/check-icebreaker-run-semantics.mjs` | 82 aktive Breaker ohne alten Text-/Hint-Fallback; Wartungsfenster hat 13 einzeln abgesicherte Definitionen, keine Obergrenze für spätere Erweiterungen. |
| `node --import tsx scripts/check-card-registry-match-retention.mts` | Bestanden; Registry blieb im Test innerhalb des Speicherbudgets. |
| Renderquellen und Skriptregressionen | `prepare` hat 74 CardSpec-/Rohbild-Bindungen vor der lokalen Vollkartenfreigabe tatsächlich geprüft; 17 Skript- und Breaker-Vertragsregressionen grün. |
| Betroffene Karten- und Webtests | Cards 10/10; Web 73/73 in den 15 berührten Dateien des Integrationslaufs. Kern & Söhne zusätzlich nativ auf Engine-/KI-Ebene (14/14 inkl. gekoppelter Entwicklungs-Regressionen). |
| Die 41 betroffenen Engine-Testdateien | Erster Lauf: 311 grün und zwei veraltete Wechselschacht-Testannahmen über den jetzt auf 0 reduzierten Testkandidaten. Gegenprobe mit einem tatsächlich zahlungspflichtigen Programm: gesamte Testdatei 17/17 grün. |
| `pnpm -r --if-present typecheck` | Sechs Paketprüfungen bestanden. Vier große Prüfungen (Engine, KI, Server, Web) wurden vom Cloud-Host mit Exit 137 beendet, nicht als grün gewertet. |
| `pnpm -r --if-present build` | Sechs Paket-Builds bestanden. Engine/KI wurden vom Host beendet, Server scheiterte am JavaScript-Speicherlimit, Web am 240-Sekunden-Limit des Gesamtversuchs. Kein vollständiger Build behauptet. |
| Gezielte KI-/Begrenzungsnachtests | Revisor 13/13, die vier zuvor auffälligen Workshop-/Finanzierungsfälle grün. Lieferungs-/Ersatzteiltests 26/26, einschließlich der getrennt gehaltenen historischen Vorab-Sperre. |
| Gebündelte KI-/Root-Läufe | Der Host beendete größere Läufe; bestandene Einzelprüfungen sind separat ausgewiesen. Keine generelle Behauptung, dass alle Tests auf allen Branches grün seien. |

Die Beispiele aus dem Deckbau und den KI-Partien stehen im
[separaten Prüfbericht](validation/selfplay.md) und in aggregierter JSON-Form
bei den reproduzierbaren Seeds. Beide Seiten wurden mit normalen Engine-Aktionen
gespielt, nicht mit ausgedachten Ersatzresultaten. Eine Partie endete regulär,
eine erreichte 600 Aktionen; kein Sieger wird aus einem Zwischenstand abgeleitet.
Ein Vorlauf riss außerdem die Lücke in der KI-Auswahl von Sanduhr auf; die
Reproduktion und Gegenprobe laufen über den echten Installationspfad.
Der vollständige historische Checkout für `check:card-spec-decision-checkpoints`
ist in dieser Cloud nicht materialisiert; das Gate endete vor Testausführung
mit ENOENT. Visuelle Vollkartenprüfung und Aktivierung bleiben lokal.

## Einzelübersicht der 74 betroffenen Kartendefinitionen

Die Kurzfassungen beziehen sich auf den gebundenen Entwurf; ein verlinkter Pfad bezeichnet relevante Regressionsevidenz, nicht zwingend einen isolierten Volltest aller Karteneffekte. Bei „Struktur-/Kostenabgleich“ wird kein Einzeltest behauptet. Alle 74 aufgeführten Printings sind laut Renderbeleg an ein Rohbild gebunden (20 neue Bildversionen, 54 Wiederverwendungen). Vollkarten mit Impact folgen lokal.

| Karte / Definition | Titel und Typ | Credits | Änderungsumfang laut gebundenem Entwurf | Prüfpfad | Gebundenes Rohbild |
|---|---|---:|---|---|---|
| MW-C06 · 622 unverändert | Boreas (ICE) | 3 → 5 | Äußerstes ICE +3 Stärke; bis zu 2 Credits Verlust, zweimal Runende | [Boreas-CardSpec](../../../../packages/cards/src/engine/maintenance-window-boreas.test.ts) | Bestand · `mw-c06-1996.png` |
| MW-C16 · 657 unverändert | Reservestation → Altes Serverrack (Asset) | 2 → 0 | Nicht einzigartiger Datenknoten; 3 gebundene ICE-Rezcredits, Selbsttrash nach Verbrauch | Struktur-/Kostenabgleich | neu · `mw-c16-166.png` |
| MW-C18 · 671 unverändert | Helix R-4 (Asset) | 3 → 6 | 3 Credits je Aktion; bis zu 7 Rezrabatt nach Überlastung und Derez | Struktur-/Kostenabgleich | Bestand · `mw-c18-1996.png` |
| MW-C19 · 674 unverändert | Aktentresor (Asset) | 2 → 2 | Hinterhalt: 2 Credits für 2 Tags; keine Ziehaktion | [wartungsfenster-send-backup-and-records-vault.test.ts](../../../../packages/engine/src/index-tests/mechanics/wartungsfenster-send-backup-and-records-vault.test.ts) | Bestand · `mw-c19-1996.png` |
| MW-C20 · 675 unverändert | Kaltarchiv (Asset) | 2 → 0 | Anlage statt Datenknoten-Subtyp; Überlastungsfähigkeit kostet 2 | [corp-engine.test.ts](../../../../tests/maintenance-window/repair-reactive-group/corp-engine.test.ts) | Bestand · `mw-c20-1996.png` |
| MW-C22 · 626 unverändert | Sicherheitszone (Upgrade) | 3 → 5 | +3 Trashkosten für andere lokale Knoten/Upgrades; erster lokaler Runner-Trash: 1 Credit für 1 Netzwerkschaden, einmal je Run | [maintenance-window-floodgate.test.ts](../../../../packages/engine/src/index-tests/mechanics/maintenance-window-floodgate.test.ts) | Bestand · `mw-c22-1996.png` |
| MW-C23 · 652 unverändert | Stellwerk (Upgrade) | 2 → 1 | Nur Rezkosten; Verschiebung weiterhin 2 Credits | Struktur-/Kostenabgleich | Bestand · `mw-c23-1996.png` |
| MW-C24 · 672 unverändert | Kalibrierstation (Upgrade) | 2 → 4 | Ein Exemplar je Fort, Wahl beim Rezzen; −2 Rez und ein Verschleißmarker je Zug für gewählten ICE-Typ | [ai-native.test.ts](../../../../tests/maintenance-window/calibration-station/ai-native.test.ts) | Bestand · `mw-c24-1996.png` |
| MW-C27 · 628 unverändert | Nachschub für die Nachtschicht → Wir brauchen Verstärkung (Operation) | 1 → 0 | 2 Karten, zusätzlich 2 bei eigener überlasteter Installation | [wartungsfenster-send-backup-and-records-vault.test.ts](../../../../packages/engine/src/index-tests/mechanics/wartungsfenster-send-backup-and-records-vault.test.ts) | Bestand · `mw-c27-1996.png` |
| MW-C30 · 663 unverändert | Wir kennen deine Freunde (Operation) | 2 → 2 | Wahl: offenen Kontakt/Cyberpunk trashen oder Runnerhand ansehen; keine vorherige Runbedingung | [wartungsfenster-we-know-your-friends.test.ts](../../../../packages/engine/src/index-tests/mechanics/wartungsfenster-we-know-your-friends.test.ts) | Bestand · `mw-c30-1996.png` |
| MW-C31 · 683 unverändert | Tessa Ried, Disposition (Asset) | 1 → 0 | Für 1 Aktion oberste 3 F&E-Karten ordnen, dann 1 ziehen | [engine.test.ts](../../../../tests/maintenance-window/shift-planner/engine.test.ts) | Bestand · `mw-c31-1996.png` |
| MW-C32 · 684 unverändert | Einmal durchwischen (Operation) | 1 → 0 | Virusmodus bleibt; zweiter Modus zieht 2 und legt 1 HQ-Karte unter F&E | Struktur-/Kostenabgleich | Bestand · `mw-c32-1996.png` |
| MW-C34 · 690 unverändert | Sicherheit zahlt sich aus (Operation) | 1 → 0 | 2 Credits oder 4 bei eigenem installiertem ungerezztem ICE | Struktur-/Kostenabgleich | Bestand · `mw-c34-1996.png` |
| MW-C36 · 695 unverändert | Danke für Ihren Besuch → Nemesis-Abwehrzentrale (Operation → Asset) | 0 → 2 | Operation wird Anlage; nach erfolgreichem Run ICE-Verschleiß für 2 Credits Runnerverlust oder Aufspüren 3/Tag | [wartungsfenster-nemesis.test.ts](../../../../packages/engine/src/index-tests/mechanics/wartungsfenster-nemesis.test.ts) | neu · `mw-c36-166.png` |
| MW-C37 · 696 unverändert | In einem Aufwasch (Operation) | 0 → 0 | 1–2 verschiedene Karten zum gedruckten Wartungspreis; bei zwei optional ein ICE reparieren; kein Ziehen | [while-were-at-it-chronicle.test.tsx](../../../../apps/web/app/while-were-at-it-chronicle.test.tsx) | Bestand · `mw-c37-1996.png` |
| MW-C39 · 699 unverändert | Atlas (ICE) | 5 → 5 | Bei Runbeginn Überlastung für +3 Stärke auf anderes lokales ICE; Runende-Subroutine | [ai.native.test.ts](../../../../tests/maintenance-window/atlas/ai.native.test.ts) | Bestand · `mw-c39-1996.png` |
| MW-C44 · 705 unverändert | Sanduhr (ICE) | 3 → 5 | Aktionsverlust; Corp wählt bis zu 2 Runnercredits Verlust oder Überlastung zum Runende | [Installationsquote und Runner-Pfad](../../../../packages/ai/src/corp/defense/mw-hourglass-install.native.test.ts) | Bestand · `mw-c44-1996.png` |
| MW-C45 · 706 unverändert | Rechenzeit zu vermieten (Asset) | 2 → 2 | 2 Credits im Runnerzug; erfolgreicher lokaler Run leert Guthaben, Corpzug zahlt Rest aus | [ai.native.test.ts](../../../../tests/maintenance-window/cycles-for-lease/ai.native.test.ts) | Bestand · `mw-c45-1996.png` |
| MW-C47 · 708 unverändert | Mara Voss, Außendienst (Asset) | 2 → 1 | Nur Rezkosten; Reparatur weiterhin 1 Aktion plus 2 Credits | Struktur-/Kostenabgleich | Bestand · `mw-c47-1996.png` |
| MW-C48 · 709 unverändert | Kreuzkupplung (Upgrade) | 3 → 4 | Tausch zweier gerezzter ICE bei Runbeginn kostet 1 Credit | Struktur-/Kostenabgleich | Bestand · `mw-c48-1996.png` |
| MW-C50 · 721 unverändert | Kern & Söhne (Asset) | 3 → 3 | 2 gebundene Entwicklungskredite; optionale Zugstart-Überlastung für 2 Credits und erste Aktion gegen 2 Marker | [prototype-works-chronicle.test.tsx](../../../../apps/web/app/prototype-works-chronicle.test.tsx) | Bestand · `mw-c50-1996.png` |
| MW-C57 · 728 unverändert | Einsatzprotokoll (Operation) | 1 → 0 | 2 Credits; bei eigenem ICE mit Verschleiß optional Aufspüren 3/Tag | [engine.test.ts](../../../../tests/maintenance-window/incident-log/engine.test.ts) | Bestand · `mw-c57-1996.png` |
| MW-C60 · 1223 unverändert | Stichprobe (ICE) | 3 → 3 | W6: 1–3 bringt 2 Credits; 4–6 verursacht 2 Netzwerkschaden; Runende | [ai.native.test.ts](../../../../tests/maintenance-window/spot-check/ai.native.test.ts) | Bestand · `mw-c60-spot-check-v1.png` |
| MW-C62 · 1229 unverändert | Servicebucht (Upgrade) | 2 → 1 | Nur Rezkosten; Archiv-ICE weiterhin als Ersatzteil vorbereiten | Struktur-/Kostenabgleich | Bestand · `servicebucht-0888a509.png` |
| MW-C63 · 1230 unverändert | Ersatz laut Stückliste (Operation) | 1 → 0 | Nur Spielkosten; Austausch plus Zahlung unverändert | Struktur-/Kostenabgleich | Bestand · `ersatz-laut-stueckliste-5481c767.png` |
| MW-C67 · 1239 unverändert | Rückrufcontainer (Asset) | 2 → 0 | 1 Aktion und Selbsttrash für 2 Credits; Hardware-Hinterhalt bleibt | Struktur-/Kostenabgleich | neu · `mw-c67-166.png` |
| MW-C70 · 1245 unverändert | Mika Noll, Wareneingang → Mika Noll, Pfändungsdienst (Asset) | 1 → 0 | Entwickelbarer Hinterhalt: 2 Runnercredits Verlust je Marker; 1 Aktion und HQ-ICE abwerfen für 3 Credits | [wartungsfenster-mika-noll.test.ts](../../../../packages/engine/src/index-tests/mechanics/wartungsfenster-mika-noll.test.ts) | neu · `mw-c70-166.png` |
| MW-C73 · 1250 unverändert | Revisor (ICE) | 3 → 3 | 1 Netzwerkschaden; Runende nur nach letzter Passage mit ausgeführter Subroutine | [engine.test.ts](../../../../tests/maintenance-window/auditor/engine.test.ts) | neu · `mw-c73-166.png` |
| MW-C76 · 1253 unverändert | Austauschlager (Asset) | 1 → 0 | Nur Rezkosten; Vorbereitung und Installationsrabatt bleiben | Struktur-/Kostenabgleich | Bestand · `mw-c76-1996.png` |
| MW-C78 · — → 1316 | Jormungand (ICE) | neu → 15 | Zugstart-Bewegung außen, optional mit Nachbar-ICE; 2 Verschleiß je bewegtem ICE; dreimal Runende | [mw-jormungand.native.test.ts](../../../../packages/engine/src/game/play/mw-jormungand.native.test.ts) | neu · `mw-c78-166.png` |
| MW-C79 · — → 1317 | Tribunal (ICE) | neu → 11 | Runner wählt Programm- und Hardwaretrash; 2 Netzwerkschaden; Runende; 2 Verschleiß, wenn alles gebrochen | [mw-tribunal.native.test.ts](../../../../packages/engine/src/game/run/mw-tribunal.native.test.ts) | neu · `mw-c79-166.png` |
| MW-C80 · — → 1318 | Möbius (ICE) | neu → 9 | Bis zu 2 Credits Verlust; einmal pro Run ausstöpseln oder zur äußersten Position zurück; Runende | [mw-mobius.native.test.ts](../../../../packages/engine/src/game/run/mw-mobius.native.test.ts) | neu · `mw-c80-166.png` |
| MW-C81 · — → 1319 | Schrottfresser (ICE) | neu → 7 | Bis zu 4 offene Archiv-ICE als Stärke und Verbrauch für Programmtrash; Runende | [mw-scrap-eater.native.test.ts](../../../../packages/engine/src/game/run/mw-scrap-eater.native.test.ts) | neu · `mw-c81-166.png` |
| MW-C82 · — → 1320 | Wir bauen das Netz neu (Operation) | neu → 8 | Bis zu 4 ICE neu verteilen, Verschleiß entfernen; optional eines mit −6 rezzen | [mw-rebuild-net.native.test.ts](../../../../packages/engine/src/game/play/mw-rebuild-net.native.test.ts) | neu · `mw-c82-166.png` |
| MW-C83 · — → 1321 | Restpostenbörse (Asset) | neu → 0 | 1 Aktion, 1 HQ-Karte abwerfen, 2 Credits und 1 Karte ziehen; einmal je Zug | [clearance-exchange.native.test.ts](../../../../packages/ai/src/corp/hand-management/clearance-exchange.native.test.ts) | neu · `mw-c83-166.png` |
| MW-R04 · 660 unverändert | Nachtschwalbe (Programm) | 3 → 6 | 1 Credit Wächterbruch/Pump; Überlastung und 1 Credit brechen bis zu zwei ohne Stärkevergleich | Struktur-/Kostenabgleich | Bestand · `mw-r04-1996.png` |
| MW-R07 · 666 unverändert | Bruchlinie (Programm) | 2 → 0 | Selbsttrash: −2 Stärke auf aktuelles ICE für die Begegnung | Struktur-/Kostenabgleich | Bestand · `mw-r07-1996.png` |
| MW-R14 · 641 unverändert | Vesper H-4 (Hardware) | 3 → 4 | +4 Handgröße; Selbsttrash verhindert bis zu 3 Netzwerkschaden | Struktur-/Kostenabgleich | Bestand · `mw-r14-1996.png` |
| MW-R15 · 650 unverändert | Wechselschacht (Hardware) | 3 → 5 | +1 Handgröße nur aktiv; Überlastungs-Installation mit −3 Credits | Struktur-/Kostenabgleich | Bestand · `mw-r15-1996.png` |
| MW-R17 · 625 unverändert | Ein paar gute Kunden (Ressource) | 4 → 4 | Kontakt ergänzt; für MW-C30 als solcher adressierbar | Struktur-/Kostenabgleich | Bestand · `mw-r17-1996.png` |
| MW-R19 · 647 unverändert | Dr. Imanis Hinterhofwerkstatt (Ressource) | 2 → 4 | Erstes aus der Hand installiertes Programm je eigener Zug −3, über alle Exemplare | Struktur-/Kostenabgleich | Bestand · `mw-r19-1996.png` |
| MW-R22 · 678 unverändert | Du warst nie hier (Ressource) | 2 → 2 | Selbsttrash nach erhaltenen Tags im eigenen Run entfernt genau 1; kein Ziehen | Struktur-/Kostenabgleich | Bestand · `mw-r22-1996.png` |
| MW-R24 · 681 unverändert | Auszahlung (Prep) | 1 → 0 | 3 Credits für vollständigen Zugriffsverzicht; beim Spielen aus dem Spiel | Struktur-/Kostenabgleich | Bestand · `mw-r24-1996.png` |
| MW-R26 · 633 unverändert | Paket ohne Absender → Unter der Ladentheke (Prep) | 1 → 0 | 2 Karten; bei vorgezeigter Hardware zusätzlich 1 Karte und 1 Credit | [under-the-counter.test.ts](../../../../packages/engine/src/index-tests/maintenance-window/under-the-counter.test.ts) | neu · `mw-r26-under-the-counter-166.png` |
| MW-R27 · 643 unverändert | Spurenverwischung (Prep) | 1 → 0 | Bis zu 2 Tags entfernen | Struktur-/Kostenabgleich | Bestand · `mw-r27-1996.png` |
| MW-R30 · 673 unverändert | Flankenangriff (Prep) | 2 → 2 | Subtyp Sabotage | Struktur-/Kostenabgleich | Bestand · `mw-r30-1996.png` |
| MW-R34 · 689 unverändert | Briefkasten Null (Hardware) | 2 → 0 | Überlastung zieht 3; Handgröße und Wartung bleiben | [mailbox.native.test.ts](../../../../tests/maintenance-window/generic-runner-contracts/mailbox.native.test.ts) | Bestand · `mw-r34-1996.png` |
| MW-R36 · 693 unverändert | Falsch zugestellt (Prep) | 0 → 0 | Corp muss 2 Credits und ungerezztes installiertes ICE haben; Corp −2, Runner +2 | Struktur-/Kostenabgleich | Bestand · `mw-r36-1996.png` |
| MW-R37 · 694 unverändert | Wieder am Netz (Ressource) | 2 → 2 | Nach erster normaler Wartung im eigenen Zug optional Run ohne Zusatzaktion; kein Ziehen | Struktur-/Kostenabgleich | Bestand · `mw-r37-1996.png` |
| MW-R38 · 698 unverändert | Die Wände haben Ohren (Ressource) | 3 → 4 | Nach erfolgreichem Archivrun auf Zugriffe verzichten, HQ privat ansehen und 2 Credits erhalten | [ai.native.test.ts](../../../../tests/maintenance-window/the-walls-have-ears/ai.native.test.ts) | Bestand · `mw-r38-1996.png` |
| MW-R42 · 712 unverändert | Leibwächter (Programm) | 5 → 5 | Wächterbrechen für 1, +2 Stärke für 2; Überlastung/1 schützt installiertes Programm vor Trash | [ai.native.test.ts](../../../../tests/maintenance-window/bodyguard/ai.native.test.ts) | Bestand · `mw-r42-1996.png` |
| MW-R43 · 713 unverändert | Dr. Keens Diagnose (Programm) | 2 → 1 | Nur Installationskosten; Stärkebonus bleibt verschleißabhängig | Struktur-/Kostenabgleich | Bestand · `mw-r43-1996.png` |
| MW-R44 · 714 unverändert | Kavitation (Programm) | 3 → 5 | 2 Verschleißmarker ohne Zusatzcredit; weiterhin einmal je Run nach vollständigem Bruch und Passage | [ai.native.test.ts](../../../../tests/maintenance-window/cavitation/ai.native.test.ts) | Bestand · `mw-r44-1996.png` |
| MW-R45 · 715 unverändert | Koffer für alle Fälle (Hardware) | 1 → 0 | 2 normale Wartungscredits; Selbsttrash verhindert 1 Fleischschaden, leer sofort trashen; kein Ziehen | Struktur-/Kostenabgleich | Bestand · `mw-r45-1996.png` |
| MW-R47 · 717 unverändert | Lena zahlt pünktlich (Ressource) | 1 → 1 | Erster Run bei leerer Karte legt 1 Credit ab; Auszahlung bei eigenem Zugbeginn | [ai.native.test.ts](../../../../tests/maintenance-window/lena-pays-on-time/ai.native.test.ts) | Bestand · `mw-r47-1996.png` |
| MW-R48 · 718 unverändert | Nur eine Kleinigkeit (Prep) | 0 → 0 | 1 Credit und 1 Karte; optionale kostenlose Wartung | Struktur-/Kostenabgleich | Bestand · `mw-r48-1996.png` |
| MW-R53 · 733 unverändert | Splitterfänger (Hardware) | 2 → 2 | Sprachkorrektur, keine Regeländerung: +2 Handgröße, bis zu 2 Netzwerk-/Fleischschaden verhindern | Struktur-/Kostenabgleich | Bestand · `mw-r53-1996.png` |
| MW-R58 · 1220 unverändert | Blindstecker (Programm) | 1 → 0 | Nur Installationskosten; einmaliger Bruch für 2 Credits und Selbsttrash | Struktur-/Kostenabgleich | Bestand · `mw-r58-1996.png` |
| MW-R59 · 1221 unverändert | Rückholfaden (Programm) | 2 → 1 | Nur Installationskosten; Archivrun, Wartezeit und Installationsaktion bleiben | Struktur-/Kostenabgleich | Bestand · `mw-r59-1996.png` |
| MW-R60 · 1222 unverändert | Belegschaftskasse (Ressource) | 1 → 0 | 8 Credits bei Installation, bis zu 3 je Aktion entnehmen | Struktur-/Kostenabgleich | Bestand · `mw-r60-workers-fund-v1.png` |
| MW-R62 · 1225 unverändert | Spindel S-2 (Programm) | 4 → 4 | +2 Stärke je Hardwareinstallation bis Zugende; Code-Tor-Bruch/Pump je 1 Credit | Struktur-/Kostenabgleich | Bestand · `mw-r62-spindle-s-2-v1.png` |
| MW-R63 · 1226 unverändert | Nicht meine Adresse → Reißleine (Ressource) | 1 → 0 | Verdeckt; Selbsttrash verhindert 1 drohenden Tag im Run und beendet ihn; kein Ziehen | Struktur-/Kostenabgleich | neu · `mw-r63-ripcord-166.png` |
| MW-R66 · 1232 unverändert | Puls L-2, Logikanalysator (Hardware) | 2 → 1 | Nur Installationskosten; Messung weiterhin 1 Aktion und 1 Credit | Struktur-/Kostenabgleich | Bestand · `puls-l-2-logikanalysator.png` |
| MW-R67 · 1236 unverändert | Pico T-5, Sortierkartusche (Hardware) | 1 → 0 | Bei Installation oberste 4 Stackkarten; Hardwareauswahl, Rest unter den Stack | Struktur-/Kostenabgleich | Bestand · `pico-t-5-sorting-cartridge.png` |
| MW-R70 · 1240 unverändert | Frisch zusammengesteckt (Prep) | 1 → 1 | Doppel-Prep: Handinstallation zu normalen Creditkosten, dann HQ/F&E-Run mit +2 Zugriffen bei Erfolg | Struktur-/Kostenabgleich | Bestand · `freshly-rigged.png` |
| MW-R74 · 1248 unverändert | Wo ist die Lieferung? (Prep) | 1 → 0 | Run, bei Erfolg 2 Credits; offenes Ersatzteil für 1 zusätzlichen Credit verwerten | Struktur-/Kostenabgleich | neu · `mw-r74-wheres-the-shipment-166.png` |
| MW-R75 · 1255 unverändert | Diagnosechip → Sita Linkchip (Hardware) | 2 → 0 | Basislink 1 kostenlos (eine Basislinkkarte pro Trace) oder +1 Link für 2 | Struktur-/Kostenabgleich | Bestand · `mw-r75-1996.png` |
| MW-R77 · 1257 unverändert | Fremdwartung (Ressource) | 2 → 1 | Nach normaler Wartung selbst trashen für 2 Verschleiß auf gerezztem ICE | Struktur-/Kostenabgleich | Bestand · `mw-r77-1996.png` |
| MW-R78 · — → 1322 | Prometheus (Programm) | neu → 12 | Universalbreaker 3 MU/Stärke 5; vollständig gebrochenes ICE erhält Verschleiß | [mw-prometheus.native.test.ts](../../../../packages/engine/src/index-tests/mechanics/mw-prometheus.native.test.ts) | neu · `mw-r78-1996.png` |
| MW-R79 · — → 1323 | Geisterstadt (Programm) | neu → 9 | Archiv-Erfolge laden Virusmarker; Paare umgehen ICE auf Run zu anderem Fort | [mw-ghost-town.native.test.ts](../../../../packages/engine/src/index-tests/mechanics/mw-ghost-town.native.test.ts) | neu · `mw-r79-1996.png` |
| MW-R80 · — → 1324 | Elster (Programm) | neu → 7 | Bis zu 3 getrashte eigene Programme parken; Zugstart-Installation ohne Aktion mit −3 | [magpie-reserve.test.ts](../../../../packages/engine/src/index-tests/mechanics/magpie-reserve.test.ts) | neu · `mw-r80-1996.png` |
| MW-R81 · — → 1325 | Lazarus IX (Hardware) | neu → 11 | +4 MU; 3 Notstrommarker schützen im Run Programm oder Hardware vor Trash und beenden ihn | [lazarus.native.test.ts](../../../../packages/engine/src/index-tests/maintenance-window/lazarus.native.test.ts) | neu · `mw-r81-1996.png` |
| MW-R82 · — → 1326 | Die zweite Wirbelsäule (Hardware) | neu → 8 | Einzigartig; Zugstartinstallation ohne Aktion, freiwillige Überlastung für 1 Zusatzaktion | [second-spine.native.test.ts](../../../../packages/engine/src/index-tests/maintenance-window/second-spine.native.test.ts) | neu · `mw-r82-1996.png` |
| MW-R83 · — → 1327 | Dreibrücken (Ressource) | neu → 7 | Je Zentralfort 2 Credits; Auszahlung bei Erfolg, Rest am Zugende entfernen | [maintenance-window-three-bridges.native.test.ts](../../../../packages/ai/src/runtime/maintenance-window-three-bridges.native.test.ts) | neu · `mw-r83-1996.png` |
