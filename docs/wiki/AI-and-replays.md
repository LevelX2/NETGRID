# AI and replays

A replay lets you revisit a decision in a game you played. The AI is a useful practice opponent whether you play Runner or Corp. It won’t always play a deck optimally. It might spend credits too early or miss a combination of cards. A win or loss in a simulation tells you little about the deck’s overall strength.

## Review a finished game

Choose **View replay** from the game result or your match history. Select a **Perspective** and use **Play** and **Pause** to find the turn you want. **Previous** and **Next step** move through individual decisions. **Go to start** takes you back to the opening position.

Suppose the first piece of ICE stopped the Runner on the way into a remote fort. Was the run worth trying?

1. Pause just before the run. From the Runner’s perspective, check the installed icebreakers, available credits and which ICE the Runner had already seen.
2. Consider one alternative. If the Runner had spent an action gaining a credit, would that have left enough actions and credits to get through?
3. Step forward to see what the Corp rezzed. You can switch to the Corp’s perspective to see its options. Which of those options could the Runner have anticipated?

A failed run can be a reasonable gamble against unknown ICE. If the Runner already knew the ICE and was one credit short, waiting might have made sense. The replay shows the sequence of events. It cannot tell you which play would have worked best.

## Watch a game

**AI vs AI** is available on a [local Windows installation](Installation.md#one-windows-pc). On a hosted server, the mode appears in the start menu only if the administrator has enabled **Allow AI vs AI**. The [public NETGRID server](https://netgrid-game.de/) keeps this mode disabled to avoid the extra load of running both sides. You can still play **Human vs AI** there.

Where the mode is available, choose **AI vs AI**, select the two decks and click **Watch simulation**. Use **Pause**, **Single step** and **Resume** to follow the action. For example, pause as the Runner approaches ICE. The turn still belongs to the Runner while the Corp decides whether to rez it.

![Paused simulation on turn 20 with five forts and a preview of the Runner’s Snowball icebreaker](https://raw.githubusercontent.com/LevelX2/NETGRID/main/docs/screenshots/en-ai.jpg)

You can see both sides during the simulation. Each AI only has the information available to its own side. For an example of how that affects a plan, see [How the AI makes decisions](How-the-AI-makes-decisions.md).

## Keep a game for later

Where available, choose **Protect game for replay** to keep a useful game through routine history cleanup. A result can remain in your statistics after the underlying game has expired. Saving the result alone does not preserve every step.

[How the AI decides](Technical-overview.md#how-does-the-ai-decide) · [Deck building](Deck-building.md) · [Contents](Home.md)
