# Computer play and replays

A replay lets you revisit a decision in a game you played. A computer opponent is useful for practice whether you play Runner or Corp. The selected bot may have verified, limited, unsupported or unverified [strategy support](Deck-building.md#deck-strategy-support) for a particular path to victory. That is not a prediction of game strength or results.

## Review a finished game

Choose **View replay** on the result screen. Signed-in players can also reopen their games under **My games**. As a guest, open the replay directly from the result. If you reload the page, you can only see what the players shared with others. The board uses your own layout, including player bars, hand position and game log.

For other players’ games, open **Find games → Completed**. Set **Game type** to **All** to include games with computer players. A listed result can have a private replay. [Private games](Your-first-game.md#invite-a-friend) stay off this list.

**Replay for others** starts at **Allow viewing and downloads**. NETGRID remembers your choice in your account, or in this browser if you play as a guest. Your choice applies whether you host or join. Both players must allow downloads to share the replay file and gamebook. If either chooses **No access**, only participants can review the game. Against the computer, the host decides. These choices apply to the whole series and are independent of live spectators. Shared replays and gamebooks keep hidden cards private, even when you switch sides.

Use **Runner** or **Corp** to switch perspectives. Drag the slider to a turn or use **Play** and **Pause**. **Previous** and **Next step** move one step at a time. The circular arrow takes you back to the start.

In this replay, Nova is playing the Corp against the Runner bot. The game log shows that the Corp took a credit with each of its three actions.

![Runner bot vs Nova at step 7 of 8 with Runner selected and three credit gains in the game log](https://raw.githubusercontent.com/LevelX2/NETGRID/main/docs/screenshots/en-replay.jpg)

Step back to the mandatory draw. Switch to **Corp** to see which cards Nova could have installed. Return to **Runner** and check which forts are still unprotected. Where would you run first?

## Watch a game

**Computer vs Computer** is available on a [local Windows installation](Installation.md#one-windows-pc). On a hosted server, the mode appears in the start menu only if the administrator has enabled **Allow Computer vs Computer**. The [public NETGRID server](https://netgrid-game.de/) keeps this mode disabled to avoid the extra load of running both sides. You can still play **Human vs Computer** there. If the server has reached its [limit for simultaneous computer games](Server-administration.md#limit-ai-games), you can start when a place opens up.

Where the mode is available, open **New game → Computer vs Computer**, select the two decks and click **Start simulation**. Use **Pause**, **Single step** and **Resume** to follow the action. For example, pause as the Runner approaches ICE. The turn still belongs to the Runner while the Corp decides whether to rez it.

![Paused simulation during a run on R&D with Oldboy, the Runner bot and the game log visible](https://raw.githubusercontent.com/LevelX2/NETGRID/main/docs/screenshots/en-ai.jpg)

You can see both sides during the simulation. In a series, Computer A and Computer B identify participants independently of their current side. Each bot only has the information available to its own side. For an example of how that affects a plan, see [How the bots make decisions](How-the-AI-makes-decisions.md).

## Keep a game for later

Where available, choose **Protect game for replay** to keep a useful game through routine history cleanup. A result can remain in your statistics after the underlying game has expired. Saving the result alone does not preserve every step.

[How the bots decide](Technical-overview.md#how-the-ai-chooses) · [Deck building](Deck-building.md) · [Contents](Home.md)
