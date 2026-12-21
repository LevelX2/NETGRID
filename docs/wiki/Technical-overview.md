# How NETGRID runs a game

A Windows installation and a private Linux server use the same rules engine. The browser shows the board and sends your choices to the server. The server runs the match, including any AI players, and stores game data in SQLite.

## What happens during a run?

1. The Runner selects a data fort. The browser offers the actions the rules engine allows at that point in the turn.
2. When the Runner chooses to run, the engine checks the player, game state, timing, target and cost again. If the board has changed since the choice appeared, an outdated action cannot go through.
3. When the Runner approaches unrezzed ICE, the Corp may get a chance to rez it. The Runner can see where the ICE is installed. Its identity stays hidden until the rules reveal it.
4. The engine records the result. Each player receives a view of the board and events they are allowed to see. The browser uses those events to display the game log in the player's chosen language.

## How does the AI decide?

The AI receives the information and legal actions available to its side. A Runner can weigh the cost of challenging a protected fort against installing another icebreaker without knowing which unrezzed ICE is waiting there. The AI compares plans, chooses one action and reassesses the position as play continues. The engine checks its actions just as it checks a human player's choices.

## What can a replay verify?

NETGRID records actions and random draws so it can reproduce a game with the same rules and starting conditions. At checkpoints, it compares a fingerprint of the reconstructed state with the recorded one. A difference tells us where to investigate. The game log can be displayed in another language because the events retain their meaning independently of the text shown at the table.

## Where does the data live?

The host stores matches, accounts and account decks. Personal card images stay in the browser that imported them. Two players can see different illustrations of the same card while the engine applies the same rules.

[Architecture index in German](https://github.com/LevelX2/NETGRID/blob/main/docs/architecture/README.md) · [Technology](https://github.com/LevelX2/NETGRID/blob/main/README.md#technology) · [AI and replays](AI-and-replays.md) · [Contents](Home.md)
