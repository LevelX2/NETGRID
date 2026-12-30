# How the NETGRID bots make decisions

Suppose the Runner can afford to start a run but might run out of credits at the second piece of ICE. Should they run now, take a credit or install a breaker first? What looks like a weak first click can be the move that makes a later access possible.

## Choosing a Corporation opponent

When playing Runner against the computer, open **Advanced options → Corp bot** in **New game**. Choose **Oldboy 0.9** (default) or **Maestro 0.1** (experimental). Maestro compares competing plans, such as protecting HQ or using the same ICE to build a new fort. The choice carries over when you switch sides in a series. Both options use the same Runner-Bot. The versions are shown in the selector. The Sealed deck-building bot builds a list from its own pool; the selected playing bot then plays that list.

## A plan can span several clicks

The bot considers what it wants to accomplish and what the next step requires. As the Runner, that might mean earning credits, installing a breaker and then running a fort. As the Corp, advancing an agenda may have to wait until there is enough money to rez the ICE protecting it.

A plan is a proposal. The rules engine determines which actions are legal at each decision. Whenever the game asks for a choice, the bot has to select an action that is legal **now**. If the board changes, the next step may change with it.

## What does each side know?

The Runner can use what they have seen, including ICE revealed earlier. Unrevealed cards remain uncertain. The Corp faces a similar problem when trying to judge what the Runner can do with the cards in their hand.

A spectator who can see both sides has an advantage. To judge a decision, rewind to the moment it was made and ask what the acting side knew then. A run that failed may have been a reasonable risk. An undefended agenda you can see in the replay might have looked like a trap.

## How to investigate a surprising move

1. [Pause a simulation or open a replay](AI-and-replays.md). Pick a decision before the outcome is known.
2. Count the remaining actions and credits. Include the cost of using a card after installing it.
3. Identify the immediate goal. Could the side score, steal, prevent a loss or prepare a later turn?
4. Follow the next few decisions. Did an opponent's response or a newly revealed card change what was possible?

These questions help you form a hypothesis. A replay shows what happened. It may leave more than one plausible explanation for why.

<a id="how-the-ai-improves"></a>

## How the bots improve

Developers review games, reproduce difficult positions and compare decisions after a change. A useful correction also works in similar positions where the cards or available credits differ. Winning one game alone tells us little about the quality of a decision.

For the division of responsibilities between the browser, playing bots and rules engine, see the [technical overview](Technical-overview.md). The [AI architecture guide](https://github.com/LevelX2/NETGRID/blob/main/docs/architecture/ai/README.md) links to the implementation contracts in German.
