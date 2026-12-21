# Chrysalid Matrix · Spoilerliste

[Alle Sets](README.md) · [Legende](README.md#legende) · 74 Karten · 74 registriert · 0 nur in der Quelle

Chrysalid Matrix v1.1e2 von Skipper Pickle, 1998–2003, korrigiert 2011. Die Nummern entsprechen den aufgedruckten Nummern der Korp- und Runner-Karten.

Alle 74 Karten sind spielbar. Die verlinkten CardSpecs führen die deutschen und englischen NETGRID-Regeltexte. Die PDF-Angaben bezeichnen die Position im Original.

**[Korp (37)](#korp)** · [Agenda (3)](#agenda) · [Node (11)](#node) · [Upgrade (4)](#upgrade) · [ICE (12)](#ice) · [Operation (7)](#operation)

**[Runner (37)](#runner)** · [Programm (11)](#programm) · [Hardware (6)](#hardware) · [Ressource (12)](#ressource) · [Prep (8)](#prep)

## Korp

[Original-PDF · Korp](../source/PrivateScans/expansions/chrysalid-matrix/originals/Netrunner-1_1e2-Chrysalid-Matrix-VO-Corpo.pdf) · 37 von 37 Karten registriert

### Agenda

#### CM-C001 · Projekt Metaframe / Project Metaframe

**Agenda – Gray Ops** · Entwicklungsbedarf 3 · Agendapunkte 2 · Common · [ID 1001](../../packages/cards/src/specs/chrysalid-matrix/cm_c001_project-metaframe.card-spec.ts) · **Spielbar** · PDF S. 1 · Zeile 1 · Spalte 1

**DE** Wenn du diese Agenda wertest, wähle ein Fort.<br>
[X]: Im nächsten Zug des Runners erhalten alle ICE an diesem Fort +1 Stärke. X ist die Anzahl der ICE an diesem Fort. Nutze diese Fähigkeit nur am Ende deines Zuges.

**EN** Choose a fort when you score Project Metaframe.<br>
[X]: During Runner’s next turn, all pieces of ice on that fort get +1 strength. X is the number of pieces of ice on that fort. Use this ability only at the end of your turn.

#### CM-C002 · Wartung am kritischen Pfad / Critical Path Maintenance

**Agenda – Gray Ops** · Entwicklungsbedarf 4 · Agendapunkte 1 · Rare · [ID 1002](../../packages/cards/src/specs/chrysalid-matrix/cm_c002_critical-path-maintenance.card-spec.ts) · **Spielbar** · PDF S. 1 · Zeile 1 · Spalte 2

**DE** Gib eine Aktion aus oder zahle [4]. Zahle außerdem [2] und 1 Agendapunkt, wirf eine zufällige Karte aus dem HQ ab und senke dein Handkartenlimit dauerhaft um 1. Suche in F&E eine Karte, nimm sie ins HQ und mische F&E. Nutze diese Fähigkeit nur, wenn dein Handkartenlimit mindestens 1 beträgt.

**EN** Spend an action or pay [4]. Also pay [2] and 1 agenda point, discard a random card from HQ and permanently reduce your hand size by 1. Search R&D for a card, put it in HQ and shuffle R&D. Use only if your hand size is at least 1.

#### CM-C003 · Tresor für Notfallpläne / Contingency Plans Storage Vault

**Agenda – Asset** · Entwicklungsbedarf 4 · Agendapunkte 2 · Uncommon · [ID 1003](../../packages/cards/src/specs/chrysalid-matrix/cm_c003_contingency-plans-storage-vault.card-spec.ts) · **Spielbar** · PDF S. 1 · Zeile 1 · Spalte 3

**DE** Wenn du diese Agenda wertest, darfst du für jeden überschüssigen Entwicklungsmarker eine Operation im Archiv suchen oder aus dem HQ wählen. Zeige sie dem Runner und lege sie verdeckt auf diese Agenda. Du darfst diese Operationen wie aus dem HQ spielen.

**EN** When you score this agenda, for each excess advancement counter you may search Archives for an operation or choose one from HQ. Show it to Runner and place it face down here. You may play operations on this agenda as if stored in HQ.

### Node

#### CM-C004 · Hirnriss / Lobe Yank

**Node – Ambush / Virus** · Rez 0 · Trashkosten 0 · Uncommon · [ID 1004](../../packages/cards/src/specs/chrysalid-matrix/cm_c004_lobe-yank.card-spec.ts) · **Spielbar** · PDF S. 1 · Zeile 2 · Spalte 1

**DE** Greift der Runner auf diese Karte zu, gib ihm einen Hirnrissmarker, auch wenn diese Karte nicht installiert ist. Ignoriere diesen Effekt bei Zugriffen aus dem Archiv. Greift der Runner aus F&E auf diese Karte zu, muss er sie dir zeigen.<br>
Jeder Hirnrissmarker verursacht zu Beginn jedes Runs 1 Hirnschaden. Entferne am Ende des Zuges alle Hirnrissmarker.

**EN** If Runner accesses Lobe Yank, give Runner a Yank counter, even if Lobe Yank is not installed. Ignore this effect if Runner accesses Lobe Yank from the Archives. If Lobe Yank is accessed from R&D, Runner must show it to you. Each Yank counter does 1 brain damage at the start of each run. Remove all Yank counters at the end of the turn.

#### CM-C005 · Verstrickung / Tangled Web

**Node – Ambush / Virus** · Rez 0 · Trashkosten 0 · Uncommon · [ID 1005](../../packages/cards/src/specs/chrysalid-matrix/cm_c005_tangled-web.card-spec.ts) · **Spielbar** · PDF S. 1 · Zeile 2 · Spalte 2

**DE** Beim Zugriff erhält der Runner 1 Verstrickungsmarker, auch wenn diese Karte nicht installiert ist. Ignoriere den Effekt im Archiv. Bei Zugriff aus F&E muss der Runner sie dir zeigen.<br>
Jeder Verstrickungsmarker verursacht zu Beginn jedes Runs 3 Netzwerkschaden. Entferne alle Verstrickungsmarker am Zugende.

**EN** If Runner accesses Tangled Web, give Runner a Tangle counter, even if Tangled Web is not installed. Ignore this effect if Runner accesses Tangled Web from the Archives. If Tangled Web is accessed from R&D, Runner must show it to you. Each Tangle counter does 3 Net damage at the start of each run. Remove all Tangle counters at the end of the turn.

#### CM-C006 · Gezielte Obsoleszenz / Targeted Obsolescence

**Node – Ambush / Virus** · Rez 0 · Trashkosten 0 · Uncommon · [ID 1006](../../packages/cards/src/specs/chrysalid-matrix/cm_c006_targeted-obsolescence.card-spec.ts) · **Spielbar** · PDF S. 1 · Zeile 2 · Spalte 3

**DE** Beim Zugriff darfst du dem Runner für [2] 1 Obsoleszenzmarker geben, auch wenn diese Karte nicht installiert ist. Ignoriere den Effekt im Archiv. Bei Zugriff aus F&E muss er sie dir zeigen.<br>
Für je 2 Obsoleszenzmarker hat der Runner 1 MU weniger.<br>
Runner, 1 Aktion + [4]: Entferne 1 Obsoleszenzmarker.

**EN** When Runner accesses Targeted Obsolescence, you may pay [2] to give Runner an Obsolescence counter, even if Targeted Obsolescence is not installed. Ignore this effect if Runner accesses Targeted Obsolescence from the Archives. If Targeted Obsolescence is accessed from R&D, Runner must show it to you. Every two Obsolescence counters reduce Runner’s MU by 1. Runner may take an action to pay [4] to remove an Obsolescence counter.

#### CM-C007 · Hintergrundanalyse / Background Profiler

**Node – Gray Ops** · Rez 0 · Trashkosten 2 · Uncommon · [ID 1007](../../packages/cards/src/specs/chrysalid-matrix/cm_c007_background-profiler.card-spec.ts) · **Spielbar** · PDF S. 1 · Zeile 3 · Spalte 1

**DE** Du kannst diese Karte nur rezzen, wenn der Runner getaggt ist.<br>
[5]: Gib dem Runner einen Tag. Nutze diese Fähigkeit nur, wenn der Runner getaggt ist.<br>
A: Exponiere eine verborgene Ressource.

**EN** You cannot rez Background Profiler unless Runner is tagged.<br>
[5]: Give Runner a tag. You cannot use this ability unless Runner is tagged.<br>
A: Expose a hidden resource.

#### CM-C008 · Golden-Master-Sicherung / Golden Master Security

**Node – Asset** · Rez 0 · Trashkosten 2 · Common · [ID 1008](../../packages/cards/src/specs/chrysalid-matrix/cm_c008_golden-master-security.card-spec.ts) · **Spielbar** · PDF S. 1 · Zeile 3 · Spalte 2

**DE** Du darfst diese Karte rezzen, wenn der Runner versucht, ein ICE zu trashen.<br>
[3]: Verhindere, dass der Runner das installierte ICE trasht. Nutze diese Fähigkeit nur bei einem solchen Versuch im Zug des Runners und nur einmal pro Versuch.<br>
A, [1]: Suche im Archiv ein ICE, zeige es dem Runner und nimm es ins HQ.

**EN** You may rez Golden Master Security whenever Runner attempts to trash a piece of ice.<br>
[3]: Prevent a piece of installed ice from being trashed. Use this ability only during Runner’s turn, only when Runner attempts to trash that piece of ice, and only once per attempt.<br>
A, [1]: Search the Archives for any ice card, show it to Runner, and store it in HQ.

#### CM-C009 · Verzahnte Datensicherung / Interleaved Data Integrity

**Node** · Rez 1 · Trashkosten 0 · Common · [ID 1009](../../packages/cards/src/specs/chrysalid-matrix/cm_c009_interleaved-data-integrity.card-spec.ts) · **Spielbar** · PDF S. 1 · Zeile 3 · Spalte 3

**DE** Der Runner muss für jede Node, die er trasht, zusätzlich zu allen anderen Kosten [1] zahlen. Das gilt auch für diese Node.

**EN** Runner must pay [1], in addition to any other costs, to trash each node, including this one.

#### CM-C010 · Gestalt im Schatten / Figure in the Shadows

**Node – Asset** · Rez 1 · Trashkosten 2 · Common · [ID 1010](../../packages/cards/src/specs/chrysalid-matrix/cm_c010_figure-in-the-shadows.card-spec.ts) · **Spielbar** · PDF S. 2 · Zeile 1 · Spalte 1

**DE** T: Wähle einen Sysop aus dem HQ, dessen Installation und Rez du bezahlen kannst. Installiere ihn in einem zulässigen Fort und rezze ihn. Du darfst diese Fähigkeit zu Beginn eines Runs nutzen.<br>
A, [2]: Derezze einen gerezzten Sysop und verschiebe ihn in ein anderes bestehendes Fort, in dem du ihn installieren darfst. Dann darfst du ihn rezzen.

**EN** T: Choose from HQ a sysop for which you can pay for installing and rezzing it, install it in a fort it can be installed in, and rez it. You may use this ability at the start of a run.<br>
A, [2]: Choose a rezzed sysop, derez it, and move it to any other existing fort it can be installed in. You may then rez that sysop.

#### CM-C011 · Die Faust im Glas / A fist in the Jar

**Node – Ambush / Unique** · Rez 2 · Trashkosten 0 · Rare · [ID 1011](../../packages/cards/src/specs/chrysalid-matrix/chrysalid_matrix_cm-c011_a-fist-in-the-jar.card-spec.ts) · **Spielbar** · PDF S. 2 · Zeile 1 · Spalte 2

**DE** Greift der Runner auf diese installierte Karte zu, lege einen Glasmarker in ihr Fort, falls noch kein Fort einen hat. Der Runner darf Runs nur auf das markierte Fort durchführen. Entferne bei einem erfolgreichen Run auf dieses Fort alle Glasmarker aus dem Spiel.<br>
Jede einzigartige Karte darf nur einmal im Spiel sein. Trashe alle Kopien bis auf eine.

**EN** When Runner accesses this installed card, place a Jar counter in its fort if no fort has one. Runner may run only on the marked fort. On a successful run there, remove all Jar counters from the game.<br>
Only one unique card per title may be in play. Trash all extra copies.

#### CM-C012 · Krumz’ Braut / Bride of Krumz

**Node – AI** · Rez 2 · Trashkosten 3 · Common · [ID 1012](../../packages/cards/src/specs/chrysalid-matrix/cm_c012_bride-of-krumz.card-spec.ts) · **Spielbar** · PDF S. 2 · Zeile 1 · Spalte 3

**DE** Lege beim Rezzen dieser Karte [1] aus der Bank darauf. Verwende diesen Credit nur für Traces. Wenn du ihn ausgibst, ersetze ihn zu Beginn deines nächsten Zuges aus der Bank. Alle ICE, bei denen jede Subroutine einen Trace auslöst, erhalten +1 Stärke.

**EN** Put [1] from the bank on Bride of Krumz when you rez it. Use this bit only to pay for traces. If you use this bit, replace it from the bank at the start of your next turn. All ice that has only subroutines that trace gets +1 strength.

#### CM-C013 · Stadtgespräch / Word on the Street

**Node – Gray Ops / Unique** · Rez 3 · Trashkosten 2 · Rare · [ID 1013](../../packages/cards/src/specs/chrysalid-matrix/cm_c013_word-on-the-street.card-spec.ts) · **Spielbar** · PDF S. 2 · Zeile 2 · Spalte 1

**DE** Der Runner muss zusätzlich zu allen anderen Kosten [2] zahlen, um Ressourcen zu installieren. Ignoriere diesen Effekt, solange der Runner nicht getaggt ist.<br>
Jede einzigartige Karte darf nur einmal im Spiel sein. Trashe alle Kopien bis auf eine.

**EN** Runner must pay [2], in addition to any other costs, to install resources. Ignore this effect unless Runner is tagged.<br>
Only one unique card of a particular name can be in play at a time. If for some reason more than one is in play, trash all but one.

#### CM-C014 · Abteilung für glaubhafte Dementis / Department of Plausible Deniability

**Node – Gray Ops** · Rez X · Trashkosten 4 · Rare · [ID 1014](../../packages/cards/src/specs/chrysalid-matrix/cm_c014_department-of-plausible-deniability.card-spec.ts) · **Spielbar** · PDF S. 2 · Zeile 2 · Spalte 2

**DE** Wenn der Runner dir schlechte Publicity geben würde, darfst du diese Karte für [1] statt [3] rezzen.<br>
[1], trashe einen gerezzten Sysop: Verhindere 1 Punkt schlechte Publicity, den der Runner dir gerade geben würde.<br>
A, [1]: Suche im Archiv ein Upgrade, zeige es dem Runner und nimm es ins HQ.

**EN** When Runner would give you Bad Publicity, you may rez this card for [1] instead of [3].<br>
[1], trash a rezzed sysop: Prevent 1 Bad Publicity point Runner is about to give you.<br>
A, [1]: Search Archives for an upgrade, show it to Runner and put it in HQ.

### Upgrade

#### CM-C015 · Mother Hen

**Upgrade** · Rez 1 · Trashkosten 2 · Uncommon · [ID 1015](../../packages/cards/src/specs/chrysalid-matrix/cm_c015_mother-hen.card-spec.ts) · **Spielbar** · PDF S. 2 · Zeile 2 · Spalte 3

**DE** Installiere Mother Hen nur in F&E oder HQ.<br>
Alle in diesem Fort gespeicherten Nodes und Upgrades haben +2 Trashkosten, auch während des Runs, in dem Mother Hen getrasht wird.

**EN** Install Mother Hen only in R&D or HQ.<br>
All nodes and upgrades stored in this fort get +2 trash cost, even during the run in which Mother Hen is trashed.

#### CM-C016 · lady@butterfield.bm

**Upgrade – Sysop** · Rez 2 · Trashkosten 3 · Rare · [ID 1016](../../packages/cards/src/specs/chrysalid-matrix/cm_c016_lady-butterfield.card-spec.ts) · **Spielbar** · PDF S. 2 · Zeile 3 · Spalte 1

**DE** Installiere lady@butterfield.bm nur in HQ.<br>
Nimm zu Beginn jedes deiner Züge bis zu 2 Credits von lady@butterfield.bm in deinen Creditpool, falls Credits auf ihr liegen.<br>
Wenn dich ein Runner-Karteneffekt zwingt, Credits aus deinem Creditpool zu verlieren, lege ebenso viele Credits aus der Bank auf lady@butterfield.bm.<br>
1 Aktion: Lege für je volle 5 Credits in deinem Creditpool 1 Credit aus der Bank auf lady@butterfield.bm.

**EN** Install lady@butterfield.bm only in HQ.<br>
Take up to 2 credits from lady@butterfield.bm, if it has any credits, at the start of each of your turns.<br>
If a Runner card effect forces you to lose credits from your credit pool, put an equal number of credits from the bank on lady@butterfield.bm.<br>
1 action: For every 5 credits in your credit pool, put 1 credit from the bank on lady@butterfield.bm.

#### CM-C017 · Remote Retinal Scan

**Upgrade – Hinterhalt** · Rez 3 · Trashkosten 1 · Common · [ID 1017](../../packages/cards/src/specs/chrysalid-matrix/chrysalid_matrix_cm-c017_remote-retinal-scan.card-spec.ts) · **Spielbar** · PDF S. 2 · Zeile 3 · Spalte 2

**DE** Wenn der Runner auf Remote Retinal Scan zugreift, darf er bis zum Ende dieses Zuges keinen weiteren Run auf dieses Fort beginnen.

**EN** If Runner accesses Remote Retinal Scan, Runner may not run on this fort for the remainder of the turn.

#### CM-C018 · Berlin City Grid

**Upgrade – Region** · Rez 3 · Trashkosten 1 · Rare · [ID 1018](../../packages/cards/src/specs/chrysalid-matrix/cm_c018_berlin-city-grid.card-spec.ts) · **Spielbar** · PDF S. 2 · Zeile 3 · Spalte 3

**DE** [4], trashe eine in oder an diesem Fort installierte Karte: Lege 1 Entwicklungsmarker auf eine Karte in diesem Fort, die entwickelt werden kann.<br>
<br>
Rezze eine Region, wenn du sie installierst. Installiere eine Region nur, wenn du ihre Rezkosten bezahlen kannst. In jedem Fort darf nur eine Region installiert sein. Trashe ältere Regionen.

**EN** [4], trash a card installed in or on this fort: Put an advancement counter on a card in this fort that can be advanced.<br><br>
Rez a region when you install it. Install a region only if you can pay to rez it. Only one region may be installed in each fort. Trash older ones.

### ICE

#### CM-C019 · Deus ex Machina / Deus Ex Machina

**ICE – Code Gate / Random** · Rez 0 · Stärke 0 · Rare · [ID 1019](../../packages/cards/src/specs/chrysalid-matrix/cm_c019_deus-ex-machina.card-spec.ts) · **Spielbar** · PDF S. 3 · Zeile 1 · Spalte 1

**DE** Zahle beim Rezzen [X] und lege X Deus-Marker auf dieses ICE. X muss größer als 1 sein. Entferne nach jeder Begegnung einen davon. Kannst du das nicht, trashe dieses ICE. Das lässt sich nicht verhindern.<br>
Wirf zu Beginn jeder Begegnung X Würfel. Bei mindestens einer 1 oder 2 endet der Run.<br>
→ Zahle [1], um den Run zu beenden.

**EN** When you rez Deus Ex Machina, pay [X] to put X Deus counters on it. X must be greater than 1. Remove a Deus counter after each encounter with Deus Ex Machina. If you cannot, trash Deus Ex Machina; that trashing cannot be prevented. At the start of each encounter with Deus Ex Machina, roll X dice. If you rolled at least a 1 or a 2 in this way, end the run.<br>
→ Pay [1] to end the run.

#### CM-C020 · Hekate / Hecate

**ICE – X / Random** · Rez 4 · Stärke 3 · Common · [ID 1020](../../packages/cards/src/specs/chrysalid-matrix/cm_c020_hecate.card-spec.ts) · **Spielbar** · PDF S. 3 · Zeile 1 · Spalte 2

**DE** Solange X nicht festgelegt ist, steht X für das Schlüsselwort Code Gate. Wirf zu Beginn jeder Begegnung mit Hekate einen Würfel. Bei 1 oder 2 steht X für Sentry. Bei 3 oder 4 steht X für Wall. Bei 5 oder 6 steht X für Code Gate.<br>
→ Beende den Run.

**EN** If X is not defined, then X is the keyword code gate. At the start of each encounter with Hecate, roll a die. On a 1 or 2, X is the keyword sentry. On a 3 or 4, X is the keyword wall. On a 5 or 6, X is the keyword code gate.<br>
→ End the run.

#### CM-C021 · Chinesische Fingerfalle / Chinese Finger Puzzle

**ICE – Code Gate** · Rez 5 · Stärke 3 · Uncommon · [ID 1021](../../packages/cards/src/specs/chrysalid-matrix/cm_c021_chinese-finger-puzzle.card-spec.ts) · **Spielbar** · PDF S. 3 · Zeile 1 · Spalte 3

**DE** Lege bei jedem Rez 2 Rätselmarker auf dieses ICE. Jeder senkt die Stärke seines Trägers um 1.<br>
Passiert der Runner dieses ICE, entferne hier 1 Rätselmarker. Lege 1 auf einen dabei genutzten Icebreaker, falls möglich, außer der Runner zahlt 3 Credits oder verzichtet auf seine nächste Aktion.<br>
Ohne Rätselmarker wird dieses ICE getrasht. Das lässt sich nicht verhindern.<br>
→ Beende den Run.

**EN** On each rez, put 2 Puzzle counters here.<br>
Each Puzzle counter gives its host −1 strength.<br>
On a successful pass, remove 1 Puzzle counter here. Put 1 on an icebreaker used in the encounter, if any, unless the Runner pays 3 credits or forgoes their next action.<br>
No Puzzle counters: Trash this ice (cannot be prevented).<br>
→ End the run.

#### CM-C022 · Drehkreuz / Turnstile

**ICE – Code Gate** · Rez 3 · Stärke 0 · Common · [ID 1022](../../packages/cards/src/specs/chrysalid-matrix/cm_c022_turnstile.card-spec.ts) · **Spielbar** · PDF S. 3 · Zeile 2 · Spalte 1

**DE** Ignoriere bei Drehkreuz alle Effekte und Marker, die seine Stärke erhöhen. Behandle Drehkreuz für alle anderen Effekte und Marker so, als hätte es zusätzlich die Schlüsselwörter Wall und Sentry. Bricht der Runner alle Subroutinen von Drehkreuz und passiert es erfolgreich, erhalte [1].<br>
→ Beende den Run.

**EN** On Turnstile, ignore any effect or counter that increases its strength; for all other effects or counters, treat Turnstile as though it had also the keywords wall and sentry. If Runner breaks all subroutines on Turnstile and successfully passes it, gain [1].<br>
→ End the run.

#### CM-C023 · Accounting Firewall

**ICE – Wall** · Rez 3 · Stärke 3 · Common · [ID 1023](../../packages/cards/src/specs/chrysalid-matrix/cm_c023_accounting-firewall.card-spec.ts) · **Spielbar** · PDF S. 3 · Zeile 2 · Spalte 2

**DE** → Erhalte [2].<br>
<br>
→ Erhalte [2].

**EN** → Gain [2].<br><br>
→ Gain [2].

#### CM-C024 · Sprachbox / Voicemail

**ICE – Wall / Random / Bad Publicity** · Rez 7 · Stärke 3 · Rare · [ID 1024](../../packages/cards/src/specs/chrysalid-matrix/cm_c024_voicemail.card-spec.ts) · **Spielbar** · PDF S. 3 · Zeile 2 · Spalte 3

**DE** → Zahlst du [1], muss der Runner den Run abbrechen oder sich stattdessen dem äußersten ICE eines zufälligen anderen Forts nähern. Der Run zielt dann auf dieses Fort. Ohne ICE gilt dort das letzte ICE als passiert.<br>
→ Zahlst du [1], endet der Run.<br>
→ Beende den Run.<br>
Beim Rezzen erhältst du 1 Punkt schlechte Publicity.

**EN** → If you pay [1], Runner must jack out or approach the outermost ice on another random fort instead of passing Voicemail. The run now targets that fort. If it has no ice, Runner is considered to have passed its last ice.<br>
→ If you pay [1], end the run.<br>
→ End the run.<br>
On rez, gain 1 Bad Publicity point.

#### CM-C025 · Säurewand / Acid Wall

**ICE – Wall** · Rez 6 · Stärke 3 · Uncommon · [ID 1025](../../packages/cards/src/specs/chrysalid-matrix/cm_c025_acid-wall.card-spec.ts) · **Spielbar** · PDF S. 3 · Zeile 3 · Spalte 1

**DE** Lege bei jedem Rez 2 Säuremarker auf dieses ICE. Jeder senkt die Stärke seines Trägers um 1.<br>
Passiert der Runner dieses ICE, entferne hier 1 Säuremarker. Lege 1 auf einen dabei genutzten Icebreaker, falls möglich, außer der Runner zahlt 3 Credits oder verzichtet auf seine nächste Aktion.<br>
Ohne Säuremarker wird dieses ICE getrasht. Das lässt sich nicht verhindern.<br>
→ Beende den Run.

**EN** On each rez, put 2 Acid counters here.<br>
Each Acid counter gives its host −1 strength.<br>
On a successful pass, remove 1 Acid counter here. Put 1 on an icebreaker used in the encounter, if any, unless the Runner pays 3 credits or forgoes their next action.<br>
No Acid counters: Trash this ice (cannot be prevented).<br>
→ End the run.

#### CM-C026 · Juniper Samurai

**ICE – Sentry** · Rez 5 · Stärke 0 · Uncommon · [ID 1026](../../packages/cards/src/specs/chrysalid-matrix/cm_c026_juniper-samurai.card-spec.ts) · **Spielbar** · PDF S. 3 · Zeile 3 · Spalte 2

**DE** Zähle zu Beginn jeder Begegnung mit Juniper Samurai alle installierten Programme und Hardwarekarten. X ist die Hälfte dieser Zahl, abgerundet. Für diese Begegnung erhält Juniper Samurai +X Stärke und X Subroutinen mit dem Text „Beende den Run.“

**EN** At the start of each encounter with Juniper Samurai, count the total number of installed programs and hardware cards. X is half that number, rounded down. For that encounter, Juniper Samurai gets +X strength and has X “-> End the run.” subroutines.

#### CM-C027 · Kleines Blinklicht / Little Blinking Light

**ICE – Sentry** · Rez 4 · Stärke 1 · Common · [ID 1027](../../packages/cards/src/specs/chrysalid-matrix/cm_c027_little-blinking-light.card-spec.ts) · **Spielbar** · PDF S. 3 · Zeile 3 · Spalte 3

**DE** → Lege 1 −1-Stärkemarker auf einen installierten Icebreaker.<br>
→ Beende den Run.

**EN** → Put 1 −1 strength counter on an installed icebreaker.<br>
→ End the run.

#### CM-C028 · Wasserspeier / Gargoyle

**ICE – Sentry / AP / Sword** · Rez 6 · Stärke 2 · Common · [ID 1028](../../packages/cards/src/specs/chrysalid-matrix/cm_c028_gargoyle.card-spec.ts) · **Spielbar** · PDF S. 4 · Zeile 1 · Spalte 1

**DE** → Verursache 1 Netzwerkschaden.<br>
→ Beende den Run.<br>
[1]: Verschiebe den Wasserspeier an die äußerste Position eines beliebigen anderen Datenforts mit einer gerezzten Wall. Nutze diese Fähigkeit nur zu Beginn eines Runs. Du darfst sie auch nutzen, wenn der Wasserspeier ungerezzt ist. Enthülle ihn in diesem Fall.

**EN** → Do 1 Net damage.<br>
→ End the run.<br>
[1]: Move Gargoyle to the outermost position of any other data fort that contains a rezzed wall. Use this ability only at the start of a run. You may use this ability even if Gargoyle is unrezzed, in which case you reveal it.

#### CM-C029 · Blutegel / Leech

**ICE – Sentry** · Rez 6 · Stärke 2 · Uncommon · [ID 1029](../../packages/cards/src/specs/chrysalid-matrix/cm_c029_leech.card-spec.ts) · **Spielbar** · PDF S. 4 · Zeile 1 · Spalte 2

**DE** Lege bei jedem Rez 2 Egelmarker auf dieses ICE. Jeder senkt die Stärke seines Trägers um 1.<br>
Passiert der Runner dieses ICE, entferne hier 1 Egelmarker. Lege 1 auf einen dabei genutzten Icebreaker, falls möglich, außer der Runner zahlt 3 Credits oder verzichtet auf seine nächste Aktion.<br>
Ohne Egelmarker wird dieses ICE getrasht. Das lässt sich nicht verhindern.<br>
→ Beende den Run.

**EN** On each rez, put 2 Leech counters here.<br>
Each Leech counter gives its host −1 strength.<br>
On a successful pass, remove 1 Leech counter here. Put 1 on an icebreaker used in the encounter, if any, unless the Runner pays 3 credits or forgoes their next action.<br>
No Leech counters: Trash this ice (cannot be prevented).<br>
→ End the run.

#### CM-C030 · Perpetuum mobile / Perpetual Motion Machine

**ICE – Sentry / AI** · Rez 5 · Stärke 5 · Rare · [ID 1030](../../packages/cards/src/specs/chrysalid-matrix/cm_c030_perpetual-motion-machine.card-spec.ts) · **Spielbar** · PDF S. 4 · Zeile 1 · Spalte 3

**DE** → Du darfst [1] zahlen, um einen Entwicklungsmarker auf eine in diesem Fort installierte Karte zu legen, die entwickelt werden kann.

**EN** → You may pay [1] to put one advancement counter on an installed card in this fort that can be advanced.

### Operation

#### CM-C031 · Medienbereinigung auf die Schnelle / Quick and Dirty Media Wipe

**Operation** · Spielkosten 0 · Uncommon · [ID 1031](../../packages/cards/src/specs/chrysalid-matrix/cm_c031_quick-and-dirty-media-wipe.card-spec.ts) · **Spielbar** · PDF S. 4 · Zeile 2 · Spalte 1

**DE** Entferne bis zu zwei Virus-Counter. Du darfst [6] zahlen, um diese Karte zu Beginn deines Zuges zu spielen, ohne dafür eine Aktion auszugeben.

**EN** Remove up to two Virus counters. You may pay [6] to play Quick and Dirty Media Wipe at the start of your turn, without taking an action to do so.

#### CM-C032 · Mikromanagement von oben / Top-Down Micromanagement

**Operation** · Spielkosten 0 · Common · [ID 1032](../../packages/cards/src/specs/chrysalid-matrix/cm_c032_top-down-micromanagement.card-spec.ts) · **Spielbar** · PDF S. 4 · Zeile 2 · Spalte 2

**DE** Wähle zwei installierte ICE und vertausche sie. Danach darfst du eines davon oder beide rezzen.

**EN** Choose two installed pieces of ice and swap them. You may rez either or both pieces of ice after moving them.

#### CM-C033 · Isolierte Partitionen / Isolated Partition Scheme

**Operation** · Spielkosten 2 · Uncommon · [ID 1033](../../packages/cards/src/specs/chrysalid-matrix/cm_c033_isolated-partition-scheme.card-spec.ts) · **Spielbar** · PDF S. 4 · Zeile 2 · Spalte 3

**DE** Zahle [X], um X Partitionsmarker auf eine gerezzte Node oder ein gerezztes Upgrade zu legen. X darf höchstens 2 sein. Jeder Partitionsmarker auf einer Karte erhöht ihre Trashkosten um [1].

**EN** Pay [X] to put X Partition counters on a rezzed node or upgrade. X cannot be greater than 2. Each Partition counter on a card gives +[1] trash cost to it.

#### CM-C034 · Freiwilliger Rückruf / Voluntary Recall

**Operation** · Spielkosten 2 · Rare · [ID 1034](../../packages/cards/src/specs/chrysalid-matrix/cm_c034_voluntary-recall.card-spec.ts) · **Spielbar** · PDF S. 4 · Zeile 3 · Spalte 1

**DE** Verzichte beim Spielen dieser Karte auf deine nächste Aktion. Zahle beliebig viele Agendapunkte, um ebenso viele Punkte schlechte Publicity zu entfernen.

**EN** Forgo your next action when you play Voluntary Recall. Pay any number of agenda points to remove that many Bad Publicity points.

#### CM-C035 · Ausgelagerte Mehrfachkompilierung / Outsourced Multicompile

**Operation** · Spielkosten 4 · Common · [ID 1035](../../packages/cards/src/specs/chrysalid-matrix/cm_c035_outsourced-multicompile.card-spec.ts) · **Spielbar** · PDF S. 4 · Zeile 3 · Spalte 2

**DE** Wähle im HQ bis zu fünf Kopien derselben Karte, die gerezzt werden kann. Spiele diese Operation nur, wenn du für alle Kopien die Installations- und Rezkosten bezahlen kannst. Installiere und rezze alle gewählten Kopien.

**EN** Play only if you can pay for installing and rezzing all the cards chosen as follows. Choose from HQ up to five copies of a card that can be rezzed; then install and rez those cards.

#### CM-C036 · Erzwungener Rückruf / Forced Recall

**Operation – Gray ops** · Spielkosten 5 · Rare · [ID 1036](../../packages/cards/src/specs/chrysalid-matrix/cm_c036_forced-recall.card-spec.ts) · **Spielbar** · PDF S. 4 · Zeile 3 · Spalte 3

**DE** Spiele diese Karte nur bei mindestens 2 Tags und 2 bisherigen Runs des Runners. Wähle ein installiertes Programm (weder Tarnung noch Daemon) oder installierte Hardware (weder Kybernetik noch Chip). Bei mehreren Kopien zahle [1] je installierter Kopie, auch für die gewählte, und gib alle auf die Hand des Runners zurück.

**EN** Play only if Runner has at least 2 tags and has made at least 2 runs this game. Choose an installed program (neither stealth nor daemon) or installed hardware (neither cybernetics nor chip). If multiple copies are in play, pay [1] per installed copy, including the chosen one, to uninstall them all and return them to Runner’s hand.

#### CM-C037 · Gezielte Spannungsspitze / Selective Power Spike

**Operation – Gray Ops** · Spielkosten 0 · Common · [ID 1037](../../packages/cards/src/specs/chrysalid-matrix/cm_c037_selective-power-spike.card-spec.ts) · **Spielbar** · PDF S. 5 · Zeile 1 · Spalte 1

**DE** Einmal pro Run ohne Aktion: Zahlt der Runner dafür, mit einem Icebreaker Subroutinen zu brechen, starte einen Trace mit doppelter ICE-Stärke. Bei Erfolg bleibt die erste ungebrochen. Ein neuer Versuch kostet [4] mehr. Bei Trace-Erfolg verzichte nach der Begegnung auf deine nächste Aktion und trashe das ICE unverhinderbar.

**EN** Once per run, not as an action, when Runner pays an icebreaker to break subroutines. Trace X (twice the ice’s strength). On success, prevent the first such break. Retrying costs an extra [4]. After the encounter, if successful, forgo your next action and trash that ice. This trash cannot be prevented.

## Runner

[Original-PDF · Runner](../source/PrivateScans/expansions/chrysalid-matrix/originals/Netrunner-1_1e2-Chrysalid-Matrix-VO-Runner.pdf) · 37 von 37 Karten registriert

### Programm

#### CM-R001 · KI-Vorlage / AI Template

**Programm – AI** · Installation 0 · MU 2 · Uncommon · [ID 1038](../../packages/cards/src/specs/chrysalid-matrix/cm_r001_ai-template.card-spec.ts) · **Spielbar** · PDF S. 1 · Zeile 1 · Spalte 1

**DE** Entferne diese Karte aus dem Spiel, trashe eine installierte Ressource: Passiere ein ICE. Nutze diese Fähigkeit nur während einer Begegnung mit einem ICE.

**EN** Remove AI Template from the game, trash an installed resource: Pass a piece of ice. Use this ability only during an encounter with a piece of ice.

#### CM-R002 · Diagnoseagent / Diagnostic Agent

**Programm – AI / Random** · Installation 0 · MU 1 · Common · [ID 1039](../../packages/cards/src/specs/chrysalid-matrix/cm_r002_diagnostic-agent.card-spec.ts) · **Spielbar** · PDF S. 1 · Zeile 1 · Spalte 2

**DE** Zu Beginn jedes deiner Züge darfst du einen Würfel werfen. Lege bei 1, 2 oder 3 [1] aus der Bank auf den Diagnoseagenten, bei 4 oder 5 [2] und bei 6 [3]. Verwende diese Credits nur zur Installation von Hardware. Gib am Ende deines Zuges alle ungenutzten Credits davon an die Bank zurück.

**EN** At the start of each of your turns, you may roll a die. On a 1, 2, or 3, put [1] from the bank on Diagnostic Agent. On a 4 or 5, put [2] from the bank on the Agent. On a 6, put [3] from the bank on the Agent. Use these bits only to pay for installing hardware. At the end of your turn, return to the bank any of these bits you did not spend.

#### CM-R003 · Unendlicher Spaß / Infinity Jest

**Programm** · Installation 6 · MU 2 · Rare · [ID 1040](../../packages/cards/src/specs/chrysalid-matrix/cm_r003_infinity-jest.card-spec.ts) · **Spielbar** · PDF S. 1 · Zeile 1 · Spalte 3

**DE** Jedes ICE hat während der Begegnung −2 Stärke. Du darfst nie Korp-Karten trashen, selbst wenn ein Effekt es erlaubt. Jeder Einsatz eines Icebreakers zum Brechen einer oder mehrerer Subroutinen eines ICE kostet zusätzlich [X]. Zähle die verschiedenen Titel deiner installierten Icebreaker. Bei einem Titel ist X = 2, bei zwei Titeln X = 1, sonst X = 0.

**EN** Encounter each piece of ice at −2 strength. You may never trash Corp cards, even if an effect lets you trash normally untrashable cards. Each use of a breaker routine to break one or more subroutines on a single piece of ice costs an extra [X]. Count distinct installed icebreaker names. For 1 name X = 2, for 2 names X = 1, otherwise X = 0.

#### CM-R004 · Geduld / Patience

**Programm – Icebreaker / Tarnung** · Installation 0 · MU 2 · Stärke 0 · Common · [ID 1041](../../packages/cards/src/specs/chrysalid-matrix/cm_r004_patience.card-spec.ts) · **Spielbar** · PDF S. 1 · Zeile 2 · Spalte 1

**DE** Lege zu Beginn jedes deiner Züge 1 Credit aus der Bank auf Geduld.<br>
2 Credits: Brich eine ICE-Subroutine. Gelingt das, lege am Ende des Runs 1 Credit aus der Bank auf Geduld.<br>
2 Credits: +3 Stärke.<br>
Nutze Credits auf Geduld nur für dieses Programm. Zahle dafür nur mit Credits aus Quellen mit Tarnung.

**EN** At the start of each of your turns, put 1 credit from the bank on Patience.<br>
2 credits: Break 1 ice subroutine. If successful, put 1 credit from the bank on Patience at the end of this run.<br>
2 credits: +3 strength.<br>
Use credits on Patience only to pay for using Patience. You may spend only credits from stealth sources to pay for using Patience.

#### CM-R005 · Vom Maulkorb zum Rätsel / Muzzle-to-Puzzle

**Programm – Icebreaker** · Installation 3 · MU 1 · Stärke 0 · Uncommon · [ID 1042](../../packages/cards/src/specs/chrysalid-matrix/cm_r005_muzzle-to-puzzle.card-spec.ts) · **Spielbar** · PDF S. 1 · Zeile 2 · Spalte 2

**DE** [2]: Brich eine ICE-Subroutine.<br>
[3]: +2 Stärke.<br>
[3], T: Ersetze beim gerade passierten ICE Wall oder Sentry durch Code Gate, bis es das Spiel verlässt. Nutze diese Fähigkeit nur direkt nach der Begegnung, wenn dieses Programm alle Subroutinen dieses ICE gebrochen hat.

**EN** [2]: Break ice subroutine.<br>
[3]: +2 strength<br>
[3], T: The wall or sentry you just passed successfully looses its keyword wall or sentry, and instead gets the keyword code gate. If that ice leaves play, it reverts to its original keyword. Use this ability only if you broke all subroutines on that piece of ice with Muzzle-to-Puzzle, and only immediately after the encounter.

#### CM-R006 · Regenmacher / Rainmaker

**Programm – Icebreaker** · Installation 4 · MU 2 · Stärke 0 · Rare · [ID 1043](../../packages/cards/src/specs/chrysalid-matrix/cm_r006_rainmaker.card-spec.ts) · **Spielbar** · PDF S. 1 · Zeile 2 · Spalte 3

**DE** [0]: Brich eine Subroutine eines ICE mit dem gewählten Schlüsselwort.<br>
[4]: +2 Stärke.<br>
[0]: Wähle auf einem beliebigen gerezzten ICE ein anderes Schlüsselwort als ICE, Code Gate, Wall oder Sentry. Nutze diese Fähigkeit nur einmal. Du darfst sie während einer Begegnung mit einem ICE nutzen.

**EN** [0]: Break subroutine on a piece of ice with the chosen keyword.<br>
[4]: +2 strength<br>
[0]: Choose a keyword, other than ice, code gate, wall, or sentry, on any rezzed piece of ice. Use this ability only once. You may use this ability during an encounter with a piece of ice.

#### CM-R007 · Snowball (Beta) / Snowball in Beta

**Programm – Icebreaker / Tarnung** · Installation 10 · MU 1 · Stärke 0 · Rare · [ID 1044](../../packages/cards/src/specs/chrysalid-matrix/cm_r007_snowball-in-beta.card-spec.ts) · **Spielbar** · PDF S. 1 · Zeile 3 · Spalte 1

**DE** Für jede Subroutine, die dieses Programm bricht, erhält es bis zum Runende +1 Stärke.<br>
1 Credit: Brich eine ICE-Subroutine.<br>
1 Credit: +1 Stärke.<br>
Hat Snowball in diesem Run eine Subroutine gebrochen, lege am Runende 1 Credit aus der Bank darauf.<br>
Nutze diese Credits nur für Snowball. Zahle dafür nur aus Quellen mit Tarnung.

**EN** +1 strength until the run ends per subroutine this program broke during that run.<br>
1 credit: Break 1 ice subroutine.<br>
1 credit: +1 strength.<br>
At the end of the run, put 1 credit from the bank here if this program broke at least 1 subroutine.<br>
Spend credits on this card only on this program. Pay for it only with stealth credits.

#### CM-R008 · Spiegel / Looking Glass

**Programm – Icebreaker / Tarnung** · Installation 8 · MU 2 · Stärke 4 · Uncommon · [ID 1045](../../packages/cards/src/specs/chrysalid-matrix/cm_r008_looking-glass.card-spec.ts) · **Spielbar** · PDF S. 1 · Zeile 3 · Spalte 2

**DE** 1 Credit: Brich eine Subroutine eines gleich starken ICE.<br>
2 Credits: +1 Stärke bis zum Runende.<br>
1 Credit: −1 Stärke bis zum Runende.<br>
Lege beim Installieren 2 Credits aus der Bank auf Spiegel. Nutze sie nur für Spiegel. Fülle sie zu Beginn deines nächsten Zuges aus der Bank auf.<br>
Zahle nur aus Quellen mit Tarnung.

**EN** 1 credit: Break 1 subroutine on ice with this program’s strength.<br>
2 credits: +1 strength until the run ends.<br>
1 credit: −1 strength until the run ends.<br>
On install, put 2 credits from the bank here. Spend them only on this program. Refill spent credits from the bank at the start of your next turn.<br>
Pay for this program only with stealth credits.

#### CM-R009 · Das Klatschen einer Hand / One Hand Clapping

**Programm – Icebreaker / Tarnung** · Installation 9 · MU 1 · Stärke 5 · Wiederkehrende Credits 3 · Common · [ID 1046](../../packages/cards/src/specs/chrysalid-matrix/cm_r009_one-hand-clapping.card-spec.ts) · **Spielbar** · PDF S. 1 · Zeile 3 · Spalte 3

**DE** 2 Credits: Brich eine ICE-Subroutine.<br>
Lege bei der Installation 3 Credits aus der Bank auf dieses Programm. Nutze sie nur für dessen Einsatz. Ersetze ausgegebene Credits zu Beginn deines nächsten Zuges aus der Bank.<br>
Bezahle den Einsatz nur mit Credits aus Quellen mit Tarnung.

**EN** 2 credits: Break 1 ice subroutine.<br>
When One Hand Clapping is installed, put 3 credits from the bank on it.<br>
Use these credits only to pay for using One Hand Clapping. Replace credits spent this way from the bank at the start of your next turn.<br>
Use only credits from stealth sources to pay for using One Hand Clapping.

#### CM-R010 · Märtyrer / Martyr

**Programm – Icebreaker / Killer** · Installation 5 · MU 1 · Stärke 1 · Uncommon · [ID 1047](../../packages/cards/src/specs/chrysalid-matrix/cm_r010_martyr.card-spec.ts) · **Spielbar** · PDF S. 2 · Zeile 1 · Spalte 1

**DE** [2]: Brich eine Sentry-Subroutine.<br>
[1]: +1 Stärke.<br>
[1]: Verhindere während eines Runs bis zu 1 Hirnschaden. Nutzt du diese Fähigkeit im selben Run ein- oder mehrmals, lege am Ende des Runs genau 1 −1-Stärkemarker auf Märtyrer.<br>
T: Verhindere während einer ICE-Begegnung, dass ein anderer installierter Icebreaker getrasht wird.

**EN** [2]: Break sentry subroutine.<br>
[1]: +1 strength<br>
[1]: Prevent up to 1 brain damage. Use this ability only during a run; if you do so once or more during that run, put a –1 strength counter on Martyr at the end of that run.<br>
T: Prevent another installed icebreaker from being trashed. Use this ability only during an encounter with a piece of ice.

#### CM-R011 · Müllcontainerkamera / Dumpster Cam

**Programm – Virus** · Installation 2 · MU 1 · Uncommon · [ID 1048](../../packages/cards/src/specs/chrysalid-matrix/cm_r011_dumpster-cam.card-spec.ts) · **Spielbar** · PDF S. 2 · Zeile 1 · Spalte 2

**DE** Gib der Korp jedes Mal einen Kameramarker, wenn du einen erfolgreichen Run auf das Archiv durchführst. Bei mindestens drei Kameramarkern werden alle aus dem HQ abgeworfenen Karten offen abgelegt. Die Korp darf jederzeit alle Virus-Counter entfernen, muss dann aber auf ihre nächsten drei Aktionen verzichten.

**EN** Whenever you make a successful run on the Archives, give the Corp a Cam counter. Three or more Cam counters cause all discards from HQ to be face up. The Corp may remove all Virus counters at any time, but must then forgo its next three actions.

### Hardware

#### CM-R012 · Überspannungsschutz / Surge Suppressor

**Hardware – Unique** · Installation 2 · Common · [ID 1049](../../packages/cards/src/specs/chrysalid-matrix/cm_r012_surge-suppressor.card-spec.ts) · **Spielbar** · PDF S. 2 · Zeile 1 · Spalte 3

**DE** Verhindere automatisch allen Netzwerkschaden aus Korp-Quellen. Erleide am Ende jedes Zuges so viel Netzwerkschaden, wie diese Karte in diesem Zug verhindert hat.<br>
Jede einzigartige Karte darf nur einmal im Spiel sein. Trashe alle Kopien bis auf eine.

**EN** Whenever you are about to suffer any amount of Net damage coming from a Corp source, that damage is automatically prevented. At the end of each turn, suffer as much Net damage as the total amount of Net damage prevented by Surge Suppressor this turn.<br>
Only one unique card of a particular name can be in play at a time. If for some reason more than one is in play, trash all but one.

#### CM-R013 · Fest verdrahtet / Hardwired Customization

**Hardware – Unique** · Installation 2 · Rare · [ID 1050](../../packages/cards/src/specs/chrysalid-matrix/cm_r013_hardwired-customization.card-spec.ts) · **Spielbar** · PDF S. 2 · Zeile 2 · Spalte 1

**DE** Erhalte in jedem deiner Züge eine zusätzliche Aktion. Du musst sie für einen Run nutzen. Du darfst keine Korp-Karte trashen, auf die du während eines Runs zugreifst.<br>
<br>
Jede einzigartige Karte darf nur einmal im Spiel sein. Trashe alle Kopien bis auf eine.

**EN** On each of your turns, gain an extra action that you must use to make a run. You may not trash any Corp card you access during a run.<br><br>
(Only one unique card per title may be in play. Trash all extra copies.)

#### CM-R014 · TENEBRUM™ Ringlokschuppen / TENEBRUM™ Roundhouse

**Hardware** · Installation 2 · Rare · [ID 1051](../../packages/cards/src/specs/chrysalid-matrix/cm_r014_tenebrum-roundhouse.card-spec.ts) · **Spielbar** · PDF S. 2 · Zeile 2 · Spalte 2

**DE** Installiere Decks nur auf dieser Karte. Sie kann höchstens zwei Decks aufnehmen. Die Installation jedes Decks kostet [2] weniger. Nur offene Decks auf dieser Karte sind im Spiel. Verlässt sie das Spiel, trashe alle Decks darauf.<br>
A: Verdecke das offene Deck. Installiere dann hier ein neues Deck von deiner Hand offen oder decke ein verdecktes Deck auf.

**EN** Install decks only here, up to two. All decks cost [2] less to install. Only face-up decks here are in play. If Roundhouse leaves play, trash all decks in it.<br>
A: Turn the face-up deck face down. Then install a new deck from your hand face up here or turn a face-down deck face up.

#### CM-R015 · TENEBRUM™ Musikbox / TENEBRUM™ Jukebox

**Hardware** · Installation 6 · Uncommon · [ID 1052](../../packages/cards/src/specs/chrysalid-matrix/cm_r015_tenebrum-jukebox.card-spec.ts) · **Spielbar** · PDF S. 2 · Zeile 2 · Spalte 3

**DE** Nur das oberste Programm hier ist im Spiel. Zu Beginn deines Zuges zahle [1] oder lege es nach unten. Verlässt die Musikbox das Spiel, trashe alle Programme darauf.<br>
A: Installiere hier oben ein Programm außer einem Icebreaker.<br>
A, [1]: Lege das oberste Programm nach unten.

**EN** Only the top program here is in play. At the start of your turn, pay [1] or move it to the bottom. If Jukebox leaves play, trash all programs on it.<br>
A: Install a non-icebreaker program on top here.<br>
A, [1]: Move the top program to the bottom.

#### CM-R016 · TENEBRUM™ Runabout

**Hardware – Deck / Tarnung** · Installation 6 · MU-Bonus +1 · Common · [ID 1053](../../packages/cards/src/specs/chrysalid-matrix/cm_r016_tenebrum-runabout.card-spec.ts) · **Spielbar** · PDF S. 2 · Zeile 3 · Spalte 1

**DE** +1 MU.<br>
Lege zu Beginn jedes Runs 1 Credit aus der Bank auf diese Karte. Gib ihn nur in diesem Run für den Einsatz von Icebreakern ohne das Schlüsselwort Auffällig aus.<br>
Gib den Credit am Ende des Runs an die Bank zurück, falls du ihn nicht ausgegeben hast.

**EN** +1 MU.<br>
At the start of each run, put 1 credit from the bank on this card. Use this credit only to pay for using non-noisy icebreakers during that run.<br>
At the end of each run, return the unspent credit to the bank.

#### CM-R017 · TENEBRUM™ Beiwagen / TENEBRUM™ Sidecar

**Hardware – Deck** · Installation 7 · Uncommon · [ID 1054](../../packages/cards/src/specs/chrysalid-matrix/cm_r017_tenebrum-sidecar.card-spec.ts) · **Spielbar** · PDF S. 2 · Zeile 3 · Spalte 2

**DE** +1 MU. Du vermeidest automatisch alle Tags. Wenn die Korp dir Tags geben will, kann sie für jeden Tag, den diese Karte nicht vermeiden soll, [1] zahlen.<br>
Trashe einen Kontakt, T: Verhindere beliebig viel Netzwerkschaden.<br>
Es darf nur ein Deck gleichzeitig im Spiel sein. Trashe alle älteren Decks.

**EN** Provides +1 MU. All tags are automatically avoided. For each [1] the Corp pays when it is about to give Runner any number of tags, one tag is not avoided by this card. Trash a connection, T: Prevent any amount of Net damage.<br>
Only one deck can be in play at a time. Trash any older decks.

### Ressource

#### CM-R018 · Privater Algentank / Private Kelp Tank

**Ressource** · Installation 0 · Common · [ID 1055](../../packages/cards/src/specs/chrysalid-matrix/cm_r018_private-kelp-tank.card-spec.ts) · **Spielbar** · PDF S. 2 · Zeile 3 · Spalte 3

**DE** Liegt zu Beginn deines Zuges ein Credit auf dem privaten Algentank, nimm ihn in deinen Vorrat. Andernfalls lege einen Credit aus der Bank darauf. Verlässt eine deiner anderen installierten Ressourcen das Spiel, trashe den privaten Algentank.

**EN** At the start of each of your turns, if Private Kelp Tank has a bit on it, put that bit into your bit pool; otherwise, put a bit from the bank on Private Kelp Tank. If any of your other installed resources leave play, trash Private Kelp Tank.

#### CM-R019 · Archivierungsdienst / Archive Storage Service

**Ressource – Position / Unique** · Installation 1 · Uncommon · [ID 1056](../../packages/cards/src/specs/chrysalid-matrix/cm_r019_archive-storage-service.card-spec.ts) · **Spielbar** · PDF S. 3 · Zeile 1 · Spalte 1

**DE** A: Führe einen Run auf das Archiv durch. Ist es bei Erfolg leer, lege dort einen Dienstmarker ab und erhalte einen Tag von der Korp.<br>
Mit Dienstmarkern muss die Korp Karten offen trashen. Du erhältst [1] je Marker und Karte.<br>
Korp, A, [1]: Entferne einen Dienstmarker.<br>
Jede einzigartige Karte darf nur einmal im Spiel sein. Trashe alle Kopien bis auf eine.

**EN** A: Run Archives. On success, if Archives is empty, place a Service counter there and take a tag from the Corp.<br>
With Service counters, the Corp must trash cards face up. Gain [1] per counter for each card it trashes.<br>
Corp, A, [1]: Remove a Service counter.<br>
Only one unique card per title may be in play. Trash all extra copies.

#### CM-R020 · Club der Monatsbeta / Beta-of-the-Month Club

**Ressource – Position / Random** · Installation 2 · Common · [ID 1057](../../packages/cards/src/specs/chrysalid-matrix/cm_r020_beta-of-the-month-club.card-spec.ts) · **Spielbar** · PDF S. 3 · Zeile 1 · Spalte 2

**DE** A, A: Erhalte drei aufeinanderfolgende Aktionen, die du nur zur Installation von Programmen nutzen darfst. Wirf am Ende deines Zuges einen Würfel. Nimm bei einer 1 ein installiertes Programm zurück auf die Hand.

**EN** A, A: Gain three consecutive actions which you may use only to install programs. At the end of your turn, roll a die. On a 1, return an installed program to your hand.

#### CM-R021 · Aubrey, Cowboy in Ausbildung / Aubrey, Apprentice Cowboy

**Ressource – Connection / Unique** · Installation 3 · Uncommon · [ID 1058](../../packages/cards/src/specs/chrysalid-matrix/cm_r021_aubrey-apprentice-cowboy.card-spec.ts) · **Spielbar** · PDF S. 3 · Zeile 1 · Spalte 3

**DE** Lege zu Beginn deines Zuges [1] aus der Bank auf Aubrey.<br>
A: Nimm alle Credits von Aubrey.<br>
[2]: Führe einmal am Ende deines Zuges zwei Runs in Folge durch. Gelingen beide, verzichte auf deine nächste Aktion, sonst auf die nächsten zwei.<br>
Jede einzigartige Karte darf nur einmal im Spiel sein. Trashe alle Kopien bis auf eine.

**EN** At the start of your turn, put [1] from the bank on Aubrey.<br>
A: Take all credits from Aubrey.<br>
[2]: Once at the end of your turn, make two consecutive runs. If both succeed, forgo your next action. Otherwise forgo your next two.<br>
Only one unique card per title may be in play. Trash all extra copies.

#### CM-R022 · Markus, Sysop in Ausbildung / Markus, Apprentice Sysop

**Ressource – Connection** · Installation 3 · Uncommon · [ID 1059](../../packages/cards/src/specs/chrysalid-matrix/cm_r022_markus-apprentice-sysop.card-spec.ts) · **Spielbar** · PDF S. 3 · Zeile 2 · Spalte 1

**DE** Trashe installierte Icebreaker mit negativer Stärke sofort.<br>
Lege 1 −1-Stärkemarker auf einen installierten Icebreaker: Erhalte einmal in deinem Zug eine Aktion für einen Run auf HQ oder F&E. Du darfst beim Zugriff weder stehlen noch trashen. Wähle bei Erfolg ein gespeichertes ICE, auf das du zugreifst, und ein Fort. Die Korp muss es dort außen gratis installieren und rezzen.

**EN** Immediately trash any installed icebreaker with negative strength.<br>
Put a −1 strength counter on an installed icebreaker: Once on your turn, gain an action only to run HQ or R&D. You cannot steal or trash accessed cards. If successful, choose one stored ice you access there and a fort. The Corp must install it outermost on that fort and rez it, both free.

#### CM-R023 · Pug Underwood, Mechaniker auf eigene Faust / Pug Underwood, Rogue Mechanic

**Ressource – Connection / Unique** · Installation 3 · Common · [ID 1060](../../packages/cards/src/specs/chrysalid-matrix/cm_r023_pug-underwood-rogue-mechanic.card-spec.ts) · **Spielbar** · PDF S. 3 · Zeile 2 · Spalte 2

**DE** [1]: Erhalte eine Aktion, die du nur zur Installation von Hardware nutzen darfst. Nutze diese Fähigkeit nur in deinem Zug und nur einmal pro Zug.<br>
Jede einzigartige Karte darf nur einmal im Spiel sein. Trashe alle Kopien bis auf eine.

**EN** [1]: Gain an action, which you may use only for installing hardware. Use this ability only during your turn and only once per turn.<br>
Only one unique card of a particular name can be in play at a time. If for some reason more than one is in play, trash all but one.

#### CM-R024 · Schulleiter der Wilson Memorial Academy / Headmaster, Wilson Memorial Academy

**Ressource – Position / Unique** · Installation 4 · Rare · [ID 1061](../../packages/cards/src/specs/chrysalid-matrix/cm_r024_headmaster-wilson-memorial-academy.card-spec.ts) · **Spielbar** · PDF S. 3 · Zeile 2 · Spalte 3

**DE** Trashe zu Beginn deines Zuges einen installierten Kontakt oder erhalte einen Tag von der Korp. Erhalte dann [1] je zwei installierte Kontakte.<br>
A, A, [1]: Erhalte einmal pro Zug drei Aktionen für je einen Run auf drei verschiedene Forts.<br>
T: Verhindere beliebig viel Fleischschaden.<br>
Jede einzigartige Karte darf nur einmal im Spiel sein. Trashe alle Kopien bis auf eine.

**EN** At the start of your turn, trash an installed Connection or take a tag from the Corp. Then gain [1] per two installed Connections.<br>
A, A, [1]: Gain three actions. You must use them to run three different forts. Once per turn.<br>
T: Prevent any amount of meat damage.<br>
Only one unique card per title may be in play. Trash all extra copies.

#### CM-R025 · Jayne, angehende Zynikerin / Jayne, Apprentice Cynic

**Ressource – Connection** · Installation 4 · Rare · [ID 1062](../../packages/cards/src/specs/chrysalid-matrix/cm_r025_jayne-apprentice-cynic.card-spec.ts) · **Spielbar** · PDF S. 3 · Zeile 3 · Spalte 1

**DE** Trashe eine installierte Ressource: Erhalte einmal in deinem Zug eine Aktion für einen Run auf ein Neben-Datenfort. Du darfst dabei keine Karte trashen, auf die du zugreifst.<br>
T: Verhindere beliebig viel Fleischschaden.<br>
A, [2]: Sieh dir alle Karten im HQ an. Nutze diese Fähigkeit nur, wenn du in diesem Zug einen erfolgreichen Run auf HQ durchgeführt hast.

**EN** Trash an installed resource: Gain an action which you may use only to make a run on a subsidiary data fort, during which you may not trash any cards you access. Use this ability only during your turn, and only once per turn.<br>
T: Prevent any amount of meat damage.<br>
A, [2]: Look at all cards stored in HQ. Use this ability only if you made a successful run on HQ this turn.

#### CM-R026 · Madame Rousseaus Haus der Konstrukte / Madame Rousseau’s House of Constructs

**Ressource – Base Link / Position / Random** · Installation 4 · Common · [ID 1063](../../packages/cards/src/specs/chrysalid-matrix/cm_r026_madame-rousseaus-house-of-constructs.card-spec.ts) · **Spielbar** · PDF S. 3 · Zeile 3 · Spalte 2

**DE** [0]: Wirf einen Würfel. Das Würfelergebnis ist dein Basis-Link. Nutze diese Fähigkeit nur einmal pro Trace-Versuch. Erhalte [1], wenn du mit dieser Karte erfolgreich einem Trace entgehst. Verwende bei jedem Trace-Versuch gegen dich nur eine Basis-Link-Karte.

**EN** [0]: Roll a die. Base link X, where X is the result of the die. Use this ability only once per trace attempt. Gain [1] whenever you successfully use Madame Rousseau’s House of Constructs to avoid a trace. Use only one base link card for each trace attempt made against you.

#### CM-R027 · Mateo, angehender Versager / Mateo, Apprentice Incompetent

**Ressource – Connection** · Installation 5 · Rare · [ID 1064](../../packages/cards/src/specs/chrysalid-matrix/cm_r027_mateo-apprentice-incompetent.card-spec.ts) · **Spielbar** · PDF S. 3 · Zeile 3 · Spalte 3

**DE** Erhalte zu Beginn jedes deiner Züge [1]. Verlässt Mateo das Spiel, erleide 1 Hirnschaden und 1 Fleischschaden.<br>
Trashe eine Hardwarekarte: Erhalte eine Aktion für einen Run. Während dieses Runs kannst du keine Subroutinen brechen, die als Teil ihres Effekts Schaden verursachen. Trace-Subroutinen sind davon ausgenommen. Nutze diese Fähigkeit nur in deinem Zug und nur einmal pro Zug.

**EN** Gain [1] at the start of each of your turns. If Mateo, Apprentice Incompetent leaves play, suffer 1 brain and 1 meat damage.<br>
Trash a piece of hardware: Gain an action to make a run, during which you cannot break any subroutines that do damage as part of their effect, except for tracing subroutines. Use this ability only during your turn, and only once per turn.

#### CM-R028 · Rusty, angehender Vandale / Rusty, Apprentice Vandal

**Ressource – Connection / Unique** · Installation 5 · Rare · [ID 1065](../../packages/cards/src/specs/chrysalid-matrix/cm_r028_rusty-apprentice-vandal.card-spec.ts) · **Spielbar** · PDF S. 4 · Zeile 1 · Spalte 1

**DE** Senke dein Handkartenlimit dauerhaft um 2: Erhalte einmal in deinem Zug eine Aktion für einen Run auf HQ oder F&E. Bei Erfolg darfst du beim Zugriff eine gespeicherte Karte kostenlos trashen, auch wenn das sonst verboten ist.<br>
A, [2]: Mische deine Hand in den Stack und ziehe zwei Karten.<br>
Jede einzigartige Karte darf nur einmal im Spiel sein. Trashe alle Kopien bis auf eine.

**EN** Reduce your hand size by 2 for the rest of the game: Once on your turn, gain an action only to run HQ or R&D. On success, you may trash one stored card you access for free, even if normally untrashable.<br>
A, [2]: Shuffle your hand into your stack and draw two cards.<br>
Only one unique card per title may be in play. Trash all extra copies.

#### CM-R029 · Lars Dali, Verbraucherschützer / Lars Dali, Consumer Advocate

**Ressource – Connection / Unique** · Installation 6 · Rare · [ID 1066](../../packages/cards/src/specs/chrysalid-matrix/cm_r029_lars-dali-consumer-advocate.card-spec.ts) · **Spielbar** · PDF S. 4 · Zeile 1 · Spalte 2

**DE** Verliere zu Beginn deines Zuges [2] und verzichte auf deine nächste Aktion. Bist du am Zugende getaggt, trashe Lars Dali. Das lässt sich nicht verhindern.<br>
Agendas mit bereits von der Korp gewerteten Titeln haben +2 Entwicklungsbedarf.<br>
Jede einzigartige Karte darf nur einmal im Spiel sein. Trashe alle Kopien bis auf eine.

**EN** At the start of your turn, lose [2] and forgo your next action. If tagged at the end of your turn, trash Lars Dali. This cannot be prevented.<br>
Agendas with a title the Corp has already scored have +2 difficulty.<br>
Only one unique card per title may be in play. Trash all extra copies.

### Prep

#### CM-R030 · Insiderhandel / Insider Trading

**Prep** · Spielkosten 0 · Rare · [ID 1067](../../packages/cards/src/specs/chrysalid-matrix/cm_r030_insider-trading.card-spec.ts) · **Spielbar** · PDF S. 4 · Zeile 1 · Spalte 3

**DE** Spiele diese Karte nur, wenn die Korp in ihrem letzten Zug mindestens eine Agenda mit dem Untertyp Anlage gewertet hat. Erhalte [3] für jeden Agendapunkt, den die Korp in ihrem letzten Zug erzielt hat. Du kannst in jedem deiner Züge höchstens zwei Kopien von Insiderhandel spielen.

**EN** Play only if the Corp scored any asset agendas during its last turn. Gain [3] per agenda point scored by the Corp during its last turn. You cannot play more than two Insider Trading during each of your turns.

#### CM-R031 · Rekombinanter Quellcode / Recombinant Source Code

**Prep** · Spielkosten 0 · Common · [ID 1068](../../packages/cards/src/specs/chrysalid-matrix/cm_r031_recombinant-source-code.card-spec.ts) · **Spielbar** · PDF S. 4 · Zeile 2 · Spalte 1

**DE** Deinstalliere zwei deiner installierten Programme und mische sie in deinen Stack. Durchsuche dann deinen Stack nach einem Programm und erhalte [2], die du nur zur Installation dieses Programms verwenden darfst. Installiere es, falls möglich. Mische es andernfalls in deinen Stack. Mische anschließend deinen Stack. Gib den ungenutzten Anteil der [2] an die Bank zurück.

**EN** Uninstall two of your installed programs and shuffle them into your stack. Then search your stack for a program and gain [2], which you may use only to install that program. Install that program, if you can; otherwise, shuffle it to your stack. Shuffle your stack afterwards. Return to the bank any of the [2] you did not spend.

#### CM-R032 · Videorechte / Vid Rights

**Prep** · Spielkosten 0 · Uncommon · [ID 1069](../../packages/cards/src/specs/chrysalid-matrix/cm_r032_vid-rights.card-spec.ts) · **Spielbar** · PDF S. 4 · Zeile 2 · Spalte 2

**DE** Entferne beliebig viele Punkte schlechte Publicity von der Korp. Erhalte [3] für jeden so entfernten Punkt.

**EN** Remove any number of Bad Publicity points from the Corp. Gain [3] for each Bad Publicity point removed in this way.

#### CM-R033 · Resonanzschwingungen / Sympathetic Vibrations

**Prep – Sabotage** · Spielkosten 1 · Common · [ID 1070](../../packages/cards/src/specs/chrysalid-matrix/cm_r033_sympathetic-vibrations.card-spec.ts) · **Spielbar** · PDF S. 4 · Zeile 2 · Spalte 3

**DE** Spiele diese Karte nur, wenn du in diesem Zug einen erfolgreichen Run auf HQ durchgeführt hast. Zahle die Rezkosten eines gerezzten ICE, um es und alle gerezzten Kopien dieses ICE für den Rest des Zuges zu derezzen. Am Ende des Zuges darf die Korp alle so derezzten ICE kostenlos rezzen.

**EN** Play only if you have made a successful run on HQ this turn. Pay the rez cost of a piece of rezzed ice to derez it and all rezzed copies of that ice for the remainder of the turn. At the end of the turn, the Corp may rez all of the ice derezzed in this way at no cost.

#### CM-R034 · Was du nicht weißt / What You Don’t Know

**Prep – Detection** · Spielkosten 1 · Common · [ID 1071](../../packages/cards/src/specs/chrysalid-matrix/cm_r034_what-you-dont-know.card-spec.ts) · **Spielbar** · PDF S. 4 · Zeile 3 · Spalte 1

**DE** Exponiere alle ICE an einem einzigen Datenfort.

**EN** Expose all ice on a single data fort.

#### CM-R035 · Rekonstruiertes Anforderungsformular / Requisition Form Rebuild

**Prep – Detection** · Spielkosten 2 · Common · [ID 1072](../../packages/cards/src/specs/chrysalid-matrix/cm_r035_requisition-form-rebuild.card-spec.ts) · **Spielbar** · PDF S. 4 · Zeile 3 · Spalte 2

**DE** Spiele diese Karte nur, wenn du in diesem Zug einen erfolgreichen Run auf das Archiv durchgeführt hast. Wähle bis zu fünf verschiedene Datenforts und exponiere an oder in jedem dieser Forts eine Karte.

**EN** Play only if you made a successful run on the Archives this turn. Choose up to five different data forts and expose one card in or on each of those forts.

#### CM-R036 · Ein Freund eines Freundes eines Freundes / Friend of a Friend of a Friend

**Prep** · Spielkosten 3 · Uncommon · [ID 1073](../../packages/cards/src/specs/chrysalid-matrix/cm_r036_friend-of-a-friend-of-a-friend.card-spec.ts) · **Spielbar** · PDF S. 4 · Zeile 3 · Spalte 3

**DE** Durchsuche deinen Stack nach einem Kontakt und installiere ihn kostenlos. Mische anschließend deinen Stack. Ist der Kontakt am Ende des Zuges noch im Spiel, deinstalliere ihn und nimm ihn auf die Hand.

**EN** Search your stack for a connection, and install it at no cost. Shuffle your stack afterwards. At the end of the turn, if the connection is still in play, uninstall it and take it into your hand.

#### CM-R037 · Trotz oder Tücke? / Spite or Malice?

**Prep** · Spielkosten 0 · Common · [ID 1074](../../packages/cards/src/specs/chrysalid-matrix/cm_r037_spite-or-malice.card-spec.ts) · **Spielbar** · PDF S. 5 · Zeile 1 · Spalte 1

**DE** Führe einen Run durch. Greife bei Erfolg auf keine Karten zu. Du darfst für [X] X Marker von einem gerezzten ICE am Fort entfernen oder beliebig viele Entwicklungsmarker von einer Karte im Fort auf eine andere installierte, entwickelbare Karte nach Wahl der Korp verschieben. Fehlt ein Ziel, darfst du für zweimal [X] X Entwicklungsmarker von der ersten Karte entfernen.

**EN** Make a run. If run is successful, do not access cards. Instead, you may either pay [X] to remove X counters on a rezzed piece of ice on this fort, or move any number of advancement counters from a card installed in this fort to another installed card of the Corp’s choice, and that can be advanced; if there is no such card, then you may pay two times [X] to remove X advancement counters on this card.

*Quellenhinweis* Im Original steht „or the Corp’s choice“. Die Formulierung lässt offen, wer das Ziel auswählt.

[Zur Setübersicht](README.md)
