# Technical Overview – Inside NETGRID

The Runner is about to attack HQ, the Corp’s hand. One piece of ICE stands in the way. The Corp knows it is *Wall of Static*. The Runner has never seen it. If you put the Runner-Bot in the Runner’s seat, should it know how many credits to save for that wall?

It can make a guess. It can count the Corp’s credits and remember other ICE it has seen. **It cannot look up which card is face down at HQ.** Yet the same program must know exactly which card is there to charge the Corp the right price and resolve the encounter.

That tension shapes NETGRID. Follow this run from the card definition to the game log, then see what happens when *Aubrey, Apprentice Cowboy* gives the Runner a second run before the turn can end.

**On this page**

1. [The modules behind the board](#the-modules-behind-the-board)
2. [Nine design principles](#nine-design-principles)
3. [From card text to executable rules](#from-card-text-to-executable-rules)
4. [A run on HQ](#a-run-on-hq)
5. [Who knows what](#who-knows-what)
6. [Two runs and a turn that waits](#two-runs-and-a-turn-that-waits)
7. [How the bots choose](#how-the-ai-chooses)
8. [Replay and verification](#replay-and-verification)
9. [Where the game runs](#where-the-game-runs)

## The modules behind the board

A player sees a board, a hand of cards and a few possible moves. Three questions determine what happens next. The rules engine asks **what is legal**. A human or a computer player decides **what is worth doing**. The match server checks **who is entitled to act in this game** and keeps a record of what happened.

![The web client and playing bots exchange choices and views with the match server. The server calls the rules engine and saves match data to SQLite.](diagrams/01-architecture.svg)

The arrows show how a live match works. The playing bots run on the host. A browser on another computer can play against them without installing a bot or downloading the host’s match database.

| Module | Responsibility during play |
| --- | --- |
| [Web client](https://github.com/LevelX2/NETGRID/tree/main/apps/web) | React and Next.js present the board, card menus, clocks and game log in the player’s language. |
| [Match server](https://github.com/LevelX2/NETGRID/tree/main/apps/server) | The Node.js service manages sessions, seats and clocks, submits actions and distributes updates. |
| [Rules engine](https://github.com/LevelX2/NETGRID/tree/main/packages/engine) | TypeScript code computes legal actions, resolves choices and produces a new position and events. |
| [Card definitions](https://github.com/LevelX2/NETGRID/tree/main/packages/cards) | The registry supplies each consumer with the card facts it needs. |
| [Catalog](https://github.com/LevelX2/NETGRID/tree/main/packages/catalog) and [decks](https://github.com/LevelX2/NETGRID/tree/main/packages/decks) | Public card information supports browsing, building lists and checking a deck against a format. |
| [Bot planners (`ai` package)](https://github.com/LevelX2/NETGRID/tree/main/packages/ai) | A planner weighs possible moves using its side’s knowledge and the actions on offer. |
| [Shared types](https://github.com/LevelX2/NETGRID/tree/main/packages/shared) | Common definitions give actions, choices and views the same meaning across modules. |

The engine has no need for a browser window, a network connection or a database. That makes it possible to put the same difficult position in front of a human player, a bot planner or an automated test. The rules for resolving it stay the same.

## Nine design principles

| Principle | What you can observe |
| --- | --- |
| **One rules authority** | Changing the opponent from a human to a computer player leaves the cost of rezzing ICE unchanged. |
| **One definition per rule card** | Every copy of *Wall of Static* starts with the same printed strength. |
| **Choose from legal actions** | An old menu cannot give you an extra action after the position changes. |
| **Protect hidden information** | A facedown card must stay anonymous even in the identifiers behind a button. |
| **Reproducible play** | A recorded random discard can be checked again from the same starting conditions. |
| **Separate responsibilities** | Reconnecting changes how you reach the match. The engine still decides whose choice is pending. |
| **Reusable mechanics** | Cards with different names can use the same instruction to end a run. |
| **Reject incomplete choices** | An invalid target cannot silently turn into the first available target. |
| **Independent presentation** | Two players can use different languages and artwork and still agree on the result. |

## From card text to executable rules

### Wall of Static

The English card says “End the run.” The German *Rauschwall* says “Beende den Run.” The French *Mur de parasites* says “Mettez fin au piratage.” All three describe the same subroutine.

A card author records its meaning explicitly in a **CardSpec**, a structured definition in a `.card-spec.ts` file. The engine reads the declared effect. It never has to interpret an English sentence during a game. A translator can improve the wording without changing what happens at HQ.

![Wall of Static maps to definition 491. Its mechanical data specifies a rez cost of 3, fixed strength 2 and one end-the-run subroutine.](diagrams/02-card-spec.svg)

Here are selected fields from the [actual Wall of Static definition](https://github.com/LevelX2/NETGRID/blob/main/packages/cards/src/specs/originalset-v1/onr_v1_279_wall-of-static.card-spec.ts). The surrounding declarations and fields unrelated to this encounter are omitted.

```ts
engine: {
  characteristics: {
    numeric: { rezCost: 3 },
    strength: {
      kind: "fixed",
      value: 2,
    },
  },
  printedSubroutines: [
    { kind: "end_the_run" },
  ],
}
```

These three values answer different questions. Three credits is the printed price for the Corp to activate the ICE. Two is the strength the Runner must take into account when using a breaker. The subroutine describes what happens **if it resolves**. Paying to rez the wall does not by itself end the run.

### What belongs in a CardSpec

| Section | Contents |
| --- | --- |
| `identity` | The definition ID, canonical title, side and card type. |
| `text` | The printed wording, translated titles and text for players. |
| `rules` | References that explain where the rule came from. |
| `engine` | The mechanical description, including costs, timing, conditions, targets, limits and effects. |
| `planningAnnotations` | Optional hints about strategic uses, such as protecting HQ. They give no permission to play a card. |
| `printings` | Set and collector information for the printed versions. |
| `publication` | The card’s publication status. |

The final specification contains data. A card author can combine existing effects and supply their parameters. If a new card introduces a genuinely new interaction, the developers first need to define its meaning and teach the engine how to execute it. A new line of card text alone cannot add a rule.

### One definition, many copies

The number **279** identifies the printing of *Wall of Static* in its set. **491** identifies the rule definition inside NETGRID. Neither number tells you which copy the Corp installed at HQ.

Suppose the Corp installs a second copy at R&D. The Corp can rez one while leaving the other face down. Both instances refer to definition 491, but each has its own location and state. A change to one copy leaves the other alone. This also lets many games share fixed card data in memory.

### How the registry distributes card data

A [generated import index](https://github.com/LevelX2/NETGRID/blob/main/packages/cards/src/generated/card-spec-import-index.ts) brings the card and set definitions together. When the [registry](https://github.com/LevelX2/NETGRID/blob/main/packages/cards/src/registry.ts) is built, it checks the definitions and their identities and prepares read-only views. A missing ability or conflicting identity is an error that needs fixing at the source.

![The registry derives separate views for the rules engine, bot planner, public catalog and decks, and card editor.](diagrams/03-registry.svg)

The engine reads costs and effects from `EngineCardView`. The planner gets `PlanningCardView`, which can describe this wall’s usefulness in protecting HQ. The catalog and deck builder use `PublicCardView` to show translated cards. The card editor gets `EditorCardView` with the specification and its validation status.

There is an important boundary here. **Knowing every card in the catalog is different from knowing which card is installed.** The registry answers what a card does. The match determines whether a particular player may associate that definition with an object on the board.

## A run on HQ

Return to the single piece of unseen ICE at HQ. Assume no other cards change costs or interrupt the encounter. The Corp has three credits. The Runner has a compatible breaker and enough credits to use it.

1. **Offer the run.** The engine includes a run on HQ in the Runner’s list of legal actions, called `LegalActions`. The client presents that offer on the board. The target is already part of the choice.
2. **Submit the choice.** The browser submits the selected offer with the versions of the match and position it saw. The server checks the session, side and match status. The engine’s `applyAction` checks the resulting `PlayerAction` against the current position.
3. **Approach the ICE.** The Corp gets an opportunity to **rez** the wall, turning it face up and activating it. The Runner still owns the turn while the Corp makes this decision. If the Corp pays three credits, the ICE becomes active and its identity becomes public.
4. **Encounter the wall.** The Runner can use a legal breaker ability, meeting its strength and payment requirements. If the subroutine resolves unbroken, the run ends here. If the Runner breaks it, this wall has no remaining subroutine to stop the run.
5. **Reach HQ.** In this example the Runner continues past the only ICE, completes a successful run and accesses a card from HQ. Accessing a card and stealing an agenda are separate outcomes. The card might be something else entirely.

![A submitted run on HQ is checked against the current side, version, timing, target and cost. An invalid action leaves the position and random stream unchanged.](diagrams/04-action.svg)

### What if the board changed while the menu was open?

Imagine that an undo has taken the match back to an earlier position. A button from the old timeline might still be visible on a slow client. Its number might even occur again in the new menu. NETGRID checks the match version as well as the game state version. The old selection cannot take on the meaning of the new button.

For a valid action, the engine produces a new state and an event. The server saves the confirmed change and sends each side its own update. The game log can describe the payment and the revealed card in different languages because the event carries facts about what happened. Those facts also let the log distinguish the Corp paying to rez the wall from the Runner paying to break it.

[How an action is checked](https://github.com/LevelX2/NETGRID/blob/main/packages/engine/src/game/apply-action.ts) · [Player contract in German](https://github.com/LevelX2/NETGRID/blob/main/docs/architecture/engine/player-contract.md)

## Who knows what

Take two positions that look identical to the Runner. In one, the hidden ICE is *Wall of Static*. In the other, it is a different card. Suppose the Runner has no prior knowledge of either copy and no effect reveals a difference.

The Runner should see the same board, action labels, choices and public events in both positions. Even a different target identifier or an error message could give away the answer. The Corp, on the other hand, needs the real identity and the correct options for its card.

![Before the rez, only the Corp knows the unseen ICE. In a live public game involving a human, the Runner and spectators learn its name when the Corp rezzes it.](diagrams/05-visibility.svg)

This gives developers a practical way to check privacy. Change just the secret in a test position, then compare everything the other side receives. A difference needs an explanation in the rules. When the Corp actually rezzes the card, the responses should diverge. Hiding the name beyond that point would be a different bug.

A few distinctions matter when watching a match.

- **Live play.** Each player receives a view for their own side. Previously revealed cards can inform later decisions. A Runner may have good reasons to suspect a particular piece of ICE.
- **Live spectators.** In a public match involving a human, the audience sees what both players can see. A Computer vs Computer simulation can show both hands to the viewer. Each planner still works from its own knowledge.
- **After the game.** Participants can review a completed game from either side and inspect both hands. Other viewers need [replay permission](AI-and-replays.md#review-a-finished-game) and see only public information from either perspective. The replay gives you no right to act in the finished game.

The same boundaries apply when a player reconnects during a match. The server sends the current view and the choices that player can make. Private details about how the engine will resume an interrupted effect stay on the host.

[Hidden information architecture in German](https://github.com/LevelX2/NETGRID/blob/main/docs/architecture/engine/hidden-information-architecture.md) · [Watch a game or review a replay](AI-and-replays.md)

## Two runs and a turn that waits

### Aubrey, Apprentice Cowboy

*Wall of Static* asks a local question about one encounter. [Aubrey, Apprentice Cowboy](https://github.com/LevelX2/NETGRID/blob/main/packages/cards/src/specs/chrysalid-matrix/cm_r021_aubrey-apprentice-cowboy.card-spec.ts) needs information that survives the end of one run and matters again after another.

Aubrey is a unique Runner resource that costs three credits to install. At the start of the Runner’s turn, the bank puts one credit on Aubrey. During the main part of the turn, the Runner can spend an action to take all the credits on the card. The game tracks the balance on that particular copy.

The end-of-turn ability is a separate choice. Once per turn, as the turn ends, the Runner can pay two credits to make two consecutive runs. The specification calls this mechanic `end_turn_consecutive_run_pair` and gives it five parameters.

```ts
price: 2,
runCount: 2,
debtIfBothSuccessful: 1,
debtOtherwise: 2,
limit: "once_per_turn"
```

![Pay two credits once, resolve two consecutive runs and record both results. Two successes cost one future action. Otherwise the Runner forgoes two.](diagrams/06-aubrey.svg)

Suppose the first run goes to HQ. The Runner breaks the wall and accesses an operation. No agenda changes hands, but the run succeeded. That distinction matters to Aubrey.

Before the second run, the engine checks the available targets and any extra costs again. The Runner chooses another fort and hits an unbroken end-the-run subroutine. The pair now has one success and one failure. On an otherwise ordinary four-action turn, the Runner will have **two actions left** after paying that debt. Two successes would leave three. If the second run becomes impossible, the engine closes the pair with two actions owed.

The pair belongs to the Runner turn that was already ending. Between runs, the engine remembers the source, which run is in progress and the outcomes already recorded. Ordinary actions do not reopen just because a run finished. If the Runner wins by stealing an agenda on the first run, the match ends immediately. There is no second run or future debt to settle.

[Run-pair implementation](https://github.com/LevelX2/NETGRID/blob/main/packages/engine/src/game/run/runner-end-run-pair.ts) · [Examples covering both outcomes and a winning steal](https://github.com/LevelX2/NETGRID/blob/main/packages/engine/src/index-tests/mechanics/chrysalid-aubrey-run-pair.test.ts)

### How an interrupted effect finds its way back

Aubrey keeps a record of two related runs. There is another problem when one effect interrupts another. Consider an example from the engine’s tests. The Runner plays *Paid Stress Test*, suffers two Net damage and is due five credits. The damage itself opens a decision before the credits arrive.

![Damage pauses the payout. The Runner draws, the Corp decides where a credit goes, and the engine finishes the draw reaction before paying the Runner five credits once.](diagrams/07-resume.svg)

1. *All-Night Pharmacy* lets the Runner draw a card after taking damage for the first time this turn. The Runner accepts.
2. That draw triggers *Resource Control*. In this example the die comes up one, so the Corp would gain a credit.
3. *Investment Firm* gives the Corp a choice. It can take the credit in its pool or redirect the gain to put two credits on the firm.
4. Once the Corp has decided and all reactions have finished, the original event can pay the Runner five credits, provided the game is still in progress.

The [execution stack](https://github.com/LevelX2/NETGRID/blob/main/docs/architecture/engine/execution-stack.md) records unfinished work and where to resume it. The innermost decision finishes first. In this example the damage has already happened, so resuming the event must pay the credits exactly once. Repeating the damage, charging another action or skipping the payout would all be wrong.

The stack holds data describing the pending work. It forms part of the saved position and its fingerprint. Each player sees only the question they are entitled to answer. The [executable example](https://github.com/LevelX2/NETGRID/blob/main/packages/engine/src/index-tests/mechanics/paid-stress-test-return.test.ts) saves and reloads the position while decisions are pending, checks what each side can see and verifies the final result by replaying the events.

<a id="how-the-ai-chooses"></a>
<a id="how-does-the-ai-decide"></a>

## How the bots choose

A rules engine can say that the Runner may start a run. Should the Runner go now? That depends on what the Runner hopes to find, how much the Corp can spend and whether the Runner can afford to deal with the ICE.

The bot compares plans using observations, its own deck, what it remembers and the legal options for its side. A simple plan might involve taking a credit, installing a breaker and running HQ. The first step looks modest in isolation. It might be what makes the third step affordable.

![The bot considers taking a credit, installing a breaker and running. It submits only the next action, then reviews the resulting position before continuing.](diagrams/08-planning.svg)

The planner commits to the next legal step. It checks the resulting position before continuing. If the Corp reveals a wall, the Runner can use that new fact when deciding whether to pay for a break. Looking back at a failed run, ask what the Runner knew **before** the rez.

On the Corp side, **Oldboy 0.9** is the default Corp bot. **Maestro 0.1** is an experimental planner that compares competing plans, such as protecting HQ or using the same ICE to start a new fort. When you change which Corp planner plays in a Computer vs Computer match, the Runner-Bot stays the same. Switching planners changes how a move is chosen. It gives neither planner an extra action or access to the opposing hand.

A legal move can still be a poor move. This is why a useful bot-decision investigation compares alternatives at the original decision point. A replay can expose a missed opportunity even when the rules engine executed every step correctly.

[How the bots make decisions](How-the-AI-makes-decisions.md) · [AI controller contract in German](https://github.com/LevelX2/NETGRID/blob/main/docs/architecture/ai/controller-contract.md)

## Replay and verification

Remember the card accessed at HQ? To reproduce the run, the engine needs to know which actions were taken and how any random choices unfolded. The sentence in the game log would be a poor starting point. It may be translated, several events may be grouped, and the reader may never have been entitled to see the accessed card.

NETGRID keeps the information needed for technical reconstruction on the host. A **seed** starts a reproducible stream of random choices. A **counter** tracks how far the game has advanced through that stream. Records of individual draws help locate a difference, such as an effect consuming an extra random choice.

![The engine reapplies recorded actions under the same rules and compares the rebuilt state hash with the recorded hash at the same checkpoint.](diagrams/09-replay.svg)

With the same starting state and compatible rules, the engine can reapply the recorded decisions. At a checkpoint it compares a fingerprint of the reconstructed position, the `StateHash`, with the recorded value. If the first difference appears during a discard, the developer can examine that step instead of guessing from the final score.

Three checks answer three different questions.

- **Reproduction.** Do the recorded decisions and random choices lead to the same position again?
- **Rule correctness.** Does a specific example have the expected result, such as Aubrey leaving three actions after two successful runs?
- **Visibility.** Did a player receive information that should have stayed private?

A matching fingerprint alone cannot establish that the rule was implemented correctly or that the right information reached each player. The engine can reproduce a mistake consistently. That is why the examples above check both outcomes and individual views.

[Replay implementation](https://github.com/LevelX2/NETGRID/blob/main/packages/engine/src/game/replay.ts) · [Review a finished game](AI-and-replays.md#review-a-finished-game)

## Where the game runs

On a Windows PC, the browser and game host can run on the same machine. On a home network, other players connect to that host from their own browsers. On a Linux server, players reach the host over the web. All three arrangements use the same rules engine.

![The browser holds personal artwork and presents the board. The Windows or Linux host runs the game and bots and stores match data in SQLite.](diagrams/10-hosting.svg)

The host keeps match records, accounts and account decks in SQLite. For an ordinary move, the server can save the changed match data and its associated records together in one database transaction. A reconnect can load the current position and recent history without sending the entire private journal to the browser.

Personal card images stay in the browser that imported them. One player might see a personal scan of *Wall of Static* while another sees NETGRID’s illustration and the German name *Rauschwall*. The same rule definition still supplies the printed strength, cost and subroutine.

If a feature described here looks different on your server, check the build number in the game header. The [Update History](https://github.com/LevelX2/NETGRID/wiki/Update-History) follows development day by day. The [Release History](Release-History.md) identifies the builds published for download. Read the release notes before upgrading a host with unfinished matches.

### Explore further

- **Play** — [Your first game](Your-first-game.md) · [Deck building](Deck-building.md) · [Personal card images](Personal-card-images.md)
- **Host** — [Installation and hosting](Installation.md) · [Server administration](Server-administration.md)
- **Read the code** — [Architecture index in German](https://github.com/LevelX2/NETGRID/blob/main/docs/architecture/README.md) · [Card specification and registry](https://github.com/LevelX2/NETGRID/blob/main/docs/architecture/central-card-specification-and-registry-target-state-2026-08-09.md) · [Action persistence](https://github.com/LevelX2/NETGRID/blob/main/docs/architecture/maintenance/action-persistence-contract.md)

[Back to the NETGRID guide](Home.md)
