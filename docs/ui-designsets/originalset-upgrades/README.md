# Deutsche Originalset-Upgrades

Stand: 12.12.2026

Alle 26 Originalset-Upgrades besitzen eigene, geprüfte Illustrationen und
vollständige deutsche Kartenbilder im gemeinsamen Silberrahmen.
Deutsche Namen und Regeln führt jeweils `text.localizations.de` der CardSpec;
englische Identität und Mechanik bleiben erhalten. Die
[Kartenübersicht](../../../data/card-assets/localized/de/README.md) bindet
die fertigen Vollkarten und Originalwerte.

Alle 26 Originalset-Upgrades sind zusätzlich auf Englisch gesetzt. Die
[englische Upgrade-Galerie](../corporation-upgrades/gallery.html) zeigt sie
mit den 18 Upgrades aus Proteus und Classic sowie den deutschen Vergleichsbildern.

## Gemeinsame Bildrichtung und Rahmen

Die [Bildsprache von 1996](../../set-design/knowledge/set-design-defaults.md#bildsprache-des-klassischen-netrunner) verbindet gemalte Szenen, frühe Computergrafik und Collagen. So zeigen die Stadtnetze eine eigene Perspektive auf den Ort. Paris erscheint als zerrissene Fotografie, Singapur als geometrische Orchidee aus Hafenanlagen. Die Bildquelle und der jeweils verwendete Prompt sind bei der Karte verlinkt.

Alle veröffentlichten Upgrades verwenden den aktuellen silbernen Geräte-Rahmen
aus `../maintenance-window/frames.mjs`, mit seitlichen Gerätegehäusen, großem
Typfeld und mattschwarzen Creditsymbolen. Das Bildfenster bleibt 676 × 528 px.
Das Textfeld bleibt unverändert. Zu lange Texte werden zunächst gleichbedeutend
gekürzt und dem Nutzer vor der Übernahme gezeigt. Ohne Entscheidung werden
weder das Feld vergrößert noch Texte unter die Mindestschriftgröße gedrückt.
Die freigegebenen Volltexte passen mit 28 bis 36 px in das Standardfeld.

Die Typografie ist mit allen 26 privaten Originaldrucken abgeglichen.
Bei den neun Regionen stehen die Standardregeln kleiner und aufrecht in
einer Serifenschrift unter dem Haupttext. ICE, Agenda/Agenden, Node/Nodes,
Upgrade/Upgrades, Daemon, Worms, Icebreaker einschließlich „Icebreakern“,
Walls, Stealth, Region/Regionen und numerisches Trace werden entsprechend
ihren Regelreferenzen fett gesetzt. Kartenselbstnamen und normale Wörter
wie Runner, Run oder HQ bleiben regulär. Wortlaut und Zahlen ändern sich
dadurch nicht. Der [Satzvertrag](../../architecture/card-rules/card-rule-text-formatting-spec.md#originalset-upgrades)
führt Referenzbefund und Formatregeln.

## Bindung und Textprüfung

| Definition | Originaltitel | Deutscher Titel | Rez / Trash | Stand |
| --- | --- | --- | --- | --- |
| 561 | Aardvark | Erdferkel | 0 / 4 | fertig |
| 562 | Antiquated Interface Routines | Veraltete Schnittstellenroutinen | 2 / 1 | fertig |
| 563 | Bizarre Encryption Scheme | Bizarre Verschlüsselung | 0 / 1 | fertig |
| 564 | Chester Mix | Chester Mix | 0 / 3 | fertig |
| 565 | Chimera | Chimäre | 2 / 3 | fertig |
| 566 | Crybaby | Heulsuse | 1 / 2 | fertig |
| 567 | Crystal Palace Station Grid | Stationsnetz Crystal Palace | 5 / 5 | fertig |
| 568 | Dedicated Response Team | Eingreifteam | 1 / 2 | fertig |
| 569 | Dieter Esslin | Dieter Esslin | 0 / 3 | fertig |
| 570 | Dr. Dreff | Dr. Dreff | 0 / 3 | fertig |
| 571 | Jenny Jett | Jenny Jett | 1 / 1 | fertig |
| 572 | Jerusalem City Grid | Stadtnetz Jerusalem | 2 / 5 | fertig |
| 573 | Namatoki Plaza | Namatoki Plaza | 3 / 1 | fertig |
| 574 | New Galveston City Grid | Stadtnetz New Galveston | 1 / 4 | fertig |
| 575 | Olivia Salazar | Olivia Salazar | 0 / 1 | fertig |
| 576 | Omni Kismet, Ph.D. | Omni Kismet, Ph.D. | 0 / 3 | fertig |
| 577 | Paris City Grid | Stadtnetz Paris | 2 / 6 | fertig |
| 578 | Red Herrings | Falsche Fährten | 1 / 1 | fertig |
| 579 | Rio de Janeiro City Grid | Stadtnetz Rio de Janeiro | 1 / 6 | fertig |
| 580 | Roving Submarine | Mobiles U-Boot | 3 / 0 | fertig |
| 581 | Singapore City Grid | Stadtnetz Singapur | 0 / 5 | fertig |
| 582 | Tesseract Fort Construction | Tesserakt-Fortbau | 2 / 3 | fertig |
| 583 | Tokyo-Chiba Infighting | Machtkampf Tokio–Chiba | 0 / 6 | fertig |
| 584 | Turbeau Delacroix | Turbeau Delacroix | 1 / 2 | fertig |
| 585 | Twenty-Four-Hour Surveillance | 24-Stunden-Überwachung | 1 / 2 | fertig |
| 586 | Washington, D.C., City Grid | Stadtnetz Washington, D.C. | 7 / 6 | fertig |

Die Namen sind auf Bedeutung, natürliches Deutsch und Kollisionen im aktuellen
Katalog geprüft. Eigennamen von Personen bleiben erhalten; Stadtnetze verwenden
bei Bedarf den deutschen Ortsnamen. Falsche Fährten übersetzt das englische
Idiom, Tesserakt-Fortbau die räumliche Festungskonstruktion und Machtkampf
Tokio–Chiba den internen Konkurrenzkampf.

Die Regeln sind mit CardSpecs, privatem Corpspoiler und
[Errata 1.70](<../../source/Netrunner Errata 1.70.md>) abgeglichen. Die
Regionsregeln bleiben vollständig. Bizarre Verschlüsselung erhält die direkte
verzögerte Wertung, Dr. Dreff den korrigierten Auslöser und Trashzeitpunkt.
Jenny Jett installiert das HQ-ICE tatsächlich an der innersten Position;
Omni Kismet und Stadtnetz Singapur tauschen ungerezztes ICE verdeckt aus.
Mobiles U-Boot berücksichtigt auch gelegte Entwicklungsmarker im letzten
eigenen Zug. Paris ersetzt verbrauchte Trace-Credits erst zum nächsten
eigenen Zugbeginn. Falsche Fährten verteuert jede gestohlene Agenda und bleibt
für den betreffenden Run wirksam. Rio würfelt beim Passieren gerezzten ICE,
Tesserakt-Fortbau hängt seine Subroutine hinten an und 24-Stunden-Überwachung
sperrt ausschließlich Credits aus Stealth-Quellen. Turbeau Delacroix behält
Trace 10, den Zugriffsauslöser und das Limit pro Run. Stadtnetz Washington,
D.C. reduziert den Entwicklungsbedarf hier installierter Agenden um 1.

## Illustrationen und aktuelle deutsche Texte

Die folgenden Texte spiegeln die aktuellen CardSpecs; die Engine führt
weiterhin die Mechanik.

## 349: Erdferkel

Bei Runs hier darf der Runner keine Worms nutzen.

Nutzt er bei ungerezztem Erdferkel einen Worm, darfst du Erdferkel rezzen und den Worm trashen. Für diesen Worm am aktuellen ICE bezahlte Credits verfallen wirkungslos. Er darf das ICE mit weiteren Icebreakern brechen.

Ein verchromtes Erdferkel saugt mit seiner langen Faltenschnauze einen Datenwurm ein.

[Illustration](../../../data/card-assets/localized/de/art/onr_v1_349_aardvark.png) · [Verwendeter Imagegen-Prompt](prompts/erdferkel-v1.md)

## 350: Veraltete Schnittstellenroutinen

Alle ICE auf diesem Datenfort haben +1 Stärke.

Eine alte Rechenmaschine steckt in der glatten Glaswand eines modernen Datenforts.

[Illustration](../../../data/card-assets/localized/de/art/onr_v1_350_antiquated-interface-routines.png) · [Verwendeter Imagegen-Prompt](prompts/schnittstellenroutinen-v1.md)

## 351: Bizarre Verschlüsselung

Nur in Neben-Datenforts installierbar.

Greift der Runner hier auf Agenden zu, lege sie statt der Wertung ins Datenfort zurück. Zu Beginn seines nächsten Zuges wertet er jede davon, die noch dort liegt.

Schwarzweiße Reißverschlüsse verknoten sich um ein einzelnes gelbes Auge.

[Illustration](../../../data/card-assets/localized/de/art/onr_v1_351_bizarre-encryption-scheme.png) · [Verwendeter Imagegen-Prompt](prompts/bizarre-verschluesselung-v1.md)

## 352: Chester Mix

Die Installationskosten für ICE auf diesem Datenfort sind um 2 Credits reduziert.

Chester Mix schiebt die Regler dreier Pulte wie an einem Mischpult.

[Illustration](../../../data/card-assets/localized/de/art/onr_v1_352_chester-mix.png) · [Verwendeter Imagegen-Prompt](prompts/chester-mix-v1.md)

## 353: Chimäre

Wenn der Runner auf Chimäre zugreift, trashe einen installierten Daemon des Runners.

Löwe, Widder und Schlange teilen sich den Körper einer gezeichneten Bestie.

[Illustration](../../../data/card-assets/localized/de/art/onr_v1_353_chimera.png) · [Verwendeter Imagegen-Prompt](prompts/chimaere-v1.md)

## 354: Heulsuse

Wenn der Runner auf Heulsuse zugreift, gib ihm 1 Crying-Counter. Jeder Crying-Counter reduziert den Link des Runners bei jedem Trace-Versuch um 2.

Der Runner kann für 1 Aktion und 2 Credits einen Crying-Counter entfernen.

Aus dem Lautsprecher eines Babyphons rollt eine gläserne Träne.

[Illustration](../../../data/card-assets/localized/de/art/onr_v1_354_crybaby.png) · [Verwendeter Imagegen-Prompt](prompts/heulsuse-v1.md)

## 355: Stationsnetz Crystal Palace

Bei Runs hier kostet das Brechen jeder ICE-Subroutine zusätzlich 1 Credit.

Installiere Regionen nur, wenn du den Rez bezahlen kannst; rezze sie dabei sofort. Pro Datenfort nur 1 Region; trashe ältere.

Prismen und schmale Brücken schweben über der Erdkrümmung.

[Illustration](../../../data/card-assets/localized/de/art/onr_v1_355_crystal-palace-station-grid.png) · [Verwendeter Imagegen-Prompt](prompts/stationsnetz-crystal-palace-v1.md)

## 356: Eingreifteam

Wenn der Runner auf Eingreifteam zugreift und mindestens 1 Tag hat, verursache bei ihm 3 Fleischschaden.

In einem Einsatzwagen wenden sich drei Frauen gleichzeitig dem Licht zu.

[Illustration](../../../data/card-assets/localized/de/art/onr_v1_356_dedicated-response-team.png) · [Verwendeter Imagegen-Prompt](prompts/eingreifteam-v1.md)

## 357: Dieter Esslin

Wenn der Runner auf Dieter Esslin zugreift, verursache bei ihm 1 Netzwerkschaden.

Dieter Esslin lächelt über einem elektrisch geladenen Kontaktfeld.

[Illustration](../../../data/card-assets/localized/de/art/onr_v1_357_dieter-esslin.png) · [Verwendeter Imagegen-Prompt](prompts/dieter-esslin-v1.md)

## 358: Dr. Dreff

Passiert der Runner hier das letzte ICE oder startet einen Run ohne ICE, darfst du ein HQ-ICE wählen.

Zahle seine halben Rezkosten, abgerundet: Der Runner begegnet ihm. Der Run ist erst nach seiner Passage erfolgreich. Trashe es nach der Begegnung. Nur einmal pro Run hier.

In der Lupe des Doktors spiegelt sich ein winziger Wächter.

[Illustration](../../../data/card-assets/localized/de/art/onr_v1_358_dr-dreff.png) · [Verwendeter Imagegen-Prompt](prompts/dr-dreff-v1.md)

## 359: Jenny Jett

Wenn der Runner hier das letzte ICE passiert oder einen Run ohne ICE startet, darfst du ein ICE aus HQ an der innersten Position installieren. Zahle 1 Credit je bereits hier installiertem ICE. Der Runner nähert sich dem neuen ICE.

Nur einmal pro Run hier.

Jenny Jett rast auf einem Bürostuhl durch den Versorgungsschacht.

[Illustration](../../../data/card-assets/localized/de/art/onr_v1_359_jenny-jett.png) · [Verwendeter Imagegen-Prompt](prompts/jenny-jett-v1.md)

## 360: Stadtnetz Jerusalem

Die Rezkosten für Walls auf diesem Datenfort sind um 2 Credits reduziert. Alle Walls dort haben +1 Stärke.

Rezze eine Region bei der Installation. Installiere sie nur, wenn du ihre Rezkosten bezahlen kannst. Pro Datenfort darf nur 1 Region installiert sein; trashe ältere Regionen.

Die Gassen von Jerusalem gehen auf dem Stadtplan in Kupferbahnen über.

[Illustration](../../../data/card-assets/localized/de/art/onr_v1_360_jerusalem-city-grid.png) · [Verwendeter Imagegen-Prompt](prompts/stadtnetz-jerusalem-v1.md)

## 361: Namatoki Plaza

Nur in Neben-Datenforts installierbar. Rezze die Karte beim Installieren; du musst ihren Rez bezahlen können.

Hier darf 1 Agenda oder 1 Node mehr installiert sein. Verlässt sie installiert das Spiel und ist das Fort dadurch überbelegt, trashe hier 1 Agenda oder 1 Node.

Tief stehendes Sonnenlicht trifft durch eine Öffnung im Turm auf den Platz.

[Illustration](../../../data/card-assets/localized/de/art/onr_v1_361_namatoki-plaza.png) · [Verwendeter Imagegen-Prompt](prompts/namatoki-plaza-v1.md)

## 362: Stadtnetz New Galveston

Alle Nodes und anderen Upgrades in diesem Datenfort kosten beim Trashen zusätzlich 2 Credits.

Rezze eine Region bei der Installation. Installiere sie nur, wenn du ihre Rezkosten bezahlen kannst. Pro Datenfort darf nur 1 Region installiert sein; trashe ältere Regionen.

Über den Resten des alten Galveston ragen die neuen Gebäude auf Stelzen empor.

[Illustration](../../../data/card-assets/localized/de/art/onr_v1_362_new-galveston-city-grid.png) · [Verwendeter Imagegen-Prompt](prompts/stadtnetz-new-galveston-v1.md)

## 363: Olivia Salazar

Während eines Runs auf dieses Datenfort darfst du ein hier installiertes ICE für die Hälfte der Kosten, abgerundet, rezzen. Derezze dieses ICE am Run-Ende.

Nur einmal pro Run auf dieses Datenfort.

Olivia Salazar bedient einen Hebel und lauscht zugleich ihrem Ohrhörer.

[Illustration](../../../data/card-assets/localized/de/art/onr_v1_363_olivia-salazar.png) · [Verwendeter Imagegen-Prompt](prompts/olivia-salazar-v1.md)

## 364: Omni Kismet, Ph.D.

Während eines Runs hier darfst du ein ungerezztes ICE dieses Forts gegen ein ICE aus HQ tauschen. Das neue ICE kommt verdeckt ins Spiel. Nur einmal pro Run hier.

Omni Kismet vertauscht Kugel und Würfel wie bei einem Zaubertrick.

[Illustration](../../../data/card-assets/localized/de/art/onr_v1_364_omni-kismet-ph-d.png) · [Verwendeter Imagegen-Prompt](prompts/omni-kismet-v1.md)

## 365: Stadtnetz Paris

Lege beim Rezzen 3 Credits aus der Bank auf diese Karte. Nutze sie nur für Traces bei Runs hier. Ersetze verbrauchte Credits zu Beginn deines nächsten Zuges.

Installiere Regionen nur, wenn du den Rez bezahlen kannst; rezze sie dabei sofort. Pro Datenfort nur 1 Region; trashe ältere.

Die Spiegelung des Eiffelturms in der Seine wird zur roten Leiterbahn.

[Illustration](../../../data/card-assets/localized/de/art/onr_v1_365_paris-city-grid.png) · [Verwendeter Imagegen-Prompt](prompts/stadtnetz-paris-v1.md)

## 366: Falsche Fährten

Der Runner muss für das Stehlen jeder Agenda aus diesem Datenfort zusätzlich 5 Credits zahlen. Das gilt auch im Run, in dem er Falsche Fährten trasht.

Ein Taucher folgt drei roten Fischen in die falsche Richtung.

[Illustration](../../../data/card-assets/localized/de/art/onr_v1_366_red-herrings.png) · [Verwendeter Imagegen-Prompt](prompts/falsche-faehrten-v1.md)

## 367: Stadtnetz Rio de Janeiro

Würfle jedes Mal, wenn der Runner bei einem Run hier ein gerezztes ICE passiert. Bei einer 1: Beende den Run.

Installiere Regionen nur, wenn du den Rez bezahlen kannst; rezze sie dabei sofort. Pro Datenfort nur 1 Region; trashe ältere.

Zwischen Zuckerhut und Regenwald spannen sich Sensornetze.

[Illustration](../../../data/card-assets/localized/de/art/onr_v1_367_rio-de-janeiro-city-grid.png) · [Verwendeter Imagegen-Prompt](prompts/stadtnetz-rio-de-janeiro-v1.md)

## 368: Mobiles U-Boot

Nur in Neben-Datenforts installierbar. Runs hier nur, wenn du im letzten eigenen Zug hier eine Karte installiert oder einen Entwicklungsmarker gelegt hast.

Installiere Regionen nur, wenn du den Rez bezahlen kannst; rezze sie dabei sofort. Pro Datenfort nur 1 Region; trashe ältere.

Ein gelbes U-Boot schwebt unter einem Bündel aus Unterseekabeln.

[Illustration](../../../data/card-assets/localized/de/art/onr_v1_368_roving-submarine.png) · [Verwendeter Imagegen-Prompt](prompts/mobiles-u-boot-v1.md)

## 369: Stadtnetz Singapur

Einmal während jedes Runs hier: Tausche ein ungerezztes ICE dieses Forts gegen ein ICE aus HQ. Es kommt verdeckt ins Spiel.

Installiere Regionen nur, wenn du den Rez bezahlen kannst; rezze sie dabei sofort. Pro Datenfort nur 1 Region; trashe ältere.

Die Hafenanlagen von Singapur bilden eine riesige geometrische Orchidee.

[Illustration](../../../data/card-assets/localized/de/art/onr_v1_369_singapore-city-grid.png) · [Verwendeter Imagegen-Prompt](prompts/stadtnetz-singapur-v1.md)

## 370: Tesserakt-Fortbau

Alle ICE dieses Datenforts erhalten nach ihren übrigen Subroutinen eine zusätzliche Subroutine:

→ Beende den Run, falls der Runner nicht 1 Credit zahlt.

Ein Datenfort aus verschachtelten Würfeln faltet sich durch sich selbst.

[Illustration](../../../data/card-assets/localized/de/art/onr_v1_370_tesseract-fort-construction.png) · [Verwendeter Imagegen-Prompt](prompts/tesserakt-fortbau-v1.md)

## 371: Machtkampf Tokio–Chiba

Erhalte nach jedem erfolglosen Run auf dieses Datenfort 2 Credits.

Installiere Regionen nur, wenn du den Rez bezahlen kannst; rezze sie dabei sofort. Pro Datenfort nur 1 Region; trashe ältere.

Zwei zerrissene Straßenfotografien prallen an der Bucht aufeinander.

[Illustration](../../../data/card-assets/localized/de/art/onr_v1_371_tokyo-chiba-infighting.png) · [Verwendeter Imagegen-Prompt](prompts/machtkampf-tokio-chiba-v1.md)

## 372: Turbeau Delacroix

Trace 10 – Gib dem Runner bei Erfolg 1 Tag.

Nur beim Zugriff auf Turbeau Delacroix und nur einmal pro Run auf dieses Datenfort.

Turbeau Delacroix hält eine kleine goldene Marke ins Licht der Jalousie.

[Illustration](../../../data/card-assets/localized/de/art/onr_v1_372_turbeau-delacroix.png) · [Verwendeter Imagegen-Prompt](prompts/turbeau-delacroix-v1.md)

## 373: 24-Stunden-Überwachung

Während Runs auf dieses Datenfort darf der Runner keine Credits aus Stealth-Quellen verwenden.

Ein Auge verfolgt das Signal durch den Wechsel von Tag und Nacht.

[Illustration](../../../data/card-assets/localized/de/art/onr_v1_373_twenty-four-hour-surveillance.png) · [Verwendeter Imagegen-Prompt](prompts/24-stunden-ueberwachung-v1.md)

## 374: Stadtnetz Washington, D.C.

Der Entwicklungsbedarf der in diesem Datenfort installierten Agenden ist um 1 reduziert.

Installiere Regionen nur, wenn du den Rez bezahlen kannst; rezze sie dabei sofort. Pro Datenfort nur 1 Region; trashe ältere.

Die Spiegelung des Obelisken verwandelt sich in eine schwarze Platine.

[Illustration](../../../data/card-assets/localized/de/art/onr_v1_374_washington-d-c-city-grid.png) · [Verwendeter Imagegen-Prompt](prompts/stadtnetz-washington-d-c-v1.md)
