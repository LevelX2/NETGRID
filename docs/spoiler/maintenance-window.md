# Wartungsfenster / Maintenance Window · Spoilerliste

[Alle Sets](README.md) · [Legende](README.md#legende) · 166 Karten

Die gemeinsamen Regeln erklären [Überlastung und Wartung](../architecture/card-rules/maintenance-state.md) sowie [Verschleiß und Reparatur](../architecture/card-rules/ice-strain.md).

**[Korp (83)](#korp)** · [Agenda (12)](#agenda) · [ICE (26)](#ice) · [Datenknoten (19)](#datenknoten) · [Upgrade (12)](#upgrade) · [Operation (14)](#operation)

**[Runner (83)](#runner)** · [Programm (25)](#programm) · [Hardware (18)](#hardware) · [Ressource (19)](#ressource) · [Vorbereitung (21)](#vorbereitung)

## Korp

### Agenda

#### MW-C01 · Auf Abruf / On Standby

**Agenda – Anlage** · Entwicklungsbedarf 4 · Agendapunkte 2 · Common · [ID 656](../../packages/cards/src/specs/maintenance-window/mw_c01_startup-reserve.card-spec.ts)

**DE** Wenn du diese Agenda wertest, lege 5 Credits aus der Bank darauf.<br><br>
Bezahle ICE-Rezkosten zuerst mit so vielen Credits dieser Agenda wie möglich. Verwende mehrere gewertete Exemplare in Wertungsreihenfolge, älteste zuerst.

**EN** When you score this agenda, put 5 credits from the bank on it.<br><br>
Pay the rez costs of your ice using as many credits from this agenda as possible before using other sources. Use multiple scored copies in scoring order, oldest first.

#### MW-C02 · Wir nennen das Effizienz / We Call It Efficiency

**Agenda – Graue Operation** · Entwicklungsbedarf 4 · Agendapunkte 2 · Common · [ID 638](../../packages/cards/src/specs/maintenance-window/mw_c02_liquidity-release.card-spec.ts)

**DE** Wenn du diese Agenda wertest, erhalte 3 Credits.<br><br>
Das erste Mal in jedem Zug, wenn du eine deiner Karten überlastest, erhalte 2 Credits.

**EN** When you score this agenda, gain 3 credits.<br><br>
The first time each turn you overload one of your cards, gain 2 credits.

#### MW-C03 · An allen Fronten / On All Fronts

**Agenda – Graue Operation** · Entwicklungsbedarf 4 · Agendapunkte 2 · Uncommon · [ID 667](../../packages/cards/src/specs/maintenance-window/mw_c03_network-expansion.card-spec.ts)

**DE** Wenn du diese Agenda wertest, darfst du bis zu 2 ICE aus HQ installieren, höchstens eines auf jedem Datenfort. Bezahle die normalen Installationskosten.

**EN** When you score On All Fronts, you may install up to 2 pieces of ice from HQ, no more than one on each data fort. Pay the normal installation costs.

#### MW-C04 · Aus den Resten / From the Wreckage

**Agenda – Anlage** · Entwicklungsbedarf 5 · Agendapunkte 2 · Rare · [ID 646](../../packages/cards/src/specs/maintenance-window/mw_c04_restoration-blueprint.card-spec.ts)

**DE** Wenn du diese Agenda wertest, lege 3 Wiederaufbaumarker darauf.<br><br>
Eine Aktion, entferne 1 Wiederaufbaumarker: Installiere einen offenen Datenknoten oder ein offenes Upgrade aus deinem Archiv.

**EN** When you score this agenda, put 3 rebuild counters on it.<br><br>
Action, remove 1 rebuild counter: Install a face-up node or upgrade from your Archives.

#### MW-C05 · Für eine bessere Zukunft / For a Brighter Future

**Agenda – Graue Operation** · Entwicklungsbedarf 6 · Agendapunkte 4 · Rare · [ID 648](../../packages/cards/src/specs/maintenance-window/mw_c05_generational-project.card-spec.ts)

**DE** Wenn du diese Agenda wertest, darfst du bis zu 3 Karten ziehen.

**EN** When you score this agenda, you may draw up to 3 cards.

#### MW-C33 · Der nächste Großauftrag / The Next Big Contract

**Agenda** · Entwicklungsbedarf 3 · Agendapunkte 1 · Common · [ID 688](../../packages/cards/src/specs/maintenance-window/mw_c33_the-next-big-contract.card-spec.ts)

**DE** Wenn du diese Agenda wertest, erhalte 2 Credits für jeden Agendapunkt in deinem Punktebereich nach dieser Wertung, einschließlich des Punkts dieser Agenda.

**EN** When you score this agenda, gain 2 credits for each agenda point in your score area after scoring it, including this agenda’s point.

#### MW-C38 · Bauplan nach Maß / Made-to-Measure Blueprint

**Agenda – Forschung** · Entwicklungsbedarf 4 · Agendapunkte 2 · Uncommon · [ID 697](../../packages/cards/src/specs/maintenance-window/mw_c38_made-to-measure-blueprint.card-spec.ts)

**DE** Wenn du diese Agenda wertest, wähle: Ziehe 2 Karten oder installiere 1 Nicht-Agenda aus HQ. Bezahle die normalen Installationskosten; die Installation kostet keine zusätzliche Aktion.

**EN** When you score this agenda, choose: Draw 2 cards or install 1 non-agenda card from HQ. Pay the normal installation costs; the installation costs no additional action.

#### MW-C41 · Betrieb auf Verschleiß / Running on Borrowed Time

**Agenda – Forschung** · Entwicklungsbedarf 5 · Agendapunkte 3 · Rare · [ID 702](../../packages/cards/src/specs/maintenance-window/mw_c41_running-on-borrowed-time.card-spec.ts)

**DE** Pro Kopie im Punktebereich der Korp erhält jedes eigene aktive, gerezzte ICE mit Verschleiß eine zusätzliche letzte Subroutine:<br>
→ Beende den Run.<br>
Reparatur: 1 Aktion + 1 Credit: Wähle 1 verschlissenes ICE und entferne alle seine Verschleißmarker.

**EN** For each copy in the Corp’s score area, each active rezzed ice you control with at least 1 wear counter gains a final subroutine:<br>
→ End the run.<br>
Repair: 1 action + 1 credit: Choose 1 worn piece of ice and remove all its wear counters.

#### MW-C53 · Notfallvollmacht / Emergency Mandate

**Agenda – Schwarze Operation** · Entwicklungsbedarf 5 · Agendapunkte 3 · Rare · [ID 724](../../packages/cards/src/specs/maintenance-window/mw_c53_emergency-mandate.card-spec.ts)

**DE** Solange diese Agenda im Punktebereich der Korp liegt, verursache 2 Netzwerkschaden am Runner, nachdem er in einem Zug erstmals mindestens 1 Tag erhalten hat.

**EN** While this agenda is in the Corporation's score area, do 2 net damage to the Runner after the first time they receive at least 1 tag each turn.

#### MW-C68 · Konzession für den Nachtbetrieb / Night Operations Concession

**Agenda – Graue Operation** · Entwicklungsbedarf 3 · Agendapunkte 1 · Common · [ID 1241](../../packages/cards/src/specs/maintenance-window/mw_c68_night-operations-concession.card-spec.ts)

**DE** Solange diese Agenda im Punktebereich der Korp liegt, hat die Korp folgende Fähigkeit:<br>
1 Aktion: Erhalte 2 Credits.

**EN** While this agenda is in the Corp's score area, the Corp has the following ability:<br>
1 action: Gain 2 credits.

#### MW-C69 · Reservehalle Delta / Delta Reserve Hall

**Agenda – Anlage** · Entwicklungsbedarf 4 · Agendapunkte 2 · Rare · [ID 1243](../../packages/cards/src/specs/maintenance-window/mw_c69_delta-reserve-hall.card-spec.ts)

**DE** Wenn du diese Agenda wertest, darfst du bis zu 2 ICE aus dem Archiv offen als Ersatzteile auf sie legen.<br>
Diese Ersatzteile sind nicht installiert; ihre Fähigkeiten sind inaktiv.<br>
Solange diese Agenda in deinem Punktebereich liegt, darfst du zu Beginn deines Zuges 1 ihrer Ersatzteile ohne zusätzliche Aktion installieren. Senke dabei seine Installationskosten um 2 Credits, mindestens auf 0.<br>
Wenn diese Agenda deinen Punktebereich verlässt, lege ihre verbleibenden Ersatzteile offen ins Archiv.

**EN** When you score this agenda, you may place up to 2 ice from Archives face up on it as spare parts.<br>
These spare parts are not installed; their abilities are inactive.<br>
While this agenda is in your score area, at the start of your turn you may install 1 of its spare parts at no additional action cost. Reduce its installation cost by 2 credits, to a minimum of 0.<br>
When this agenda leaves your score area, put its remaining spare parts face up in Archives.

#### MW-C71 · Vom Versuch in die Serie / From Prototype to Production

**Agenda – Forschung** · Entwicklungsbedarf 3 · Agendapunkte 2 · Uncommon · [ID 1246](../../packages/cards/src/specs/maintenance-window/mw_c71_from-prototype-to-production.card-spec.ts)

**DE** Wenn du diese Agenda wertest, darfst du 1 ICE aus HQ ohne zusätzliche Aktion zu normalen Installationskosten installieren.<br>
Falls unmittelbar vor dieser Wertung bereits eine Forschungsagenda in deinem Punktebereich lag, darfst du für diese Installation jede Position am gewählten Datenfort wählen.

**EN** When you score this agenda, you may install 1 piece of ice from HQ at normal installation costs without spending an additional action.<br>
If you already had a research agenda in your score area immediately before scoring this agenda, you may choose any position at the chosen data fort for this installation.

### ICE

#### MW-C06 · Boreas

**ICE – Mauer** · Rez 5 · Stärke 1 · Common · [ID 622](../../packages/cards/src/specs/maintenance-window/mw_c06_boreas.card-spec.ts)

**DE** Solange Boreas das äußerste ICE seines Datenforts ist, hat es +3 Stärke.<br><br>
→ Der Runner verliert bis zu 2 Credits.<br>
→ Beende den Run.<br>
→ Beende den Run.

**EN** While Boreas is the outermost piece of ice on its data fort, it has +3 strength.<br><br>
→ The Runner loses up to 2 credits.<br>
→ End the run.<br>
→ End the run.

#### MW-C07 · Sibyl

**ICE – Code-Tor** · Rez 1 · Stärke 3 · Common · [ID 642](../../packages/cards/src/specs/maintenance-window/mw_c07_sibyl.card-spec.ts)

**DE** → Beende den Run, es sei denn, der Runner zahlt 2 Credits.

**EN** → End the run unless the Runner pays 2 credits.

#### MW-C08 · Mungo / Mongoose

**ICE – Wächter / Killer** · Rez 2 · Stärke 2 · Common · [ID 645](../../packages/cards/src/specs/maintenance-window/mw_c08_mongoose.card-spec.ts)

**DE** → Trashe ein installiertes Programm des Runners, es sei denn, der Runner zahlt 2 Credits.

**EN** → Trash an installed program controlled by the Runner unless the Runner pays 2 credits.

#### MW-C09 · Bastion

**ICE – Mauer** · Rez 5 · Stärke 3 · Common · [ID 635](../../packages/cards/src/specs/maintenance-window/mw_c09_composite-wall.card-spec.ts)

**DE** → Beende den Run.<br><br>
→ Beende den Run.

**EN** → End the run.<br><br>
→ End the run.

#### MW-C10 · Charon

**ICE – Code-Tor** · Rez 1 · Stärke 2 · Common · [ID 636](../../packages/cards/src/specs/maintenance-window/mw_c10_turnstile.card-spec.ts)

**DE** → Der Runner verliert 1 Credit, soweit vorhanden.<br><br>
→ Der Runner verliert 1 Credit, soweit vorhanden.

**EN** → The Runner loses 1 credit, if they have any.<br><br>
→ The Runner loses 1 credit, if they have any.

#### MW-C11 · Argus

**ICE – Wächter / Bloodhound** · Rez 1 · Stärke 3 · Uncommon · [ID 658](../../packages/cards/src/specs/maintenance-window/mw_c11_argus.card-spec.ts)

**DE** → Korp wählt eins:<br>
• Der Runner verliert 1 Credit.<br>
• Überlastung: Aufspüren 4. Bei Erfolg erhält der Runner 1 Tag und verliert 2 Credits.<br><br>
Wartung: 1 Aktion + 2 Credits: Entferne den Überlastungsmarker.<br><br>
(Überlastung: 1 Überlastungsmarker auf Argus; keine aktiven Subroutinen.)

**EN** → The Corp chooses one:<br>
• The Runner loses 1 credit.<br>
• Overload: Trace 4. If successful, the Runner takes 1 tag and loses 2 credits.<br><br>
Maintenance: 1 action + 2 credits: Remove the overload counter.<br><br>
(Overload: Put 1 overload counter on Argus; no active subroutines.)

**FR** → La Corpo choisit une option :<br>
• Le Runner perd 1 crédit.<br>
• Surcharge : Trace 4. En cas de réussite, le Runner reçoit 1 tag et perd 2 crédits.<br><br>
Maintenance : 1 action + 2 crédits : Retirez le pion Surcharge.<br><br>
(Surcharge : 1 pion Surcharge sur Argus ; aucune routine active.)

#### MW-C12 · Iris

**ICE – Code-Tor** · Rez 2 · Stärke 4 · Uncommon · [ID 659](../../packages/cards/src/specs/maintenance-window/mw_c12_iris.card-spec.ts)

**DE** → Korp wählt eins:<br>
• Beende den Run, es sei denn, der Runner zahlt 1 Credit.<br>
• Überlastung: Beende den Run, es sei denn, der Runner zahlt 4 Credits.<br><br>
Wartung: 1 Aktion + 2 Credits: Entferne den Überlastungsmarker.<br><br>
(Überlastung: 1 Überlastungsmarker auf Iris; keine aktiven Subroutinen.)

**EN** → The Corp chooses one:<br>
• End the run unless the Runner pays 1 credit.<br>
• Overload: End the run unless the Runner pays 4 credits.<br><br>
Maintenance: 1 action + 2 credits: Remove the overload counter.<br><br>
(Overload: Put 1 overload counter on Iris; no active subroutines.)

#### MW-C13 · Waran / Monitor Lizard

**ICE – Wächter** · Rez 3 · Stärke 1 · Uncommon · [ID 654](../../packages/cards/src/specs/maintenance-window/mw_c13_monitor-lizard.card-spec.ts)

**DE** Solange Waran das einzige ICE seines Datenforts ist, hat es +3 Stärke.<br><br>
→ Der Runner verliert 2 Credits, soweit vorhanden.<br><br>
→ Beende den Run.

**EN** While Monitor Lizard is the only piece of ice on its data fort, it has +3 strength.<br><br>
→ The Runner loses 2 credits, or all remaining credits if fewer.<br><br>
→ End the run.

#### MW-C14 · Schichtwall / Layered Wall

**ICE – Mauer** · Rez 6 · Stärke 2 · Rare · [ID 655](../../packages/cards/src/specs/maintenance-window/mw_c14_layered-wall.card-spec.ts)

**DE** Schichtwall hat +1 Stärke für jedes andere ICE, das auf demselben Datenfort außerhalb von Schichtwall installiert ist.<br><br>
→ Beende den Run.<br><br>
→ Beende den Run.

**EN** Layered Wall has +1 strength for each other piece of ice installed outside it on the same data fort.<br><br>
→ End the run.<br><br>
→ End the run.

#### MW-C15 · Tausendfüßler / Millipede

**ICE – Wächter / Killer** · Rez 6 · Stärke 1 · Rare · [ID 670](../../packages/cards/src/specs/maintenance-window/mw_c15_millipede.card-spec.ts)

**DE** Tausendfüßler hat +1 Stärke für jedes offen installierte Programm des Runners über das dritte hinaus.<br><br>
→ Trashe ein offen installiertes Programm des Runners deiner Wahl.<br>
→ Beende den Run.

**EN** Millipede has +1 strength for each face-up installed program controlled by the Runner beyond their third.<br><br>
→ Trash a face-up installed program controlled by the Runner of your choice.<br>
→ End the run.

#### MW-C35 · Maultier / Mule

**ICE – Wächter / Killer** · Rez 4 · Stärke 4 · Uncommon · [ID 691](../../packages/cards/src/specs/maintenance-window/mw_c35_mule.card-spec.ts)

**DE** Bei Begegnungsbeginn darfst du 1 Verschleißmarker auf Maultier legen. Wenn du das tust, füge für diese Begegnung vor seinen übrigen Subroutinen hinzu: „→ Trashe 1 offen installiertes Runnerprogramm deiner Wahl.“<br>
→ Der Runner verliert 2 Credits, soweit vorhanden.<br>
→ Beende den Run.

**EN** When this encounter begins, you may put 1 wear counter on Mule. If you do, add the following subroutine before its other subroutines for this encounter: “→ Trash 1 face-up installed Runner program of your choice.”<br>
→ The Runner loses 2 credits, or all remaining credits if fewer.<br>
→ End the run.

#### MW-C39 · Atlas

**ICE – Mauer** · Rez 5 · Stärke 3 · Rare · [ID 699](../../packages/cards/src/specs/maintenance-window/mw_c39_atlas.card-spec.ts)

**DE** Überlastung: Bei Runbeginn auf diesem Fort: Jedes andere ICE an diesem Fort hat für diesen Run +3 Stärke.<br>
→ Beende den Run.<br>
Wartung: 1 Aktion + 3 Credits: Entferne den Überlastungsmarker.<br><br>
(Überlastung: 1 Überlastungsmarker auf diese Karte; keine aktiven Subroutinen.)

**EN** Overload: At the start of a run on this fort: All other ice protecting this fort has +3 strength for this run.<br>
→ End the run.<br>
Maintenance: 1 action + 3 credits: Remove the overload counter.<br><br>
(Overload: 1 overload counter on this card; no active subroutines.)

#### MW-C42 · Spundwand / Sheet Pile

**ICE – Mauer** · Rez 4 · Stärke 2 · Common · [ID 703](../../packages/cards/src/specs/maintenance-window/mw_c42_sheet-pile.card-spec.ts)

**DE** Zu Beginn jeder Begegnung mit Spundwand darfst du ihr für diese Begegnung +4 Stärke geben. Wenn du das tust, lege am Ende dieser Begegnung 1 Verschleißmarker auf sie.<br><br>
→ Beende den Run.

**EN** At the beginning of each encounter with Sheet Pile, you may give it +4 strength for this encounter. If you do, place 1 wear counter on it at the end of this encounter.<br><br>
→ End the run.

#### MW-C43 · Der Zöllner / The Tollkeeper

**ICE – Code-Tor** · Rez 2 · Stärke 1 · Common · [ID 704](../../packages/cards/src/specs/maintenance-window/mw_c43_the-tollkeeper.card-spec.ts)

**DE** → Der Runner verliert 1 Credit, falls möglich.<br>
→ Beende den Run.

**EN** → The Runner loses 1 credit, if able.<br>
→ End the run.

#### MW-C44 · Sanduhr / Hourglass

**ICE – Code-Tor** · Rez 5 · Stärke 4 · Uncommon · [ID 705](../../packages/cards/src/specs/maintenance-window/mw_c44_hourglass.card-spec.ts)

**DE** → Der Runner verliert 1 verbleibende Aktion, falls möglich.<br>
→ Die Korp wählt eines:<br>
• Der Runner verliert bis zu 2 Credits.<br>
• Überlastung: Beende den Run.<br><br>
Wartung: 1 Aktion + 2 Credits: Entferne den Überlastungsmarker.<br><br>
(Überlastung: 1 Überlastungsmarker auf diese Karte; keine aktiven Subroutinen.)

**EN** → The Runner loses 1 remaining action, if able.<br>
→ The Corp chooses one:<br>
• The Runner loses up to 2 credits.<br>
• Overload: End the run.<br><br>
Maintenance: 1 action + 2 credits: Remove the overload counter.<br><br>
(Overload: Put 1 overload counter on this card; no active subroutines.)

#### MW-C58 · Schleiereule / Barn Owl

**ICE – Wächter / Bloodhound** · Rez 4 · Stärke 3 · Common · [ID 729](../../packages/cards/src/specs/maintenance-window/mw_c58_barn_owl.card-spec.ts)

**DE** → Aufspüren 4: Bei Erfolg erhält der Runner 1 Tag.<br>
→ Beende den Run.

**EN** → Trace 4: If successful, the Runner takes 1 tag.<br>
→ End the run.

#### MW-C59 · Glühdraht / Hot Wire

**ICE – Mauer / AP** · Rez 5 · Stärke 3 · Common · [ID 1218](../../packages/cards/src/specs/maintenance-window/mw_c59_hot-wire.card-spec.ts)

**DE** Zu Beginn jeder Begegnung mit diesem ICE darfst du ihm für diese Begegnung +3 Stärke geben. Wenn du das tust, lege am Ende dieser Begegnung 1 Verschleißmarker auf dieses ICE.<br><br>
→ Verursache 2 Netzwerkschaden.<br>
→ Beende den Run.

**EN** At the beginning of each encounter with this ice, you may give it +3 strength for this encounter. If you do, place 1 wear counter on this ice at the end of this encounter.<br><br>
→ Do 2 net damage.<br>
→ End the run.

#### MW-C60 · Stichprobe / Spot Check

**ICE – Mauer / Zufall** · Rez 3 · Stärke 3 · Common · [ID 1223](../../packages/cards/src/specs/maintenance-window/mw_c60_spot-check.card-spec.ts)

**DE** Wenn du dieses ICE mit einer normalen Installationsaktion aus HQ installierst, darfst du seine Position am gewählten Fort frei wählen.<br>
→ Wirf einen W6: Bei 1–3 erhältst du 2 Credits; bei 4–6 verursache 2 Netzwerkschaden.<br>
→ Beende den Run.

**EN** When you install this ice from HQ using a normal install action, you may choose any position for it protecting the chosen fort.<br>
→ Roll a six-sided die: On 1–3, gain 2 credits; on 4–6, do 2 Net damage.<br>
→ End the run.

#### MW-C72 · Vorschaltrelais / Prestage Relay

**ICE – Code-Tor** · Rez 4 · Stärke 3 · Uncommon · [ID 1249](../../packages/cards/src/specs/maintenance-window/mw_c72_prestage-relay.card-spec.ts)

**DE** Wenn du dieses ICE mit einer normalen Installationsaktion aus HQ installierst, darfst du seine Position am gewählten Fort frei wählen.<br>
→ Falls unmittelbar weiter innen ein ICE liegt, kostet dein nächster Rez dieses bestimmten ICE bei seiner nächsten Annäherung in diesem Run 2 Credits weniger, mindestens 0 Credits, sofern es dann ungerezzt ist und noch dieses Fort schützt. Der Rabatt verfällt nach dieser Annäherung oder am Runende.<br>
→ Beende den Run.

**EN** When you install this ice from HQ using a normal install action, you may choose any position for it on the chosen fort.<br>
→ If there is ice immediately inward, your next rez of that specific ice during its next approach this run costs 2 credits less, to a minimum of 0 credits, provided it is then unrezzed and still protects this fort. This discount expires after that approach or when the run ends.<br>
→ End the run.

#### MW-C73 · Revisor / Auditor

**ICE – Wächter / AP** · Rez 3 · Stärke 4 · Uncommon · [ID 1250](../../packages/cards/src/specs/maintenance-window/mw_c73_auditor.card-spec.ts)

**DE** Wenn du dieses ICE mit einer normalen Installationsaktion aus HQ installierst, darfst du seine Position am gewählten Fort frei wählen.<br>
→ Verursache 1 Netzwerkschaden.<br>
→ Beende den Run, falls bei der letzten ICE-Passage dieses Runs vor Beginn dieser Begegnung mindestens 1 Subroutine während der zugehörigen Begegnung ausgeführt wurde.<br>
Ungerezztes oder umgangenes ICE zählt als Passage ohne ausgeführte Subroutine.

**EN** When you install this ice from HQ with a normal install action, you may choose any position for it on the chosen fort.<br>
→ Do 1 Net damage.<br>
→ End the run if at least 1 subroutine resolved during the encounter associated with the last ice passage completed in this run before this encounter began.<br>
Passing unrezzed ice or bypassing ice counts as a passage with no resolved subroutines.

#### MW-C74 · Notsteg / Emergency Footbridge

**ICE – Code-Tor** · Rez 1 · Stärke 4 · Rare · [ID 1251](../../packages/cards/src/specs/maintenance-window/mw_c74_emergency-footbridge.card-spec.ts)

**DE** Wenn du dieses ICE mit einer normalen Installationsaktion aus HQ installierst, darfst du seine Position am gewählten Fort frei wählen.<br>
→ Falls unmittelbar weiter innen ein ICE liegt, erhalte 3 Credits. Der Runner umgeht das so bestimmte ICE bei der nächsten Annäherung an dieses ICE in diesem Run, sofern es dann noch dieses Fort schützt.

**EN** When you install this ICE from HQ using a normal install action, you may choose any position for it at the chosen data fort.<br>
→ If there is a piece of ICE immediately inward, gain 3 credits. The Runner bypasses that piece of ICE the next time they approach it during this run, provided it still protects this data fort at that time.

#### MW-C77 · Notbetrieb / Emergency Mode

**ICE – Code-Tor** · Rez 9 · Stärke 6 · Rare · [ID 1254](../../packages/cards/src/specs/maintenance-window/mw_c77_emergency-mode.card-spec.ts)

**DE** Nach deiner ersten normalen Wartung in deinem Zug darfst du 1 Verschleißmarker von 1 eigenen ICE an diesem Fort entfernen.<br>
→ Der Runner verliert 2 Credits, soweit vorhanden.<br>
→ Beende den Run.<br>
→ Beende den Run.

**EN** After your first normal maintenance action on your turn, you may remove 1 wear counter from 1 ice you control at this fort.<br>
→ The Runner loses 2 credits or all remaining credits if fewer.<br>
→ End the run.<br>
→ End the run.

#### MW-C78 · Jormungand

**ICE – Mauer** · Rez 15 · Stärke 10 · Rare · [ID 1316](../../packages/cards/src/specs/maintenance-window/mw_c78_jormungand.card-spec.ts)

**DE** Zu Beginn deines Zuges darfst du Jormungand ganz nach außen an ein anderes Fort verschieben. Du darfst das unmittelbar dahinter installierte ICE mitnehmen und unmittelbar hinter Jormungand installieren. Lege für jedes bewegte ICE einschließlich Jormungand 2 Verschleißmarker auf Jormungand.<br>
→ Beende den Run.<br>
→ Beende den Run.<br>
→ Beende den Run.<br>
Reparatur: 1 Aktion und 3 Credits: Entferne alle Verschleißmarker von Jormungand.

**EN** At the start of your turn, you may move Jormungand to the outermost position of another data fort. You may move the ice immediately inside it to the position immediately inside Jormungand. Place 2 wear counters on Jormungand for each ice moved, including Jormungand.<br>
→ End the run.<br>
→ End the run.<br>
→ End the run.<br>
Repair: 1 action + 3 credits: Remove all wear counters from Jormungand.

#### MW-C79 · Tribunal

**ICE – Wächter / Killer / AP** · Rez 11 · Stärke 6 · Rare · [ID 1317](../../packages/cards/src/specs/maintenance-window/mw_c79_tribunal.card-spec.ts)

**DE** → Der Runner wählt 1 eigenes installiertes Programm und trasht es.<br>
→ Der Runner wählt 1 eigene installierte Hardware und trasht sie.<br>
→ Verursache 2 Netzwerkschaden.<br>
→ Beende den Run.<br><br>
Bricht der Runner in einer Begegnung alle Subroutinen dieses ICE, erhält es danach 2 Verschleißmarker.

**EN** → The Runner chooses and trashes 1 of their installed programs.<br>
→ The Runner chooses and trashes 1 of their installed hardware cards.<br>
→ Do 2 net damage.<br>
→ End the run.<br><br>
After an encounter in which the Runner breaks all subroutines on Tribunal, put 2 wear counters on it.

#### MW-C80 · Möbius

**ICE – Code-Tor / Deflector** · Rez 9 · Stärke 5 · Rare · [ID 1318](../../packages/cards/src/specs/maintenance-window/mw_c80_mobius.card-spec.ts)

**DE** → Der Runner verliert bis zu 2 Credits.<br>
→ Nur bei der ersten Begegnung mit diesem Möbius im laufenden Run muss der Runner ausstöpseln oder diesen Run vor dem äußersten ICE desselben Forts fortsetzen. Beim Zurückspringen endet die aktuelle Begegnung sofort. Überspringe die verbleibende Subroutine dieser Begegnung.<br>
→ Beende den Run.

**EN** → The Runner loses up to 2 credits.<br>
→ Only during the first encounter with this Möbius this run, the Runner must jack out or continue the run before the outermost ICE on this data fort. If they go back, immediately end this encounter without resolving its remaining subroutine.<br>
→ End the run.

#### MW-C81 · Schrottfresser / Scrap Eater

**ICE – Wächter / Killer** · Rez 7 · Stärke 3 · Rare · [ID 1319](../../packages/cards/src/specs/maintenance-window/mw_c81_schrottfresser.card-spec.ts)

**DE** Lege beim Rezzen bis zu 4 ICE aus dem Archiv offen unter Schrottfresser. Jedes davon gibt ihm +1 Stärke.<br>
→ Du darfst 1 darunter liegendes ICE aus dem Spiel entfernen, um 1 installiertes Runnerprogramm deiner Wahl zu trashen.<br>
→ Beende den Run.<br>
Verlässt Schrottfresser die Installation, lege die verbliebenen ICE offen ins Archiv.

**EN** When you rez Scrap Eater, host up to 4 pieces of ice from Archives here faceup. Each hosted piece of ice gives Scrap Eater +1 strength.<br>
→ You may remove a hosted piece of ice from the game to trash 1 installed Runner program of your choice.<br>
→ End the run.<br>
When Scrap Eater leaves its installation, return its remaining hosted ice to Archives faceup.

### Datenknoten

#### MW-C16 · Altes Serverrack / Old Server Rack

**Datenknoten** · Rez 0 · Trashkosten 3 · Common · [ID 657](../../packages/cards/src/specs/maintenance-window/mw_c16_reserve-substation.card-spec.ts)

**DE** Wenn du Altes Serverrack rezzst, lege 3 Credits aus der Bank darauf.<br><br>
Du darfst diese Credits zum Bezahlen der Rezkosten deiner ICE verwenden.<br><br>
Wenn keine Credits mehr auf Altes Serverrack liegen, trashe diese Karte.

**EN** When you rez Old Server Rack, put 3 credits from the bank on it.<br><br>
You may use these credits to pay the rez costs of your ice.<br><br>
When there are no credits left on Old Server Rack, trash it.

#### MW-C17 · Börse am Südring / South Ring Exchange

**Datenknoten – Transaktionen** · Rez 4 · Trashkosten 5 · Common · [ID 637](../../packages/cards/src/specs/maintenance-window/mw_c17_bandwidth-exchange.card-spec.ts)

**DE** Erhalte zu Beginn jedes deiner Züge 1 Credit.

**EN** Gain 1 credit at the start of each of your turns.

#### MW-C18 · Helix R-4

**Datenknoten – Einzigartig** · Rez 6 · Trashkosten 3 · Uncommon · [ID 671](../../packages/cards/src/specs/maintenance-window/mw_c18_priority-relay.card-spec.ts)

**DE** 1 Aktion: Erhalte 3 Credits.<br><br>
Überlastung: Beim Rezzen deines ICE im Runner-Run, derezze eigenes, nicht überlastetes ICE eines anderen Forts mit gedruckten Rezkosten ab 1: Spare diesen Betrag, höchstens 7 Credits (Rezpreis mindestens 0).<br><br>
Wartung: 1 Aktion + 2 Credits: Entferne den Überlastungsmarker.<br><br>
(Überlastung: 1 Überlastungsmarker auf diese Karte; keine aktiven Fähigkeiten.)

**EN** 1 action: Gain 3 credits.<br><br>
Overload: When rezzing your ice during a Runner run, derez non-overloaded ice you control on another fort with a printed rez cost of at least 1: Pay that much less, up to 7 credits (minimum rez cost 0).<br><br>
Maintenance: 1 action + 2 credits: Remove the overload counter.<br><br>
(Overload: Put 1 overload counter on this card; no active abilities.)

#### MW-C19 · Aktentresor / Records Vault

**Datenknoten – Hinterhalt – Einzigartig** · Rez 2 · Trashkosten 3 · Rare · [ID 674](../../packages/cards/src/specs/maintenance-window/mw_c19_records-vault.card-spec.ts)

**DE** Wenn der Runner auf diese installierte Karte zugreift, darfst du 2 Credits bezahlen, auch wenn sie ungerezzt ist. Falls du bezahlst, erhält der Runner 2 Tags.<br><br>
Überlastung: HQ-Run erfolgreich, vor dem 1. Zugriff: Lege bis zu 2 HQ-Karten verdeckt unter F&E, Reihenfolge frei. Ziehe so viele.<br><br>
Wartung: 1 Aktion + 2 Credits: Entferne den Überlastungsmarker.<br><br>
(Überlastung: 1 Überlastungsmarker auf diese Karte; keine aktiven Fähigkeiten.)

**EN** When the Runner accesses this installed card, you may pay 2 credits, even if it is unrezzed. If you do, give the Runner 2 tags.<br><br>
Overload: On HQ run success, before first access: Put up to 2 HQ cards facedown on the bottom of R&D in any order. Draw that many.<br><br>
Maintenance: 1 action + 2 credits: Remove the overload counter.<br><br>
(Overload: Put 1 overload counter on this card; no active abilities.)

#### MW-C20 · Kaltarchiv / Cold Storage

**Datenknoten – Anlage** · Rez 0 · Trashkosten 3 · Rare · [ID 675](../../packages/cards/src/specs/maintenance-window/mw_c20_cold-storage.card-spec.ts)

**DE** 1 Aktion: Lege 1 offene Nichtagenda aus dem Archiv unter F&E.<br><br>
Überlastung: Wenn der Runner beim Zugriff 1 anderen installierten Datenknoten oder 1 installiertes Upgrade trasht, 2 Credits: Nimm die Karte aus dem Archiv nach HQ.<br><br>
Wartung: 1 Aktion + 2 Credits.<br><br>
(Überlastungsmarker: keine aktiven Fähigkeiten.)

**EN** 1 action: Put 1 face-up non-agenda from Archives under R&D.<br><br>
Overload: When the Runner trashes another installed node or upgrade during access, 2 credits: Return it from Archives to HQ.<br><br>
Maintenance: 1 action + 2 credits.<br><br>
(Overload counter: no active abilities.)

#### MW-C31 · Tessa Ried, Disposition / Tessa Ried, Dispatch

**Datenknoten** · Rez 0 · Trashkosten 3 · Uncommon · [ID 683](../../packages/cards/src/specs/maintenance-window/mw_c31_shift-planner.card-spec.ts)

**DE** Eine Aktion: Sieh dir die obersten 3 Karten von F&E an (alle, falls weniger vorhanden sind) und ordne sie in beliebiger Reihenfolge oben auf F&E an. Ziehe danach 1 Karte.

**EN** Action: Look at the top 3 cards of R&D (or all cards if fewer remain) and arrange them on top of R&D in any order. Then draw 1 card.

#### MW-C36 · Nemesis-Abwehrzentrale / Nemesis Defense Center

**Datenknoten – Anlage** · Rez 2 · Trashkosten 3 · Common · [ID 695](../../packages/cards/src/specs/maintenance-window/mw_c36_thanks-for-stopping-by.card-spec.ts)

**DE** Nach einem erfolgreichen Run darfst du vor dem ersten Zugriff 1 Verschleißmarker auf ein gerezztes ICE mit mindestens 1 Stärke legen, das das angegriffene Datenfort schützt. Falls du das tust, wähle eines:<br><br>
• Der Runner verliert 2 Credits.<br><br>
• Aufspüren 3. Bei Erfolg erhält der Runner 1 Tag.

**EN** After a successful run, before the first access, you may put 1 strain counter on rezzed ice with strength 1 or more protecting the attacked fort. If you do, choose 1: the Runner loses 2 credits; or Trace 3, giving the Runner 1 tag if successful.

#### MW-C45 · Rechenzeit zu vermieten / Cycles for Lease

**Datenknoten – Transaktionen** · Rez 2 · Trashkosten 3 · Common · [ID 706](../../packages/cards/src/specs/maintenance-window/mw_c45_cycles-for-lease.card-spec.ts)

**DE** Zu Beginn des Runnerzugs lege 2 Credits aus der Bank auf diese Karte. Nach jedem erfolgreichen Run auf dieses Fort entferne alle Credits von dieser Karte. Zu Beginn deines Zuges nimm alle Credits von ihr in deinen Vorrat.

**EN** At the start of the Runner’s turn, place 2 credits from the bank on Cycles for Lease. After each successful run on this fort, remove all credits from Cycles for Lease. At the start of your turn, take all credits from it into your credit pool.

#### MW-C46 · Bauhof Sieben / Assembly Yard Seven

**Datenknoten – Anlage** · Rez 3 · Trashkosten 4 · Rare · [ID 707](../../packages/cards/src/specs/maintenance-window/mw_c46_assembly-yard-seven.card-spec.ts)

**DE** 1 Aktion: Installiere 1 oder 2 Upgrades aus HQ auf demselben eigenen Fort und bezahle ihre normalen Installationskosten. Ziehe danach 1 Karte.

**EN** 1 action: Install 1 or 2 upgrades from HQ in the same data fort you control, paying their normal installation costs. Then draw 1 card.

#### MW-C47 · Mara Voss, Außendienst / Mara Voss, Field Service

**Datenknoten** · Rez 1 · Trashkosten 3 · Uncommon · [ID 708](../../packages/cards/src/specs/maintenance-window/mw_c47_mara-voss-field-service.card-spec.ts)

**DE** Reparatur: 1 Aktion + 2 Credits: Entferne alle Verschleißmarker von 1 oder 2 verschiedenen eigenen installierten ICE mit jeweils mindestens 1 Verschleißmarker. Die ICE dürfen auf unterschiedlichen Forts liegen.

**EN** Repair: 1 action + 2 credits: Remove all wear counters from 1 or 2 different installed ice you control, each with at least 1 wear counter. The ice may be on different forts.

#### MW-C50 · Kern & Söhne / Kern & Sons

**Datenknoten** · Rez 3 · Trashkosten 3 · Rare · [ID 721](../../packages/cards/src/specs/maintenance-window/mw_c50_prototype-works.card-spec.ts)

**DE** Fülle beim Rezzen und zu Beginn deines Zuges das Guthaben dieser Karte auf 2 Credits auf. Du darfst es nur für die Grundaktion Entwickeln verwenden.<br>
Überlastung: Zahle zu Beginn deines Zuges 2 Credits und verzichte auf deine erste Aktion. Lege 2 Entwicklungsmarker auf 1 eigene, bereits zu Zugbeginn installierte entwickelbare Karte.<br>
Wartung: 1 Aktion + 2 Credits.

**EN** When you rez this card and at the start of your turn, refill its pool to 2 credits. Use these credits only to pay for basic advance actions.<br>
Overload: At the start of your turn, pay 2 credits and forgo your first action to place 2 advancement counters on one of your advanceable cards already installed at the start of this turn.<br>
Maintenance: 1 action + 2 credits.

#### MW-C52 · Versiegelte Lieferung / Sealed Shipment

**Datenknoten – Hinterhalt** · Rez 0 · Trashkosten 2 · Rare · [ID 723](../../packages/cards/src/specs/maintenance-window/mw_c52_sealed-shipment.card-spec.ts)

**DE** Wenn der Runner auf diesen installierten Datenknoten zugreift, darfst du 2 Credits bezahlen, um ihm 3 Netzwerkschaden zuzufügen, auch wenn der Datenknoten ungerezzt ist.<br><br>
1 Aktion + trashe diesen Datenknoten: Ziehe 3 Karten.

**EN** When the Runner accesses this installed node, you may pay 2 credits to do 3 net damage to the Runner, even if this node is unrezzed.<br><br>
1 action + trash this node: Draw 3 cards.

#### MW-C55 · Peilzentrale / Direction-Finding Hub

**Datenknoten – Anlage** · Rez 2 · Trashkosten 3 · Common · [ID 726](../../packages/cards/src/specs/maintenance-window/mw_c55_direction-finding-hub.card-spec.ts)

**DE** 1 Aktion: Erhalte 2 Credits.<br><br>
Überlastung: Zu Beginn eines von dir gestarteten Aufspürversuchs, vor den Zahlungen: Erhöhe die Basisstärke dieses Aufspürversuchs um 3.<br><br>
Wartung: 1 Aktion + 1 Credit.<br><br>
(Überlastung: 1 Überlastungsmarker auf diese Karte; keine aktiven Fähigkeiten.)

**EN** 1 action: Gain 2 credits.<br><br>
Overload: When you initiate a trace, before payments: Increase its base strength by 3 for that trace.<br><br>
Maintenance: 1 action + 1 credit.<br><br>
(Overload: Put 1 overload counter on this card; no active abilities.)

#### MW-C61 · Nordkai Leasing / North Quay Leasing

**Datenknoten – Transaktionen** · Rez 3 · Trashkosten 3 · Common · [ID 1227](../../packages/cards/src/specs/maintenance-window/mw_c61_north-quay-leasing.card-spec.ts)

**DE** Wenn du Nordkai Leasing rezzt, lege 9 Credits aus der Bank auf diese Karte.<br>
Zu Beginn deines Zuges nimm bis zu 3 Credits von dieser Karte in deinen Creditvorrat.<br>
Wenn keine Credits mehr auf Nordkai Leasing liegen, trashe diese Karte.

**EN** When you rez North Quay Leasing, put 9 credits from the bank on this card.<br>
At the start of your turn, take up to 3 credits from this card into your credit pool.<br>
When no credits remain on North Quay Leasing, trash this card.

#### MW-C67 · Rückrufcontainer / Recall Container

**Datenknoten – Hinterhalt** · Rez 0 · Trashkosten 1 · Rare · [ID 1239](../../packages/cards/src/specs/maintenance-window/mw_c67_recall-container.card-spec.ts)

**DE** Wenn der Runner auf diese installierte Karte zugreift und installierte Hardware hat, darfst du 2 Credits bezahlen, auch wenn diese Karte ungerezzt ist. Falls du bezahlst, muss der Runner 1 eigene installierte Hardware seiner Wahl trashen.<br><br>
1 Aktion + trashe diese Karte: Erhalte 2 Credits.

**EN** When the Runner accesses this installed card and has installed hardware, you may pay 2 credits, even if this card is unrezzed. If you do, the Runner must trash 1 installed hardware of their choice that they control.<br><br>
1 action + trash this card: Gain 2 credits.

#### MW-C70 · Mika Noll, Pfändungsdienst / Mika Noll, Repo Agent

**Datenknoten – Hinterhalt** · Rez 0 · Trashkosten 3 · Uncommon · [ID 1245](../../packages/cards/src/specs/maintenance-window/mw_c70_mika-noll-receiving-clerk.card-spec.ts)

**DE** Du kannst diese Karte vor und nach dem Rezzen entwickeln. Wenn der Runner auf diese installierte Karte zugreift, darfst du alle Entwicklungsmarker von ihr entfernen, auch wenn sie ungerezzt ist. Der Runner verliert je entferntem Marker bis zu 2 Credits.<br><br>
1 Aktion: Wirf 1 ICE aus HQ ab und erhalte 3 Credits.

**EN** You may advance this card before or after rezzing it. When the Runner accesses this installed card, you may remove all advancement counters from it, even if it is unrezzed. The Runner loses up to 2 credits per counter removed.<br><br>
1 action: Discard 1 piece of ice from HQ and gain 3 credits.

#### MW-C75 · Wartungsrücklage / Maintenance Reserve

**Datenknoten – Anlage** · Rez 0 · Trashkosten 2 · Common · [ID 1252](../../packages/cards/src/specs/maintenance-window/mw_c75_maintenance-reserve.card-spec.ts)

**DE** Vor und nach dem Rezzen entwickelbar.<br>
Bei normaler Wartung darfst du hier 1 Entwicklungsmarker ausgeben (insgesamt 1 pro Wartung über alle Kopien). Dann zahlst du 2 Credits weniger (Minimum 0) und darfst nach der Wartung 1 Karte ziehen.

**EN** Advanceable before and after rez.<br>
When paying for normal maintenance, you may spend 1 advancement counter here (1 total across all copies per action). If you do, pay 2 fewer credits (minimum 0) and you may draw 1 card after maintenance.

#### MW-C76 · Austauschlager / Exchange Depot

**Datenknoten – Anlage** · Rez 0 · Trashkosten 3 · Common · [ID 1253](../../packages/cards/src/specs/maintenance-window/mw_c76_exchange-depot.card-spec.ts)

**DE** 1 Aktion, falls leer: Lege 1 ICE aus HQ offen als Ersatzteil hierher (nicht installiert, inaktiv).<br>
Zu Beginn deines Zuges darfst du ein vor diesem Zug hier gelagertes Teil ohne Aktion ganz außen an einem bestehenden eigenen Fort installieren. Zahle 2 Credits weniger (mind. 0).<br>
Bei Verlassen der Installation kommt das Teil offen ins Archiv.

**EN** 1 action if empty: Store 1 ice from HQ here face up as a spare part (uninstalled, inactive).<br>
At the start of your turn, you may install a part stored here before this turn as outermost ice at an existing fort you control. Spend no action and pay 2 fewer credits (minimum 0).<br>
If this card leaves play, put its part in Archives face up.

#### MW-C83 · Restpostenbörse / Clearance Exchange

**Datenknoten – Transaktionen** · Rez 0 · Trashkosten 3 · Uncommon · [ID 1321](../../packages/cards/src/specs/maintenance-window/mw_c83_clearance-exchange.card-spec.ts)

**DE** Einmal pro Zug darfst du für 1 Aktion 1 Karte aus HQ abwerfen, 2 Credits erhalten und 1 Karte ziehen.

**EN** Once per turn, you may spend 1 action to discard 1 card from HQ, gain 2 credits, and draw 1 card.

### Upgrade

#### MW-C21 · Lastregler / Load Regulator

**Upgrade – Leittechnik** · Rez 2 · Trashkosten 3 · Common · [ID 624](../../packages/cards/src/specs/maintenance-window/mw_c21_pressure-valve.card-spec.ts)

**DE** Einmal pro Run: Das ICE, dem der Runner auf diesem Fort gerade begegnet, erhält für diese Begegnung +4 Stärke und bei deren Ende 1 Verschleißmarker (je −1 Stärke; Gesamtstärke mindestens 0).<br><br>
Reparatur: 1 Aktion + 1 Credit: Entferne alle Verschleißmarker eines eigenen verschlissenen ICE auf diesem Fort.

**EN** Once per run: The ice being encountered on this fort gets +4 strength for this encounter and 1 wear counter at encounter end (−1 strength per counter; minimum total strength 0).<br><br>
Repair: 1 action + 1 credit: Remove all wear counters from one of your ice with wear on this fort.

#### MW-C22 · Sicherheitszone / Security Zone

**Upgrade – Zugriffsschutz** · Rez 5 · Trashkosten 3 · Uncommon · [ID 626](../../packages/cards/src/specs/maintenance-window/mw_c22_floodgate.card-spec.ts)

**DE** Andere auf diesem Datenfort installierte Datenknoten und Upgrades kosten den Runner beim Zugriff 3 Credits mehr zum Trashen. Wenn der Runner in einem Run erstmals eine andere installierte Karte auf diesem Fort trasht, darfst du 1 Credit zahlen, um 1 Netzwerkschaden zu verursachen. Nur einmal pro Run über alle Exemplare.

**EN** Other nodes and upgrades installed in this data fort cost the Runner 3 additional credits to trash when accessed. The first time the Runner trashes another installed card in this data fort during a run, you may pay 1 credit to do 1 Net damage. Limit once per run across all copies.

#### MW-C23 · Stellwerk / Switchyard

**Upgrade – Region** · Rez 1 · Trashkosten 3 · Rare · [ID 652](../../packages/cards/src/specs/maintenance-window/mw_c23_switchyard.card-spec.ts)

**DE** Wenn ein Run auf dieses Fort beginnt, darfst du für 2 Credits ein eigenes gerezztes ICE von einem anderen Fort an die äußerste Position dieses Forts verschieben.<br><br>
Rezze eine Region bei Installation; nur installieren, wenn du den Rez bezahlen kannst. Nur eine Region pro Fort; ältere Regionen trashen.

**EN** When a run on this fort begins, you may pay 2 credits to move a rezzed piece of ice you control from another fort to this fort's outermost position.<br><br>
Rez a region when installed; install only if you can pay the rez cost. One region per fort; trash older regions.

#### MW-C24 · Kalibrierstation / Calibration Station

**Upgrade – Leittechnik** · Rez 4 · Trashkosten 3 · Rare · [ID 672](../../packages/cards/src/specs/maintenance-window/mw_c24_integrity-anchor.card-spec.ts)

**DE** Limit 1 pro Fort. Wenn du die Kalibrierstation rezzst, wähle Mauer, Wächter oder Code-Tor. ICE der gewählten Sorte auf diesem Fort kostet dich beim Rezzen 2 Credits weniger (mindestens 0). Zu Beginn deines Zuges darfst du 1 Verschleißmarker von einem ICE der gewählten Sorte auf diesem Fort entfernen.

**EN** Limit 1 per fort. When you rez Calibration Station, choose Wall, Sentry, or Code Gate. Ice of the chosen type on this fort costs you 2 credits less to rez (minimum 0). At the start of your turn, you may remove 1 strain counter from a piece of ice of the chosen type on this fort.

#### MW-C40 · Hinterausgang / Back Exit

**Upgrade – Zugriffsschutz** · Rez 1 · Trashkosten 2 · Common · [ID 700](../../packages/cards/src/specs/maintenance-window/mw_c40_back-exit.card-spec.ts)

**DE** Überlastung: Nach Runerfolg auf diesem Fort, vor dem ersten Zugriff, 1 Credit: Nimm 1 eigene Agenda oder 1 eigenen Datenknoten aus seinem Inneren nach HQ.<br><br>
Wartung: 1 Aktion + 2 Credits.<br><br>
(Überlastungsmarker: keine aktiven Fähigkeiten.)

**EN** Overload: After a successful run on this fort, before the first access, 1 credit: Return 1 of your agendas or nodes from its root to HQ.<br><br>
Maintenance: 1 action + 2 credits.<br><br>
(Overload counter: no active abilities.)

#### MW-C48 · Kreuzkupplung / Cross Coupling

**Upgrade – Leittechnik** · Rez 4 · Trashkosten 3 · Rare · [ID 709](../../packages/cards/src/specs/maintenance-window/mw_c48_cross-coupling.card-spec.ts)

**DE** Bei Runbeginn auf diesem Fort darfst du 1 Credit bezahlen, um 2 deiner gerezzten ICE zu vertauschen: 1 auf diesem Fort und 1 auf einem anderen. Beide übernehmen dauerhaft die Position des jeweils anderen ICE.

**EN** When a run on this fort begins, you may pay 1 credit to swap 2 rezzed pieces of ice you control: 1 protecting this fort and 1 protecting another fort. Each permanently takes the other's position.

#### MW-C51 · Linie Neun / Line Nine

**Upgrade – Anlage** · Rez 3 · Trashkosten 3 · Uncommon · [ID 722](../../packages/cards/src/specs/maintenance-window/mw_c51_prefabrication-line.card-spec.ts)

**DE** Wenn du in deinem Zug zum ersten Mal eine eigene Karte im Inneren dieses Forts mit der Grundaktion Entwickeln entwickelst, darfst du 1 Credit bezahlen, um 1 zusätzlichen Entwicklungsmarker auf diese Karte zu legen.

**EN** The first time during your turn that you advance one of your cards installed inside this fort using the basic Advance action, you may pay 1 credit to place 1 additional advancement counter on that card.

#### MW-C54 · Bitte ausweisen / Identification, Please

**Upgrade – Zugriffsschutz** · Rez 2 · Trashkosten 3 · Uncommon · [ID 725](../../packages/cards/src/specs/maintenance-window/mw_c54_identification-please.card-spec.ts)

**DE** Nach jedem erfolgreichen Run auf dieses Datenfort, vor dem ersten Zugriff, muss der Runner entweder 2 Credits bezahlen oder 1 Tag nehmen.

**EN** After each successful run on this data fort, before the first access, the Runner must either pay 2 credits or take 1 tag.

#### MW-C62 · Servicebucht / Service Bay

**Upgrade – Leittechnik** · Rez 1 · Trashkosten 4 · Rare · [ID 1229](../../packages/cards/src/specs/maintenance-window/mw_c62_service-bay.card-spec.ts)

**DE** 1 Aktion: Lege 1 ICE aus dem Archiv offen als Ersatzteil auf diese Karte, falls hier kein Ersatzteil liegt.<br>
Das Ersatzteil ist nicht installiert und seine Fähigkeiten sind inaktiv.<br>
Nachdem der Runner das letzte ICE dieses Forts passiert oder hier einen Run ohne ICE beginnt, darfst du das Ersatzteil ohne Aktion ganz innen an diesem Fort installieren. Senke dabei die Installationskosten um 2 Credits (Minimum 0). Der Runner nähert sich dem neuen ICE.<br>
Wenn diese Karte die Installation verlässt, lege ihr verbliebenes Ersatzteil offen ins Archiv.

**EN** 1 action: Place 1 ice from Archives face up on this card as a spare part if there is no spare part here.<br>
The spare part is not installed and its abilities are inactive.<br>
After the Runner passes this fort’s last ice or starts a run here with no ice, you may install the spare part at this fort’s innermost position without spending an action. Reduce its installation cost by 2 credits (minimum 0). The Runner approaches the new ice.<br>
When this card ceases to be installed, put its remaining spare part into Archives face up.

#### MW-C64 · Anika Pell, Sicherheitsdienst / Anika Pell, Security Officer

**Upgrade – Sysop** · Rez 1 · Trashkosten 2 · Common · [ID 1233](../../packages/cards/src/specs/maintenance-window/mw_c64_anika-pell-security-officer.card-spec.ts)

**DE** Wenn in jedem Runnerzug erstmals ein Run auf dieses Fort erfolglos endet, erhalte 2 Credits.

**EN** The first time a run on this fort ends unsuccessfully during each Runner turn, gain 2 credits.

#### MW-C65 · Einzelabfertigung / One at a Time

**Upgrade – Zugriffsschutz** · Rez 3 · Trashkosten 2 · Rare · [ID 1234](../../packages/cards/src/specs/maintenance-window/mw_c65_one-at-a-time.card-spec.ts)

**DE** Nur 1 Exemplar pro Fort.<br>
Pro Run greift der Runner hier auf höchstens 1 gespeicherte Karte, Agenda oder Datenknoten zu. Von den hier installierten Upgrades ist nur Einzelabfertigung zugänglich. Beide Grenzen gelten auch nach dem Trashen bis zum Runende.

**EN** Limit 1 per fort.<br>
Each run, the Runner accesses at most 1 stored card, agenda or node here. The only installed upgrade the Runner can access here is One at a Time. Both limits last until the end of the run, even if this card is trashed.

#### MW-C66 · Gegenlager / Backstop

**Upgrade – Leittechnik** · Rez 2 · Trashkosten 3 · Common · [ID 1235](../../packages/cards/src/specs/maintenance-window/mw_c66_backstop.card-spec.ts)

**DE** Das innerste ICE an diesem Fort hat +2 Stärke.

**EN** The innermost ice on this fort has +2 strength.

### Operation

#### MW-C25 · Einmal einschalten, bitte / Switch It On, Please

**Operation** · Spielkosten 0 · Common · [ID 649](../../packages/cards/src/specs/maintenance-window/mw_c25_work-order.card-spec.ts)

**DE** Rezze ein installiertes, ungerezztes ICE unter deiner Kontrolle. Verringere die Rezkosten um 3 Credits, jedoch nicht unter 0 Credits.

**EN** Rez an installed, unrezzed piece of ice you control. Reduce the credit cost of that rez by 3 credits, to a minimum of 0.

#### MW-C26 · Die Zentrale springt ein / Head Office Steps In

**Operation – Transaktionen** · Spielkosten 0 · Common · [ID 627](../../packages/cards/src/specs/maintenance-window/mw_c26_bridge-funding.card-spec.ts)

**DE** Spiele diese Operation nur, wenn du höchstens 1 Credit hast. Erhalte 4 Credits.

**EN** Play this operation only if you have no more than 1 credit. Gain 4 credits.

#### MW-C27 · Wir brauchen Verstärkung / Send Backup

**Operation** · Spielkosten 0 · Common · [ID 628](../../packages/cards/src/specs/maintenance-window/mw_c27_supply-requisition.card-spec.ts)

**DE** Ziehe 2 Karten. Falls du mindestens 1 eigene installierte überlastete Karte hast, ziehe 2 weitere Karten.

**EN** Draw 2 cards. If you have at least 1 installed overloaded card, draw 2 additional cards.

#### MW-C28 · Der Vorstand sagt Ja / The Board Says Yes

**Operation – Transaktionen** · Spielkosten 12 · Uncommon · [ID 639](../../packages/cards/src/specs/maintenance-window/mw_c28_expansion-financing.card-spec.ts)

**DE** Erhalte 18 Credits.

**EN** Gain 18 credits.

#### MW-C29 · Generalüberholung / Overhaul

**Operation** · Spielkosten 0 · Uncommon · [ID 669](../../packages/cards/src/specs/maintenance-window/mw_c29_overhaul.card-spec.ts)

**DE** Wähle eins:<br>
• Für 1 eigene installierte überlastete Karte: Zahle die gedruckten Wartungscredits −2 (mind. 0, keine weiteren Änderungen). Entferne dann den Überlastungsmarker.<br>
• Reparatur an 1 eigenen installierten ICE: Entferne 1 oder 2 Verschleißmarker.

**EN** Choose one:<br>
• For 1 installed overloaded card you control, pay its printed maintenance credits minus 2 (minimum 0, no other modifiers). Then remove its overload counter.<br>
• Repair: Remove 1 or 2 wear counters from 1 installed ice you control.

#### MW-C30 · Wir kennen deine Freunde / We Know Your Friends

**Operation – Graue Operation** · Spielkosten 2 · Rare · [ID 663](../../packages/cards/src/specs/maintenance-window/mw_c30_forced-divestment.card-spec.ts)

**DE** Wähle einen der folgenden Effekte:<br><br>
• Trashe 1 offen installierte Ressource des Runners mit dem Subtyp Kontakt oder Cyberpunk deiner Wahl.<br><br>
• Sieh dir die Hand des Runners an.

**EN** Choose 1:<br><br>
• Trash 1 face-up installed Connection or Cyberpunk resource controlled by the Runner.<br><br>
• Look at the Runner’s grip.

#### MW-C32 · Einmal durchwischen / A Clean Sweep

**Operation** · Spielkosten 0 · Common · [ID 684](../../packages/cards/src/specs/maintenance-window/mw_c32_system-housekeeping.card-spec.ts)

**DE** Wähle 1:<br><br>
• Entferne alle Virusmarker von dir, 1 eigenen installierten ICE oder 1 eigenen Datenfort, auch wenn dort keine liegen. Ziehe 1 Karte.<br><br>
• Ziehe 2 Karten. Lege danach 1 Karte aus HQ verdeckt unter F&E.

**EN** Choose 1:<br><br>
• Remove all Virus counters from 1 location: yourself, 1 of your installed ice, or 1 of your data forts (even with no counters). Draw 1 card.<br><br>
• Draw 2 cards, then put 1 card from HQ facedown under R&D.

#### MW-C34 · Sicherheit zahlt sich aus / Security Pays

**Operation – Transaktionen** · Spielkosten 0 · Common · [ID 690](../../packages/cards/src/specs/maintenance-window/mw_c690_security-pays.card-spec.ts)

**DE** Erhalte 2 Credits. Falls du mindestens 1 installiertes ungerezztes ICE hast, erhalte stattdessen 4 Credits.

**EN** Gain 2 credits. If you have at least 1 installed unrezzed ICE, gain 4 credits instead.

#### MW-C37 · In einem Aufwasch / While We're at It

**Operation** · Spielkosten 0 · Uncommon · [ID 696](../../packages/cards/src/specs/maintenance-window/mw_c37_while-were-at-it.card-spec.ts)

**DE** Wähle 1 oder 2 verschiedene eigene installierte überlastete Karten mit gedruckten Wartungscreditkosten. Bezahle die Summe ihrer gedruckten Wartungscredits ohne Kostenänderungen. Entferne ihre Überlastungsmarker. Falls du so 2 Karten wiederhergestellt hast, darfst du 1 Verschleißmarker von 1 eigenen ICE entfernen.

**EN** Choose 1 or 2 different installed overloaded cards you control with printed maintenance credit costs. Pay the sum of their printed maintenance credit costs without cost modifiers. Remove their overload counters. If you restored 2 cards this way, you may remove 1 wear counter from 1 piece of ice you control.

#### MW-C49 · Ein Stempel reicht / One Stamp Will Do

**Operation** · Spielkosten 3 · Uncommon · [ID 720](../../packages/cards/src/specs/maintenance-window/mw_c49_parallel-sign-off.card-spec.ts)

**DE** Wähle genau 2 verschiedene eigene installierte Karten, die entwickelt werden können. Lege 2 Entwicklungsmarker auf eine dieser Karten und 1 Entwicklungsmarker auf die andere.

**EN** Choose exactly 2 different installed cards you control that can be advanced. Place 2 advancement counters on one of those cards and 1 advancement counter on the other.

#### MW-C56 · Außendienstbudget / Field Operations Budget

**Operation – Schwarze Operation** · Spielkosten 2 · Common · [ID 727](../../packages/cards/src/specs/maintenance-window/mw_c727_field-operations-budget.card-spec.ts)

**DE** Wähle beim Spielen 1:<br>
• Erhalte 5 Credits.<br>
• Nur falls der Runner mindestens 1 Tag hat: Verursache beim Runner 3 Fleischschaden.

**EN** Choose 1 when you play this operation:<br>
• Gain 5 credits.<br>
• Only if the Runner has at least 1 tag: Do 3 meat damage to the Runner.

#### MW-C57 · Einsatzprotokoll / Incident Log

**Operation – Graue Operation** · Spielkosten 0 · Common · [ID 728](../../packages/cards/src/specs/maintenance-window/mw_c728_incident-log.card-spec.ts)

**DE** Erhalte 2 Credits.<br>
Falls mindestens 1 eigenes ICE einen Verschleißmarker hat, darfst du anschließend Aufspüren 3 durchführen. Bei Erfolg erhält der Runner 1 Tag.

**EN** Gain 2 credits.<br>
If at least 1 of your ice has a strain counter, you may then initiate Trace 3. If that trace is successful, give the Runner 1 tag.

#### MW-C63 · Ersatz laut Stückliste / Replacement by Parts List

**Operation – Graue Operation** · Spielkosten 0 · Rare · [ID 1230](../../packages/cards/src/specs/maintenance-window/mw_c63_replacement-by-parts-list.card-spec.ts)

**DE** Wähle 1 eigenes gerezztes Upgrade mit mindestens 1 Subtyp. Durchsuche F&E nach bis zu 1 andersnamigen Upgrade mit mindestens 1 gemeinsamen Subtyp, das du als Ersatz an dessen Fort legal installieren und bezahlen kannst. Falls du eines findest, zeige es vor, trashe das gewählte Upgrade und installiere den Ersatz am selben Fort ohne zusätzliche Aktion; zahle normale Installations- und gegebenenfalls Pflicht-Rezkosten. Das Fort bleibt während des Austauschs bestehen, auch wenn der Vorgänger seine letzte Karte war. Mische F&E.

**EN** Choose 1 rezzed upgrade you control with at least 1 subtype. Search R&D for up to 1 differently named upgrade sharing at least 1 subtype that you can legally install and pay for as a replacement in that fort. If you find one, reveal it, trash the chosen upgrade, and install the replacement in the same fort without spending an additional action; pay normal installation costs and any mandatory rez costs. The fort remains in existence during the exchange, even if the old upgrade was its last card. Shuffle R&D.

#### MW-C82 · Wir bauen das Netz neu / We Rebuild the Net

**Operation** · Spielkosten 8 · Rare · [ID 1320](../../packages/cards/src/specs/maintenance-window/mw_c82_rebuild_the_network.card-spec.ts)

**DE** Verteile bis zu 4 eigene installierte ICE in beliebiger Reihenfolge auf bestehende eigene Forts. Zahle keine Installationskosten. Der Rezstatus bleibt dabei erhalten. Entferne alle Verschleißmarker von diesen ICE. Danach darfst du 1 dieser ICE für 6 Credits weniger rezzen, mindestens für 0 Credits.

**EN** Redistribute up to 4 of your installed pieces of ice among existing data forts in any order. Pay no installation costs and retain their rez status. Remove all wear counters from these pieces of ice. Then you may rez one of those pieces of ice at a 6-credit discount, to a minimum of 0 credits.

## Runner

### Programm

#### MW-R01 · Flechtwerk / Lattice

**Programm – ICE-Brecher** · Installation 3 · MU 1 · Stärke 1 · Common · [ID 629](../../packages/cards/src/specs/maintenance-window/mw_r01_lattice.card-spec.ts)

**DE** 1 Credit: Brich eine Code-Tor-Subroutine.<br><br>
2 Credits: +3 Stärke für die aktuelle Begegnung.

**EN** 1 credit: Break a code gate subroutine.<br><br>
2 credits: +3 strength for the current encounter.

#### MW-R02 · Keil / Wedge

**Programm – ICE-Brecher / Worm** · Installation 2 · MU 1 · Stärke 1 · Common · [ID 630](../../packages/cards/src/specs/maintenance-window/mw_r02_wedge.card-spec.ts)

**DE** 1 Credit: Brich eine Mauer-Subroutine.<br><br>
2 Credits: +2 Stärke für die aktuelle Begegnung.

**EN** 1 credit: Break a wall subroutine.<br><br>
2 credits: +2 strength for the current encounter.

#### MW-R03 · Fechter / Fencer

**Programm – ICE-Brecher / Killer** · Installation 3 · MU 1 · Stärke 2 · Common · [ID 631](../../packages/cards/src/specs/maintenance-window/mw_r03_fencer.card-spec.ts)

**DE** 2 Credits: Brich eine Wächter-Subroutine.<br><br>
2 Credits: +3 Stärke für die aktuelle Begegnung.

**EN** 2 credits: Break a sentry subroutine.<br><br>
2 credits: +3 strength for the current encounter.

#### MW-R04 · Nachtschwalbe / Nightjar

**Programm – ICE-Brecher / Killer** · Installation 6 · MU 1 · Stärke 1 · Uncommon · [ID 660](../../packages/cards/src/specs/maintenance-window/mw_r04_nightjar.card-spec.ts)

**DE** 1 Credit: Brich 1 Wächter-Subroutine.<br><br>
1 Credit: +1 Stärke für diese Begegnung.<br><br>
Überlastung: 1 Credit: Brich bis zu 2 Wächter-Subroutinen ohne Stärkevergleich.<br><br>
Wartung: 1 Aktion + 2 Credits: Entferne den Überlastungsmarker.<br><br>
(Überlastung: 1 Überlastungsmarker auf diese Karte; keine aktiven Fähigkeiten.)

**EN** 1 credit: Break a sentry subroutine.<br><br>
1 credit: +1 strength for this encounter.<br><br>
Overload: 1 credit: Break up to 2 sentry subroutines, ignoring strength.<br><br>
Maintenance: 1 action + 2 credits: Remove the overload counter.<br><br>
(Overload: Put 1 overload counter on this card; no active abilities.)

#### MW-R05 · Tiefenbohrer / Deep Bore

**Programm – ICE-Brecher / Worm** · Installation 6 · MU 2 · Stärke 2 · Rare · [ID 664](../../packages/cards/src/specs/maintenance-window/mw_r05_deep-bore.card-spec.ts)

**DE** Während einer Begegnung mit einem Mauer-ICE hat Tiefenbohrer +1 Stärke für jedes andere ICE, das auf demselben Datenfort außerhalb des angetroffenen ICE installiert ist.<br><br>
1 Credit: Brich eine Mauer-Subroutine.<br><br>
2 Credits: +3 Stärke für die aktuelle Begegnung.

**EN** During an encounter with a wall, Deep Bore has +1 strength for each other piece of ice installed outside the encountered ice on the same data fort.<br><br>
1 credit: Break a wall subroutine.<br><br>
2 credits: +3 strength for the current encounter.

#### MW-R06 · Generalschlüssel / Master Key

**Programm – ICE-Brecher** · Installation 6 · MU 2 · Stärke 3 · Rare · [ID 665](../../packages/cards/src/specs/maintenance-window/mw_r06_master-key.card-spec.ts)

**DE** 2 Credits: Brich eine oder mehrere Code-Tor-Subroutinen desselben ICE.<br><br>
3 Credits: +3 Stärke für die aktuelle Begegnung.

**EN** 2 credits: Break one or more code gate subroutines on a single piece of ice.<br><br>
3 credits: +3 strength for the current encounter.

#### MW-R07 · Bruchlinie / Faultline

**Programm** · Installation 0 · MU 1 · Common · [ID 666](../../packages/cards/src/specs/maintenance-window/mw_r07_faultline.card-spec.ts)

**DE** Trashe Bruchlinie: Das ICE, dem du gerade begegnest, erhält bis zum Ende dieser Begegnung −2 Stärke.

**EN** Trash Faultline: The ice you are currently encountering gets −2 strength until the end of this encounter.

#### MW-R08 · Lichtbogenlampe / Arc Lamp

**Programm – Erkennung** · Installation 2 · MU 1 · Uncommon · [ID 679](../../packages/cards/src/specs/maintenance-window/mw_r08_arc-lamp.card-spec.ts)

**DE** 1 Aktion + 1 Credit: Decke 1 ungerezztes ICE auf.<br><br>
Überlastung: Bei Runbeginn, 1 Credit: Decke 1 oder 2 ungerezzte ICE auf dem angegriffenen Fort auf.<br><br>
Wartung: 1 Aktion + 1 Credit: Entferne den Überlastungsmarker.<br><br>
(Überlastung: 1 Überlastungsmarker auf diese Karte; keine aktiven Fähigkeiten.)

**EN** 1 action + 1 credit: Expose an unrezzed piece of ice.<br><br>
Overload: At run start, 1 credit: Expose 1 or 2 unrezzed ice on the attacked data fort.<br><br>
Maintenance: 1 action + 1 credit: Remove the overload counter.<br><br>
(Overload: Put 1 overload counter on this card; no active abilities.)

#### MW-R09 · Ariadnes Faden / Ariadne’s Thread

**Programm** · Installation 0 · MU 1 · Uncommon · [ID 661](../../packages/cards/src/specs/maintenance-window/mw_r09_tool-index.card-spec.ts)

**DE** Eigene Aktionsphase, kein Run. Trash ohne Aktion: Suche im Stack bis zu 1 Programm (kein ICE-Brecher). Zeige es vor, nimm es auf die Hand. Mische stets den Stack.

**EN** Your action phase, outside a run. Trash without an action: Search your stack for up to 1 non-icebreaker program. Reveal it and add it to your hand. Shuffle even if you take none.

#### MW-R10 · Nachbild / Afterimage

**Programm** · Installation 2 · MU 1 · Rare · [ID 662](../../packages/cards/src/specs/maintenance-window/mw_r10_afterimage.card-spec.ts)

**DE** 1 Aktion, entferne Nachbild aus dem Spiel: Installiere 1 offenes Programm aus deiner Ablage ohne weitere Aktion für 2 Credits weniger (Minimum 0).

**EN** 1 action, remove Afterimage from the game: Install 1 face-up program from your heap for 2 fewer credits (minimum 0) without another action.

#### MW-R32 · Narkose / Narcosis

**Programm** · Installation 3 · MU 1 · Uncommon · [ID 686](../../packages/cards/src/specs/maintenance-window/mw_r32_polymorph.card-spec.ts)

**DE** Überlastung: Direkt nach Passieren eines gerezzten ICE, dessen Subroutinen du in dieser Begegnung alle gebrochen hast (mindestens 1), 2 Credits: Derezze es. Der Run geht weiter.<br><br>
Wartung: 1 Aktion + 1 Credit.<br><br>
(Überlastungsmarker: keine aktiven Fähigkeiten.)

**EN** Overload: Just after passing rezzed ice, if you broke all its subroutines (at least 1) during that encounter, 2 credits: Derez it. The run continues.<br><br>
Maintenance: 1 action + 1 credit.<br><br>
(Overload counter: no active abilities.)

#### MW-R33 · Störenfried / Troublemaker

**Programm – Virus** · Installation 2 · MU 1 · Rare · [ID 687](../../packages/cards/src/specs/maintenance-window/mw_r33_troublemaker.card-spec.ts)

**DE** Nach Runerfolg mit ICE-Passage (auch ungerezzt): Lege 1 Chaos-Virusmarker auf die Korp.<br><br>
Beim ICE-Rez zahlt die Korp einmalig 1 Credit je Paar Chaos-Virusmarker zusätzlich. Entferne danach die Paare.<br><br>
(Gemeinsamer offener Korp-Virusvorrat; Vorrat und Rezzuschlag bleiben ohne Störenfried.)

**EN** After a successful run in which you passed ice (even unrezzed), put 1 Chaos virus counter on the Corp.<br><br>
To rez ice, the Corp pays 1 credit more per pair of Chaos virus counters, once per rez. Then remove those pairs.<br><br>
(Shared public Corp virus pool; the pool and rez cost effect persist without Troublemaker.)

#### MW-R39 · Panorama 2.0

**Programm** · Installation 4 · MU 1 · Rare · [ID 701](../../packages/cards/src/specs/maintenance-window/mw_r39_all-at-once.card-spec.ts)

**DE** Überlastung: 1 Aktion: Wähle HQ oder F&E und beginne einen Run auf diesem Fort. Ist dieser Run auf dem gewählten Fort erfolgreich, greife auf 2 zusätzliche dort gespeicherte Karten zu.<br>
Wartung: 1 Aktion + 2 Credits: Entferne den Überlastungsmarker.<br><br>
(Überlastung: 1 Überlastungsmarker auf diese Karte; keine aktiven Fähigkeiten.)

**EN** Overload: 1 action: Choose HQ or R&D and make a run on that data fort. If that run is successful on the chosen data fort, access 2 additional cards stored there.<br>
Maintenance: 1 action + 2 credits: Remove the overload counter.<br><br>
(Overload: 1 overload counter on this card; no active abilities.)

#### MW-R40 · Brechstange / Crowbar

**Programm – ICE-Brecher / Worm** · Installation 3 · MU 1 · Stärke 2 · Common · [ID 710](../../packages/cards/src/specs/maintenance-window/mw_r40_crowbar.card-spec.ts)

**DE** 1 Credit: Brich 1 Mauer-Subroutine.<br><br>
2 Credits: +2 Stärke für diese Begegnung.<br><br>
Überlastung: 1 Credit: Brich alle übrigen Mauer-Subroutinen.<br><br>
Wartung: 1 Aktion + 2 Credits.<br><br>
(Überlastungsmarker: keine aktiven Fähigkeiten.)

**EN** 1 credit: Break 1 wall subroutine.<br><br>
2 credits: +2 strength for this encounter.<br><br>
Overload: 1 credit: Break all remaining wall subroutines.<br><br>
Maintenance: 1 action + 2 credits.<br><br>
(Overload counter: no active abilities.)

#### MW-R41 · Stimmgabel / Tuning Fork

**Programm – ICE-Brecher** · Installation 3 · MU 1 · Stärke 2 · Common · [ID 711](../../packages/cards/src/specs/maintenance-window/mw_r41_tuning-fork.card-spec.ts)

**DE** 1 Credit: Brich bei ausreichender Stärke 1 oder 2 Subroutinen des Code-Tors, dem du begegnest.<br>
2 Credits: +1 Stärke für diese Begegnung.

**EN** 1 credit: If this icebreaker's strength is sufficient, break 1 or 2 subroutines on the code gate you are encountering.<br>
2 credits: +1 strength for this encounter.

#### MW-R42 · Leibwächter / Bodyguard

**Programm – ICE-Brecher / Killer** · Installation 5 · MU 1 · Stärke 2 · Uncommon · [ID 712](../../packages/cards/src/specs/maintenance-window/mw_r42_bodyguard.card-spec.ts)

**DE** 1 Credit: Brich 1 Wächter-Subroutine.<br>
2 Credits: +2 Stärke für diese Begegnung.<br>
Überlastung: In deinem Run, 1 Credit: Verhindere das Trashen eines deiner installierten Programme.<br>
Wartung: 1 Aktion + 2 Credits.<br><br>
(Überlastungsmarker: Fähigkeiten inaktiv.)

**EN** 1 credit: Break 1 sentry subroutine.<br>
2 credits: +2 strength for this encounter.<br>
Overload: During your run, 1 credit: Prevent 1 of your installed programs from being trashed.<br>
Maintenance: 1 action + 2 credits.<br><br>
(Overload counter: abilities inactive.)

#### MW-R43 · Dr. Keens Diagnose / Dr. Keen's Diagnosis

**Programm** · Installation 1 · MU 1 · Uncommon · [ID 713](../../packages/cards/src/specs/maintenance-window/mw_r43_dr-keens-diagnosis.card-spec.ts)

**DE** Solange du ICE mit mindestens 1 Verschleißmarker begegnest, erhalten deine aktiven installierten ICE-Brecher +2 Stärke.

**EN** While you are encountering ice with at least 1 wear counter, your active installed icebreakers get +2 strength.

#### MW-R44 · Kavitation / Cavitation

**Programm** · Installation 5 · MU 1 · Rare · [ID 714](../../packages/cards/src/specs/maintenance-window/mw_r44_cavitation.card-spec.ts)

**DE** Einmal pro Run: Unmittelbar nachdem du ein gerezztes ICE mit mindestens 1 Subroutine passiert und in dieser Begegnung alle seine Subroutinen gebrochen hast, darfst du 2 Verschleißmarker auf dieses ICE legen.

**EN** Once per run: Immediately after you pass a piece of rezzed ice with at least 1 subroutine, if you broke all its subroutines during that encounter, you may put 2 wear counters on that ice.

#### MW-R57 · Bauchredner / Ventriloquist

**Programm – ICE-Brecher** · Installation 4 · MU 1 · Stärke 2 · Uncommon · [ID 1219](../../packages/cards/src/specs/maintenance-window/mw_r57_ventriloquist.card-spec.ts)

**DE** 1 Credit: Brich 1 Code-Tor-Subroutine.<br>
2 Credits: +3 Stärke für diese Begegnung.<br>
Überlastung: Zu Beginn eines Aufspürversuchs gegen dich, vor den Zahlungen: +4 Link für diesen Versuch.<br>
Wartung: 1 Aktion + 2 Credits.<br><br>
(Überlastungsmarker: keine aktiven Fähigkeiten.)

**EN** 1 credit: Break 1 code gate subroutine.<br>
2 credits: +3 strength for this encounter.<br>
Overload: At the start of a trace against you, before payments: +4 link for this trace.<br>
Maintenance: 1 action + 2 credits.<br><br>
(Overload counter: no active abilities.)

#### MW-R58 · Blindstecker / Dummy Plug

**Programm – ICE-Brecher** · Installation 0 · MU 1 · Stärke 0 · Common · [ID 1220](../../packages/cards/src/specs/maintenance-window/mw_r58_dummy-plug.card-spec.ts)

**DE** 2 Credits + trashe diese Karte: Brich 1 ungebrochene Subroutine des ICE, dem du gerade begegnest, unabhängig von dessen Stärke.

**EN** 2 credits + trash this card: Break 1 unbroken subroutine of the ice you are encountering, ignoring its strength.

#### MW-R59 · Rückholfaden / Recovery Thread

**Programm** · Installation 1 · MU 1 · Rare · [ID 1221](../../packages/cards/src/specs/maintenance-window/mw_r59_recovery-thread.card-spec.ts)

**DE** Nach einem erfolgreichen Run auf das Archiv darfst du 1 Programm aus deiner Ablage offen als Ersatzteil auf Rückholfaden legen, falls hier keines liegt.<br>
Das Ersatzteil ist nicht installiert und seine Fähigkeiten sind inaktiv.<br>
1 Aktion: Installiere das Ersatzteil mit 2 Credits Rabatt, mindestens für 0 Credits. Nutze diese Fähigkeit nur, wenn es vor Beginn dieses Zuges bereitgelegt wurde.<br>
Wenn Rückholfaden die Installation verlässt, lege sein verbliebenes Ersatzteil in deine Ablage.

**EN** After a successful run on Archives, you may place 1 program from your heap face up on Recovery Thread as a spare part if there is none here.<br>
The spare part is not installed and its abilities are inactive.<br>
1 action: Install the spare part, reducing its install cost by 2 credits, to a minimum of 0. Use this ability only if it was set aside before this turn began.<br>
When Recovery Thread leaves play, put its remaining spare part into your heap.

#### MW-R62 · Spindel S-2 / Spindle S-2

**Programm – ICE-Brecher** · Installation 4 · MU 1 · Stärke 2 · Common · [ID 1225](../../packages/cards/src/specs/maintenance-window/mw_r62_spindle-s-2.card-spec.ts)

**DE** Immer wenn du Hardware installierst, erhält Spindel S-2 bis Zugende +2 Stärke.<br>
1 Credit: Brich 1 Code-Tor-Subroutine.<br>
1 Credit: +1 Stärke für diese Begegnung.

**EN** Whenever you install a piece of hardware, Spindle S-2 gets +2 strength until the end of the turn.<br>
1 credit: Break 1 code gate subroutine.<br>
1 credit: +1 strength for this encounter.

#### MW-R78 · Prometheus

**Programm – ICE-Brecher** · Installation 12 · MU 3 · Stärke 5 · Rare · [ID 1322](../../packages/cards/src/specs/maintenance-window/mw_r78_prometheus.card-spec.ts)

**DE** 1 Credit: Brich 1 Subroutine eines beliebigen ICE.<br><br>
1 Credit: +2 Stärke für diese Begegnung.<br><br>
Hast du mit Prometheus sämtliche Subroutinen eines ICE gebrochen, lege am Ende dieser Begegnung 1 Verschleißmarker darauf.

**EN** 1 credit: Break 1 subroutine of any ice.<br><br>
1 credit: +2 strength for this encounter.<br><br>
If you used Prometheus to break every subroutine of a piece of ice, put 1 strain counter on that ice at the end of the encounter.

#### MW-R79 · Geisterstadt / Ghost Town

**Programm – Virus** · Installation 9 · MU 2 · Rare · [ID 1323](../../packages/cards/src/specs/maintenance-window/mw_r79_ghost-town.card-spec.ts)

**DE** Nach jedem erfolgreichen Archivrun erhält Geisterstadt 1 Virusmarker.<br><br>
Gib zu Beginn eines Runs auf ein anderes Fort beliebig viele Markerpaare aus. Pro Paar darfst du bei der Annäherung 1 ICE in diesem Run umgehen.

**EN** After each successful run on Archives, put 1 virus counter on Ghost Town.<br><br>
At the start of a run on another fort, spend any number of pairs of these counters. For each pair, you may bypass 1 piece of ice when approaching it during this run.

#### MW-R80 · Elster / Magpie

**Programm** · Installation 7 · MU 2 · Rare · [ID 1324](../../packages/cards/src/specs/maintenance-window/mw_r80_magpie.card-spec.ts)

**DE** Einmal pro Zug darfst du ein anderes eigenes installiertes Programm beim Trashen offen als Ersatzteil hier ablegen, höchstens 3 gleichzeitig. Zu Beginn deines Zuges darfst du 1 davon ohne Aktion für 3 Credits weniger installieren, mindestens für 0 Credits. Verlässt Elster die Installation, kommen die Teile in deine Ablage.

**EN** Once per turn, when another installed program you control is trashed, you may store it faceup on this card as a spare part, up to 3 at a time. At the start of your turn, you may install 1 of these programs without spending an action for 3 credits less, to a minimum of 0. If this card leaves play, put its spare parts into your heap.

### Hardware

#### MW-R11 · Aster B-3

**Hardware** · Installation 2 · MU-Bonus +1 · Common · [ID 668](../../packages/cards/src/specs/maintenance-window/mw_r11_buffer-core.card-spec.ts)

**DE** Du hast +1 MU.<br><br>
Wenn du Aster B-3 installierst, lege 3 Credits aus der Bank darauf.<br><br>
Du darfst diese Credits während Runs zum Bezahlen der Fähigkeiten deiner ICE-Brecher verwenden.

**EN** You have +1 MU.<br><br>
When you install Aster B-3, put 3 credits from the bank on it.<br><br>
You may use these credits during runs to pay for abilities of your icebreakers.

#### MW-R12 · Morrow M-4

**Hardware – Chip** · Installation 7 · MU-Bonus +4 · Common · [ID 640](../../packages/cards/src/specs/maintenance-window/mw_r12_memory-bank.card-spec.ts)

**DE** Du hast +4 MU.

**EN** You have +4 MU.

#### MW-R13 · Notfallwagen / Crash Cart

**Hardware** · Installation 2 · Uncommon · [ID 676](../../packages/cards/src/specs/maintenance-window/mw_r13_crash-cart.card-spec.ts)

**DE** 2 Credits: Verhindere 1 Netzwerkschaden.<br><br>
Überlastung: Während deines Runs, 1 Credit: Verhindere bis zu 3 Netzwerk- oder Fleischschaden.<br><br>
Wartung: 1 Aktion + 2 Credits.<br><br>
(Überlastungsmarker: keine aktiven Fähigkeiten.)

**EN** 2 credits: Prevent 1 Net damage.<br><br>
Overload: During your run, 1 credit: Prevent up to 3 Net or meat damage.<br><br>
Maintenance: 1 action + 2 credits.<br><br>
(Overload counter: no active abilities.)

#### MW-R14 · Vesper H-4

**Hardware** · Installation 4 · Handkartenlimit +4 · Uncommon · [ID 641](../../packages/cards/src/specs/maintenance-window/mw_r14_reserve-compartment.card-spec.ts)

**DE** Deine maximale Handgröße ist um 4 erhöht.<br><br>
Würdest du Netzwerkschaden erleiden, darfst du diese Hardware trashen, um bis zu 3 davon zu verhindern.

**EN** Your maximum hand size is increased by 4.<br><br>
When you would suffer Net damage, you may trash this hardware to prevent up to 3 of that damage.

#### MW-R15 · Wechselschacht / Hot-Plug Bay

**Hardware – Einzigartig** · Installation 5 · Rare · [ID 650](../../packages/cards/src/specs/maintenance-window/mw_r15_hot-plug-bay.card-spec.ts)

**DE** +1 maximale Handgröße.<br><br>
Überlastung: Direkt vor einer Begegnung mit gerezztem ICE in deinem Run: Installiere 1 Programm aus der Hand ohne zusätzliche Aktion. Zahle 3 Credits weniger, mindestens 0. Solange diese Karte überlastet ist, erhöht sie deine maximale Handgröße nicht.<br><br>
Wartung: 1 Aktion + 1 Credit.<br><br>
(Überlastungsmarker: keine aktiven Fähigkeiten.)

**EN** +1 maximum hand size.<br><br>
Overload: During your run, just before encountering rezzed ice: Install 1 program from your hand without an additional action. Pay 3 fewer credits, to a minimum of 0. While overloaded, this card does not increase your maximum hand size.<br><br>
Maintenance: 1 action + 1 credit.<br><br>
(Overload counter: no active abilities.)

#### MW-R16 · Phantomsender / Phantom Transmitter

**Hardware – Einzigartig** · Installation 3 · Rare · [ID 644](../../packages/cards/src/specs/maintenance-window/mw_r16_phantom-transmitter.card-spec.ts)

**DE** Zu Beginn eines Aufspürversuchs während deines Runs, vor den Zahlungen, darfst du Phantomsender als Kosten trashen: Beende den Aufspürversuch endgültig erfolglos.<br><br>
Auch bei aktivem Crash Space erlaubt; übergeht dessen automatischen Erfolg und zusätzlichen Tag. Keine Erfolgsfolgen dieses Aufspürversuchs.

**EN** At trace start during your run, before payments, you may trash Phantom Transmitter as a cost: End the trace with a final unsuccessful result.<br><br>
Allowed even with Crash Space active, overriding its automatic success and extra tag. No success effects of this trace occur.

#### MW-R34 · Briefkasten Null / Mailbox Zero

**Hardware** · Installation 0 · Common · [ID 689](../../packages/cards/src/specs/maintenance-window/mw_r34_mailbox-zero.card-spec.ts)

**DE** Deine maximale Handgröße ist um 1 erhöht.<br>
Überlastung: 1 Aktion: Ziehe 3 Karten.<br>
Wartung: 1 Aktion + 2 Credits: Entferne den Überlastungsmarker.<br><br>
(Überlastung: 1 Überlastungsmarker auf diese Karte; keine aktiven Fähigkeiten.)

**EN** Your maximum hand size is increased by 1.<br>
Overload: 1 action: Draw 3 cards.<br>
Maintenance: 1 action + 2 credits: Remove the overload counter.<br><br>
(Overload: 1 overload counter on this card; no active abilities.)

#### MW-R45 · Koffer für alle Fälle / Just-in-Case Kit

**Hardware** · Installation 0 · Uncommon · [ID 715](../../packages/cards/src/specs/maintenance-window/mw_r45_for-the-next-breakdown.card-spec.ts)

**DE** Lege bei Installation 2 Credits aus der Bank hierauf. Nutze sie nur für normale Wartungsaktionen deiner installierten Karten. Würdest du Fleischschaden erleiden, darfst du diese Hardware trashen, um 1 davon zu verhindern. Trashe sie sofort, sobald sie leer ist.

**EN** When you install this hardware, put 2 credits from the bank on it. Spend these credits only on normal maintenance actions of your installed cards. When you would suffer meat damage, you may trash this hardware to prevent 1 of that damage. Trash this hardware immediately when it has no credits left.

#### MW-R46 · Kestrel M-2

**Hardware** · Installation 4 · MU-Bonus +2 · Rare · [ID 716](../../packages/cards/src/specs/maintenance-window/mw_r46_kestrel-m-2.card-spec.ts)

**DE** +2 MU.<br>
1 Aktion: Wähle 1 eigenes offen installiertes Programm und 1 anderes Programm aus deiner Hand, das du nach der Rücknahme zulässig installieren und bezahlen kannst. Nimm das erste Programm auf die Hand und installiere das zweite. Bezahle die normalen Installationskosten; die Installation kostet keine weitere Aktion.

**EN** +2 MU.<br>
1 action: Choose 1 face-up installed program you control and 1 other program in your hand that you can legally install and pay for after returning the installed program to your hand. Return the first program to your hand and install the second. Pay its normal installation costs; the installation costs no additional action.

#### MW-R53 · Splitterfänger / Fragment Catcher

**Hardware** · Installation 2 · Handkartenlimit +2 · Uncommon · [ID 733](../../packages/cards/src/specs/maintenance-window/mw_r53_fragment-catcher.card-spec.ts)

**DE** +2 maximale Handgröße.<br><br>
Überlastung: Wenn du Netzwerk- oder Fleischschaden erleiden würdest, verhindere bis zu 2 davon.<br><br>
Wartung: 1 Aktion + 1 Credit.

**EN** +2 maximum hand size.<br><br>
Overload: When you would suffer Net or meat damage, prevent up to 2 of that damage.<br><br>
Maintenance: 1 action + 1 credit.

#### MW-R55 · Rückkanal / Return Channel

**Hardware** · Installation 3 · MU-Bonus +1 · Wiederkehrende Credits 2 · Uncommon · [ID 1216](../../packages/cards/src/specs/maintenance-window/mw_r55_return-channel.card-spec.ts)

**DE** Du hast +1 MU.<br><br>
Lege bei der Installation 2 Credits aus der Bank auf diese Karte.<br><br>
Fülle zu Beginn jedes deiner Züge den Creditvorrat auf dieser Karte aus der Bank auf 2 auf.<br><br>
Du darfst diese Credits nur zum Erhöhen deines Links bei Aufspürversuchen ausgeben.

**EN** You have +1 MU.<br><br>
When you install this card, put 2 credits from the bank on it.<br><br>
At the start of each of your turns, replenish the credits on this card from the bank to 2.<br><br>
You may spend these credits only to increase your link during traces.

#### MW-R65 · Sockeladapter K-2 / K-2 Socket Adapter

**Hardware** · Installation 1 · MU-Bonus +1 · Common · [ID 1231](../../packages/cards/src/specs/maintenance-window/mw_r65_k-2-socket-adapter.card-spec.ts)

**DE** Du hast +1 MU.<br>
1 Aktion: Lege 1 Hardware aus deiner Ablage offen als Ersatzteil auf diese Karte, falls hier kein Ersatzteil liegt.<br>
Das Ersatzteil ist nicht installiert und seine Fähigkeiten sind inaktiv.<br>
Solange hier ein Ersatzteil liegt, hast du +1 weitere MU.<br>
Wenn diese Karte die Installation verlässt, lege ihr Ersatzteil in deine Ablage.

**EN** You have +1 MU.<br>
1 action: Put 1 hardware from your heap face up on this card as a spare part if there is no spare part here.<br>
The spare part is not installed and its abilities are inactive.<br>
While there is a spare part here, you have +1 additional MU.<br>
When this card ceases to be installed, put its spare part into your heap.

#### MW-R66 · Puls L-2, Logikanalysator / Pulse L-2 Logic Analyzer

**Hardware** · Installation 1 · Uncommon · [ID 1232](../../packages/cards/src/specs/maintenance-window/mw_r66_pulse-l2-logic-analyzer.card-spec.ts)

**DE** 1 Aktion + 1 Credit: Wähle 1 installiertes ICE als Messziel dieser Karte und ersetze ihre bisherige Messung. Decke das Messziel auf, falls es ungerezzt ist.<br>
Bei deiner ersten Begegnung mit dem Messziel im nächsten von dir begonnenen Run verliert es für diese Begegnung 2 Stärke und die Messung endet.<br>
Am Ende dieses Runs endet die Messung auch ohne Begegnung.<br>
Wenn diese Karte oder das Messziel die Installation verlässt, endet die Messung.

**EN** 1 action + 1 credit: Choose 1 installed piece of ice as this card's measurement target, replacing its previous measurement. Expose the target if it is unrezzed.<br>
The first time you encounter the target during the next run you initiate, it gets −2 strength for that encounter and the measurement ends.<br>
The measurement ends at the end of that run even if you did not encounter the target.<br>
If this card or the target leaves play, the measurement ends.

#### MW-R67 · Pico T-5, Sortierkartusche / Pico T-5 Sorting Cartridge

**Hardware – Chip** · Installation 0 · Common · [ID 1236](../../packages/cards/src/specs/maintenance-window/mw_r67_pico-t-5-component-tester.card-spec.ts)

**DE** Wenn du diese Hardware installierst, sieh dir die obersten 4 Karten deines Stacks an. Du darfst 1 Hardwarekarte darunter vorzeigen und auf deine Hand nehmen. Lege die übrigen angesehenen Karten in beliebiger Reihenfolge unter deinen Stack.

**EN** When you install this hardware, look at the top 4 cards of your stack. You may reveal 1 hardware card from among them and add it to your hand. Put the remaining cards you looked at on the bottom of your stack in any order.

#### MW-R68 · Ungeeichter Prüfadapter / Uncalibrated Test Adapter

**Hardware – Zufall** · Installation 2 · Uncommon · [ID 1237](../../packages/cards/src/specs/maintenance-window/mw_r68_uncalibrated-test-adapter.card-spec.ts)

**DE** 0 Credits: Wähle 1 eigenen aktiven installierten ICE-Brecher und entscheide dich für +1 Stärke bis zum Ende dieser Begegnung oder einen W6-Wurf.<br>
Beim Wurf erhält er auf 1–3 keinen Bonus und auf 4–6 +3 Stärke bis zum Ende dieser Begegnung.<br>
Nutze diese Fähigkeit nur während einer ICE-Begegnung und höchstens einmal pro Run.

**EN** 0 credits: Choose 1 of your active installed icebreakers and choose either +1 strength until the end of this encounter or a roll of a six-sided die.<br>
If you roll, it gets no bonus on 1–3 and +3 strength until the end of this encounter on 4–6.<br>
Use this ability only during an encounter with ice and at most once per run.

#### MW-R75 · Sita Linkchip / Sita Link Chip

**Hardware – Chip / Basislink** · Installation 0 · Common · [ID 1255](../../packages/cards/src/specs/maintenance-window/mw_r75_diagnostic-chip.card-spec.ts)

**DE** 0 Credits: Basislink 1.<br>
2 Credits: +1 Link.<br>
Verwende bei jedem Aufspürversuch gegen dich nur 1 Basislink-Karte.

**EN** 0 credits: Base link 1.<br>
2 credits: +1 link.<br>
Use only 1 base link card for each trace attempt made against you.

#### MW-R81 · Lazarus IX

**Hardware – Deck** · Installation 11 · MU-Bonus +4 · Rare · [ID 1325](../../packages/cards/src/specs/maintenance-window/mw_r81_lazarus-ix.card-spec.ts)

**DE** +4 MU.<br><br>
Lege bei der Installation 3 Notstrommarker auf Lazarus IX.<br><br>
Entferne 1 Notstrommarker: Verhindere während eines Runs das Trashen eines deiner installierten Programme oder einer deiner installierten Hardwarekarten. Beende den Run.

**EN** +4 MU.<br><br>
When you install Lazarus IX, put 3 emergency power counters on it.<br><br>
Remove 1 emergency power counter: Prevent one of your installed programs or pieces of hardware from being trashed during a run. End the run.

#### MW-R82 · Die zweite Wirbelsäule / The Second Spine

**Hardware – Kybernetik – Einzigartig** · Installation 8 · Rare · [ID 1326](../../packages/cards/src/specs/maintenance-window/mw_r82_the-second-spine.card-spec.ts)

**DE** Zu Beginn deines Zuges darfst du ein Programm oder eine Hardwarekarte aus deiner Hand installieren, ohne eine Aktion auszugeben. Bezahle die üblichen Installationskosten.<br><br>
Überlastung: Unmittelbar nach dieser Installation erhältst du 1 zusätzliche Aktion.<br><br>
Wartung: 1 Aktion + 2 Credits.

**EN** At the start of your turn, you may install a program or piece of hardware from your hand without spending an action. Pay its normal install cost.<br><br>
Overload: Immediately after that installation, gain 1 additional action.<br><br>
Maintenance: 1 action + 2 credits.

### Ressource

#### MW-R17 · Ein paar gute Kunden / A Few Good Clients

**Ressource – Kontakt – Einzigartig** · Installation 4 · Common · [ID 625](../../packages/cards/src/specs/maintenance-window/mw_r17_service-retainer.card-spec.ts)

**DE** Erhalte zu Beginn jedes deiner Züge 1 Credit.

**EN** Gain 1 credit at the start of each of your turns.

#### MW-R18 · Die Stadt schläft nie / The City Never Sleeps

**Ressource** · Installation 3 · Common · [ID 634](../../packages/cards/src/specs/maintenance-window/mw_r18_night-desk.card-spec.ts)

**DE** Eine Aktion: Ziehe 2 Karten.

**EN** Spend an action: Draw 2 cards.

#### MW-R19 · Dr. Imanis Hinterhofwerkstatt / Dr. Imani’s Backstreet Workshop

**Ressource – Kontakt – Einzigartig** · Installation 4 · Uncommon · [ID 647](../../packages/cards/src/specs/maintenance-window/mw_r19_rig-doctor.card-spec.ts)

**DE** Das erste Programm, das du in jedem eigenen Zug aus deiner Hand installierst, kostet 3 Credits weniger, mindestens 0. Der Rabatt gilt über alle Exemplare zusammen nur einmal pro Zug.

**EN** The first program you install from your hand on each of your turns costs 3 credits less, to a minimum of 0. This discount applies only once across all copies each turn.

#### MW-R20 · Boxenteam / Pit Crew

**Ressource – Kontakt – Einzigartig** · Installation 2 · Uncommon · [ID 677](../../packages/cards/src/specs/maintenance-window/mw_r20_pit-crew.card-spec.ts)

**DE** Normale Wartung deiner anderen Karten kostet 1 Credit weniger, mindestens 1 Credit.<br>
Überlastung: 1 Aktion + 2 Credits: Entferne die Überlastungsmarker von genau 2 verschiedenen anderen eigenen installierten überlasteten Karten.<br>
Wartung: 1 Aktion + 2 Credits.<br>
(Überlastungsmarker: keine aktiven Fähigkeiten.)

**EN** Normal maintenance of your other cards costs 1 credit less, to a minimum of 1 credit.<br>
Overload: 1 action + 2 credits: Remove the overload counters from exactly 2 different other installed overloaded cards you control.<br>
Maintenance: 1 action + 2 credits.<br>
(Overload counter: no active abilities.)

#### MW-R21 · Vorschuss / Front Money

**Ressource – Einzigartig** · Installation 4 · Rare · [ID 651](../../packages/cards/src/specs/maintenance-window/mw_r21_front-money.card-spec.ts)

**DE** 1 Aktion: Erhalte 2 Credits.<br><br>
Überlastung: 1 Aktion: Erhalte 4 Credits, dann beginne einen Run zu normalen Kosten. Nur nutzbar, wenn der Run nach dem Gewinn legal und bezahlbar ist.<br><br>
Wartung: 1 Aktion + 3 Credits.<br><br>
(Überlastungsmarker: keine aktiven Fähigkeiten.)

**EN** 1 action: Gain 2 credits.<br><br>
Overload: 1 action: Gain 4 credits, then initiate a run at normal cost. Use only if that run is legal and affordable after the gain.<br><br>
Maintenance: 1 action + 3 credits.<br><br>
(Overload counter: no active abilities.)

#### MW-R22 · Du warst nie hier / You Were Never Here

**Ressource – Kontakt** · Installation 2 · Rare · [ID 678](../../packages/cards/src/specs/maintenance-window/mw_r22_alibi-contact.card-spec.ts)

**DE** Wenn du während deines Runs einen oder mehrere Tags erhältst, darfst du diese Ressource trashen, um genau 1 Tag zu entfernen.

**EN** When you receive one or more tags during your run, you may trash this resource to remove exactly 1 tag.

#### MW-R37 · Wieder am Netz / Back Online

**Ressource** · Installation 2 · Uncommon · [ID 694](../../packages/cards/src/specs/maintenance-window/mw_r37_back-online.card-spec.ts)

**DE** Unmittelbar nach deiner ersten abgeschlossenen normalen Wartungsaktion im eigenen Zug darfst du ohne zusätzliche Aktion einen Run beginnen. Nur einmal pro Zug über alle Exemplare.

**EN** Immediately after you complete your first normal maintenance action during your turn, you may start a run without spending an additional action. Use this ability only once per turn across all copies.

#### MW-R38 · Die Wände haben Ohren / The Walls Have Ears

**Ressource** · Installation 4 · Rare · [ID 698](../../packages/cards/src/specs/maintenance-window/mw_r38_the-walls-have-ears.card-spec.ts)

**DE** Nach einem erfolgreichen Run auf das Archiv, vor dem ersten Zugriff, darfst du auf sämtliche Zugriffe dieses Runs verzichten. Sieh dir stattdessen privat alle aktuellen Karten in HQ an und erhalte 2 Credits.

**EN** After a successful run on Archives, before the first access, you may forgo all accesses for that run. Instead, privately look at all cards currently stored in HQ and gain 2 credits.

#### MW-R47 · Lena zahlt pünktlich / Lena Pays on Time

**Ressource – Kontakt** · Installation 1 · Common · [ID 717](../../packages/cards/src/specs/maintenance-window/mw_r47_lena-pays-on-time.card-spec.ts)

**DE** Wenn du einen Run beginnst und auf Lena keine Credits liegen, lege 1 Credit aus der Bank auf sie. Zu Beginn deines Zuges nimm diesen Credit in deinen Vorrat, falls vorhanden.

**EN** When you start a run, if there are no credits on Lena, put 1 credit from the bank on her. At the start of your turn, take that credit into your credit pool, if present.

#### MW-R52 · Nachtapotheke / All-Night Pharmacy

**Ressource** · Installation 3 · Uncommon · [ID 732](../../packages/cards/src/specs/maintenance-window/mw_r52_all-night-pharmacy.card-spec.ts)

**DE** 1 Aktion + 1 Credit: Ziehe 3 Karten.<br>
Nachdem du zum ersten Mal in einem Zug mindestens 1 Schaden erlitten hast, darfst du 1 Karte ziehen.

**EN** 1 action + 1 credit: Draw 3 cards.<br>
After you suffer at least 1 damage for the first time each turn, you may draw 1 card.

#### MW-R54 · Offene Rechnung / An Open Tab

**Ressource** · Installation 2 · Rare · [ID 734](../../packages/cards/src/specs/maintenance-window/mw_r54_an-open-tab.card-spec.ts)

**DE** Wenn in deinem Zug erstmals einer deiner Runs erfolgreich wird, darfst du 1 Tag nehmen. Wenn du durch diese Fähigkeit 1 Tag erhältst, erhalte 4 Credits.

**EN** The first time one of your runs becomes successful during each of your turns, you may take 1 tag. If you receive 1 tag from this ability, gain 4 credits.

#### MW-R60 · Belegschaftskasse / Workers' Fund

**Ressource** · Installation 0 · Common · [ID 1222](../../packages/cards/src/specs/maintenance-window/mw_r60_workers-fund.card-spec.ts)

**DE** Wenn du diese Karte installierst, lege 8 Credits aus der Bank auf sie.<br>
1 Aktion: Nimm bis zu 3 Credits von dieser Karte in deinen Creditvorrat.<br>
Wenn keine Credits mehr auf dieser Karte liegen, trashe sie.

**EN** When you install this card, put 8 credits from the bank on it.<br>
1 action: Take up to 3 credits from this card and add them to your credit pool.<br>
When there are no credits left on this card, trash it.

#### MW-R63 · Reißleine / Ripcord

**Ressource – Verborgen** · Installation 0 · Common · [ID 1226](../../packages/cards/src/specs/maintenance-window/mw_r63_not-my-address.card-spec.ts)

**DE** Installiere diese Ressource verdeckt.<br>
Würdest du während eines Runs einen Tag erhalten, darfst du diese Ressource trashen. Vermeide dann 1 dieser Tags und beende den Run.

**EN** Install this resource face down.<br>
When you would receive a tag during a run, you may trash this resource. If you do, avoid 1 of those tags and end the run.

#### MW-R64 · Oskar Lehn, Teilekundler / Oskar Lehn, Parts Expert

**Ressource – Kontakt** · Installation 1 · Uncommon · [ID 1228](../../packages/cards/src/specs/maintenance-window/mw_r64_oskar-lehn-parts-expert.card-spec.ts)

**DE** Wenn du während deines Zuges erstmals ein Programm oder eine Hardware aus deiner Ablage oder von einer deiner offenen Ersatzteilablagen installierst, darfst du 1 Karte ziehen.

**EN** The first time you install a program or a piece of hardware from your heap or one of your face-up spare-parts areas during your turn, you may draw 1 card.

#### MW-R69 · Graumarkt am Ring / Ring Road Grey Market

**Ressource** · Installation 1 · Rare · [ID 1238](../../packages/cards/src/specs/maintenance-window/mw_r69_ring-road-grey-market.card-spec.ts)

**DE** 1 Aktion: Lege 1 Programm oder 1 Hardware aus deiner Hand offen als Ersatzteil hier ab (max. 1).<br>
Zu Beginn deines nächsten Zuges installiere es ohne Aktion mit 2 Credits Rabatt oder entferne es aus dem Spiel und erhalte 4 Credits.<br>
Verlässt diese Karte die Installation, kommt ihr Ersatzteil in deine Ablage.

**EN** 1 action: Place 1 program or hardware from your hand face up here as a spare part (limit 1).<br>
At the start of your next turn, install it for 2 credits less without spending an action, or remove it from the game and gain 4 credits.<br>
If this card leaves play, put its spare part into your heap.

#### MW-R71 · Werkstatt unter Gleis vier / Workshop Under Track Four

**Ressource** · Installation 3 · Rare · [ID 1242](../../packages/cards/src/specs/maintenance-window/mw_r71_workshop-under-track-four.card-spec.ts)

**DE** 1 Aktion: Lege 1 Hardwarekarte aus deiner Ablage offen als Ersatzteil auf diese Karte (max. 1).<br>
Zu Beginn deines Zuges darfst du das Ersatzteil ohne zusätzliche Aktion installieren. Senke dabei seine Installationskosten um 2 Credits, mindestens auf 0.<br>
Wenn diese Ressource die Installation verlässt, lege ihr Ersatzteil in deine Ablage.

**EN** 1 action: Set aside 1 piece of hardware from your heap face up on this resource as a spare part (limit 1).<br>
At the start of your turn, you may install the spare part without spending an additional action. Reduce its installation cost by 2 credits, to a minimum of 0.<br>
When this resource becomes uninstalled, put its spare part into your heap.

#### MW-R72 · Nuri Fenn, Teileprüfer / Nuri Fenn, Parts Inspector

**Ressource – Kontakt** · Installation 3 · Common · [ID 1244](../../packages/cards/src/specs/maintenance-window/mw_r72_nuri-fenn-parts-inspector.card-spec.ts)

**DE** 1 Aktion: Ziehe 2 Karten. Wirf danach 1 Karte deiner Wahl aus deiner Hand ab und erhalte 1 Credit.

**EN** 1 action: Draw 2 cards. Then discard 1 card of your choice from your hand and gain 1 credit.

#### MW-R77 · Fremdwartung / Third-Party Maintenance

**Ressource** · Installation 1 · Rare · [ID 1257](../../packages/cards/src/specs/maintenance-window/mw_r77_third-party-maintenance.card-spec.ts)

**DE** Unmittelbar nach Abschluss einer normalen Wartungsaktion darfst du diese Ressource trashen, um 2 Verschleißmarker auf 1 gerezztes ICE deiner Wahl zu legen.

**EN** Immediately after you complete a normal maintenance action, you may trash this resource to put 2 wear counters on 1 rezzed piece of ice of your choice.

#### MW-R83 · Dreibrücken / Three Bridges

**Ressource** · Installation 7 · Rare · [ID 1327](../../packages/cards/src/specs/maintenance-window/mw_r83_three-bridges.card-spec.ts)

**DE** Zu Beginn deines Zuges lege aus der Bank je 2 Credits auf die drei Felder HQ, F&E und Archiv dieser Karte. Nach einem erfolgreichen Run auf eines dieser Forts nimm alle Credits vom entsprechenden Feld. Entferne am Ende deines Zuges alle verbliebenen Credits von Dreibrücken.

**EN** At the start of your turn, place 2 credits from the bank on each of the HQ, R&D and Archives fields on Three Bridges. After a successful run on one of those forts, take all credits from the corresponding field. At the end of your turn, remove all remaining credits from Three Bridges.

### Vorbereitung

#### MW-R23 · Querverdrahtung / Crosswire

**Vorbereitung – Sabotage** · Spielkosten 2 · Common · [ID 680](../../packages/cards/src/specs/maintenance-window/mw_r23_crosswire.card-spec.ts)

**DE** Führe einen Run durch. Während dieses Runs hat jedes ICE, dem du begegnest, für die Dauer der jeweiligen Begegnung −1 Stärke.

**EN** Make a run. During that run, each piece of ice you encounter has −1 strength for the duration of that encounter.

#### MW-R24 · Auszahlung / Cashout

**Vorbereitung** · Spielkosten 0 · Common · [ID 681](../../packages/cards/src/specs/maintenance-window/mw_r24_cashout.card-spec.ts)

**DE** Wenn du Auszahlung spielst, entferne diese Karte aus dem Spiel.<br><br>
Führe einen Run auf HQ oder F&E durch.<br><br>
Wenn dieser Run auf HQ oder F&E erfolgreich ist, darfst du vor dem ersten Zugriff auf sämtliche Zugriffe dieses Runs, einschließlich zusätzlicher Zugriffe und Root-Zugriffe, verzichten und stattdessen 3 Credits erhalten.

**EN** When you play Cashout, remove this card from the game.<br><br>
Make a run on HQ or R&D.<br><br>
If this run is successful on HQ or R&D, before the first access you may forgo all accesses for this run, including additional accesses and accesses to root cards, and gain 3 credits instead.

#### MW-R25 · Für geleistete Dienste / For Services Rendered

**Vorbereitung** · Spielkosten 7 · Common · [ID 632](../../packages/cards/src/specs/maintenance-window/mw_r25_project-settlement.card-spec.ts)

**DE** Erhalte 12 Credits.

**EN** Gain 12 credits.

#### MW-R26 · Unter der Ladentheke / Under the Counter

**Vorbereitung** · Spielkosten 0 · Common · [ID 633](../../packages/cards/src/specs/maintenance-window/mw_r26_data-delivery.card-spec.ts)

**DE** Ziehe 2 Karten. Du darfst danach 1 Hardwarekarte aus deiner Hand vorzeigen. Tust du das, erhalte 1 Credit und ziehe 1 weitere Karte.

**EN** Draw 2 cards. You may then reveal 1 hardware card from your hand. If you do, gain 1 credit and draw 1 more card.

#### MW-R27 · Spurenverwischung / Cover Your Tracks

**Vorbereitung** · Spielkosten 0 · Common · [ID 643](../../packages/cards/src/specs/maintenance-window/mw_r27_cover-your-tracks.card-spec.ts)

**DE** Entferne bis zu 2 Tags.

**EN** Remove up to 2 tags.

#### MW-R28 · Nur noch eine Datei / Just One More File

**Vorbereitung** · Spielkosten 1 · Uncommon · [ID 682](../../packages/cards/src/specs/maintenance-window/mw_r28_data-sampling.card-spec.ts)

**DE** Wähle HQ oder F&E und führe einen Run auf dieses Datenfort durch. Wenn dieser Run auf dem gewählten Datenfort erfolgreich ist, greife auf 1 zusätzliche dort gespeicherte Karte zu.

**EN** Choose HQ or R&D and make a run on that data fort. If that run is successful on the chosen data fort, access 1 additional card stored there.

#### MW-R29 · Modulwechsel / Module Swap

**Vorbereitung** · Spielkosten 0 · Uncommon · [ID 653](../../packages/cards/src/specs/maintenance-window/mw_r29_module-swap.card-spec.ts)

**DE** Wähle ein eigenes offen installiertes Programm und ein Programm aus deiner Hand, das du nach Rücknahme des installierten Programms legal installieren und bezahlen kannst.<br><br>
Als zusätzliche Spielkosten nimm das gewählte installierte Programm auf die Hand. Installiere das gewählte Handprogramm ohne zusätzliche Aktion und bezahle seine normalen Installationskosten.

**EN** Choose a face-up installed program you control and a program in your hand that you can legally install and pay for after returning the installed program to your hand.<br><br>
As an additional play cost, return the chosen installed program to your hand. Install the chosen program from your hand without spending an additional action, paying its normal installation costs.

#### MW-R30 · Flankenangriff / Flanking Run

**Vorbereitung – Sabotage** · Spielkosten 2 · Rare · [ID 673](../../packages/cards/src/specs/maintenance-window/mw_r30_flanking-run.card-spec.ts)

**DE** Führe einen Run durch. Während dieses Runs erhöht sich der Creditpreis zum Rezzen von ICE auf dem gerade angegriffenen Datenfort um 1 für jedes andere Datenfort mit mindestens einem gerezzten ICE.

**EN** Make a run. During that run, the credit cost to rez ice on the data fort currently being run on is increased by 1 for each other data fort with at least one rezzed piece of ice.

#### MW-R31 · In dieser Reihenfolge / In This Order

**Vorbereitung** · Spielkosten 2 · Common · [ID 685](../../packages/cards/src/specs/maintenance-window/mw_r31_index-tampering.card-spec.ts)

**DE** Führe einen Run auf F&E durch. Wenn dieser Run auf F&E erfolgreich ist, sieh dir vor dem ersten Zugriff privat die obersten bis zu 3 Karten von F&E an und lege sie in beliebiger Reihenfolge oben auf F&E zurück. Danach finden die normalen Zugriffe einschließlich zusätzlicher Zugriffe und Root-Zugriffe statt. Diese Karte gewährt keinen zusätzlichen Zugriff.

**EN** Make a run on R&D. If that run is successful on R&D, privately look at the top up to 3 cards of R&D before the first access and put them back on top of R&D in any order. Then resolve accesses normally, including additional accesses and root accesses. This card does not grant any additional accesses.

#### MW-R35 · Bis es raucht / Until It Smokes

**Vorbereitung** · Spielkosten 1 · Rare · [ID 692](../../packages/cards/src/specs/maintenance-window/mw_r35_until-it-smokes.card-spec.ts)

**DE** Beginne einen Run auf HQ oder F&E. Ist er auf dem gewählten Fort erfolgreich und hast du während dieses Runs bis zu seinem Erfolg mindestens 1 eigene installierte Karte durch ihre reguläre Fähigkeit überlastet, greife auf 2 zusätzliche dort gespeicherte Karten zu.

**EN** Make a run on HQ or R&D. If that run is successful on the chosen data fort and, during that run up to the point of success, you overloaded at least 1 of your installed cards using its own normal ability, access 2 additional cards stored there.

#### MW-R36 · Falsch zugestellt / Wrong Address

**Vorbereitung – Sabotage** · Spielkosten 0 · Common · [ID 693](../../packages/cards/src/specs/maintenance-window/mw_r36_wrong-address.card-spec.ts)

**DE** Nur spielbar, wenn die Korp mindestens 2 Credits hat und mindestens 1 ihrer installierten ICE ungerezzt ist.<br>
Die Korp verliert 2 Credits. Du erhältst 2 Credits.

**EN** Play only if the Corp has at least 2 credits and at least 1 unrezzed piece of installed ice.<br>
The Corp loses 2 credits. You gain 2 credits.

#### MW-R48 · Nur eine Kleinigkeit / Just a Small Favor

**Vorbereitung** · Spielkosten 0 · Common · [ID 718](../../packages/cards/src/specs/maintenance-window/mw_r48_just-a-small-favor.card-spec.ts)

**DE** Erhalte 1 Credit und ziehe 1 Karte. Du darfst 1 eigene installierte überlastete Karte kostenlos warten.

**EN** Gain 1 credit and draw 1 card. You may then remove the overload counter from one installed card you own and control at no cost.

#### MW-R49 · Das lag hier noch / Look What Turned Up

**Vorbereitung** · Spielkosten 0 · Common · [ID 719](../../packages/cards/src/specs/maintenance-window/mw_r49_look-what-turned-up.card-spec.ts)

**DE** Ziehe 2 Karten. Danach darfst du 1 Programm oder 1 Hardware aus deiner Hand installieren. Bezahle die normalen Installationskosten; die Installation kostet keine zusätzliche Aktion.

**EN** Draw 2 cards. Then you may install 1 program or 1 piece of hardware from your hand. Pay the normal installation costs; this installation costs no additional action.

#### MW-R50 · Bezahlter Stresstest / Paid Stress Test

**Vorbereitung** · Spielkosten 0 · Common · [ID 730](../../packages/cards/src/specs/maintenance-window/mw_r50_paid-stress-test.card-spec.ts)

**DE** Erleide 2 Netzwerkschaden.<br>
Erhalte 5 Credits.

**EN** Suffer 2 net damage.<br>
Gain 5 credits.

#### MW-R51 · Durch die Funken / Through the Sparks

**Vorbereitung** · Spielkosten 0 · Rare · [ID 731](../../packages/cards/src/specs/maintenance-window/mw_r51_through-the-sparks.card-spec.ts)

**DE** Als zusätzliche Spielkosten erleide 1 unverhinderbaren Netzwerkschaden.<br>
Wähle HQ oder F&E und starte einen Run auf dieses Datenfort.<br>
Wenn dieser Run auf dem gewählten Datenfort erfolgreich ist, greife auf 2 zusätzliche dort gespeicherte Karten zu.

**EN** As an additional cost to play this card, suffer 1 unpreventable net damage.<br>
Choose HQ or R&D and make a run on that data fort.<br>
If that run is successful on the chosen data fort, access 2 additional cards stored there.

#### MW-R56 · Einen Schritt voraus / One Step Ahead

**Vorbereitung** · Spielkosten 1 · Common · [ID 1217](../../packages/cards/src/specs/maintenance-window/mw_r56_one-step-ahead.card-spec.ts)

**DE** Ziehe 3 Karten.<br>
Du darfst 1 Tag entfernen.

**EN** Draw 3 cards.<br>
You may remove 1 tag.

#### MW-R61 · Hat noch Restwert / Still Worth Something

**Vorbereitung** · Spielkosten 0 · Common · [ID 1224](../../packages/cards/src/specs/maintenance-window/mw_r61_still-worth-something.card-spec.ts)

**DE** Als zusätzliche Spielkosten trashe 1 deiner installierten Hardwarekarten.<br>
Erhalte 4 Credits.<br>
Ziehe 1 Karte.

**EN** As an additional cost to play this prep, trash 1 of your installed hardware cards.<br>
Gain 4 credits.<br>
Draw 1 card.

#### MW-R70 · Frisch zusammengesteckt / Freshly Rigged

**Vorbereitung – Doppelt** · Spielkosten 1 · Rare · [ID 1240](../../packages/cards/src/specs/maintenance-window/mw_r70_freshly-rigged.card-spec.ts)

**DE** Gib 1 zusätzliche Aktion aus, um diese Karte zu spielen.<br>
Installiere 1 Programm oder 1 Hardware aus deiner Hand zu den normalen Installationskosten ohne zusätzliche Aktion. Führe anschließend einen Run auf HQ oder F&E durch. Bei Erfolg greifst du auf 2 zusätzliche Karten im angegriffenen Datenfort zu.

**EN** As an additional cost to play this card, spend 1 action.<br>
Install 1 program or 1 piece of hardware from your hand, paying its normal installation costs without spending an additional action. Then make a run on HQ or R&D. If successful, access 2 additional cards at the attacked data fort.

#### MW-R73 · Ersatzteilkatalog / Spare Parts Catalogue

**Vorbereitung** · Spielkosten 1 · Uncommon · [ID 1247](../../packages/cards/src/specs/maintenance-window/mw_r73_spare-parts-catalogue.card-spec.ts)

**DE** Durchsuche deinen Stack nach bis zu 2 Hardwarekarten mit unterschiedlichen Namen. Zeige sie vor und nimm sie auf die Hand. Mische deinen Stack. Du darfst 1 davon ohne zusätzliche Aktion zu normalen Kosten installieren.

**EN** Search your stack for up to 2 pieces of hardware with different names. Reveal them and add them to your hand. Shuffle your stack. You may install 1 of them at normal cost without spending another action.

#### MW-R74 · Wo ist die Lieferung? / Where’s the Shipment?

**Vorbereitung – Sabotage** · Spielkosten 0 · Uncommon · [ID 1248](../../packages/cards/src/specs/maintenance-window/mw_r74_wheres-the-shipment.card-spec.ts)

**DE** Führe einen Run durch. Erhalte bei Erfolg 2 Credits. Du darfst dann 1 offenes Ersatzteil einer beliebigen Seite verwerten, um 1 zusätzlichen Credit zu erhalten. Lege das Teil offen ins Archiv beziehungsweise in die Runner-Ablage. Das zählt nicht als Trashen.

**EN** Make a run. If successful, gain 2 credits. Then you may salvage 1 face-up spare part from either side, on any fort or in a score area, to gain 1 additional credit. Put that part face up in its owner’s Archives or heap without trashing it.

#### MW-R76 · Materialprobe / Material Sample

**Vorbereitung** · Spielkosten 0 · Common · [ID 1256](../../packages/cards/src/specs/maintenance-window/mw_r76_material-sample.card-spec.ts)

**DE** Wähle ein Fort und beginne einen Run auf dieses Fort. Ist der Run dort erfolgreich, darfst du vor den Zugriffen deinen Stack nach 1 Hardwarekarte mit Installationskosten von höchstens 2 Credits durchsuchen und sie kostenlos installieren. Mische deinen Stack nach der Suche.

**EN** Choose a data fort and make a run on it. If the run is successful on that fort, before accessing cards you may search your stack for 1 piece of hardware with an installation cost of 2 or less and install it for free. If you search, shuffle your stack afterwards.
