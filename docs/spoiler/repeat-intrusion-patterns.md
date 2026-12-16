# Repeat Intrusion Patterns · Spoilerliste

[Alle Sets](README.md) · [Legende](README.md#legende) · 154 Karten · 143 spielbar · 11 nur in der Quelle

Repeat Intrusion Patterns V0.5 von R. G. Flack, 1999, aus der Sammlung v2.24. Die Nummern folgen für Korp und Runner getrennt der Lesereihenfolge im PDF, von links nach rechts und von oben nach unten.

**Spielbar** kennzeichnet die NETGRID-Fassung mit CardSpec. **Nur Quelle** kennzeichnet die [noch nicht umgesetzten Karten](../runbooks/imported-expansion-cards.md). Ihre deutschen Titel und Regeln sind Übersetzungen für diese Liste. Die englischen Texte und Werte stammen aus den Original-PDFs.

**[Korp (77)](#korp)** · [Agenda (11)](#agenda) · [ICE (33)](#ice) · [Operation (12)](#operation) · [Node (13)](#node) · [Upgrade (8)](#upgrade)

**[Runner (77)](#runner)** · [Programm (17)](#programm) · [Prep (19)](#prep) · [Hardware (10)](#hardware) · [Ressource (31)](#ressource)

## Korp

[Original-PDF · Korp](../source/PrivateScans/expansions/repeat-intrusion-patterns/originals/NR_v2.24.RepeatIntrusionPatterns-C.pdf) · 68 von 77 Karten spielbar

### Agenda

#### RIP-C001 · Schuldeingeständnis / Admission of Guilt

**Agenda – Gray Ops / Bad Publicity** · Entwicklungsbedarf 3 · Agendapunkte 2 · Rare · [ID 1101](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c001_admission-of-guilt.card-spec.ts) · **Spielbar** · PDF S. 1 · Zeile 1 · Spalte 1

**DE** Du musst diese Agenda bei der Installation exponieren. Greift der Runner auf sie zu, entferne alle Marker für schlechte Publicity. Wenn du diese Agenda wertest, erhältst du 1 Marker für schlechte Publicity.<br>
Hat die Korp mindestens 7 Punkte schlechte Publicity, verliert sie die Partie, selbst wenn sie gleichzeitig die Siegbedingungen erfüllt.

**EN** You must expose Admission of Guilt when you install it. If Runner accesses Admission of Guilt, remove all Bad Publicity counters. If you score Admission of Guilt, gain 1 Bad Publicity counter.<br>
If the Corp has 7 or more Bad Publicity points, it loses the game, even if it fulfills victory conditions at the same time.

<a id="rip-c002--beneficial-merger"></a>

#### RIP-C002 · Vorteilhafte Fusion / Beneficial Merger

**Agenda – Anlage** · Entwicklungsbedarf 5 · Agendapunkte 2 · Rare · [ID 1102](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c002_beneficial-merger.card-spec.ts) · **Spielbar** · PDF S. 1 · Zeile 1 · Spalte 2

**DE** Wenn du diese Agenda wertest, erhältst du 1 zusätzlichen Agendapunkt.

**EN** Score an additional 1 agenda point when you score Beneficial Merger.

#### RIP-C003 · Dreiste KI / Brazen AI

**Agenda – Research / AI** · Entwicklungsbedarf 3 · Agendapunkte 2 · Common · [ID 1103](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c003_brazen-ai.card-spec.ts) · **Spielbar** · PDF S. 1 · Zeile 1 · Spalte 3

**DE** Du musst diese Agenda bei der Installation exponieren. Greift der Runner darauf zu, ohne sie zu stehlen, erhält er [5]. Der Runner darf auf diese Agenda zugreifen und sich entscheiden, sie nicht zu stehlen. Greift er aus F&E darauf zu, muss er sie dir zeigen.

**EN** You must expose Brazen AI when you install it. If Runner accesses Brazen AI but does not score it, the Runner gains [5]. A Runner may access Brazen AI, and choose not to score it. If Brazen AI is accessed from R&D, Runner must show it to you.

#### RIP-C004 · Franchise in Mitarbeiterhand / Employee-Owned Franchise

**Agenda – Gray Ops** · Entwicklungsbedarf 4 · Agendapunkte 2 · Rare · [ID 1104](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c004_employee-owned-franchise.card-spec.ts) · **Spielbar** · PDF S. 1 · Zeile 1 · Spalte 4

**DE** Wenn du diese Agenda wertest, lege 6 Franchisemarker darauf.<br>
Franchisemarker: Überspringe in diesem Zug das Pflichtziehen. Nutze diese Fähigkeit nur zu Beginn deines Zuges.

**EN** Place 6 franchise counters on Employee-Owned Franchise when you score it.<br>
Franchise counter: Do not take your mandatory draw this turn. You may only use this ability at the start of your turn.

#### RIP-C005 · Bösartige KI / Malicious AI

**Agenda – Research / AI / Ambush** · Entwicklungsbedarf 5 · Agendapunkte 2 · Uncommon · [ID 1105](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c005_malicious-ai.card-spec.ts) · **Spielbar** · PDF S. 1 · Zeile 2 · Spalte 1

**DE** Greift der Runner auf diese Agenda zu, verursacht sie 1 Hirnschaden. Dieser Schaden kann nur verhindert werden, wenn der Runner zusätzlich zu allen anderen Kosten [3] zahlt.

**EN** If Runner accesses Malicious AI, it does 1 brain damage. This damage cannot be prevented unless the Runner pays [3] in addition to any other costs.

#### RIP-C006 · Netzmatrix-Technologie / Net Matrix Technology

**Agenda – Research** · Entwicklungsbedarf 5 · Agendapunkte 3 · Common · [ID 1106](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c006_net-matrix-technology.card-spec.ts) · **Spielbar** · PDF S. 1 · Zeile 2 · Spalte 2

**DE** Zu Beginn jedes Runs muss der Runner zusätzlich zu allen anderen Kosten [1] pro Tag zahlen oder den Run beenden.

**EN** At the start of each run, Runner must pay [1] for each tag, in addition to any other costs, or end the run.

#### RIP-C007 · Musterentwicklung / Pattern Development

**Agenda – Research / RIP** · Entwicklungsbedarf 4 · Agendapunkte 3 · Uncommon · [ID 1107](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c007_pattern-development.card-spec.ts) · **Spielbar** · PDF S. 1 · Zeile 2 · Spalte 3

**DE** Greift der Runner auf diese Agenda zu, gib jedem installierten Icebreaker einen RIP-Marker.<br>
Der Runner darf eine Aktion ausgeben und [1] zahlen, um einen RIP-Marker zu entfernen.

**EN** If Runner accesses Pattern Development, give each installed icebreaker a RIP counter.<br>
The Runner may remove a RIP counter by taking an action to pay [1].

<a id="rip-c008--research-technology"></a>

#### RIP-C008 · Forschungstechnologie / Research Technology

**Agenda – Forschung** · Entwicklungsbedarf 4 · Agendapunkte 3 · Common · [ID 1108](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c008_research-technology.card-spec.ts) · **Spielbar** · PDF S. 1 · Zeile 2 · Spalte 4

**DE** Wenn du diese Agenda wertest, darfst du bis zu 5 Karten ziehen.

**EN** When you score Research Technology, you may draw up to 5 cards.

#### RIP-C009 · RIP-Technologie / RIP Technology

**Agenda – Asset** · Entwicklungsbedarf 3 · Agendapunkte 2 · Rare · [ID 1109](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c009_rip-technology.card-spec.ts) · **Spielbar** · PDF S. 2 · Zeile 1 · Spalte 1

**DE** Die Rezkosten von RIP-ICE sinken um [1] auf mindestens [0].

**EN** The cost to rez RIP ice is reduced by [1] to a minimum of [0].

#### RIP-C010 · Synthetische Intelligenz / Synthetic Intelligence

**Agenda – Research / AI** · Entwicklungsbedarf 2 · Agendapunkte 2 · Common · [ID 1110](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c010_synthetic-intelligence.card-spec.ts) · **Spielbar** · PDF S. 2 · Zeile 1 · Spalte 2

**DE** Du darfst diese Agenda nicht in dem Zug werten, in dem du sie installierst.

**EN** You may not score Synthetic Intelligence the turn you install it.

#### RIP-C011 · Um die Ecke denken / Think Outside the Box

**Agenda – Asset** · Entwicklungsbedarf 3 · Agendapunkte 1 · Common · [ID 1111](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c011_think-outside-the-box.card-spec.ts) · **Spielbar** · PDF S. 2 · Zeile 1 · Spalte 3

**DE** Senke beim Rezzen eines ICE die Rezkosten um [1] auf mindestens [0], es sei denn, es ist bereits ein ICE desselben Namens gerezzt.

**EN** When you rez a piece of ice, reduce the rez cost by [1] to a minimum of [0], unless there is a piece of ice with the same name already rezzed.

### ICE

#### RIP-C012 · Arena

**ICE – Sentry** · Rez 4 · Stärke 0 · Uncommon · [ID 1311](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c012_arena.card-spec.ts) · **Spielbar** · PDF S. 2 · Zeile 1 · Spalte 4

**DE** → Beende den Run.<br>
Wenn der Runner der Arena begegnet, musst du ihm die oberste Karte von F&E zeigen. Ist es ein ICE, ersetze die Arena durch dieses ICE und trashe die Arena. Das Ersatz-ICE kommt kostenlos gerezzt ins Spiel. Lege die Karte andernfalls offen zurück auf F&E.

**EN** → End the run.<br>
When Runner encounters Arena, you must show the top card of R&D to the Runner. If it is ice, replace Arena with the ice, and trash Arena. The replacement ice comes into play rezzed, at no cost. Otherwise, place the card back on top of R&D face up.

#### RIP-C013 · Arenameister / Arena Champion

**ICE – Sentry / AP / Black Ice / Killer / Brainwipe / Sword** · Rez 9 · Stärke 4 · Uncommon · [ID 1113](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c013_arena-champion.card-spec.ts) · **Spielbar** · PDF S. 2 · Zeile 2 · Spalte 1

**DE** → Trashe ein Programm.<br>
→ Verursache 1 Hirnschaden. Der Runner darf diesen Schaden nicht verhindern.<br>
→ Verursache 1 Netzwerkschaden. Der Runner darf diesen Schaden nicht verhindern.

**EN** → Trash a program.<br>
→ Do 1 brain damage. The Runner may not prevent this damage.<br>
→ Do 1 Net damage. The Runner may not prevent this damage.

#### RIP-C014 · Stacheldrahtzaun / Barbed Wire Fence

**ICE – Wall / RIP** · Rez 4 · Stärke 0 · Rare · [ID 1114](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c014_barbed-wire-fence.card-spec.ts) · **Spielbar** · PDF S. 2 · Zeile 2 · Spalte 2

**DE** → Verursache 1 Netzwerkschaden.<br>
→ Beende den Run.<br>
Dieses ICE erhält +1 Stärke für jeden RIP-Marker auf den Icebreakern des Runners.<br>
Setzt der Runner einen Icebreaker gegen dieses ICE ein, gib diesem Icebreaker nach der Begegnung einen RIP-Marker.<br>
Der Runner darf eine Aktion ausgeben und [1] zahlen, um einen RIP-Marker zu entfernen.

**EN** → Do 1 Net damage.<br>
→ End the run.<br>
Barbed Wire Fence has +1 strength for each RIP counter on Runner's icebreakers.<br>
If Runner uses an icebreaker on Barbed Wire Fence, give that icebreaker a RIP counter after the encounter.<br>
The Runner may remove a RIP counter by taking an action to pay [1].

#### RIP-C015 · Beagle

**ICE – Sentry / Bloodhound / RIP** · Rez 0 · Stärke 2 · Common · [ID 1115](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c015_beagle.card-spec.ts) · **Spielbar** · PDF S. 2 · Zeile 2 · Spalte 3

**DE** → Trace 0 – Gib dem Runner bei Erfolg einen Tag. Erhöhe das Trace-Limit um 1 für jeden RIP-Marker auf den Icebreakern des Runners.<br>
Setzt der Runner einen Icebreaker gegen dieses ICE ein, gib diesem Icebreaker nach der Begegnung einen RIP-Marker.<br>
Der Runner darf eine Aktion ausgeben und [1] zahlen, um einen RIP-Marker zu entfernen.

**EN** → Trace 0 – If trace is successful, give Runner a tag. Increase the trace limit by 1 for each RIP counter on the Runner's icebreakers.<br>
If Runner uses an icebreaker on Beagle, give that icebreaker a RIP counter after the encounter.<br>
The Runner may remove a RIP counter by taking an action to pay [1].

#### RIP-C016 · Zahlenschloss / Combination Lock

**ICE – Code Gate / RIP** · Rez 2 · Stärke 0 · Rare · [ID 1116](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c016_combination-lock.card-spec.ts) · **Spielbar** · PDF S. 2 · Zeile 2 · Spalte 4

**DE** → Beende den Run.<br>
Dieses ICE erhält +1 Stärke für jeden RIP-Marker auf den Icebreakern des Runners.<br>
Setzt der Runner einen Icebreaker gegen dieses ICE ein, gib diesem Icebreaker nach der Begegnung einen RIP-Marker.<br>
Der Runner darf eine Aktion ausgeben und [1] zahlen, um einen RIP-Marker zu entfernen.

**EN** → End the run.<br>
Combination Lock has +1 strength for each RIP counter on Runner's icebreakers.<br>
If Runner uses an icebreaker on Combination Lock, give that icebreaker a RIP counter after the encounter.<br>
The Runner may remove a RIP counter by taking an action to pay [1].

#### RIP-C017 · Konzentrische Mauern / Concentric Walls

**ICE – Wall / RIP** · Rez 5 · Stärke 2 · Common · [ID 1117](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c017_concentric-walls.card-spec.ts) · **Spielbar** · PDF S. 3 · Zeile 1 · Spalte 1

**DE** → Beende den Run.<br>
Dieses ICE hat für jeden RIP-Marker auf den Icebreakern des Runners eine zusätzliche Subroutine „→ Beende den Run.“<br>
Setzt der Runner einen Icebreaker gegen dieses ICE ein, gib diesem Icebreaker nach der Begegnung einen RIP-Marker.<br>
Der Runner darf eine Aktion ausgeben und [1] zahlen, um einen RIP-Marker zu entfernen.

**EN** → End the run.<br>
Concentric Walls has one additional “→ End the run” subroutine for each RIP counter on the Runner's icebreakers.<br>
If Runner uses an icebreaker on Concentric Walls, give that icebreaker a RIP counter after the encounter.<br>
The Runner may remove a RIP counter by taking an action to pay [1].

#### RIP-C018 · Disassembler

**ICE – Sentry / DecKrash / RIP** · Rez 4 · Stärke 0 · Common · [ID 1118](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c018_disassembler.card-spec.ts) · **Spielbar** · PDF S. 3 · Zeile 1 · Spalte 2

**DE** → Beende den Run.<br>
Dieses ICE erhält +1 Stärke für jeden RIP-Marker auf den Icebreakern des Runners.<br>
Setzt der Runner einen Icebreaker gegen dieses ICE ein, gib diesem Icebreaker nach der Begegnung einen RIP-Marker.<br>
Der Runner darf eine Aktion ausgeben und [1] zahlen, um einen RIP-Marker zu entfernen.

**EN** → End the run.<br>
Disassembler has +1 strength for each RIP counter on Runner's icebreakers.<br>
If Runner uses an icebreaker on Disassembler, give that icebreaker a RIP counter after the encounter.<br>
The Runner may remove a RIP counter by taking an action to pay [1].

<a id="rip-c019--electric-tripwire"></a>

#### RIP-C019 · Elektrischer Stolperdraht / Electric Tripwire

**ICE – Sentry / AP / Sword** · Rez 3 · Stärke 1 · Uncommon · [ID 1119](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c019_electric-tripwire.card-spec.ts) · **Spielbar** · PDF S. 3 · Zeile 1 · Spalte 3

**DE** → Verursache 1 Netzschaden.<br><br>
→ Verursache 1 Netzschaden.

**EN** → Do 1 Net damage.<br><br>
→ Do 1 Net damage.

#### RIP-C020 · Gladiator

**ICE – Sentry / AP / Sword / RIP** · Rez 5 · Stärke 0 · Common · [ID 1120](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c020_gladiator.card-spec.ts) · **Spielbar** · PDF S. 3 · Zeile 1 · Spalte 4

**DE** → Verursache 1 Netzwerkschaden.<br>
→ Beende den Run.<br>
Dieses ICE erhält +1 Stärke für jeden RIP-Marker auf den Icebreakern des Runners.<br>
Setzt der Runner einen Icebreaker gegen dieses ICE ein, gib diesem Icebreaker nach der Begegnung einen RIP-Marker.<br>
Der Runner darf eine Aktion ausgeben und [1] zahlen, um einen RIP-Marker zu entfernen.

**EN** → Do 1 Net damage.<br>
→ End the run.<br>
Gladiator has +1 strength for each RIP counter on Runner's icebreakers.<br>
If Runner uses an icebreaker on Gladiator, give that icebreaker a RIP counter after the encounter.<br>
The Runner may remove a RIP counter by taking an action to pay [1].

#### RIP-C021 · Gladiator 2.0

**ICE – Sentry / AP / Sword / RIP** · Rez 8 · Stärke 4 · Uncommon · [ID 1121](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c021_gladiator-2-0.card-spec.ts) · **Spielbar** · PDF S. 3 · Zeile 2 · Spalte 1

**DE** → Verursache 1 Netzwerkschaden für jeden RIP-Marker auf den Icebreakern des Runners.<br>
→ Beende den Run.<br>
Setzt der Runner einen Icebreaker gegen Gladiator ein, gib diesem Icebreaker nach der Begegnung einen RIP-Marker.<br>
Der Runner darf eine Aktion ausgeben und [1] zahlen, um einen RIP-Marker zu entfernen.

**EN** → Do 1 Net damage for each RIP counter on Runner's icebreakers.<br>
→ End the run.<br>
If Runner uses an icebreaker on Gladiator, give that icebreaker a RIP counter after the encounter.<br>
The Runner may remove a RIP counter by taking an action to pay [1].

_Quellenhinweis_ Die Regel zur Vergabe des RIP-Markers nennt im Original „Gladiator“ ohne „2.0“. In NETGRID bezeichnet die Selbstreferenz dieses ICE, nicht die getrennte Karte RIP-C020.

#### RIP-C022 · Spiegelkabinett / House of Mirrors

**ICE – Wall** · Rez 3 · Stärke 0 · Rare · [ID 1312](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c022_house-of-mirrors.card-spec.ts) · **Spielbar** · PDF S. 3 · Zeile 2 · Spalte 2

**DE** Wenn der Runner diesem ICE begegnet, darfst du ein gerezztes ICE wählen und die Hälfte seiner Rezkosten zahlen, abgerundet. Für den Rest der Begegnung hat das Spiegelkabinett die Schlüsselwörter, Subroutinen und Stärke des gewählten ICE anstelle seiner eigenen. Andere Fähigkeiten des gewählten ICE übernimmt es nicht.

**EN** When Runner encounters House of Mirrors, you may select a piece of rezzed ice and pay half its rez cost, rounded down. For the remainder of the encounter, House of Mirrors has the keywords, subroutines and strength of the selected piece of ice instead of its own. House of Mirrors does not have any non-subroutine abilities of the selected ice.

#### RIP-C023 · Wachsfigurenkabinett / House of Wax

**ICE – Sentry** · Rez 0 · Stärke 0 · Rare · [ID 1123](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c023_house-of-wax.card-spec.ts) · **Spielbar** · PDF S. 3 · Zeile 2 · Spalte 3

**DE** → Beende den Run.<br>
Wenn der Runner diesem ICE begegnet, darfst du ein gerezztes ICE wählen und [2] zahlen. Für den Rest der Begegnung hat das Wachsfigurenkabinett die Stärke des gewählten ICE anstelle seiner eigenen.

**EN** → End the run.<br>
When Runner encounters House of Wax, you may select a piece of rezzed ice and pay [2]. For the remainder of the encounter, House of Wax has the strength of the selected piece of ice instead of its own.

#### RIP-C024 · Jack the Ripper

**ICE – Sentry / AP / Black Ice / Brainwipe / Sword / RIP** · Rez 10 · Stärke 5 · Uncommon · [ID 1124](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c024_jack-the-ripper.card-spec.ts) · **Spielbar** · PDF S. 3 · Zeile 2 · Spalte 4

**DE** → Verursache 1 Netzwerkschaden für jeden RIP-Marker auf den Icebreakern des Runners.<br>
→ Verursache 1 Hirnschaden für jeden RIP-Marker auf den Icebreakern des Runners.<br>
→ Beende den Run.<br>
Setzt der Runner einen Icebreaker gegen dieses ICE ein, gib diesem Icebreaker nach der Begegnung einen RIP-Marker.<br>
Der Runner darf eine Aktion ausgeben und [1] zahlen, um einen RIP-Marker zu entfernen.

**EN** → Do 1 Net damage for each RIP counter on Runner's icebreakers.<br>
→ Do 1 brain damage for each RIP counter on Runner's icebreakers.<br>
→ End the run.<br>
If Runner uses an icebreaker on Jack the Ripper, give that icebreaker a RIP counter after the encounter.<br>
The Runner may remove a RIP counter by taking an action to pay [1].

#### RIP-C025 · Labyrinth

**ICE – Code Gate / RIP** · Rez 8 · Stärke 4 · Uncommon · [ID 1125](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c025_labyrinth.card-spec.ts) · **Spielbar** · PDF S. 4 · Zeile 1 · Spalte 1

**DE** → Beende den Run, wenn auf mindestens einem Icebreaker ein RIP-Marker liegt.<br>
→ Beende den Run, wenn auf mindestens einem Icebreaker ein RIP-Marker liegt.<br>
Der Runner muss zum Brechen jeder einzelnen Subroutine des Labyrinths zusätzlich zu den normalen Kosten [1] für jeden RIP-Marker auf allen Icebreakern zahlen.<br>
Setzt der Runner einen Icebreaker gegen dieses ICE ein, gib diesem Icebreaker nach der Begegnung einen RIP-Marker.<br>
Der Runner darf eine Aktion ausgeben und [1] zahlen, um einen RIP-Marker zu entfernen.

**EN** → End the run if any icebreaker has a RIP counter.<br>
→ End the run if any icebreaker has a RIP counter.<br>
Runner must pay [1] for each RIP counter on all icebreakers, in addition to the normal cost, to break each subroutine of Labyrinth.<br>
If Runner uses an icebreaker on Labyrinth, give that icebreaker a RIP counter after the encounter.<br>
The Runner may remove a RIP counter by taking an action to pay [1].

<a id="rip-c026--legionnaire"></a>

#### RIP-C026 · Legionär / Legionnaire

**ICE – Sentry / AP / Hellbolt** · Rez 6 · Stärke 5 · Rare · [ID 1126](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c026_legionnaire.card-spec.ts) · **Spielbar** · PDF S. 4 · Zeile 1 · Spalte 2

**DE** → Aufspüren 3: Verursache bei Erfolg 1 Netzschaden.<br><br>
→ Aufspüren 4: Verursache bei Erfolg 1 Netzschaden.<br><br>
→ Aufspüren 5: Verursache bei Erfolg 1 Netzschaden.<br><br>
→ Beende den Run.

**EN** → Trace 3–Do 1 Net damage.<br><br>
→ Trace 4–Do 1 Net damage.<br><br>
→ Trace 5–Do 1 Net damage.<br><br>
→ End the run.

#### RIP-C027 · Magnetgreifer / Magnetic Grapple

**ICE – Sentry** · Rez 6 · Stärke 2 · Common · [ID 1127](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c027_magnetic-grapple.card-spec.ts) · **Spielbar** · PDF S. 4 · Zeile 1 · Spalte 3

**DE** → Verursache 1 Netzwerkschaden. Der Runner kann diesen Schaden nicht verhindern.<br>
→ Beende den Run.

**EN** → Do 1 Net damage. The Runner cannot prevent this damage.<br>
→ End the run.

#### RIP-C028 · Irrgarten der Verrenkungen / Maze of Contortions

**ICE – Code Gate / RIP** · Rez 2 · Stärke 2 · Common · [ID 1128](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c028_maze-of-contortions.card-spec.ts) · **Spielbar** · PDF S. 4 · Zeile 1 · Spalte 4

**DE** → Für den Rest des Runs muss der Runner zum Brechen einer Subroutine zusätzlich zu allen anderen Kosten [1] zahlen, falls auf mindestens einem Icebreaker ein RIP-Marker liegt.<br>
Setzt der Runner einen Icebreaker gegen dieses ICE ein, gib diesem Icebreaker nach der Begegnung einen RIP-Marker.<br>
Der Runner darf eine Aktion ausgeben und [1] zahlen, um einen RIP-Marker zu entfernen.

**EN** → For the remainder of the run, Runner must pay [1], in addition to any other costs, to break a subroutine if any icebreaker has a RIP counter.<br>
If Runner uses an icebreaker on Maze of Contortions, give that icebreaker a RIP counter after the encounter.<br>
The Runner may remove a RIP counter by taking an action to pay [1].

#### RIP-C029 · Irrgarten der Täuschungen / Maze of Deceptions

**ICE – Code Gate / RIP** · Rez 3 · Stärke 0 · Common · [ID 1129](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c029_maze-of-deceptions.card-spec.ts) · **Spielbar** · PDF S. 4 · Zeile 2 · Spalte 1

**DE** → Beende den Run, wenn auf mindestens einem Icebreaker ein RIP-Marker liegt.<br>
Dieses ICE erhält +1 Stärke für jeden RIP-Marker auf den Icebreakern des Runners.<br>
Setzt der Runner einen Icebreaker gegen dieses ICE ein, gib diesem Icebreaker nach der Begegnung einen RIP-Marker.<br>
Der Runner darf eine Aktion ausgeben und [1] zahlen, um einen RIP-Marker zu entfernen.

**EN** → End the run if any icebreaker has a RIP counter.<br>
Maze of Deceptions has +1 strength for each RIP counter on Runner's icebreakers.<br>
If Runner uses an icebreaker on Maze of Deceptions, give that icebreaker a RIP counter after the encounter.<br>
The Runner may remove a RIP counter by taking an action to pay [1].

#### RIP-C030 · Dornenlabyrinth / Maze of Thorns

**ICE – Sentry** · Rez 4 · Stärke 2 · Common · [ID 1130](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c030_maze-of-thorns.card-spec.ts) · **Spielbar** · PDF S. 4 · Zeile 2 · Spalte 2

**DE** → Für den Rest des Runs erleidet der Runner für jede Subroutine, der er begegnet und die nicht gebrochen wird, 1 Netzwerkschaden.

**EN** → For the remainder of the run, Runner takes 1 Net damage for each subroutine encountered that isn't broken.

#### RIP-C031 · Überwachter Durchgang / Observed Doorway

**ICE – Code Gate / RIP** · Rez 2 · Stärke 1 · Common · [ID 1131](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c031_observed-doorway.card-spec.ts) · **Spielbar** · PDF S. 4 · Zeile 2 · Spalte 3

**DE** → Beende den Run, wenn auf mindestens einem Icebreaker ein RIP-Marker liegt.<br>
Setzt der Runner einen Icebreaker gegen dieses ICE ein, gib diesem Icebreaker nach der Begegnung einen RIP-Marker.<br>
Der Runner darf eine Aktion ausgeben und [1] zahlen, um einen RIP-Marker zu entfernen.

**EN** → End the run if there is a RIP counter on an icebreaker.<br>
If Runner uses an icebreaker on Observed Doorway, give that icebreaker a RIP counter after the encounter.<br>
The Runner may remove a RIP counter by taking an action to pay [1].

#### RIP-C032 · Mündliche Prüfung / Oral Exam

**ICE – Code Gate / RIP** · Rez 4 · Stärke 3 · Common · [ID 1132](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c032_oral-exam.card-spec.ts) · **Spielbar** · PDF S. 4 · Zeile 2 · Spalte 4

**DE** → Beende den Run, wenn auf mindestens einem Icebreaker ein RIP-Marker liegt.<br>
Setzt der Runner einen Icebreaker gegen dieses ICE ein, gib diesem Icebreaker nach der Begegnung einen RIP-Marker.<br>
Der Runner darf eine Aktion ausgeben und [1] zahlen, um einen RIP-Marker zu entfernen.

**EN** → End the run if there is a RIP counter on an icebreaker.<br>
If Runner uses an icebreaker on Oral Exam, give that icebreaker a RIP counter after the encounter.<br>
The Runner may remove a RIP counter by taking an action to pay [1].

<a id="rip-c033--padlock"></a>

#### RIP-C033 · Vorhängeschloss / Padlock

**ICE – Code Gate** · Rez 7 · Stärke 6 · Common · [ID 1133](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c033_padlock.card-spec.ts) · **Spielbar** · PDF S. 5 · Zeile 1 · Spalte 1

**DE** → Beende den Run.

**EN** → End the run.

#### RIP-C034 · Palisade

**ICE – Wall / RIP** · Rez 3 · Stärke 0 · Common · [ID 1134](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c034_palisade.card-spec.ts) · **Spielbar** · PDF S. 5 · Zeile 1 · Spalte 2

**DE** → Beende den Run.<br>
Dieses ICE erhält +1 Stärke für jeden RIP-Marker auf den Icebreakern des Runners.<br>
Setzt der Runner einen Icebreaker gegen dieses ICE ein, gib diesem Icebreaker nach der Begegnung einen RIP-Marker.<br>
Der Runner darf eine Aktion ausgeben und [1] zahlen, um einen RIP-Marker zu entfernen.

**EN** → End the run.<br>
Palisade has +1 strength for each RIP counter on Runner's icebreakers.<br>
If Runner uses an icebreaker on Palisade, give that icebreaker a RIP counter after the encounter.<br>
The Runner may remove a RIP counter by taking an action to pay [1].

#### RIP-C035 · Lattenzaun / Picket Fence

**ICE – Wall / RIP** · Rez 2 · Stärke 0 · Common · [ID 1135](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c035_picket-fence.card-spec.ts) · **Spielbar** · PDF S. 5 · Zeile 1 · Spalte 3

**DE** → Beende den Run, wenn auf mindestens einem Icebreaker ein RIP-Marker liegt.<br>
Setzt der Runner einen Icebreaker gegen dieses ICE ein, gib diesem Icebreaker nach der Begegnung einen RIP-Marker.<br>
Der Runner darf eine Aktion ausgeben und [1] zahlen, um einen RIP-Marker zu entfernen.

**EN** → End the run if there is a RIP counter on an icebreaker.<br>
If Runner uses an icebreaker on Picket Fence, give that icebreaker a RIP counter after the encounter.<br>
The Runner may remove a RIP counter by taking an action to pay [1].

#### RIP-C036 · Pudel / Poodle

**ICE – Sentry / Watchdog / RIP** · Rez 0 · Stärke 0 · Uncommon · [ID 1136](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c036_poodle.card-spec.ts) · **Spielbar** · PDF S. 5 · Zeile 1 · Spalte 4

**DE** → Für den Rest des Runs haben alle ICE bei der Begegnung +1 Stärke.<br>
→ Der Runner entfernt [1] von jeder Quelle mit Tarnung.<br>
Dieses ICE erhält +1 Stärke für jeden RIP-Marker auf den Icebreakern des Runners.<br>
Setzt der Runner einen Icebreaker gegen dieses ICE ein, gib diesem Icebreaker nach der Begegnung einen RIP-Marker.<br>
Der Runner darf eine Aktion ausgeben und [1] zahlen, um einen RIP-Marker zu entfernen.

**EN** → For the remainder of the run, all ice is encountered at +1 strength.<br>
→ Runner removes [1] from each stealth source.<br>
Poodle has +1 strength for each RIP counter on Runner's icebreakers.<br>
If Runner uses an icebreaker on Poodle, give that icebreaker a RIP counter after the encounter.<br>
The Runner may remove a RIP counter by taking an action to pay [1].

#### RIP-C037 · Überraschungstest / Pop Quiz

**ICE – Code Gate / RIP** · Rez 1 · Stärke 0 · Common · [ID 1137](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c037_pop-quiz.card-spec.ts) · **Spielbar** · PDF S. 5 · Zeile 2 · Spalte 1

**DE** → Beende den Run, wenn auf mindestens einem Icebreaker ein RIP-Marker liegt.<br>
Setzt der Runner einen Icebreaker gegen dieses ICE ein, gib diesem Icebreaker nach der Begegnung einen RIP-Marker.<br>
Der Runner darf eine Aktion ausgeben und [1] zahlen, um einen RIP-Marker zu entfernen.

**EN** → End the run if there is a RIP counter on an icebreaker.<br>
If Runner uses an icebreaker on Pop Quiz, give that icebreaker a RIP counter after the encounter.<br>
The Runner may remove a RIP counter by taking an action to pay [1].

#### RIP-C038 · Wirbel der Möglichkeiten / Possibility Vortex

**ICE – Code Gate / RIP** · Rez 4 · Stärke 0 · Rare · [ID 1138](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c038_possibility-vortex.card-spec.ts) · **Spielbar** · PDF S. 5 · Zeile 2 · Spalte 2

**DE** → Liegt auf einem Icebreaker ein RIP-Marker, gib einem Icebreaker einen RIP-Marker.<br>
→ Beende den Run.<br>
Dieses ICE erhält +1 Stärke für jeden RIP-Marker auf den Icebreakern des Runners.<br>
Setzt der Runner einen Icebreaker gegen dieses ICE ein, gib diesem Icebreaker nach der Begegnung einen RIP-Marker.<br>
Der Runner darf eine Aktion ausgeben und [1] zahlen, um einen RIP-Marker zu entfernen.

**EN** → Give an icebreaker a RIP counter if there is a RIP counter on an icebreaker.<br>
→ End the run.<br>
Possibility Vortex has +1 strength for each RIP counter on Runner's icebreakers.<br>
If Runner uses an icebreaker on Possibility Vortex, give that icebreaker a RIP counter after the encounter.<br>
The Runner may remove a RIP counter by taking an action to pay [1].

<a id="rip-c039--pretty-boy"></a>

#### RIP-C039 · Schönling / Pretty Boy

**ICE – Sentry / AP / Sword / Killer** · Rez 8 · Stärke 3 · Common · [ID 1139](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c039_pretty-boy.card-spec.ts) · **Spielbar** · PDF S. 5 · Zeile 2 · Spalte 3

**DE** → Zerstöre ein Programm.<br><br>
→ Verursache 1 Netzschaden.<br><br>
→ Beende den Run.

**EN** → Trash a program.<br><br>
→ Do 1 Net damage.<br><br>
→ End the run.

#### RIP-C040 · Signalsperre / Signal Lock

**ICE – Sentry / RIP** · Rez 4 · Stärke 0 · Common · [ID 1140](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c040_signal-lock.card-spec.ts) · **Spielbar** · PDF S. 5 · Zeile 2 · Spalte 4

**DE** → Für den Rest des Runs muss der Runner zum Ausstöpseln [1] für jeden RIP-Marker auf seinen Icebreakern zahlen.<br>
→ Beende den Run.<br>
Setzt der Runner einen Icebreaker gegen dieses ICE ein, gib diesem Icebreaker nach der Begegnung einen RIP-Marker.<br>
Der Runner darf eine Aktion ausgeben und [1] zahlen, um einen RIP-Marker zu entfernen.

**EN** → For the remainder of the run Runner must pay [1] for each RIP counter on Runner's icebreakers to jack out.<br>
→ End the run.<br>
If Runner uses an icebreaker on Signal Lock, give that icebreaker a RIP counter after the encounter.<br>
The Runner may remove a RIP counter by taking an action to pay [1].

#### RIP-C041 · Sparticus

**ICE – Sentry / AP / Black Ice / Zombie / RIP** · Rez 9 · Stärke 0 · Uncommon · [ID 1141](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c041_sparticus.card-spec.ts) · **Spielbar** · PDF S. 6 · Zeile 1 · Spalte 1

**DE** → Verursache 1 Hirnschaden.<br>
→ Verursache 1 Hirnschaden.<br>
→ Verursache 1 Hirnschaden und beende den Run.<br>
Dieses ICE erhält +1 Stärke für jeden RIP-Marker auf den Icebreakern des Runners.<br>
Setzt der Runner einen Icebreaker gegen dieses ICE ein, gib diesem Icebreaker nach der Begegnung einen RIP-Marker.<br>
Der Runner darf eine Aktion ausgeben und [1] zahlen, um einen RIP-Marker zu entfernen.

**EN** → Do 1 brain damage.<br>
→ Do 1 brain damage.<br>
→ Do 1 brain damage and end the run.<br>
Sparticus has +1 strength for each RIP counter on Runner's icebreakers.<br>
If Runner uses an icebreaker on Sparticus, give that icebreaker a RIP counter after the encounter.<br>
The Runner may remove a RIP counter by taking an action to pay [1].

#### RIP-C042 · Variabler Zugangscode / Variable Access Code

**ICE – Code Gate / RIP** · Rez 5 · Stärke 2 · Rare · [ID 1142](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c042_variable-access-code.card-spec.ts) · **Spielbar** · PDF S. 6 · Zeile 1 · Spalte 2

**DE** → Beende den Run.<br>
Der Runner muss zum Brechen jeder einzelnen Subroutine dieses ICE zusätzlich zu den normalen Kosten [1] für jeden RIP-Marker auf seinen Icebreakern zahlen.<br>
Setzt der Runner einen Icebreaker gegen dieses ICE ein, gib diesem Icebreaker nach der Begegnung einen RIP-Marker.<br>
Der Runner darf eine Aktion ausgeben und [1] zahlen, um einen RIP-Marker zu entfernen.

**EN** → End the run.<br>
Runner must pay [1] for each RIP counter on Runner's icebreakers, in addition to the normal cost, to break each subroutine of Variable Access Code.<br>
If Runner uses an icebreaker on Variable Access Code, give that icebreaker a RIP counter after the encounter.<br>
The Runner may remove a RIP counter by taking an action to pay [1].

#### RIP-C043 · Virtueller Feuersturm / Virtual Firestorm

**ICE – Sentry / Killer / RIP** · Rez 8 · Stärke 3 · Rare · [ID 1143](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c043_virtual-firestorm.card-spec.ts) · **Spielbar** · PDF S. 6 · Zeile 1 · Spalte 3

**DE** → Trashe für jeden RIP-Marker auf den Icebreakern des Runners ein Programm.<br>
→ Beende den Run.<br>
Setzt der Runner einen Icebreaker gegen dieses ICE ein, gib diesem Icebreaker nach der Begegnung einen RIP-Marker.<br>
Der Runner darf eine Aktion ausgeben und [1] zahlen, um einen RIP-Marker zu entfernen.

**EN** → Trash a program for each RIP counter on Runner's icebreakers.<br>
→ End the run.<br>
If Runner uses an icebreaker on Virtual Firestorm, give that icebreaker a RIP counter after the encounter.<br>
The Runner may remove a RIP counter by taking an action to pay [1].

#### RIP-C044 · Elektronenwall / Wall of Electrons

**ICE – Wall / Random / RIP** · Rez 3 · Stärke 2 · Common · [ID 1144](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c044_wall-of-electrons.card-spec.ts) · **Spielbar** · PDF S. 6 · Zeile 1 · Spalte 4

**DE** → Wirf einen Würfel. Ist das Ergebnis kleiner als die Anzahl der RIP-Marker auf den Icebreakern des Runners, beende den Run.<br>
Setzt der Runner einen Icebreaker gegen dieses ICE ein, gib diesem Icebreaker nach der Begegnung einen RIP-Marker.<br>
Der Runner darf eine Aktion ausgeben und [1] zahlen, um einen RIP-Marker zu entfernen.

**EN** → Roll a die. If result is less than the number of RIP counters on Runner's icebreakers, end the run.<br>
If Runner uses an icebreaker on Wall of Electrons, give that icebreaker a RIP counter after the encounter.<br>
The Runner may remove a RIP counter by taking an action to pay [1].

### Operation

#### RIP-C045 · Biofeedback / Bio-Feedback

**Operation – Black Ops** · Spielkosten 3 · Common · [ID 1145](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c045_bio-feedback.card-spec.ts) · **Spielbar** · PDF S. 6 · Zeile 2 · Spalte 1

**DE** Spiele diese Karte nur, wenn der Runner mindestens 2 Tags hat. Trashe bis zu 2 kybernetische Hardwarekarten und verursache 2 Fleischschaden. Dieser Schaden kann nicht verhindert werden.

**EN** Play only if Runner has 2 or more tags. Trash up to 2 pieces of cybernetic hardware and do 2 meat damage. This damage cannot be prevented.

#### RIP-C046 · Bestechung durch den Konzern / Corporate Bribery

**Operation – Gray Ops** · Spielkosten 0 · Uncommon · [ID 1287](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c046_corporate-bribery.card-spec.ts) · **Spielbar** · PDF S. 6 · Zeile 2 · Spalte 2

**DE** Erhalte eine Aktion. Biete einem Runner einen deiner Agendapunkte an. Nimmt er an, übertrage diesen Punkt auf ihn. In diesem Fall darfst du bis zu 2 Karten, die keine Agenden sind, aus dem Spiel entfernen.<br>
Exponiere jede so aus dem Spiel entfernte Karte.

**EN** Gain an action. Offer an agenda point you have to a Runner. If the Runner accepts, reduce your agenda points and increase the Runner's agenda points appropriately, and you may remove from the game up to 2 non-agenda cards.<br>
Expose any card removed from the game.

#### RIP-C047 · Schmiergeld / Corporate Payoff

**Operation – Gray Ops** · Spielkosten 0 · Uncommon · [ID 1286](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c047_corporate-payoff.card-spec.ts) · **Spielbar** · PDF S. 6 · Zeile 2 · Spalte 3

**DE** Erhalte eine Aktion. Biete einem Runner beliebig viele Credits aus deinem Vorrat an. Nimmt er an, übertrage diese Credits aus deinem Vorrat in seinen und entferne 1 beliebige Karte, die keine Agenda ist, aus dem Spiel.<br>
Exponiere jede so aus dem Spiel entfernte Karte.

**EN** Gain an action. Offer any number of bits you have to a Runner. If the Runner accepts, reduce your bit pool and increase the Runner's bit pool appropriately, and remove from the game any 1 non-agenda card.<br>
Expose any card removed from the game.

#### RIP-C048 · Cyberpsychose / Cyber-Psychosis

**Operation – Keywords** · Spielkosten 0 · Rare · [ID 1308](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c048_cyber-psychosis.card-spec.ts) · **Spielbar** · PDF S. 6 · Zeile 2 · Spalte 4

**DE** Spiele diese Karte nur, wenn der Runner getaggt ist und kybernetische Hardware installiert hat. Gib ihm einen Cyberpsychosemarker. Hat der Runner einen Cyberpsychosemarker, wirf jedes Mal einen Würfel, wenn er einen Run beginnen will. Bei einer 1 führt der Run auf HQ, bei einer 2 auf F&E. Bei einer 3 stöpselt der Runner noch vor jedem Zugriff und jeder Begegnung aus.<br>
Der Runner darf eine Aktion ausgeben und eine kybernetische Hardwarekarte trashen, um einen Cyberpsychosemarker zu entfernen.

**EN** Only play Cyber-Psychosis if Runner is tagged and has cybernetic hardware installed. Give Runner a Cyber-Psychosis counter. If Runner has a Cyber-Psychosis counter, roll a die each time Runner is about to make a run. On a 1, the run is on HQ. On a 2, the run is on R&D. On a 3, Runner jacks out before any access or encounter.<br>
Runner may remove a Cyber-Psychosis counter by taking an action to trash a piece of cybernetic hardware.

#### RIP-C049 · Umbau der Festung / Fortress Restructuring

**Operation** · Spielkosten 4 · Common · [ID 1149](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c049_fortress-restructuring.card-spec.ts) · **Spielbar** · PDF S. 7 · Zeile 1 · Spalte 1

**DE** Installiere ein ICE als innerstes ICE an einem Datenfort. Ignoriere alle Installationskosten.

**EN** Install a piece of ice as the innermost ice on a data fort. Ignore all installation costs.

#### RIP-C050 · Netzpsychose / Net-Psychosis

**Operation** · Spielkosten 0 · Rare · [ID 1150](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c050_net-psychosis.card-spec.ts) · **Spielbar** · PDF S. 7 · Zeile 1 · Spalte 2

**DE** Spiele diese Karte nur, wenn der Runner getaggt ist und in seinem letzten Zug mehr als 1 Run durchgeführt hat. Gib ihm einen Netzpsychosemarker. Am Ende des Runner-Zuges erleidet der Runner 1 Fleischschaden, es sei denn, es gab in diesem Zug mindestens so viele Runs wie Netzpsychosemarker. Dieser Schaden darf nicht verhindert werden.<br>
Der Runner darf eine Aktion ausgeben und ein Programm trashen, um einen Netzpsychosemarker zu entfernen.

**EN** Play only if Runner is tagged and made more than 1 run last turn. Give Runner a Net-Psychosis counter. At the end of the Runner's turn, the Runner takes 1 meat damage unless there were at least as many runs that turn as Net-Psychosis counters. This damage may not be prevented.<br>
Runner may remove a Net-Psychosis counter by taking an action to trash a program.

#### RIP-C051 · Allgemein bekannt / Public Knowledge

**Operation – Asset** · Spielkosten 0 · Uncommon · [ID 1288](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c051_public-knowledge.card-spec.ts) · **Spielbar** · PDF S. 7 · Zeile 1 · Spalte 3

**DE** Erhalte eine Aktion. Biete an, bis zu 5 bestimmte Karten zu exponieren. Nimmt der Runner an, exponiere die genannten Karten und erhalte [2] für jede so exponierte Karte.

**EN** Gain an action. Offer to expose up to 5 specific cards. If Runner accepts, expose the specified cards, and gain [2] for each card exposed this way.

#### RIP-C052 · Selektiver Rückruf / Selective Recall

**Operation – Bad Publicity** · Spielkosten 8 · Rare · [ID 1294](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c052_selective-recall.card-spec.ts) · **Spielbar** · PDF S. 7 · Zeile 1 · Spalte 4

**DE** Spiele diese Karte nur, wenn der Runner getaggt ist. Erhalte 3 Punkte schlechte Publicity. Durchsuche den Stack des Runners und wähle dann eine Karte. Trashe alle installierten Kopien der gewählten Karte. Lege alle Kopien der gewählten Karte aus dem Stack des Runners in seine Ablage. Danach muss der Runner seinen Stack mischen.

**EN** Play only if Runner is tagged. Gain 3 Bad Publicity points. Search the Runner's stack, then select a card. Trash all installed copies of the selected card. Place in the Runner's trash all copies of the selected card from the Runner's stack. The Runner must reshuffle the stack afterwards.

<a id="rip-c053--short-development-cycle"></a>

#### RIP-C053 · Kurzer Entwicklungszyklus / Short Development Cycle

**Operation – Forschung** · Spielkosten 2 · Common · [ID 1153](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c053_short-development-cycle.card-spec.ts) · **Spielbar** · PDF S. 7 · Zeile 2 · Spalte 1

**DE** Erhalte eine Aktion. Ziehe eine Karte.

**EN** Gain an action. Draw a card.

#### RIP-C054 · Statistische Auswertung / Statistical Analysis

**Operation – Research** · Spielkosten 1 · Common · [ID 1154](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c054_statistical-analysis.card-spec.ts) · **Spielbar** · PDF S. 7 · Zeile 2 · Spalte 2

**DE** Ziehe drei Karten. Lege zwei im HQ gespeicherte Karten in beliebiger Reihenfolge oben auf F&E.

**EN** Draw three cards. Place two cards stored in HQ on top of R&D in any order you choose.

#### RIP-C055 · Technologieausverkauf / Technology Sell-Off

**Operation** · Spielkosten 1 · Common · [ID 1155](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c055_technology-sell-off.card-spec.ts) · **Spielbar** · PDF S. 7 · Zeile 2 · Spalte 3

**DE** Trashe bis zu 5 Karten von oben aus F&E. Erhalte [2] für jede so getrashte Karte.

**EN** Trash up to 5 cards from the top of R&D. Gain [2] for each card trashed this way.

#### RIP-C056 · Kontakte zur Unterwelt / Underworld Resources

**Operation – Gray Ops / Bad Publicity** · Spielkosten 4 · Uncommon · [ID 1156](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c056_underworld-resources.card-spec.ts) · **Spielbar** · PDF S. 7 · Zeile 2 · Spalte 4

**DE** Trashe kostenlos eine einzigartige, nicht verborgene Ressource oder nimm eine Karte aus der Ablage des Runners und entferne sie aus dem Spiel. Erhalte 2 Punkte schlechte Publicity.

**EN** Trash a unique non-hidden resource at no cost or take a card from the Runner's trash and remove it from the game. Gain 2 Bad Publicity points.

### Node

#### RIP-C057 · Zentrale für Schadensbegrenzung / Damage Control Center

**Node – AI** · Rez 4 · Trashkosten 1 · Rare · [ID 1295](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c057_damage-control-center.card-spec.ts) · **Spielbar** · PDF S. 8 · Zeile 1 · Spalte 1

**DE** [2]: Entferne einen Virus-Counter nach Wahl des Runners.<br>
[4]: Verhindere, dass der Runner ein ICE trasht.<br>
A, A: Installiere 3 Karten.<br>
Trasht ein Runner diese Node, entferne bis zu 4 Punkte schlechte Publicity.

**EN** [2]: Remove a virus counter of the Runner's choice.<br>
[4]: Prevent the Runner from trashing a piece of ice.<br>
A,A: Install 3 cards.<br>
If a Runner trashes Damage Control Center, remove up to 4 Bad Publicity points.

#### RIP-C058 · ESA-Qualitätsorganisation / ESA Quality Organization

**Node** · Rez 0 · Trashkosten 2 · Common · [ID 1158](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c058_esa-quality-organization.card-spec.ts) · **Spielbar** · PDF S. 8 · Zeile 1 · Spalte 2

**DE** Lege beim Rezzen dieser Node einen Qualitätsmarker darauf. Verwendest du den Marker, ersetze ihn zu Beginn deines nächsten Zuges.<br>
Qualitätsmarker: Erhalte [1].

**EN** Place a quality counter on ESA Quality Organization when it is rezzed. If you use the counter, replace it at the start of your next turn.<br>
Quality counter: Gain [1].

#### RIP-C059 · Gefälschte Abbuchung / Falsified Debit

**Node – Transactions** · Rez 2 · Trashkosten 0 · Rare · [ID 1159](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c059_falsified-debit.card-spec.ts) · **Spielbar** · PDF S. 8 · Zeile 1 · Spalte 3

**DE** Du darfst diese Node erst nach dem Rezzen entwickeln. Du darfst sie nur rezzen, wenn der Runner getaggt ist. Für jeden Entwicklungsmarker auf dieser Node muss der Runner zu Beginn seines Zuges [1] zahlen.

**EN** You may advance Falsified Debit only after you rez it. You may only rez Falsified Debit if the Runner is tagged. For each advancement counter on Falsified Debit, the Runner must pay [1] at the start of the Runner's turn.

#### RIP-C060 · Grabwächter / Gravekeeper

**Node – AI / Ambush** · Rez 4 · Trashkosten 0 · Rare · [ID 1160](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c060_gravekeeper.card-spec.ts) · **Spielbar** · PDF S. 8 · Zeile 1 · Spalte 4

**DE** Du darfst diese Node vor und nach dem Rezzen entwickeln. Greift der Runner auf sie zu, lege für jeden Entwicklungsmarker auf dieser Node 1 RIP-Marker auf einen beliebigen Icebreaker.<br>
Der Runner darf eine Aktion ausgeben und [1] zahlen, um einen RIP-Marker zu entfernen.

**EN** You may advance Gravekeeper before and after you rez it. When Runner accesses Gravekeeper, add 1 RIP counter to any icebreaker for each advancement counter on Gravekeeper.<br>
The Runner may remove a RIP counter by taking an action to pay [1].

#### RIP-C061 · Heimtückisches Softwarehaus / Insidious Software House

**Node – Virus** · Rez 4 · Trashkosten 0 · Rare · [ID 1302](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c061_insidious-software-house.card-spec.ts) · **Spielbar** · PDF S. 8 · Zeile 2 · Spalte 1

**DE** Wenn der Runner ein Programm installiert, darfst du [2] zahlen, um einen Softwaremarker darauf zu legen. Ist der Runner getaggt, darfst du eine Aktion ausgeben und [2] zahlen, um ein Programm mit einem Softwaremarker zu trashen.

**EN** When the Runner installs a program, you may pay [2] to give it a software counter. If Runner is tagged, you may take an action and pay [2] to trash a program with a software counter.

#### RIP-C062 · LDL-Router / LDL Router

**Node** · Rez 1 · Trashkosten 0 · Uncommon · [ID 1162](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c062_ldl-router.card-spec.ts) · **Spielbar** · PDF S. 8 · Zeile 2 · Spalte 2

**DE** Wenn der Runner einen Run beginnt, lege einen LDL-Marker auf den LDL-Router. Du darfst den LDL-Router zu Beginn eines Runs rezzen.<br>
LDL-Marker: Erhalte [1].

**EN** When the Runner starts a run put an LDL counter on LDL Router. You may rez LDL Router at the start of a run.<br>
LDL counter: Gain [1].

#### RIP-C063 · Schleichender Hirntod / Lingering Brain-Death

**Node – Ambush** · Rez 0 · Trashkosten 0 · Rare · [ID 1163](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c063_lingering-brain-death.card-spec.ts) · **Spielbar** · PDF S. 8 · Zeile 2 · Spalte 3

**DE** Greift der Runner auf diese Node zu, verursacht sie für je [4], die du zahlst, 1 Hirnschaden. Ignoriere diesen Effekt, wenn der Runner aus dem Archiv auf sie zugreift. Greift er aus F&E auf sie zu, muss er sie dir zeigen.

**EN** When Runner accesses Lingering Brain-Death, it does 1 brain damage for each [4] you pay. Ignore this effect if Runner accesses it from the Archives. If Lingering Brain-Death is accessed from R&D, Runner must show it to you.

#### RIP-C064 · Microkernal

**Node** · Rez 2 · Trashkosten 4 · Uncommon · [ID 1164](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c064_microkernal.card-spec.ts) · **Spielbar** · PDF S. 8 · Zeile 2 · Spalte 4

**DE** Du darfst Microkernal vor und nach dem Rezzen entwickeln.<br><br>
Entferne 1 Entwicklungsmarker von Microkernal: Ziehe 2 Karten.

**EN** You may advance Microkernal before and after you rez it.<br><br>
Microkernal advancement counter: Draw 2 cards.

#### RIP-C065 · Murphy

**Node – Virus / Ambush** · Rez 0 · Trashkosten 1 · Common · [ID 1303](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c065_murphy.card-spec.ts) · **Spielbar** · PDF S. 9 · Zeile 1 · Spalte 1

**DE** Greift der Runner auf Murphy zu, erhält ein Programm einen Murphy-Marker. Ignoriere diesen Effekt, wenn der Runner aus dem Archiv auf Murphy zugreift. Greift er aus F&E auf Murphy zu, muss er dir die Karte zeigen.<br>
Wenn der Runner Kosten bezahlt, um eine Fähigkeit eines Programms mit einem Murphy-Marker zu nutzen, wirf für jeden Murphy-Marker einen Würfel. Trashe das Programm bei einer 5 oder 6.<br>
Der Runner darf eine Aktion ausgeben und [5] zahlen, um einen Murphy-Marker zu entfernen.

**EN** When Runner accesses Murphy, it gives a Murphy counter to a program. Ignore this effect if Runner accesses it from the Archives. If Murphy is accessed from R&D, Runner must show it to you.<br>
When the Runner pays a cost to use an ability of a program with a Murphy counter, roll a die for each Murphy counter. On a 5 or 6, trash the program.<br>
The Runner may remove a Murphy counter by taking an action to pay [5].

#### RIP-C066 · Externe Entwicklungsstation / Remote Development Station

**Node** · Rez 0 · Trashkosten 0 · Uncommon · [ID 1166](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c066_remote-development-station.card-spec.ts) · **Spielbar** · PDF S. 9 · Zeile 1 · Spalte 2

**DE** Du darfst diese Node vor und nach dem Rezzen entwickeln. Du darfst sie jederzeit rezzen. Überschreibst du sie, ziehe für jeden Entwicklungsmarker darauf 3 Karten.<br>
Trasht der Runner diese Node, wirf für jeden Entwicklungsmarker darauf 1 Karte ab.

**EN** You may advance Remote Development Station before and after you rez it. You may rez Remote Development Station at any time. If you overwrite Remote Development Station, draw 3 cards for each advancement counter on it.<br>
If Runner trashes Remote Development Station, discard 1 card for each advancement counter on it.

#### RIP-C067 · Externes Forschungszentrum / Remote Research Center

**Node** · Rez 3 · Trashkosten 0 · Uncommon · [ID 1167](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c067_remote-research-center.card-spec.ts) · **Spielbar** · PDF S. 9 · Zeile 1 · Spalte 3

**DE** A: Ziehe die unterste Karte von F&E.

**EN** A: Draw a card from the bottom of R&D.

#### RIP-C068 · Ressourcenkontrolle / Resource Control

**Node – Random** · Rez 1 · Trashkosten 2 · Uncommon · [ID 1304](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c068_resource-control.card-spec.ts) · **Spielbar** · PDF S. 9 · Zeile 1 · Spalte 4

**DE** Wirf jedes Mal einen Würfel, wenn der Runner eine Karte zieht. Bei einer 1 erhältst du [1]. Bei einer 2 muss der Runner eine Karte abwerfen, falls er getaggt ist.

**EN** Each time the Runner draws a card, roll a die. On a 1, gain [1]. On a 2, Runner must discard a card if tagged.

#### RIP-C069 · RIP-Datenbank / RIP Database

**Node – RIP** · Rez 2 · Trashkosten 0 · Common · [ID 1169](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c069_rip-database.card-spec.ts) · **Spielbar** · PDF S. 9 · Zeile 2 · Spalte 1

**DE** Alle RIP-ICE erhalten +1 Stärke.<br>
Greift der Runner auf die RIP-Datenbank zu, gib einem Icebreaker einen RIP-Marker. Ignoriere diesen Effekt, wenn die RIP-Datenbank nicht gerezzt ist.<br>
Der Runner darf eine Aktion ausgeben und [1] zahlen, um einen RIP-Marker zu entfernen.

**EN** All RIP ice is +1 strength.<br>
If Runner accesses RIP Database, give an icebreaker a RIP counter. Ignore this effect if RIP Database is not rezzed.<br>
The Runner may remove a RIP counter by taking an action to pay [1].

### Upgrade

#### RIP-C070 · Bender Harlow

**Upgrade – Sysop** · Rez 3 · Trashkosten 5 · Uncommon · [ID 1170](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c070_bender-harlow.card-spec.ts) · **Spielbar** · PDF S. 9 · Zeile 2 · Spalte 2

**DE** Bei Runs auf dieses Fort muss der Runner für jede Trace-Subroutine eines ICE, dem er begegnet, zusätzlich zu den normalen Kosten [2] zahlen, um sie zu brechen.

**EN** Runner must pay an [2], in addition to the normal cost, to break each trace subroutine of each piece of ice encountered during runs on this fort.

#### RIP-C071 · Geist / Ghost

**Upgrade – Sysop / Ambush** · Rez 2 · Trashkosten 1 · Uncommon · [ID 1171](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c071_ghost.card-spec.ts) · **Spielbar** · PDF S. 9 · Zeile 2 · Spalte 3

**DE** Greift der Runner auf Geist zu, trashe ein Programm mit einem RIP-Marker. Ignoriere diesen Effekt, wenn Geist nicht gerezzt ist.

**EN** When Runner accesses Ghost, trash a program that has a RIP counter. Ignore this effect if Ghost is not rezzed.

#### RIP-C072 · JI3

**Upgrade – Sysop** · Rez 0 · Trashkosten 2 · Uncommon · [ID 1172](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c072_ji3.card-spec.ts) · **Spielbar** · PDF S. 9 · Zeile 2 · Spalte 4

**DE** Installiere JI3 nur in F&E oder im HQ.<br>
[3]: Entferne einen Virus-Counter.

**EN** Install JI3 only in R&D or HQ.<br>
[3]: Remove a virus counter.

#### RIP-C073 · Stadtnetz von Long Island / Long Island City Grid

**Upgrade – Region** · Rez 1 · Trashkosten 2 · Rare · [ID 1173](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c073_long-island-city-grid.card-spec.ts) · **Spielbar** · PDF S. 10 · Zeile 1 · Spalte 1

**DE** Senke die Rezkosten von Karten in oder an diesem Fort um [1] auf mindestens [0].<br>
Rezze eine Region bei der Installation. Installiere eine Region nur, wenn du ihren Rez bezahlen kannst. In jedem Fort darf nur eine Region installiert sein. Trashe ältere Regionen.

**EN** Reduce the rez cost of cards in or on this fort by [1], to a minimum of [0].<br>
Rez a region when you install it. Install a region only if you can pay to rez it. Only one region may be installed in each fort. Trash older ones.

#### RIP-C074 · Stadtnetz von Roanoke / Roanoke City Grid

**Upgrade – Region / Random** · Rez 1 · Trashkosten 4 · Uncommon · [ID 1305](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c074_roanoke-city-grid.card-spec.ts) · **Spielbar** · PDF S. 10 · Zeile 1 · Spalte 2

**DE** Installiere diese Karte nur in einem Neben-Datenfort.<br>
A, [1]: Installiere eine Karte zu den normalen Kosten in diesem Neben-Datenfort und wirf dann einen Würfel. Bei einer 1 oder 2 darfst du einen Entwicklungsmarker auf die installierte Karte legen, falls sie entwickelt werden kann. Bei einer 6 trashe das Stadtnetz von Roanoke.<br>
Rezze eine Region bei der Installation. Installiere eine Region nur, wenn du ihren Rez bezahlen kannst. In jedem Fort darf nur eine Region installiert sein. Trashe ältere Regionen.

**EN** Install only inside a subsidiary data fort.<br>
A, [1]: Install a card in this subsidiary data fort, at normal cost, then roll a die. On a 1 or 2, you may place an advancement counter on the installed card if it can be advanced. On a 6, trash Roanoke City Grid.<br>
Rez a region when you install it. Install a region only if you can pay to rez it. Only one region may be installed in each fort. Trash older ones.

#### RIP-C075 · Scalper Mattison

**Upgrade – Sysop / Unique** · Rez 3 · Trashkosten 3 · Rare · [ID 1310](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c075_scalper-mattison.card-spec.ts) · **Spielbar** · PDF S. 10 · Zeile 1 · Spalte 3

**DE** Installiere Scalper Mattison nur in einem Neben-Datenfort. Solange Scalper Mattison gerezzt ist, darf der Runner außer Scalper Mattison keine Karten in oder an diesem Fort trashen. Das gilt auch während des Runs, in dem er Scalper Mattison trasht. Trasht der Runner Scalper Mattison, nimm alle Karten in diesem Datenfort mit Entwicklungsmarkern zurück ins HQ.

**EN** Install Scalper Mattison only in a subsidiary data fort. The Runner may not trash any cards in or on this fort while Scalper Mattison is rezzed, except Scalper Mattison, even on the run during which Runner trashes Scalper Mattison. If Runner trashes Scalper Mattison, return to HQ any cards in this data fort that have advancement counters.

#### RIP-C076 · Stadtnetz von Shanghai / Shanghai City Grid

**Upgrade – Region / Random** · Rez 2 · Trashkosten 7 · Rare · [ID 1309](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c076_shanghai-city-grid.card-spec.ts) · **Spielbar** · PDF S. 10 · Zeile 1 · Spalte 4

**DE** Wirf einen Würfel, wenn der Runner bei einem Run auf dieses Fort das letzte ICE passiert. Bei einer 1 setzt er den Run am ersten ICE an diesem Fort fort und muss zum Ausstöpseln zusätzlich zu den normalen Kosten [4] zahlen.<br>
Rezze eine Region bei der Installation. Installiere eine Region nur, wenn du ihren Rez bezahlen kannst. In jedem Fort darf nur eine Region installiert sein. Trashe ältere Regionen.

**EN** Roll a die when the Runner passes the last piece of ice during a run on this fort. On a 1, the Runner resumes the run at the first piece of ice on this fort, and must pay [4] to jack out in addition to any normal costs.<br>
Rez a region when you install it. Install a region only if you can pay to rez it. Only one region may be installed in each fort. Trash older ones.

#### RIP-C077 · Simon Graves

**Upgrade – Sysop / Ambush / RIP** · Rez 5 · Trashkosten 4 · Rare · [ID 1177](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c077_simon-graves.card-spec.ts) · **Spielbar** · PDF S. 10 · Zeile 2 · Spalte 1

**DE** Greift der Runner auf Simon Graves zu, erhält jeder Icebreaker einen RIP-Marker. Ignoriere diesen Effekt, wenn Simon Graves nicht gerezzt ist.<br>
Der Runner darf eine Aktion ausgeben und [1] zahlen, um einen RIP-Marker zu entfernen.

**EN** When Runner accesses Simon Graves, he gives one RIP counter to each icebreaker. Ignore this effect if Simon Graves is not rezzed.<br>
The Runner may remove a RIP counter by taking an action to pay [1].

## Runner

[Original-PDF · Runner](../source/PrivateScans/expansions/repeat-intrusion-patterns/originals/NR_v2.24.RepeatIntrusionPatterns-R.pdf) · 71 von 77 Karten spielbar

### Programm

#### RIP-R001 · AutoCyph™-Prototyp / AutoCyph™ Prototype

**Programm – Icebreaker** · Installation 1 · MU 1 · Stärke 0 · Common · [ID 1178](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r001_autocyph-prototype.card-spec.ts) · **Spielbar** · PDF S. 1 · Zeile 1 · Spalte 1

**DE** [1]: Brich eine Code-Gate-Subroutine.<br>
[1]: +1 Stärke.<br>
Führe einen Run durch, wenn du dieses Programm installierst.

**EN** [1]: Break a code gate subroutine.<br>
[1]: +1 strength.<br>
Make a run when you install AutoCyph™ Prototype.

#### RIP-R002 · AutoGrynd™-Prototyp / AutoGrynd™ Prototype

**Programm – Icebreaker / Noisy** · Installation 0 · MU 1 · Stärke 0 · Common · [ID 1179](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r002_autogrynd-prototype.card-spec.ts) · **Spielbar** · PDF S. 1 · Zeile 1 · Spalte 2

**DE** [1]: Brich eine Wall-Subroutine.<br>
[1]: +1 Stärke.<br>
Führe einen Run durch, wenn du dieses Programm installierst.<br>
Verliere jedes Mal, wenn du mit diesem Programm eine Wall-Subroutine brichst, [1] von einer Karte mit Tarnung.

**EN** [1]: Break a wall subroutine.<br>
[1]: +1 strength.<br>
Make a run when you install AutoGrynd™ Prototype.<br>
Whenever you break a wall subroutine with AutoGrynd™ Prototype, lose [1] from a stealth card.

#### RIP-R003 · AutoPing™-Prototyp / AutoPing™ Prototype

**Programm – Icebreaker** · Installation 3 · MU 1 · Stärke 0 · Common · [ID 1180](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r003_autoping-prototype.card-spec.ts) · **Spielbar** · PDF S. 1 · Zeile 1 · Spalte 3

**DE** [2]: Brich eine Sentry-Subroutine.<br>
[1]: +1 Stärke.<br>
Führe einen Run durch, wenn du dieses Programm installierst.

**EN** [2]: Break a sentry subroutine.<br>
[1]: +1 strength.<br>
Make a run when you install AutoPing™ Prototype.

#### RIP-R004 · Tarnanstrich / Camouflage

**Programm – Stealth** · Installation 0 · MU 1 · Stärke 0 · Uncommon · [ID 1181](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r004_camouflage.card-spec.ts) · **Spielbar** · PDF S. 1 · Zeile 1 · Spalte 4

**DE** [1]: Passiere das ICE, dem du gerade begegnest, wenn die Stärke dieses Programms mindestens so hoch ist wie die des ICE.<br>
[2]: +1 Stärke.<br>
Dieses Programm darf nur Credits aus Quellen mit Tarnung verwenden. Es darf sie verwenden, als wäre es ein Icebreaker.

**EN** [1]: Pass the encountered ice if the strength of Camouflage is equal to or greater than the encountered ice.<br>
[2]: +1 strength.<br>
Camouflage can only use stealth bits and may use them as if it is an icebreaker.

<a id="rip-r005--code-net-prototype"></a>

#### RIP-R005 · Code-Net™-Prototyp / Code-Net™ Prototype

**Programm** · Installation 0 · MU 1 · Common · [ID 1182](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r005_code-net-prototype.card-spec.ts) · **Spielbar** · PDF S. 1 · Zeile 2 · Spalte 1

**DE** [0]: Verhindere, dass eines deiner Programme zerstört wird, und nimm Code-Net™-Prototyp auf deine Hand zurück.<br><br>
Wenn du Code-Net™-Prototyp installierst, erhältst du [1].

**EN** [0]: Prevent one of your programs from being trashed, and return Code-Net™ Prototype to your hand.<br><br>
Gain [1] when you install Code-Net™ Prototype.

<a id="rip-r006--encryption-algorithm"></a>

#### RIP-R006 · Verschlüsselungsalgorithmus / Encryption Algorithm

**Programm – Icebreaker / Basislink** · Installation 3 · MU 1 · Stärke 2 · Basis-Link 2 · Common · [ID 1183](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r006_encryption-algorithm.card-spec.ts) · **Spielbar** · PDF S. 1 · Zeile 2 · Spalte 2

**DE** [1]: Schalte 1 Code-Gate-Subroutine aus.<br><br>
[1]: Basisverbindung 2.<br><br>
[2]: +1 Verbindung.<br><br>
Verwende bei jedem Aufspürversuch gegen dich nur eine Basisverbindungskarte.

**EN** [1]: Break code gate subroutine.<br><br>
[1]: Base link 2.<br><br>
[2]: +1 to link.<br><br>
Use only one base link card for each trace attempt made against you.

#### RIP-R007 · Icepick™-Prototyp / Icepick™ Prototype

**Programm – Icebreaker** · Installation 0 · MU 1 · Stärke 5 · Common · [ID 1184](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r007_icepick-prototype.card-spec.ts) · **Spielbar** · PDF S. 1 · Zeile 2 · Spalte 3

**DE** [1]: Brich eine Subroutine und nimm dieses Programm zurück auf die Hand.<br>
Erhalte [1], wenn du dieses Programm installierst.

**EN** [1]: Break a subroutine and return Icepick™ Prototype to your hand.<br>
Gain [1] when you install Icepick™ Prototype.

#### RIP-R008 · Heimtückischer Bug / Insidious Bug

**Programm – Virus** · Installation 3 · MU 1 · Uncommon · [ID 1185](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r008_insidious-bug.card-spec.ts) · **Spielbar** · PDF S. 1 · Zeile 2 · Spalte 4

**DE** Lege jedes Mal, wenn du ein ungerezztes ICE passierst, einen Bugmarker darauf. Die Korp kann kein ICE mit mindestens 2 Bugmarkern rezzen.<br>
Die Korp darf alle Virus-Counter entfernen, indem sie auf ihre nächsten drei Aktionen verzichtet.

**EN** Whenever you pass an unrezzed piece of ice, give it a bug counter. The Corp cannot rez ice that has 2 or more bug counters.<br>
The Corp may remove all virus counters by forgoing its next three actions.

#### RIP-R009 · Entwerter / Invalidator

**Programm** · Installation 3 · MU 1 · Uncommon · [ID 1186](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r009_invalidator.card-spec.ts) · **Spielbar** · PDF S. 2 · Zeile 1 · Spalte 1

**DE** Greifst du auf eine Agenda zu, kannst sie aber nicht stehlen, darfst du sie trashen.

**EN** If you access an agenda, but cannot score it, you may trash that agenda.

#### RIP-R010 · Kamikaze

**Programm – Icebreaker / Noisy** · Installation 0 · MU 1 · Stärke 0 · Common · [ID 1187](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r010_kamikaze.card-spec.ts) · **Spielbar** · PDF S. 2 · Zeile 1 · Spalte 2

**DE** T: Brich alle Subroutinen des ICE, dem du gerade begegnest, wenn die Stärke von Kamikaze mindestens so hoch ist wie die des ICE. Verliere bei jeder Nutzung dieser Fähigkeit alle Credits auf Karten mit Tarnung.<br>
[2]: +1 Stärke.

**EN** T: Break all subroutines on the encountered ice if the strength of Kamikaze is equal to or greater than the encountered ice. Whenever you use this ability, lose all bits from stealth cards.<br>
[2]: +1 strength.

<a id="rip-r011--misdirection"></a>

#### RIP-R011 · Ablenkung / Misdirection

**Programm – Tarnung** · Installation 4 · MU 1 · Common · [ID 1188](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r011_misdirection.card-spec.ts) · **Spielbar** · PDF S. 2 · Zeile 1 · Spalte 3

**DE** Lege bei der Installation von Ablenkung [2] aus der Bank darauf. Verwende diese Credits während eines Runs nur für Icebreaker. Auffällige Icebreaker sind davon ausgenommen. Lege zu Beginn jedes Runs [1] aus der Bank darauf.

**EN** Put [2] from the bank on Misdirection when it is installed. Use these bits only to pay for using icebreakers during runs, but not for using noisy icebreakers. At the start of each run, place [1] on Misdirection from the bit bank.

#### RIP-R012 · Ninja

**Programm – Icebreaker / Killer** · Installation 5 · MU 1 · Stärke 0 · Rare · [ID 1189](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r012_ninja.card-spec.ts) · **Spielbar** · PDF S. 2 · Zeile 1 · Spalte 4

**DE** [0], trashe eine Karte mit Tarnung: Trashe das ICE, dem du gerade begegnest, wenn Ninjas Stärke mindestens so hoch ist wie die des ICE.<br>
[2]: +1 Stärke.<br>
Ninja darf nur Credits aus Quellen mit Tarnung verwenden.

**EN** [0], Trash a stealth card: Trash encountered ice if the strength of Ninja is equal to or greater than the ice.<br>
[2]: +1 strength.<br>
Ninja can only use stealth bits.

#### RIP-R013 · Programmierwerkzeug / Programmer's Toolkit

**Programm** · Installation 3 · MU 1 · Common · [ID 1190](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r013_programmers-toolkit.card-spec.ts) · **Spielbar** · PDF S. 2 · Zeile 2 · Spalte 1

**DE** A: Entferne einen RIP-Marker von einem Icebreaker.<br>
A, [6]: Lege einen +1-Stärkemarker auf einen Icebreaker.

**EN** A: Remove a RIP counter from an icebreaker.<br>
A, [6]: Put a +1 strength counter on an icebreaker.

#### RIP-R014 · Dauerzugriff / Perpetual Access

**Programm** · Installation 0 · MU 1 · Rare · [ID 1301](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r014_perpetual-access.card-spec.ts) · **Spielbar** · PDF S. 2 · Zeile 2 · Spalte 2

**DE** Soll ein Programm einen RIP-Marker erhalten, lege ihn stattdessen auf Dauerzugriff. Liegen am Ende eines Runs mindestens fünf RIP-Marker auf Dauerzugriff, trashe Dauerzugriff.

**EN** When a program is about to receive a RIP counter, give it to Perpetual Access instead. If Perpetual Access has five or more RIP counters on it at the end of a run, trash Perpetual Access.

#### RIP-R015 · Umleiter / Redirector

**Programm – Icebreaker / Stealth** · Installation 3 · MU 1 · Stärke 0 · Rare · [ID 1192](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r015_redirector.card-spec.ts) · **Spielbar** · PDF S. 2 · Zeile 2 · Spalte 3

**DE** [1]: Brich eine Code-Gate- oder Wall-Subroutine.<br>
[2]: Brich eine Sentry-Subroutine.<br>
[1]: +1 Stärke.<br>
Umleiter darf nur Credits aus Quellen mit Tarnung verwenden.

**EN** [1]: Break code gate or wall subroutine.<br>
[2]: Break sentry subroutine.<br>
[1]: +1 strength.<br>
Redirector can only use stealth bits.

#### RIP-R016 · Gewehr / Rifle

**Programm – Random / Noisy** · Installation 3 · MU 1 · Stärke 3 · Uncommon · [ID 1313](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r016_rifle.card-spec.ts) · **Spielbar** · PDF S. 2 · Zeile 2 · Spalte 4

**DE** [2]: Wirf einen Würfel. Bei 1, 2, 3 oder 4 passiere das ICE, dem du gerade begegnest. Bei 5 oder 6 erleide 1 Hirnschaden. Nutze diese Fähigkeit nur, wenn die Stärke dieses Programms mindestens so hoch ist wie die des ICE. Verliere bei jeder Nutzung dieser Fähigkeit alle Credits auf Karten mit Tarnung.<br>
[3]: +1 Stärke.

**EN** [2]: Roll a die. On a 1, 2, 3 or 4, pass the encountered ice. On a 5 or 6, suffer 1 brain damage. You may only use this ability if the strength of Rifle is equal to or greater than the encountered ice. Whenever you use this ability, lose all bits from stealth cards.<br>
[3]: +1 strength

#### RIP-R017 · Überwachung / Surveillance

**Programm** · Installation 0 · MU 1 · Uncommon · [ID 1194](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r017_surveillance.card-spec.ts) · **Spielbar** · PDF S. 3 · Zeile 1 · Spalte 1

**DE** Erhalte am Ende deines Zuges [1] für jeden Run, den du durchgeführt hast.

**EN** At the end of your turn, gain [1] for each run you made.

### Prep

#### RIP-R018 · Amateurhack / Amateur Hack

**Prep** · Spielkosten 4 · Common · [ID 1195](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r018_amateur-hack.card-spec.ts) · **Spielbar** · PDF S. 3 · Zeile 1 · Spalte 2

**DE** Lege 3 Hackmarker auf einen Icebreaker. Jeder Hackmarker gibt einem Icebreaker +1 Stärke. Entferne am Ende jedes Runs einen Hackmarker von einem beliebigen Programm mit mindestens einem Hackmarker. Du darfst keine Hackmarker auf einen Icebreaker legen, der bereits Hackmarker hat.

**EN** Put 3 hack counters on an icebreaker. Each hack counter gives an icebreaker +1 strength. At the end of each run, remove a hack counter from any program that has at least one hack counter. You may not put hack counters on an icebreaker that already has hack counters.

#### RIP-R019 · Umgehungscode / Bypass Code

**Prep** · Spielkosten 6 · Rare · [ID 1196](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r019_bypass-code.card-spec.ts) · **Spielbar** · PDF S. 3 · Zeile 1 · Spalte 3

**DE** Wähle ein ICE an einem Datenfort und führe einen Run auf dieses Datenfort durch. Während dieses Runs darf die Korp das gewählte ICE nicht rezzen.

**EN** Select a piece of ice on a data fort, and make a run on that data fort. During that run the Corp may not rez the selected ice.

#### RIP-R020 · Celeritine™-Booster / Celeritine™ Booster

**Prep** · Spielkosten 0 · Uncommon · [ID 1197](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r020_celeritine-booster.card-spec.ts) · **Spielbar** · PDF S. 3 · Zeile 1 · Spalte 4

**DE** Erhalte [6] und führe einen Run durch. Gib nach Abschluss dieses Runs [6] an die Bank zurück und erleide 1 Fleischschaden. Dieser Schaden kann nicht verhindert werden.

**EN** Gain [6] and make a run. After that run is completed, return [6] to the bank and suffer 1 meat damage; this damage cannot be prevented.

#### RIP-R021 · Wohltätigkeitsarbeit / Charity Work

**Prep** · Spielkosten 0 · Common · [ID 1198](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r021_charity-work.card-spec.ts) · **Spielbar** · PDF S. 3 · Zeile 2 · Spalte 1

**DE** Hast du höchstens [2], erhalte [6]. Andernfalls erhalte [2].

**EN** If you have [2] or less, gain [6]; otherwise, gain [2].

#### RIP-R022 · Technische Pläne des Datenforts / Data Fort Technical Readouts

**Prep** · Spielkosten 5 · Rare · [ID 1199](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r022_data-fort-technical-readouts.card-spec.ts) · **Spielbar** · PDF S. 3 · Zeile 2 · Spalte 2

**DE** Führe einen Run durch. Während dieses Runs muss die Korp zum Rezzen von ICE zusätzlich zu den normalen Kosten [1] zahlen.

**EN** Make a run. During this run, the Corp must pay [1] to rez ice, in addition to the normal cost.

#### RIP-R023 · Elektronische Störung / Electronic Interference

**Prep** · Spielkosten 5 · Uncommon · [ID 1200](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r023_electronic-interference.card-spec.ts) · **Spielbar** · PDF S. 3 · Zeile 2 · Spalte 3

**DE** Spiele diese Karte nur, wenn du in diesem Zug einen erfolgreichen Run auf HQ durchgeführt hast. Wirf bis zu 4 Karten ab. Die Korp muss ebenso viele Karten abwerfen wie du.

**EN** Play only if you made a successful run on HQ this turn. Discard up to 4 cards. The Corp must discard as many cards as you.

#### RIP-R024 · Elektronische Registrierung / Electronic Registration

**Prep** · Spielkosten 0 · Common · [ID 1201](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r024_electronic-registration.card-spec.ts) · **Spielbar** · PDF S. 3 · Zeile 2 · Spalte 4

**DE** Nimm ein installiertes Programm zurück auf die Hand und installiere es sofort kostenlos erneut. Die Korp gibt dir einen Tag.

**EN** Return an installed program to your hand and immediately reinstall it at no cost. The Corp gives you a tag.

#### RIP-R025 · Enthüllungsrun / Exposure Run

**Prep** · Spielkosten 0 · Rare · [ID 1202](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r025_exposure-run.card-spec.ts) · **Spielbar** · PDF S. 4 · Zeile 1 · Spalte 1

**DE** Führe einen Run auf ein Neben-Datenfort durch. Wenn du während des Runs einem AP-ICE begegnest oder auf einen Hinterhalt zugreifst, erhalte [2] für jede deiner Cyberpunk-Ressourcen im Spiel mit dem Untertyp Media oder Rockerboy.

**EN** Make a run on a subsidiary fort. When you encounter AP Ice or access an Ambush during the run, gain [2] for each Media or Rockerboy Cyberpunk Resource you have in play.

#### RIP-R026 · Verborgene Informationen / Hidden Information

**Prep** · Spielkosten 0 · Common · [ID 1289](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r026_hidden-information.card-spec.ts) · **Spielbar** · PDF S. 4 · Zeile 1 · Spalte 2

**DE** Erhalte eine Aktion. Biete an, gegen eine bestimmte Anzahl Credits aus dem Vorrat der Korp bis zu 3 bestimmte Virus-Counter von der Korp zu entfernen. Nimmt sie an, übertrage die vereinbarten Credits aus ihrem Vorrat in deinen und entferne dann die genannten Virus-Counter von der Korp.

**EN** Gain an action. Offer to remove up to 3 specific virus counters from the Corp for a specific number of bits from the Corp's bit pool. If the Corp accepts, reduce its bits and increase your bits appropriately, and then remove the specified virus counters from the Corp.

#### RIP-R027 · Schlag gegen das HQ / Hit on HQ

**Prep** · Spielkosten 0 · Uncommon · [ID 1204](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r027_hit-on-hq.card-spec.ts) · **Spielbar** · PDF S. 4 · Zeile 1 · Spalte 3

**DE** Führe einen Run auf HQ durch. Greife für jede deiner Cyberpunk-Ressourcen mit dem Untertyp Cop im Spiel auf eine zusätzliche Karte zu. Für jede deiner Cyberpunk-Ressourcen mit dem Untertyp Solo im Spiel darfst du 1 Karte, auf die du zugreifst, kostenlos trashen, selbst wenn sie normalerweise nicht getrasht werden kann.

**EN** Make a run on HQ. Access an additional card for each Cop Cyberpunk Resource you have in play. You may trash 1 accessed card at no cost for each Solo Cyberpunk Resource you have in play, even if that card could not normally be trashed.

#### RIP-R028 · Schlag gegen F&E / Hit on R&D

**Prep** · Spielkosten 0 · Uncommon · [ID 1205](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r028_hit-on-rd.card-spec.ts) · **Spielbar** · PDF S. 4 · Zeile 1 · Spalte 4

**DE** Führe einen Run auf F&E durch. Greife für jede deiner Cyberpunk-Ressourcen mit dem Untertyp Tech im Spiel auf eine zusätzliche Karte zu. Für jede deiner Cyberpunk-Ressourcen mit dem Untertyp Solo im Spiel darfst du 1 Karte, auf die du zugreifst, kostenlos trashen, selbst wenn sie normalerweise nicht getrasht werden kann.

**EN** Make a run on R&D. Access an additional card for each Tech Cyberpunk Resource you have in play. You may trash 1 accessed card at no cost for each Solo Cyberpunk Resource you have in play, even if that card could not normally be trashed.

#### RIP-R029 · Insiderverhandlungen / Insider Negotiations

**Prep** · Spielkosten 0 · Common · [ID 1291](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r029_insider-negotiations.card-spec.ts) · **Spielbar** · PDF S. 4 · Zeile 2 · Spalte 1

**DE** Erhalte eine Aktion. Biete einer Korp beliebig viele deiner erzielten Agendapunkte an. Nimmt sie an, übertrage diese Agendapunkte von dir auf die Korp und trashe die obersten 6 Karten von F&E verdeckt.

**EN** Gain an action. Offer any number of agenda points you have scored to a Corp. If the Corp accepts, reduce your agenda points and increase the Corp's agenda points appropriately, and trash facedown 6 cards from the top of R&D.

#### RIP-R030 · Raldos Bitte / Raldo's Request

**Prep – Sabotage** · Spielkosten 0 · Rare · [ID 1207](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r030_raldos-request.card-spec.ts) · **Spielbar** · PDF S. 4 · Zeile 2 · Spalte 2

**DE** Führe einen Run auf HQ durch. Ist er erfolgreich, greife auf keine Karten zu. Stattdessen muss dir die Korp alle im HQ gespeicherten Karten zeigen. Du darfst beliebige im HQ gespeicherte Operationen für [1] pro Karte trashen.

**EN** Make a run on HQ. If the run is successful, do not access cards. Instead, the Corp must show you all cards stored in HQ. You may trash any operation stored in HQ at a cost of [1] per card.

#### RIP-R031 · Angebot zum Widerruf / Retraction Offer

**Prep** · Spielkosten 0 · Rare · [ID 1290](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r031_retraction-offer.card-spec.ts) · **Spielbar** · PDF S. 4 · Zeile 2 · Spalte 3

**DE** Erhalte eine Aktion. Biete an, gegen eine bestimmte Anzahl Credits aus dem Vorrat einer Korp einen Punkt schlechte Publicity von ihr zu entfernen. Nimmt sie an, übertrage die vereinbarten Credits aus ihrem Vorrat in deinen und entferne einen Punkt schlechte Publicity von der Korp.

**EN** Gain an action. Offer to remove a Bad Publicity point from a Corp for a specific number of bits from that Corp's bit pool. If the Corp accepts, reduce its bits and increase your bits appropriately, and remove a Bad Publicity point from the Corp.

#### RIP-R032 · Sanfter Neustart / Soft Reset

**Prep** · Spielkosten 2 · Common · [ID 1209](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r032_soft-reset.card-spec.ts) · **Spielbar** · PDF S. 4 · Zeile 2 · Spalte 4

**DE** Fülle alle Credits aus Quellen mit Tarnung wieder auf, als wäre es der Beginn deines Zuges.

**EN** Replace all stealth bits as if it was the start of your turn.

#### RIP-R033 · Statusbericht anfordern / Status Report Request

**Prep** · Spielkosten 1 · Common · [ID 1210](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r033_status-report-request.card-spec.ts) · **Spielbar** · PDF S. 5 · Zeile 1 · Spalte 1

**DE** Führe einen Run auf HQ durch. Ist er erfolgreich, greife auf keine Karten zu. Senke stattdessen für den Rest des Zuges die Stärke aller ICE an F&E um 2.

**EN** Make a run on HQ. If the run is successful, do not access any cards. Instead, for the rest of the turn reduce the strength of all ice on R&D by 2.

#### RIP-R034 · Teamarbeit / Teamwork

**Prep** · Spielkosten 0 · Common · [ID 1211](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r034_teamwork.card-spec.ts) · **Spielbar** · PDF S. 5 · Zeile 1 · Spalte 2

**DE** Erhalte [1] für jede deiner Cyberpunk-Ressourcen im Spiel.

**EN** Gain [1] for each cyberpunk resource you have in play.

#### RIP-R035 · Hardware zum Paketpreis / True-Value Hardware Bundle

**Prep** · Spielkosten 0 · Common · [ID 1212](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r035_true-value-hardware-bundle.card-spec.ts) · **Spielbar** · PDF S. 5 · Zeile 1 · Spalte 3

**DE** Installiere bis zu fünf Hardwarekarten. Senke die Installationskosten einer einzelnen Hardwarekarte deiner Wahl um [2] auf mindestens [0].

**EN** Install up to five pieces of hardware. Reduce the installation cost of any single piece of hardware by [2], to a minimum of [0].

#### RIP-R036 · Gerüchte von der Straße / Word on the Street

**Prep** · Spielkosten 1 · Uncommon · [ID 1213](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r036_word-on-the-street.card-spec.ts) · **Spielbar** · PDF S. 5 · Zeile 1 · Spalte 4

**DE** Durchsuche deinen Stack nach bis zu 3 Cyberpunk-Ressourcen, zeige sie der Korp und nimm sie auf die Hand. Mische danach deinen Stack.

**EN** Search your stack for up to 3 cyberpunk resources, show them to the Corp, and bring them into your hand. Reshuffle your stack afterwards.

### Hardware

<a id="rip-r037--adaptek-2100--adaptekt-2100"></a>

#### RIP-R037 · Adaptek™ 2100

**Hardware – Deck** · Installation 4 · Rare · [ID 1214](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r037_adaptekt-2100.card-spec.ts) · **Spielbar** · PDF S. 5 · Zeile 2 · Spalte 1

**DE** +1 MU.<br>
Senke die Installationskosten jeder nicht kybernetischen Chip-Hardware um [3] auf mindestens [0].

**EN** +1 MU.<br>
Reduce the installation cost of any non-cybernetic chip hardware by [3], to a minimum of [0].

<a id="rip-r038--bio-status-implants"></a>

#### RIP-R038 · Bio-Status-Implantate / Bio-Status Implants

**Hardware – Kybernetik** · Installation 0 · Common · [ID 1215](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r038_bio-status-implants.card-spec.ts) · **Spielbar** · PDF S. 5 · Zeile 2 · Spalte 2

**DE** [T]: Ziehe 2 Karten.

**EN** [T]: Draw two cards.

#### RIP-R039 · Celeritine™-Autoinjektor / Celeritine™ Auto-Inject

**Hardware** · Installation 3 · Uncommon · [ID 1277](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r039_celeritine-auto-inject.card-spec.ts) · **Spielbar** · PDF S. 5 · Zeile 2 · Spalte 3

**DE** Erhalte zu Beginn jedes Runs [3]. Zahle am Ende jedes Runs [3]. Erleide bei Abschluss jedes Runs nach dem ersten Run eines Zuges 1 Fleischschaden. Dieser Schaden kann nicht verhindert werden.

**EN** Gain [3] at the start each run. When each run is over, pay [3]. For each run after the first in a turn, take 1 meat damage when the run is complete; this damage cannot be prevented.

#### RIP-R040 · Zugriffsumleitung zum HQ / HQ Access Shunt

**Hardware** · Installation 5 · Uncommon · [ID 1306](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r040_hq-access-shunt.card-spec.ts) · **Spielbar** · PDF S. 5 · Zeile 2 · Spalte 4

**DE** Wenn du einen erfolgreichen Run auf F&E durchführst, greife statt auf Karten aus F&E auf Karten aus dem HQ zu. Du darfst diese Hardware nur installieren, wenn du in diesem Zug einen erfolgreichen Run auf HQ durchgeführt hast.

**EN** When you make a successful run on R&D, do not access cards from R&D. Instead, access cards from HQ. You may only install HQ Access Shunt if you have made a successful run on HQ this turn.

#### RIP-R041 · Schnittstellenerweiterung / Interface Upgrade

**Hardware** · Installation 1 · Common · [ID 1278](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r041_interface-upgrade.card-spec.ts) · **Spielbar** · PDF S. 6 · Zeile 1 · Spalte 1

**DE** Lege bei der Installation [4] aus der Bank auf diese Hardware. Bezahle mit diesen Credits nur die Installation eines Decks. Ersetze verbrauchte Credits zu Beginn deines nächsten Zuges aus der Bank. Wird diese Hardware getrasht, trashe dein Deck und deine gesamte nicht kybernetische Hardware.

**EN** Put [4] from the bank on Interface Upgrade when it is installed. Use these bits only to pay for installing a deck. If you use any of these bits, replace them from the bank at the start of your next turn. If Interface Upgrade is trashed, trash your deck and all of your non-cybernetic hardware.

#### RIP-R042 · Zugriffsumleitung zu F&E / R&D Access Shunt

**Hardware** · Installation 5 · Uncommon · [ID 1307](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r042_rd-access-shunt.card-spec.ts) · **Spielbar** · PDF S. 6 · Zeile 1 · Spalte 2

**DE** Wenn du einen erfolgreichen Run auf HQ durchführst, greife statt auf Karten aus dem HQ auf Karten aus F&E zu. Du darfst diese Hardware nur installieren, wenn du in diesem Zug einen erfolgreichen Run auf F&E durchgeführt hast.

**EN** When you make a successful run on HQ, do not access cards from HQ. Instead, access cards from R&D. You may only install R&D Access Shunt if you have made a successful run on R&D this turn.

#### RIP-R043 · Video-Fernschnittstelle / Remote Video Interface

**Hardware** · Installation 3 · Rare · [ID 1276](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r043_remote-video-interface.card-spec.ts) · **Spielbar** · PDF S. 6 · Zeile 1 · Spalte 3

**DE** A: Erhalte [5], wenn du in diesem Zug auf eine Agenda zugegriffen, sie aber nicht gestohlen hast. Solange diese Hardware installiert ist, darfst du auf eine Agenda zugreifen, ohne sie zu stehlen.

**EN** A: Gain [5] if you accessed an agenda this turn, but didn't score it. You may access an agenda but not score it while Remote Video Interface is installed.

#### RIP-R044 · Hautinduktionselektroden / Skin Inductance 'Trodes

**Hardware** · Installation 1 · Rare · [ID 1279](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r044_skin-inductance-trodes.card-spec.ts) · **Spielbar** · PDF S. 6 · Zeile 1 · Spalte 4

**DE** A, T: Führe einen Run durch. Ignoriere während dieses Runs alle AP-Subroutinen sowie Netzwerk- und Hirnschaden. Jedes ICE, dem du begegnest, hat +2 Stärke.

**EN** A,T: Make a run. During this run ignore all AP subroutines, Net and brain damage; all ice you encounter is +2 strength.

#### RIP-R045 · WuTech-Speicherprototyp / WuTech Memory Prototype

**Hardware – Chip** · Installation 0 · Common · [ID 1259](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r045_wutech-memory-prototype.card-spec.ts) · **Spielbar** · PDF S. 6 · Zeile 2 · Spalte 1

**DE** +2 MU.<br>
Erhalte [1], wenn du diese Hardware installierst. Verlässt eines deiner Programme oder eine deiner Hardwarekarten das Spiel, trashe diese Hardware.

**EN** +2 MU.<br>
Gain [1] when you install WuTech Memory Prototype. If any of your programs or hardware is removed from play, trash WuTech Memory Prototype.

#### RIP-R046 · ZZ37-Speedchip-Prototyp / ZZ37 Speed Chip Prototype

**Hardware – Chip** · Installation 0 · Common · [ID 1260](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r046_zz37-speed-chip-prototype.card-spec.ts) · **Spielbar** · PDF S. 6 · Zeile 2 · Spalte 2

**DE** Erhalte [1], wenn du diese Hardware installierst. Lege bei der Installation [1] aus der Bank darauf. Nutze diesen Credit nur für den Einsatz von Killern während eines Runs. Verwendest du ihn, ersetze ihn zu Beginn deines nächsten Zuges aus der Bank. Verlässt eines deiner Programme oder eine deiner Hardwarekarten das Spiel, trashe diese Hardware.

**EN** Gain [1] when you install ZZ37 Speed Chip Prototype. Put [1] from the bank on ZZ37 Speed Chip Prototype when it is installed. Use this bit only to pay for using killers during runs. If you use the bit, replace it from the bank at the start of your next turn. If any of your programs or hardware is removed from play, trash ZZ37 Speed Chip Prototype.

### Ressource

#### RIP-R047 · Angel Gibson, Polizeichef / Angel Gibson, Police Chief

**Ressource – Cyberpunk / Cop / Unique** · Installation 6 · Rare · [ID 1266](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r047_angel-gibson-police-chief.card-spec.ts) · **Spielbar** · PDF S. 6 · Zeile 2 · Spalte 3

**DE** A, wirf eine Karte ab: Die Korp muss dir so viele im HQ gespeicherte Karten zeigen, wie die abgeworfene Karte beim Ausspielen kostet.<br>
Die Korp darf eine Aktion ausgeben und [6] zahlen, um „Angel Gibson, Polizeichef“ auf die Hand des Runners zurückzugeben.

**EN** A, discard a card: The Corp must show you cards stored in HQ equal to the cost to play the discarded card.<br>
The Corp may take an action and pay [6] to return Angel Gibson, Police Chief to the Runner's hand.

#### RIP-R048 · Arasaka-Lizenz / Arasaka License

**Ressource – License** · Installation 5 · Uncommon · [ID 1281](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r048_arasaka-license.card-spec.ts) · **Spielbar** · PDF S. 6 · Zeile 2 · Spalte 4

**DE** A, [2]: Führe einen Run durch. Während des Runs haben alle ICE bei der Begegnung −1 Stärke.<br>
A, A, [2]: Wähle einen ICE-Typ, Code Gate oder Wall. Führe einen Run durch. Während des Runs haben alle ICE des gewählten Typs eine Grundstärke von 0.<br>
Trasht eine Korp „Licensed by Arasaka“, darf sie zwei Icebreaker kostenlos trashen.<br>
Es darf nur eine Lizenz gleichzeitig im Spiel sein. Du kannst keine Lizenz spielen, solange du eine im Spiel hast.

**EN** A, [2]: Make a run. During the run, all ice encountered is at -1 strength.<br>
A, A, [2]: Select an ice type: code gate or wall. Make a run. During the run, all ice of the selected type has a base strength of 0.<br>
If a Corp trashes Licensed by Arasaka, that Corp may trash two icebreakers at no cost.<br>
Only one license can be in play at a time. You cannot play a license while you have one in play.

_Quellenhinweis_ Der Regeltext nennt diese Karte „Licensed by Arasaka“.

#### RIP-R049 · Blackball, Rockstar / Blackball, Major Rocker

**Ressource – Cyberpunk / Rockerboy / Unique** · Installation 5 · Rare · [ID 1261](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r049_blackball-major-rocker.card-spec.ts) · **Spielbar** · PDF S. 7 · Zeile 1 · Spalte 1

**DE** Erhalte zu Beginn deines Zuges [1] für jede gerezzte Node und jedes gerezzte Upgrade.<br>
Die Korp darf eine Aktion ausgeben und [5] zahlen, um „Blackball, Rockstar“ auf die Hand des Runners zurückzugeben.

**EN** At the start of your turn, gain [1] for each rezzed node or upgrade.<br>
The Corp may take an action and pay [5] to return Blackball, Major Rocker to the Runner's hand.

#### RIP-R050 · Bootstrap, abtrünniger Sysop / Bootstrap, Rogue Sysop

**Ressource – Cyberpunk / Netrunner / Unique** · Installation 6 · Rare · [ID 1267](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r050_bootstrap-rogue-sysop.card-spec.ts) · **Spielbar** · PDF S. 7 · Zeile 1 · Spalte 2

**DE** A, wirf eine Karte ab: Trashe ein Black ICE, dessen Rezkosten höchstens so hoch sind wie die Spielkosten der abgeworfenen Karte.<br>
Die Korp darf eine Aktion ausgeben und [6] zahlen, um „Bootstrap, abtrünniger Sysop“ auf die Hand des Runners zurückzugeben.

**EN** A, discard a card: Trash a piece of black ice with a rez cost less than or equal to the cost to play the discarded card.<br>
The Corp may take an action and pay [6] to return Bootstrap, Rogue Sysop to the Runner's hand.

#### RIP-R051 · Chuck Lie, Kriminalbeamter / Chuck Lie, Police Detective

**Ressource – Cyberpunk / Cop** · Installation 1 · Uncommon · [ID 1262](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r051_chuck-lie-police-detective.card-spec.ts) · **Spielbar** · PDF S. 7 · Zeile 1 · Spalte 3

**DE** Zu Beginn deines Zuges muss die Korp dir für jede Kopie von „Chuck Lie, Kriminalbeamter“ im Spiel eine im HQ gespeicherte Karte zeigen.<br>
Die Korp darf eine Aktion ausgeben und [1] zahlen, um „Chuck Lie, Kriminalbeamter“ zu trashen.

**EN** At the start of your turn, the Corp must show you one card stored in HQ for each Chuck Lie, Police Detective in play.<br>
The Corp may trash a Chuck Lie, Police Detective by taking an action to spend [1].

#### RIP-R052 · Clyton, Elite-Solo / Clyton, Elite Solo

**Ressource – Cyberpunk / Solo / Unique** · Installation 6 · Rare · [ID 1263](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r052_clyton-elite-solo.card-spec.ts) · **Spielbar** · PDF S. 7 · Zeile 1 · Spalte 4

**DE** A, wirf eine Karte ab: Wähle eine gerezzte oder exponierte Node oder ein gerezztes oder exponiertes Upgrade. Übersteigen die Spielkosten der abgeworfenen Karte die Trashkosten der gewählten Karte, trashe die gewählte Karte kostenlos.<br>
Die Korp darf eine Aktion ausgeben und [6] zahlen, um „Clyton, Elite-Solo“ auf die Hand des Runners zurückzugeben.

**EN** A, discard a card: Select a rezzed or exposed node or upgrade. If the cost to play the discarded card is greater than the trash cost of the selected card, trash the selected card at no cost.<br>
The Corp may take an action and pay [6] to return Clyton, Elite Solo to the Runner's hand.

#### RIP-R053 · Danshi-Lizenz / Danshi License

**Ressource – License** · Installation 3 · Uncommon · [ID 1282](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r053_danshi-license.card-spec.ts) · **Spielbar** · PDF S. 7 · Zeile 2 · Spalte 1

**DE** A: Entferne kostenlos einen Tag.<br>
A, [4]: Entferne kostenlos alle Tags.<br>
Trasht eine Korp die Danshi-Lizenz, ziehe 2 Karten.<br>
Es darf nur eine Lizenz gleichzeitig im Spiel sein. Du kannst keine Lizenz spielen, solange du eine im Spiel hast.

**EN** A: Remove a tag at no cost.<br>
A, [4]: Remove all tags at no cost.<br>
If a Corp trashes Danshi License, draw 2 cards.<br>
Only one license can be in play at a time. You cannot play a license while you have one in play.

#### RIP-R054 · Derek, Straßenronin / Derek, Street Ronin

**Ressource – Cyberpunk / Solo** · Installation 1 · Common · [ID 1258](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r054_derek-street-ronin.card-spec.ts) · **Spielbar** · PDF S. 7 · Zeile 2 · Spalte 2

**DE** Senke die Trashkosten von Nodes und Upgrades um [1] auf mindestens [0].<br>
Die Korp darf eine Aktion ausgeben und [1] zahlen, um „Derek, Straßenronin“ zu trashen.

**EN** Reduce the trash cost of nodes and upgrades by [1] to a minimum of [0].<br>
The Corp can trash Derek, Street Ronin by taking an action to spend [1].

#### RIP-R055 · EBM-Lizenz / EBM License

**Ressource – License** · Installation 4 · Common · [ID 1298](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r055_ebm-license.card-spec.ts) · **Spielbar** · PDF S. 7 · Zeile 2 · Spalte 3

**DE** Solange die EBM-Lizenz im Spiel ist, kehrt jede Hardware, die das Spiel verlässt, auf deine Hand zurück, anstatt in die Ablage zu gehen.<br>
Trasht eine Korp die EBM-Lizenz, darfst du sofort eine Hardwarekarte kostenlos installieren.<br>
Es darf nur eine Lizenz gleichzeitig im Spiel sein. Du kannst keine Lizenz spielen, solange du eine im Spiel hast.

**EN** While EBM License is in play, any hardware removed from play is returned to your hand instead of going to the trash.<br>
If a Corp trashes EBM License, you may immediately install a hardware card at no cost.<br>
Only one license can be in play at a time. You cannot play a license while you have one in play.

#### RIP-R056 · Gwen Pyro, Medienstar / Gwen Pyro, Media Personality

**Ressource – Cyberpunk / Media / Unique** · Installation 6 · Rare · [ID 1264](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r056_gwen-pyro-media-personality.card-spec.ts) · **Spielbar** · PDF S. 7 · Zeile 2 · Spalte 4

**DE** Solange Gwen Pyro im Spiel ist, muss die Korp zum Spielen einer Operation zusätzlich zu den normalen Kosten [2] zahlen.<br>
Die Korp darf eine Aktion ausgeben und [6] zahlen, um „Gwen Pyro, Medienstar“ auf die Hand des Runners zurückzugeben.

**EN** The Corp must pay [2], in addition to normal costs, to play an operation while Gwen Pyro, Media Personality is in play.<br>
The Corp may take an action and pay [6] to return Gwen Pyro, Media Personality to the Runner's hand.

#### RIP-R057 · Hardwired, Ripperdoc

**Ressource – Cyberpunk / Medtech / Unique** · Installation 4 · Uncommon · [ID 1268](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r057_hardwired-ripperdoc.card-spec.ts) · **Spielbar** · PDF S. 8 · Zeile 1 · Spalte 1

**DE** A, [6]: Entferne 1 Hirnschaden.<br>
Senke die Installationskosten kybernetischer Hardware um [2] auf mindestens [0].<br>
Die Korp darf eine Aktion ausgeben und [4] zahlen, um „Hardwired, Ripperdoc“ zu trashen.

**EN** A, [6]: Remove 1 brain damage.<br>
Reduce the installation cost of cybernetic hardware by [2], to a minimum of [0].<br>
The Corp can trash Hardwired, Ripperdoc by taking an action to spend [4].

#### RIP-R058 · Hohler Sieg / Hollow Victory

**Ressource – Hidden** · Installation 0 · Rare · [ID 1293](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r058_hollow-victory.card-spec.ts) · **Spielbar** · PDF S. 8 · Zeile 1 · Spalte 2

**DE** [6], T: Behandle den Bonus der Korp für die gerade gewertete Agenda so, als gäbe es ihn nicht. Nutze diese Fähigkeit nur, wenn eine Agenda gewertet wird.<br>
Verborgene Ressourcen werden verdeckt installiert, aber offen in die Ablage gelegt.

**EN** [6], T: Treat the Corporate bonus for the agenda just scored as if it didn't exist. You may only use this ability when an agenda is scored.<br>
Hidden Resources are installed face down, but are put into the trash face up.

#### RIP-R059 · Infocomp-Lizenz / Infocomp License

**Ressource – License** · Installation 5 · Uncommon · [ID 1283](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r059_infocomp-license.card-spec.ts) · **Spielbar** · PDF S. 8 · Zeile 1 · Spalte 3

**DE** A, A, [5]: Wähle einen Agendatyp aus Schwarze Operation, Graue Operation und Forschung.<br>
Wenn du eine Agenda des gewählten Typs stiehlst, erhältst du einen zusätzlichen Agendapunkt. Wähle beim Installieren der Infocomp-Lizenz einen Agendatyp aus Schwarze Operation, Graue Operation und Forschung.<br>
Es darf nur eine Lizenz gleichzeitig im Spiel sein. Du kannst keine Lizenz spielen, solange du eine im Spiel hast.

**EN** A, A, [5]: Select an agenda type: Black Ops, Gray Ops, or Research.<br>
When you score an agenda, gain an additional agenda point if it is the type selected. When you install Infocomp License, select an agenda type: Black Ops, Gray Ops, or Research.<br>
Only one license can be in play at a time. You cannot play a license while you have one in play.

#### RIP-R060 · Interna / Inside Information

**Ressource – Hidden** · Installation 0 · Common · [ID 1314](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r060_inside-information.card-spec.ts) · **Spielbar** · PDF S. 8 · Zeile 1 · Spalte 4

**DE** [2], T: Verhindere, dass eine ICE-Subroutine wirksam wird.<br>
Verborgene Ressourcen werden verdeckt installiert, aber offen in die Ablage gelegt.

**EN** [2], T: Prevent an ice subroutine from taking effect.<br>
Hidden Resources are installed face down, but are put into the trash face up.

#### RIP-R061 · Das Leben ist schön / Life is Good

**Ressource – BBS** · Installation 0 · Rare · [ID 1280](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r061_life-is-good.card-spec.ts) · **Spielbar** · PDF S. 8 · Zeile 2 · Spalte 1

**DE** A: Mische deinen Stack. Sieh dir die oberste Karte deines Stacks an.<br>
A: Mische deine Ablage.

**EN** A: Shuffle your stack. Look at the top card of your stack.<br>
A: Shuffle your trash.

#### RIP-R062 · Linc, Sanitäter / Linc, Patchman

**Ressource – Cyberpunk / Medtech** · Installation 2 · Common · [ID 1299](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r062_linc-patchman.card-spec.ts) · **Spielbar** · PDF S. 8 · Zeile 2 · Spalte 2

**DE** Verhindere in jedem Zug die nächsten 3 Punkte Fleischschaden nach dem ersten Punkt.<br>
Die Korp darf eine Aktion ausgeben und [2] zahlen, um „Linc, Sanitäter“ zu trashen.

**EN** Prevent 3 meat damage after the first each turn.<br>
The Corp may trash Linc, Patchman by taking an action to spend [2].

#### RIP-R063 · Lylewood, freier Techniker / Lylewood, Private Operator

**Ressource – Cyberpunk / Tech** · Installation 2 · Common · [ID 1296](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r063_lylewood-private-operator.card-spec.ts) · **Spielbar** · PDF S. 8 · Zeile 2 · Spalte 3

**DE** Solange mindestens eine Kopie von „Lylewood, freier Techniker“ im Spiel ist, kann die Korp keine deiner Hardwarekarten trashen.<br>
Die Korp darf eine Aktion ausgeben und [2] zahlen, um „Lylewood, freier Techniker“ zu trashen.

**EN** While there is a Lylewood, Private Operator in play, the Corp cannot trash any of your hardware.<br>
The Corp may trash a Lylewood, Private Operator by taking an action to spend [2].

#### RIP-R064 · Microtech-Lizenz / Microtech License

**Ressource – License** · Installation 4 · Rare · [ID 1284](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r064_microtech-license.card-spec.ts) · **Spielbar** · PDF S. 8 · Zeile 2 · Spalte 4

**DE** A: Die Korp muss die oberste Karte von F&E verdeckt trashen. Nutze diese Fähigkeit nur, wenn du in diesem Zug einen erfolgreichen Run auf F&E durchgeführt hast.<br>
Trasht eine Korp die Microtech-Lizenz, darf sie alle im Archiv gespeicherten Karten in F&E mischen.<br>
Es darf nur eine Lizenz gleichzeitig im Spiel sein. Du kannst keine Lizenz spielen, solange du eine im Spiel hast.

**EN** A: The Corp must trash, face down, the top card of R&D. You may only use this ability if you made a successful run on R&D this turn.<br>
If a Corp trashes Microtech License, that Corp may shuffle all of the cards stored in the Archives into R&D.<br>
Only one license can be in play at a time. You cannot play a license while you have one in play.

#### RIP-R065 · Nash, Nomadenspäher / Nash, Nomad Scout

**Ressource – Cyberpunk / Nomad** · Installation 2 · Uncommon · [ID 1297](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r065_nash-nomad-scout.card-spec.ts) · **Spielbar** · PDF S. 9 · Zeile 1 · Spalte 1

**DE** Solange mindestens eine Kopie von „Nash, Nomadenspäher“ im Spiel ist, kann die Korp von deinen Ressourcen nur Kopien von „Nash, Nomadenspäher“ trashen.<br>
Die Korp darf eine Aktion ausgeben und [2] zahlen, um „Nash, Nomadenspäher“ zu trashen.

**EN** While there is a Nash, Nomad Scout in play, the Corp cannot trash any of your resources except a Nash, Nomad Scout.<br>
The Corp may trash Nash, Nomad Scout by taking an action to spend [2].

#### RIP-R066 · Poppy, Konzertrockerin / Poppy, Concert Rocker

**Ressource – Cyberpunk / Rockerboy** · Installation 1 · Common · [ID 1269](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r066_poppy-concert-rocker.card-spec.ts) · **Spielbar** · PDF S. 9 · Zeile 1 · Spalte 2

**DE** Erhalte [2], wenn du eine Node oder ein Upgrade trashst.<br>
Die Korp darf eine Aktion ausgeben und [1] zahlen, um „Poppy, Konzertrockerin“ zu trashen.

**EN** Whenever you trash a node or upgrade, gain [2].<br>
The Corp can trash Poppy, Concert Rocker by taking an action to spend [1].

#### RIP-R067 · Roberto, unübersehbarer Hacker / Roberto, Obvious Hacker

**Ressource – Cyberpunk / Netrunner** · Installation 2 · Common · [ID 1315](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r067_roberto-obvious-hacker.card-spec.ts) · **Spielbar** · PDF S. 9 · Zeile 1 · Spalte 3

**DE** Erhalte zu Beginn jedes deiner Züge [1]. Senke deinen Basis-Link um 2. Du darfst keine Trace-Subroutine brechen.<br>
Die Korp darf eine Aktion ausgeben und [2] zahlen, um „Roberto, unübersehbarer Hacker“ zu trashen.

**EN** Gain [1] at the start of each of your turns. Reduce your base link by 2. You may not break a trace subroutine.<br>
The Corp may trash Roberto, Obvious Hacker by taking an action to spend [2].

#### RIP-R068 · Sev Lotrim, Gangsterboss / Sev Lotrim, Crime Boss

**Ressource – Cyberpunk / Fixer / Unique** · Installation 6 · Rare · [ID 1300](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r068_sev-lotrim-crime-boss.card-spec.ts) · **Spielbar** · PDF S. 9 · Zeile 1 · Spalte 4

**DE** Du darfst die oberste Karte deiner Ablage spielen, als wäre sie auf deiner Hand. Spielst du auf diese Weise eine Prep, entferne sie aus dem Spiel.<br>
Die Korp darf eine Aktion ausgeben und [6] zahlen, um Sev Lotrim auf die Hand des Runners zurückzugeben.

**EN** You may play the top card of your trash as if it was in your hand. If you play a prep this way, remove it from the game.<br>
The Corp may take an action and pay [6] to return Sev Lotrim to the Runner's hand.

#### RIP-R069 · Thane Kent, leitender Ingenieur / Thane Kent, Senior Engineer

**Ressource – Cyberpunk / Tech / Unique** · Installation 5 · Rare · [ID 1270](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r069_thane-kent-senior-engineer.card-spec.ts) · **Spielbar** · PDF S. 9 · Zeile 2 · Spalte 1

**DE** A, wirf eine Karte ab: Ist die abgeworfene Karte eine Hardwarekarte, erhalte die Hälfte ihrer Spielkosten in Credits, aufgerundet.<br>
Die Korp darf eine Aktion ausgeben und [5] zahlen, um „Thane Kent, leitender Ingenieur“ auf die Hand des Runners zurückzugeben.

**EN** A, discard a card: If the discarded card is a hardware card, gain bits equal to half its cost to play, rounded up.<br>
The Corp may take an action and pay [5] to return Thane Kent, Senior Engineer to the Runner's hand.

#### RIP-R070 · Der europäische Schauplatz / The EuroTheater

**Ressource – Territory** · Installation 3 · Uncommon · [ID 1271](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r070_the-eurotheater.card-spec.ts) · **Spielbar** · PDF S. 9 · Zeile 2 · Spalte 2

**DE** A: Durchsuche deinen Stack nach einer Ressource. Zeige sie deinem Gegner und nimm sie dann auf die Hand. Mische danach deinen Stack. Nutze diese Fähigkeit nur einmal pro Zug.<br>
Zahle zu Beginn deines Zuges [1] oder trashe dieses Territorium.<br>
Es darf nur ein Territorium gleichzeitig im Spiel sein. Bringst du ein weiteres ins Spiel, trashe alle älteren Territorien. Eine Korp kann kein Territorium trashen.

**EN** A: Search your stack for a resource card. Show it to your opponent, then place it in your hand. Shuffle your stack when you are done. You may only use this ability once a turn.<br>
Pay [1] at the start of your turn, or trash The EuroTheater.<br>
Only one Territory can be in play at a time. If you bring another into play, trash any old Territory. A Corporation cannot trash a Territory.

#### RIP-R071 · Der Rostgürtel / The Rustbelt

**Ressource – Territory** · Installation 1 · Common · [ID 1272](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r071_the-rustbelt.card-spec.ts) · **Spielbar** · PDF S. 9 · Zeile 2 · Spalte 3

**DE** A: Durchsuche deinen Stack nach einer Hardwarekarte. Zeige sie deinem Gegner und nimm sie dann auf die Hand. Mische danach deinen Stack. Nutze diese Fähigkeit nur einmal pro Zug.<br>
Zahle zu Beginn deines Zuges [1] oder trashe dieses Territorium.<br>
Es darf nur ein Territorium gleichzeitig im Spiel sein. Bringst du ein weiteres ins Spiel, trashe alle älteren Territorien. Eine Korp kann kein Territorium trashen.

**EN** A: Search your stack for a hardware card. Show it to your opponent, then place it in your hand. Shuffle your stack when you are done. You may only use this ability once a turn.<br>
Pay [1] at the start of your turn, or trash The Rustbelt.<br>
Only one Territory can be in play at a time. If you bring another into play, trash any old Territory. A Corporation cannot trash a Territory.

#### RIP-R072 · Das Ödland / The Wasteland

**Ressource – Territory** · Installation 0 · Common · [ID 1273](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r072_the-wasteland.card-spec.ts) · **Spielbar** · PDF S. 9 · Zeile 2 · Spalte 4

**DE** Dein Handkartenlimit sinkt um eins. Die ersten 2 Punkte Fleischschaden, die du in jedem Zug erleidest, haben keine Wirkung.<br>
Es darf nur ein Territorium gleichzeitig im Spiel sein. Bringst du ein weiteres ins Spiel, trashe alle älteren Territorien. Eine Korp kann kein Territorium trashen.

**EN** Hand size is one less. The first 2 meat damage done to you each turn has no effect.<br>
Only one Territory can be in play at a time. If you bring another into play, trash any old Territory. A Corporation cannot trash a Territory.

#### RIP-R073 · Tokio-Chiba / Tokyo-Chiba

**Ressource – Territory** · Installation 4 · Uncommon · [ID 1274](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r073_tokyo-chiba.card-spec.ts) · **Spielbar** · PDF S. 10 · Zeile 1 · Spalte 1

**DE** A: Ziehe drei Karten. Nutze diese Fähigkeit nur einmal pro Zug.<br>
Es darf nur ein Territorium gleichzeitig im Spiel sein. Bringst du ein weiteres ins Spiel, trashe alle älteren Territorien. Eine Korp kann kein Territorium trashen.

**EN** A: Draw three cards. You may only use this ability once a turn.<br>
Only one Territory can be in play at a time. If you bring another into play, trash any old Territory. A Corporation cannot trash a Territory.

#### RIP-R074 · Weasel, Straßenpunk / Weasel, Street Punk

**Ressource – Cyberpunk / Fixer** · Installation 1 · Common · [ID 1265](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r074_weasel-street-punk.card-spec.ts) · **Spielbar** · PDF S. 10 · Zeile 1 · Spalte 2

**DE** Sieh dir zu Beginn deines Zuges für jede Kopie von „Weasel, Straßenpunk“ im Spiel eine Karte von oben aus deinem Stack an. Lege die Karten in derselben Reihenfolge zurück auf den Stack.<br>
Die Korp darf eine Aktion ausgeben und [1] zahlen, um „Weasel, Straßenpunk“ zu trashen.

**EN** At the start of your turn, look at one card from the top of your Stack for each Weasel, Street Punk in play. Return the cards to the Stack in the same order.<br>
The Corp may trash a Weasel, Street Punk by taking an action to spend [1].

#### RIP-R075 · WNS-Lizenz / WNS License

**Ressource – License / Bad Publicity** · Installation 5 · Rare · [ID 1292](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r075_wns-license.card-spec.ts) · **Spielbar** · PDF S. 10 · Zeile 1 · Spalte 3

**DE** Wenn du eine Agenda stiehlst, gib der Korp einen Punkt schlechte Publicity. Solange die WNS-Lizenz im Spiel ist, kannst du nicht durch Agendapunkte gewinnen.<br>
Trasht die Korp „Licensed by WNS“, entferne 3 Punkte schlechte Publicity von der Korp.<br>
Es darf nur eine Lizenz gleichzeitig im Spiel sein. Du kannst keine Lizenz spielen, solange du eine im Spiel hast.

**EN** When you score an agenda, give the Corp a Bad Publicity point. You may not win by agenda while WNS License is in play.<br>
If the Corp trashes Licensed by WNS, remove 3 Bad Publicity points from the Corp.<br>
Only one license can be in play at a time. You cannot play a license while you have one in play.

_Quellenhinweis_ Der Regeltext nennt diese Karte „Licensed by WNS“.

#### RIP-R076 · WorldSat-Lizenz / WorldSat License

**Ressource – License** · Installation 3 · Uncommon · [ID 1285](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r076_worldsat-license.card-spec.ts) · **Spielbar** · PDF S. 10 · Zeile 1 · Spalte 4

**DE** Verzichte auf deine nächste Aktion: Brich alle Subroutinen des ICE, dem du gerade begegnest. Nutze diese Fähigkeit nur einmal pro Zug.<br>
Trasht die Korp die WorldSat-Lizenz, musst du auf deine nächsten 2 Aktionen verzichten.<br>
Es darf nur eine Lizenz gleichzeitig im Spiel sein. Du kannst keine Lizenz spielen, solange du eine im Spiel hast.

**EN** Forgo your next action: Break all subroutines on the ice you are currently encountering. You may only use this ability once per turn.<br>
If the Corp trashes WorldSat License, you must forgo your next 2 actions.<br>
Only one license can be in play at a time. You cannot play a license while you have one in play.

#### RIP-R077 · Wu, Redaktionsreporter / Wu, Staff Reporter

**Ressource – Cyberpunk / Media** · Installation 1 · Common · [ID 1275](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r077_wu-staff-reporter.card-spec.ts) · **Spielbar** · PDF S. 10 · Zeile 2 · Spalte 1

**DE** Sieh dir zu Beginn deines Zuges für jede Kopie von „Wu, Redaktionsreporter“ im Spiel eine Karte von oben aus F&E an. Lege die Karten in der ursprünglichen Reihenfolge zurück. Unmittelbar danach darf die Korp [1] zahlen, um F&E zu mischen.<br>
Die Korp darf eine Aktion ausgeben und [1] zahlen, um „Wu, Redaktionsreporter“ zu trashen.

**EN** At the start of your turn, look at one card from the top of R&D for each Wu, Staff Reporter in play. Return the cards in the original order. Immediately after you return the cards, the Corp may shuffle R&D by spending [1].<br>
The Corp may trash Wu, Staff Reporter by taking an action to spend [1].

[Zur Setübersicht](README.md)
