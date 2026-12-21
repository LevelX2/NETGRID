# Classic · Spoilerliste

[Alle Sets](README.md) · [Legende](README.md#legende) · 54 Karten

C053 und C054 stammen aus Silent Impact v2.2b. NETGRID führt beide unter Classic.

**[Korp (27)](#korp)** · [Agenda (4)](#agenda) · [ICE (11)](#ice) · [Node (4)](#node) · [Upgrade (5)](#upgrade) · [Operation (3)](#operation)

**[Runner (27)](#runner)** · [Programm (7)](#programm) · [Hardware (5)](#hardware) · [Ressource (5)](#ressource) · [Prep (10)](#prep)

## Korp

### Agenda

#### C001 · Datenfort-Neukartierung / Data Fort Remapping

**Agenda – Graue Operation** · Entwicklungsbedarf 4 · Agendapunkte 2 · Common · [ID 5](../../packages/cards/src/specs/classic/onr_classic_001_data-fort-remapping.card-spec.ts)

**DE** Wenn du diese Agenda wertest, lege einen Neukartierungsmarker darauf.<br><br>
Neukartierungsmarker: Beende einen Run.

**EN** Put a Remap counter on Data Fort Remapping when you score it.<br><br>
Remap Counter: End a run.

#### C002 · Superserum

**Agenda – Forschung** · Entwicklungsbedarf 3 · Agendapunkte 2 · Rare · [ID 6](../../packages/cards/src/specs/classic/onr_classic_002_superserum.card-spec.ts)

**DE** Wenn du diese Agenda wertest, entferne alle Virusmarker. Vermeide außerdem die nächsten zwei Virusmarker, die der Runner dir gibt.

**EN** When you score Superserum, remove all Virus counters, and avoid receiving the next two Virus counters Runner gives to you.

#### C003 · Unregistriertes Labor / Unlisted Research Lab

**Agenda – Anlage / Graue Operation** · Entwicklungsbedarf 3 · Agendapunkte 2 · Common · [ID 7](../../packages/cards/src/specs/classic/onr_classic_003_unlisted-research-lab.card-spec.ts)

**DE** Ziehe zu Beginn jedes deiner Züge eine zusätzliche Karte.

**EN** Draw an additional card at the start of each of your turns.

#### C004 · Theorembeweis / Theorem Proof

**Agenda – Forschung** · Entwicklungsbedarf 5 · Agendapunkte 3 · Rare · [ID 8](../../packages/cards/src/specs/classic/onr_classic_004_theorem-proof.card-spec.ts)

**DE** Greift der Runner auf Theorembeweis zu, wertet er die Karte nicht. Er darf sie stattdessen als Programm mit 2 MU installieren, das „A: Werte Theorembeweis“ hat. Verlässt es das Spiel auf andere Weise, wird es aus dem Spiel entfernt.

**EN** If Runner accesses Theorem Proof, he or she does not score it, but instead may install it as a 2 MU program that has the ability "A: Score Theorem Proof" but is removed from the game if it leaves play in any other way.

### ICE

#### C005 · Baskerville

**ICE – Sentry / AP / Hellhound / Sleepy** · Rez 10 · Stärke 4 · Rare · [ID 9](../../packages/cards/src/specs/classic/onr_classic_005_baskerville.card-spec.ts)

**DE** \*Verursache 2 Netzwerkschaden.<br>
\*Trace 5 – Bei Erfolg erhält der Runner einen Baskerville-Counter. Jeder Counter verursacht zu Beginn jedes Runs 2 Netzwerkschaden. Für eine Aktion und [3] darf er einen Baskerville-Counter entfernen.<br>
\*Beende den Run.<br><br>
Die Rezkosten von Baskerville sinken um [5], wenn der Runner in diesem Run einen auffälligen Icebreaker genutzt hat.

**EN** \*Do 2 Net damage.<br>
\*Trace 5 - If trace is successful, give Runner a Baskerville counter. Each counter does 2 Net damage at the start of each run. Runner may remove a Baskerville counter by taking an action to spend [3].<br>
\*End the run.<br><br>
If Runner has used a noisy icebreaker during this run, the cost to rez Baskerville is reduced by [5].

#### C006 · Bolter-Schwarm / Bolter Swarm

**ICE – Sentry / AP / Hellbolt / Sleepy** · Rez 8 · Stärke 4 · Common · [ID 10](../../packages/cards/src/specs/classic/onr_classic_006_bolter-swarm.card-spec.ts)

**DE** \*Verursache 4 Netzwerkschaden.<br>
\*Der Runner kann keine Subroutine des nächsten ICE brechen, dem er während dieses Runs begegnet.<br><br>
Die Rezkosten von Bolter Swarm sinken um [5], wenn der Runner in diesem Run einen auffälligen Icebreaker genutzt hat.

**EN** \*Do 4 Net damage.<br>
\*Runner cannot break any subroutines on the next piece of ice encountered during this run.<br><br>
If Runner has used a noisy icebreaker during this run, the cost to rez Bolter Swarm is reduced by [5].

#### C007 · Hirnentzug / Brain Drain

**ICE – Sentry / Black ICE / AP** · Rez 3 · Stärke 3 · Rare · [ID 11](../../packages/cards/src/specs/classic/onr_classic_007_brain-drain.card-spec.ts)

**DE** \*Wirf einen Würfel. Bei einer 1: Verursache 3 Hirnschaden.

**EN** \*Roll a die. On a 1, do 3 brain damage.

#### C008 · Scharfschütze / Deadeye

**ICE – Sentry / Killer / Sleepy** · Rez 5 · Stärke 0 · Common · [ID 12](../../packages/cards/src/specs/classic/onr_classic_008_deadeye.card-spec.ts)

**DE** \*Trashe ein Programm.<br>
\*Beende den Run.<br><br>
Die Rezkosten von Deadeye sinken um [5], wenn der Runner in diesem Run einen auffälligen Icebreaker genutzt hat.

**EN** \*Trash a program.<br>
\*End the run.<br><br>
If Runner has used a noisy icebreaker during this run, the cost to rez Deadeye is reduced by [5].

#### C009 · Müllcontainer / Dumpster

**ICE – Code Gate / Deflector** · Rez 5 · Stärke 5 · Rare · [ID 13](../../packages/cards/src/specs/classic/onr_classic_009_dumpster.card-spec.ts)

**DE** Installiere Dumpster nicht an dem Archiv.<br><br>
\*Statt Dumpster zu passieren, begegnet der Runner dem äußersten gerezzten ICE des Archivs. Der Run führt nun auf das Archiv. Ohne gerezztes ICE dort gilt das letzte ICE als passiert.

**EN** Dumpster cannot be installed on the Archives.<br>
\*Runner is now encountering the outermost piece of rezzed ice on the Archives, instead of passing Dumpster. The run is now considered to be a run on the Archives. If there is no rezzed ice on the Archives, Runner is considered to have passed the last piece of ice on the Archives.

#### C010 · Fangfalle / Entrapment

**ICE – Code Gate / Deflector** · Rez 2 · Stärke 4 · Common · [ID 14](../../packages/cards/src/specs/classic/onr_classic_010_entrapment.card-spec.ts)

**DE** \*Du darfst [2] zahlen. Dann begegnet der Runner statt Entrapment zu passieren dem äußersten gerezzten ICE eines Datenforts deiner Wahl. Der Run führt nun dorthin. Ohne gerezztes ICE dort gilt das letzte ICE als passiert.

**EN** \*If you pay [2], Runner is now encountering the outermost piece of rezzed ice on a data fort of your choice, instead of passing Entrapment. The run is now considered to be a run on that data fort. If there is no rezzed ice on that fort, Runner is considered to have passed the last piece of ice on that fort.

#### C011 · Gletscher / Glacier

**ICE – Wall** · Rez 0 · Stärke 5 · Rare · [ID 15](../../packages/cards/src/specs/classic/onr_classic_011_glacier.card-spec.ts)

**DE** Das Rezzen von Glacier kostet zusätzlich 1 Agendapunkt.<br><br>
\*Beende den Run.<br>
\*Beende den Run.<br><br>
[1]: Versetze Glacier an die äußerste ICE-Position eines anderen Datenforts. Nur zu Beginn eines Runs. Auch ungerezzt darfst du es so versetzen; decke es dann auf.

**EN** Rezzing Glacier costs 1 agenda point, in addition to the normal cost.<br>
\*End the run.<br>
\*End the run.<br><br>
[1]: Move Glacier to the outermost position of any other data fort. Use this ability only at the start of a run. You may use this ability even if Glacier is unrezzed, in which case, you reveal it.

#### C012 · Imperiale Garde / Imperial Guard

**ICE – Sentry / Killer / Sleepy** · Rez 10 · Stärke 5 · Common · [ID 16](../../packages/cards/src/specs/classic/onr_classic_012_imperial-guard.card-spec.ts)

**DE** \*Trashe ein Programm.<br>
\*Beende den Run.<br><br>
Die Rezkosten von Imperial Guard sinken um [5], wenn der Runner in diesem Run einen auffälligen Icebreaker genutzt hat.

**EN** \*Trash a program.<br>
\*End the run.<br><br>
If Runner has used a noisy icebreaker during this run, the cost to rez Imperial Guard is reduced by [5].

#### C013 · Rätsel / Puzzle

**ICE – Code Gate** · Rez 2 · Stärke 5 · Common · [ID 17](../../packages/cards/src/specs/classic/onr_classic_013_puzzle.card-spec.ts)

**DE** \*Beende den Run und trashe Puzzle am Zugende.<br>
\*Beende den Run und trashe Puzzle am Zugende.

**EN** \*End the run, and trash Puzzle at end of turn.<br>
\*End the run, and trash Puzzle at end of turn.

#### C014 · Falltür / Trapdoor

**ICE – Code Gate / Deflector** · Rez 3 · Stärke 3 · Rare · [ID 18](../../packages/cards/src/specs/classic/onr_classic_014_trapdoor.card-spec.ts)

**DE** Installiere Trapdoor nur an F&E oder HQ.<br><br>
\*Statt Trapdoor zu passieren, begegnet der Runner dem äußersten gerezzten ICE eines Neben-Datenforts deiner Wahl. Der Run führt nun dorthin. Ohne gerezztes ICE dort gilt das letzte ICE als passiert. Ohne Neben-Datenforts bricht der Runner diese Subroutine automatisch.

**EN** Install only on R&D or HQ.<br>
\*Instead of passing Trapdoor, the Runner encounters the outermost rezzed ICE on a subsidiary data fort you choose. The run is now on that fort. If it has no rezzed ICE, the Runner is considered past its last ICE. The Runner automatically breaks this subroutine if there are no subsidiary data forts.

#### C015 · Wirbel / Vortex

**ICE – Code Gate / Deflector** · Rez 0 · Stärke 2 · Common · [ID 19](../../packages/cards/src/specs/classic/onr_classic_015_vortex.card-spec.ts)

**DE** \*Du darfst [2] zahlen. Dann begegnet der Runner statt Vortex zu passieren dem äußersten gerezzten ICE eines Datenforts deiner Wahl. Der Run führt nun dorthin. Ohne gerezztes ICE dort gilt das letzte ICE als passiert.

**EN** \*If you pay [2], Runner is now encountering the outermost piece of rezzed ice on a data fort of your choice, instead of passing Vortex. The run is now considered to be a run on that data fort. If there is no rezzed ice on that fort, Runner is considered to have passed the last piece of ice on that fort.

### Node

#### C019 · Rücksichtsloses Einsatzteam / Indiscriminate Response Team

**Node – Schwarze Operation** · Rez 0 · Trashkosten 2 · Rare · [ID 23](../../packages/cards/src/specs/classic/onr_classic_019_indiscriminate-response-team.card-spec.ts)

**DE** Nach einem erfolgreichen Run darfst du den Runner seine Hand in seinen Stack mischen und anschließend ebenso viele Karten ziehen lassen, wie er zuvor auf der Hand hatte.

**EN** After Runner makes a successful run, you may have Runner shuffle his or her hand into his or her stack and then draw as many cards as he or she had before.

#### C021 · Satellitenüberwachung / Satellite Monitors

**Node** · Rez 3 · Trashkosten 1 · Common · [ID 25](../../packages/cards/src/specs/classic/onr_classic_021_satellite-monitors.card-spec.ts)

**DE** Zu Beginn jedes eigenen Zuges darfst du für jeden Run des Runners in seinem letzten Zug einen Würfel werfen. Für jede 1 erhält der Runner einen Tag.

**EN** At the start of each of your turns, you may roll a die for each run Runner made during his or her last turn. For each 1, give Runner a tag.

#### C025 · Strategieplanungsgruppe / Strategic Planning Group

**Node – Einzigartig** · Rez 2 · Trashkosten 4 · Rare · [ID 29](../../packages/cards/src/specs/classic/onr_classic_025_strategic-planning-group.card-spec.ts)

**DE** Immer wenn du eine oder mehrere Karten ziehst, ziehe eine zusätzliche Karte. Lege dann eine der gezogenen Karten unter F&E.<br><br>
(Es darf nur eine einzigartige Karte desselben Namens im Spiel sein. Sind mehrere im Spiel, trashe alle bis auf eine.)

**EN** Whenever you draw one or more cards, draw an extra card. Then place one of the drawn cards on the bottom of R&D.<br><br>
(Only one unique card of a particular name can be in play at a time. If for some reason more than one is in play, trash all but one.)

#### C053 · Geschützte Reserven / Protected Resources

**Node – Transaktionen** · Rez 0 · Trashkosten 8 · Seltenheit nicht angegeben · [ID 57](../../packages/cards/src/specs/classic/onr_classic_053_protected-resources.card-spec.ts)

**DE** [1]: Verschiebe beliebig viele Credits aus deinem Vorrat auf Protected Resources.<br><br>
A: Verschiebe beliebig viele Credits von Protected Resources in deinen Vorrat.

**EN** [1]: Move any number of bits from your bit pool to Protected Resources.<br>
A: Move any number of bits from Protected Resources to your bit pool.

### Upgrade

#### C020 · Stadtnetz London / London City Grid

**Upgrade – Region** · Rez 3 · Trashkosten 6 · Rare · [ID 24](../../packages/cards/src/specs/classic/onr_classic_020_london-city-grid.card-spec.ts)

**DE** Für jede Subroutine eines auffälligen Icebreakers, die der Runner während eines Runs auf diesen Datenfort nutzt, muss er zusätzlich zu den normalen Kosten [1] zahlen.<br><br>
Rezze eine Region bei der Installation. Installiere sie nur, wenn du ihre Rezkosten bezahlen kannst. Pro Datenfort darf nur eine Region installiert sein; trashe ältere Regionen.

**EN** Runner must pay [1], in addition to the normal cost, to use each subroutine of a noisy icebreaker during runs on this fort.<br><br>
Rez a region when you install it. Install a region only if you can pay to rez it. Only one region may be installed in each fort. Trash older ones.

#### C022 · Selbstzerstörung / Self-Destruct

**Upgrade – Hinterhalt** · Rez 2 · Trashkosten 0 · Common · [ID 26](../../packages/cards/src/specs/classic/onr_classic_022_self-destruct.card-spec.ts)

**DE** Installiere Selbstzerstörung nur in einem Neben-Datenfort.<br><br>
[T]: Trashe alle anderen Karten, die in oder an diesem Datenfort installiert sind. Füge für jede so erfolgreich getrashte Karte 1 Netzwerkschaden zu. Nur beim Zugriff des Runners auf Selbstzerstörung.

**EN** Install Self-Destruct only in a subsidiary data fort.<br><br>
[T]: Trash all other cards installed in or on this data fort. Do 1 Net damage for each card successfully trashed in this way. Use this ability only when Runner accesses Self-Destruct.

#### C023 · Schocktherapie / Shock Treatment

**Upgrade – Hinterhalt** · Rez 2 · Trashkosten 5 · Rare · [ID 27](../../packages/cards/src/specs/classic/onr_classic_023_shock-treatment.card-spec.ts)

**DE** Greift der Runner auf Schocktherapie zu, trashe alle Hardwarekarten und zwei Programme. Ignoriere diesen Effekt, falls der Runner weniger als vier Tags hat.

**EN** When Runner accesses Shock Treatment, trash all pieces of hardware and two programs. Ignore this effect unless Runner has four or more tags.

#### C024 · Sterdroid

**Upgrade** · Rez 0 · Trashkosten 0 · Common · [ID 28](../../packages/cards/src/specs/classic/onr_classic_024_sterdroid.card-spec.ts)

**DE** [3], [T]: Wähle ein ICE. Verdopple seine Stärke bis zum Ende des Zuges. Würde sie dadurch über 10 steigen, beträgt sie stattdessen 10.

**EN** [3], [T]: Choose a piece of ice. That ice's strength is doubled until end of turn. If this would raise the ice's strength above 10, its strength becomes 10.

#### C026 · Straßen-Vollstrecker / Street Enforcer

**Upgrade – Sysop** · Rez 1 · Trashkosten 3 · Rare · [ID 30](../../packages/cards/src/specs/classic/onr_classic_026_street-enforcer.card-spec.ts)

**DE** Zu Beginn jedes Runs auf diesen Datenfort verliert der Runner [X], wobei X seiner Anzahl an Tags entspricht.

**EN** At the start of each run on this data fort, Runner loses [X], where X is equal to the number of tags Runner has.

### Operation

#### C016 · Schlechte Zeiten / Badtimes

**Operation – Virus** · Spielkosten 4 · Common · [ID 20](../../packages/cards/src/specs/classic/onr_classic_016_badtimes.card-spec.ts)

**DE** Spiele diese Karte nur, falls der Runner getaggt ist. Die MU des Runners wird bis zum Ende des Zuges um 2 reduziert.

**EN** Play only if Runner is tagged. Runner's MU is reduced by 2 until end of turn.

#### C017 · Konzernrochade / Corporate Shuffle

**Operation – Doppelt** · Spielkosten 0 · Common · [ID 21](../../packages/cards/src/specs/classic/onr_classic_017_corporate-shuffle.card-spec.ts)

**DE** Ziehe fünf Karten und mische dann eine Karte aus dem HQ in F&E.<br><br>
Das Ausspielen einer Doppeloperation kostet in diesem Zug zwei aufeinanderfolgende Aktionen statt einer.

**EN** Draw five cards, then shuffle a card stored in HQ into R&D.<br><br>
Playing a double operation costs two consecutive actions this turn instead of one.

#### C018 · Rückgewinnungsprojekt / Reclamation Project

**Operation – Doppelt** · Spielkosten 0 · Rare · [ID 22](../../packages/cards/src/specs/classic/onr_classic_018_reclamation-project.card-spec.ts)

**DE** Durchsuche das Archiv nach beliebig vielen ICE-Karten. Zeige diese Karten dem Runner und nimm sie ins HQ.<br><br>
Das Ausspielen einer Doppeloperation kostet in diesem Zug zwei aufeinanderfolgende Aktionen statt einer.

**EN** Search the archives for any number of ice cards. Show those cards to Runner, then store them in HQ.<br><br>
Playing a double operation costs two consecutive actions this turn instead of one.

## Runner

### Programm

#### C027 · Frühwurm / Early Worm

**Programm – Icebreaker / Worm** · Installation 4 · MU 1 · Stärke 2 · Common · [ID 31](../../packages/cards/src/specs/classic/onr_classic_027_early-worm.card-spec.ts)

**DE** [1]: Breche eine Wall-Subroutine.<br><br>
[2]: +3 Stärke.

**EN** [1]: Break wall subroutine.<br><br>
[2]: +3 strength

#### C028 · Matador

**Programm – Icebreaker / Killer** · Installation 4 · MU 1 · Stärke 0 · Common · [ID 32](../../packages/cards/src/specs/classic/onr_classic_028_matador.card-spec.ts)

**DE** [1]: Breche eine Sentry-Subroutine.<br><br>
[3]: +5 Stärke.

**EN** [1]: Break sentry subroutine.<br><br>
[3]: +5 strength

#### C029 · MS-todon

**Programm – Icebreaker / Killer / Auffällig** · Installation 4 · MU 1 · Stärke 2 · Common · [ID 33](../../packages/cards/src/specs/classic/onr_classic_029_ms-todon.card-spec.ts)

**DE** [1]: Breche eine Sentry-Subroutine.<br><br>
[1]: +1 Stärke.<br><br>
Wenn du mit MS-todon erstmals in einem Run eine Sentry-Subroutine brichst, verliere nach Möglichkeit alle Credits auf Karten mit Tarnung und erhalte 1 Tag von der Korp.

**EN** [1]: Break sentry subroutine.<br><br>
[1]: +1 strength.<br><br>
The first time during each run that you break a sentry subroutine with MS-todon, lose all bits from all stealth cards, if you can, and the Corp gives you a tag.

#### C030 · Gedankenfreund / Psychic Friend

**Programm – Icebreaker** · Installation 2 · MU 1 · Stärke 1 · Common · [ID 34](../../packages/cards/src/specs/classic/onr_classic_030_psychic-friend.card-spec.ts)

**DE** [1]: Breche eine Code-Gate-Subroutine.<br><br>
[2]: +1 Stärke bis zum Zugende.

**EN** [1]: Break code gate subroutine.<br><br>
[2]: +1 strength until end of turn

#### C031 · Miet-Ikone / Rent-I-Con

**Programm – Icebreaker** · Installation 3 · MU 2 · Stärke 2 · Rare · [ID 35](../../packages/cards/src/specs/classic/onr_classic_031_rent-i-con.card-spec.ts)

**DE** [1]: Breche eine ICE-Subroutine. Trashe Miet-Ikone am Ende dieses Runs.<br><br>
[1]: +1 Stärke.

**EN** [1]: Break ice subroutine. At the end of this run, trash Rent-I-Con.<br><br>
[1]: +1 strength

#### C032 · Bauplan-Suchmaschine / Schematics Search Engine

**Programm** · Installation 2 · MU 1 · Rare · [ID 36](../../packages/cards/src/specs/classic/onr_classic_032_schematics-search-engine.card-spec.ts)

**DE** Immer wenn du auf Karten in HQ zugreifst, exponiere alle installierten Karten der Korp.

**EN** Whenever you access cards from HQ, expose all of the Corp's installed cards.

#### C033 · Sekundenkleber / Superglue

**Programm** · Installation 2 · MU 1 · Common · [ID 37](../../packages/cards/src/specs/classic/onr_classic_033_superglue.card-spec.ts)

**DE** [T]: Derezze ein ICE, dessen sämtliche Subroutinen du gerade gebrochen hast.

**EN** [T]: Derez a piece of ice. Use this ability only if you have just broken all the subroutines of that piece of ice.

### Hardware

#### C047 · Kleine schwarze Box / Little Black Box

**Hardware – Deck** · Installation 4 · MU-Bonus +1 · Handkartenlimit +1 · Wiederkehrende Credits 1 · Rare · [ID 51](../../packages/cards/src/specs/classic/onr_classic_047_little-black-box.card-spec.ts)

**DE** +1 MU und +1 Handgröße.<br><br>
Verhindert pro Zug insgesamt bis zu 1 Netzwerk- oder Hirnschaden.<br><br>
Lege beim Installieren [1] aus der Bank auf Kleine schwarze Box. Nutze ihn nur zur Erhöhung deines Links. Wird er verwendet, fülle ihn zu Beginn deines nächsten Zuges auf.<br><br>
(Es darf nur ein Deck im Spiel sein. Trashe alle älteren Decks.)

**EN** Provides +1 MU and +1 hand size.<br><br>
Prevent up to 1 Net or brain damage each turn.<br><br>
Put [1] from the bank on Little Black Box when it is installed. Use this bit only to pay for increasing your link. If you use the bit, replace it from the bank at the start of your next turn.<br><br>
(Only one deck can be in play at a time. Trash any older decks.)

#### C048 · Omnitech „Spinal Tap“ / Omnitech "Spinal Tap" Cybermodem

**Hardware – Deck / Zufall** · Installation 5 · MU-Bonus +1 · Wiederkehrende Credits 2 · Rare · [ID 52](../../packages/cards/src/specs/classic/onr_classic_048_omnitech-spinal-tap-cybermodem.card-spec.ts)

**DE** +1 MU.<br>
Installiere mit [2] aus der Bank. Nur für Icebreaker in Runs oder +Link; nach Verwendung zu deinem Zugbeginn auffüllen.<br>
Zugbeginn: Würfle. Bei einer 1: 2 unverhinderbarer Hirnschaden.<br>
Bei Verlassen des Spiels: 2 Hirnschaden.<br><br>
(Nur ein Deck im Spiel. Trashe ältere Decks.)

**EN** +1 MU.<br>
Install with [2] from the bank, for icebreakers during runs or increasing link only. Refill used credits at your next turn’s start.<br>
Turn start: Roll a die; on a 1, take 2 unpreventable brain damage.<br>
When this leaves play: Take 2 brain damage.<br><br>
(Only one deck can be in play. Trash older decks.)

#### C049 · Omnitech-Nassspeicher / Omnitech Wet Drive

**Hardware – Kybernetik** · Installation 0 · Rare · [ID 53](../../packages/cards/src/specs/classic/onr_classic_049_omnitech-wet-drive.card-spec.ts)

**DE** Deine Basis-MU entsprechen deiner Handkartenanzahl statt 4.

**EN** Your base MU is equal to the number of cards in your hand instead of 4.

#### C051 · Camaro-Oldtimer / Vintage Camaro

**Hardware – Fahrzeug** · Installation 1 · Common · [ID 55](../../packages/cards/src/specs/classic/onr_classic_051_vintage-camaro.card-spec.ts)

**DE** [1], setze deine nächste Aktion aus: Vermeide einen Tag.

**EN** [1], Forgo your next action: Avoid receiving a tag.

#### C052 · Zetatech-Tragestation / Zetatech Portastation

**Hardware** · Installation 3 · Wiederkehrende Credits 1 · Common · [ID 56](../../packages/cards/src/specs/classic/onr_classic_052_zetatech-portastation.card-spec.ts)

**DE** Lege beim Installieren [1] aus der Bank auf Zetatech-Tragestation. Nutze ihn nur zum Spielen von Preps. Wird er verwendet, fülle ihn zu Beginn deines nächsten Zuges aus der Bank auf.

**EN** Put [1] from the bank on Zetatech Portastation when it is installed. Use this bit only to pay for playing preps. If you use the bit, replace it from the bank at the start of your next turn.

### Ressource

#### C044 · Absteige / Crash Space

**Ressource – Einzigartig** · Installation 2 · Rare · [ID 48](../../packages/cards/src/specs/classic/onr_classic_044_crash-space.card-spec.ts)

**DE** Erhalte zu Beginn jedes deiner Züge [1].<br><br>
Alle Trace-Versuche sind automatisch erfolgreich und geben dir zusätzlich zu ihren anderen Folgen einen Tag.<br><br>
Verlässt diese Karte das Spiel, verliere [2].<br><br>
A: Trashe diese Karte.<br><br>
(Nur eine einzigartige Karte je Name im Spiel. Bei mehreren: Trashe alle bis auf eine.)

**EN** Gain [1] at the start of each of your turns.<br><br>
All trace attempts automatically succeed and give you a tag in addition to their other effects.<br><br>
When this leaves play, lose [2].<br><br>
A: Trash this card.<br><br>
(Only one unique card of each name may be in play. Trash all but one.)

#### C045 · Elena Laskova

**Ressource – Kontakt – Einzigartig** · Installation 3 · Rare · [ID 49](../../packages/cards/src/specs/classic/onr_classic_045_elena-laskova.card-spec.ts)

**DE** Wenn du einen Prep spielst, erhalte beim ersten Creditgewinn durch dessen Effekt zusätzlich [1].<br><br>
(Nur eine einzigartige Karte je Name im Spiel. Bei mehreren: Trashe alle bis auf eine.)

**EN** Whenever you play a prep, gain an additional [1] the first time you gain bits from its effect.<br><br>
(Only one unique card of each name may be in play. Trash all but one.)

#### C046 · Chefarchivar / Executive File Clerk

**Ressource – Kontakt / Verborgen** · Installation 0 · Common · [ID 50](../../packages/cards/src/specs/classic/onr_classic_046_executive-file-clerk.card-spec.ts)

**DE** [2], [T]: Sieh dir alle Karten in HQ an.<br><br>
(Verdeckte Ressourcen werden verdeckt installiert und offen in die Ablage gelegt.)

**EN** [2],[T]: Look at all cards stored in HQ.<br><br>
(Hidden resources are installed face down and enter the heap face up.)

#### C050 · Sandbox-Schürfung / Sandbox Dig

**Ressource – Verborgen** · Installation 0 · Common · [ID 54](../../packages/cards/src/specs/classic/onr_classic_050_sandbox-dig.card-spec.ts)

**DE** [3], [T]: Sieh dir die obersten drei Karten von F&E an.<br><br>
(Verdeckte Ressourcen werden verdeckt installiert und offen in die Ablage gelegt.)

**EN** [3], [T]: Look at the top three cards stored in R&D.<br><br>
(Hidden resources are installed face down and enter the heap face up.)

#### C054 · Telefonfreak / Phone Freak

**Ressource – Kontakt** · Installation 0 · Seltenheit nicht angegeben · [ID 58](../../packages/cards/src/specs/classic/onr_classic_054_phone-freak.card-spec.ts)

**DE** Lege beim Installieren [3] aus der Bank auf Telefonfreak. Nutze sie nur zur Erhöhung deines Links. Verwendete Credits werden zu Beginn deines nächsten Zuges aus der Bank aufgefüllt.

**EN** Put 3 credits from the bank on Phone Freak when it is installed. Use these bits only to pay for increasing your link. If you use any of these bits, replace them from the bank at the start of your next turn.

### Prep

#### C034 · Kontakte zur Boostergang / Boostergang Connections

**Prep** · Spielkosten 7 · Rare · [ID 38](../../packages/cards/src/specs/classic/onr_classic_034_boostergang-connections.card-spec.ts)

**DE** Trashe deine Hand. Suche im Stack so viele Karten, wie du tatsächlich getrasht hast, und nimm sie auf die Hand. Mische den Stack.

**EN** Trash your hand. Search your stack for as many cards as were successfully trashed in this way and bring them into your hand. Shuffle your stack afterward.

#### C035 · Bestechlich / Corruption

**Prep** · Spielkosten 0 · Rare · [ID 39](../../packages/cards/src/specs/classic/onr_classic_035_corruption.card-spec.ts)

**DE** Nur wenn du in diesem Zug Agendapunkte erzielt hast. Verliere alle so erzielten Punkte; die Korp erhält ebenso viele. Erhalte je verlorenem Punkt 10 Credits. Die Korp gibt dir einen Tag.

**EN** Play only if you scored any agendas this turn. Lose all agenda points you scored this turn, and the Corp scores that many agenda points. Gain [10] per agenda point lost in this way, and the Corp gives you a tag.

#### C036 · Her mit dem ’Drine / Do the 'Drine

**Prep** · Spielkosten 0 · Rare · [ID 40](../../packages/cards/src/specs/classic/onr_classic_036_do-the-drine.card-spec.ts)

**DE** Erleide beliebig viel unverhinderbaren Hirnschaden, ohne zu flatlinen oder deine maximale Handgröße unter 0 zu senken. Erhalte dafür je Schadenspunkt 4 Credits.

**EN** Suffer any amount of brain damage, but not enough to flatline you or to reduce your hand size to less than 0. Gain [4] for each point of brain damage you suffer in this way. This damage cannot be prevented.

#### C037 · Gefunden, behalten / Finders Keepers

**Prep – Zufall** · Spielkosten 7 · Common · [ID 41](../../packages/cards/src/specs/classic/onr_classic_037_finders-keepers.card-spec.ts)

**DE** Wirf 3 Würfel. Erhalte Credits in Höhe ihrer Summe.

**EN** Roll three dice. Gain that many bits.

#### C038 · Gypsy-Zeitplananalyse / Gypsy™ Schedule Analyzer

**Prep** · Spielkosten 2 · Rare · [ID 42](../../packages/cards/src/specs/classic/onr_classic_038_gypsytm-schedule-analyzer.card-spec.ts)

**DE** Führe einen Run auf F&E durch. Decke bei Erfolg statt der Zugriffe Karten von F&E auf, bis eine Agenda erscheint oder F&E leer ist. Lege die Agenda, falls vorhanden, in HQ. Mische die übrigen aufgedeckten Karten in F&E.

**EN** Make a run on R&D. If run is successful, do not access any cards. Instead, reveal cards one at a time from R&D until you reveal an agenda card or there are no cards left in R&D. Store the agenda, if any, in HQ and shuffle the other revealed cards, if any, into R&D.

#### C039 · Bibliotheksrecherche / Library Search

**Prep** · Spielkosten 2 · Common · [ID 43](../../packages/cards/src/specs/classic/onr_classic_039_library-search.card-spec.ts)

**DE** Führe einen Run auf F&E oder HQ durch. Greife bei Erfolg auf 2 zusätzliche Karten zu, falls du keine auffälligen Icebreaker verwendet hast und kein Trace-Versuch stattfand.

**EN** Make a run on R&D or HQ. If run is successful, access two additional cards if you used no noisy icebreakers during the run and if no trace attempts were made during the run.

#### C040 · Körper-Upgrade / Meat Upgrade

**Prep – Doppelt** · Spielkosten 2 · Rare · [ID 44](../../packages/cards/src/specs/classic/onr_classic_040_meat-upgrade.card-spec.ts)

**DE** Entferne kostenlos bis zu 2 Tags und ziehe 3 Karten.<br><br>
(Doppel-Prep: Das Ausspielen kostet 2 aufeinanderfolgende Aktionen statt 1.)

**EN** Remove up to two tags, at no cost, and draw three cards. <br><br>
(Double prep: Playing this costs two consecutive actions instead of one.)

#### C041 · Beziehungen spielen lassen / Networking

**Prep – Doppelt** · Spielkosten 3 · Common · [ID 45](../../packages/cards/src/specs/classic/onr_classic_041_networking.card-spec.ts)

**DE** Erhalte 9 Credits.<br><br>
(Doppel-Prep: Das Ausspielen kostet 2 aufeinanderfolgende Aktionen statt 1.)

**EN** Gain [9]. <br><br>
(Double prep: Playing this costs two consecutive actions instead of one.)

#### C042 · Panzer-Run / Panzer Run

**Prep – Doppelt** · Spielkosten 1 · Common · [ID 46](../../packages/cards/src/specs/classic/onr_classic_042_panzer-run.card-spec.ts)

**DE** Erhalte 4 Credits und ziehe 2 Karten.<br><br>
(Doppel-Prep: Das Ausspielen kostet 2 aufeinanderfolgende Aktionen statt 1.)

**EN** Gain [4] and draw two cards. <br><br>
(Double prep: Playing this costs two consecutive actions instead of one.)

#### C043 · Störfeuer / Running Interference

**Prep – Doppelt** · Spielkosten 2 · Rare · [ID 47](../../packages/cards/src/specs/classic/onr_classic_043_running-interference.card-spec.ts)

**DE** Führe einen Run durch. Währenddessen bezahlt die Korp für jeden ICE-Rez zusätzlich die normalen Rezkosten ein weiteres Mal.<br><br>
(Doppel-Prep: Das Ausspielen kostet 2 aufeinanderfolgende Aktionen statt 1.)

**EN** Make a run. During that run, the Corp must pay [X], in addition to the normal cost, to rez each piece of ice, where X is the rez cost of that piece of ice. <br><br>
(Double prep: Playing this costs two consecutive actions instead of one.)

[Zur Setübersicht](README.md)
