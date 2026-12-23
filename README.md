[English](README.md) | [Deutsch](README.de.md) | [Français](README.fr.md)

# NETGRID

**[Play online](https://netgrid-game.de/) · V1.0 Public Beta** · [Windows & Linux downloads](https://github.com/LevelX2/NETGRID/releases) · [Player guide](https://github.com/LevelX2/NETGRID/wiki)

The Corp just advanced a face-down card behind a single piece of ICE. Is it an agenda you can steal, or a trap? You have one action left.

NETGRID brings the classic **Netrunner** card game to your browser. Play as the Runner or the Corp against a friend or the built-in AI. NETGRID handles the rules and shows you what you can do next.

**Joining the beta?** Click **Register** and follow the steps to choose a username, display name and password. No invitation code or installation needed. You’re signed in automatically. With a verified email address, you can reset your password yourself. If you weren’t asked for one, add it later under **Security**.

You can register even when all player slots are taken. The waiting room shows your place in the queue. When it’s your turn, click **Accept slot** before the timer runs out.

![On turn 12 the Runner uses Worm against Reinforced Wall during a run on R&D. The card preview and game log are on the right.](docs/screenshots/en-runner.jpg)

## Your first game

1. Choose **Human vs AI** and play the **Runner**. The Corp goes first. Watch where it installs ICE.
2. Pick the **Original Set** and **Unlimited**, then use the suggested decks.
3. Look for an unguarded fort. Break into HQ to see a random card from the Corp’s hand, or try R&D for a look at the top of its deck.

In a standard game, the first side to reach seven agenda points wins. Next game, switch sides and see if you can bluff the Runner into a trap.

[Follow a run step by step](https://github.com/LevelX2/NETGRID/wiki/Your-first-game) · [Watch two AIs play or replay a game](https://github.com/LevelX2/NETGRID/wiki/AI-and-replays)

![Setting up a game against the AI with a choice of sides, all six card sets and a deck for each side](docs/screenshots/en-setup.jpg)

## Play with friends or on your own

- **Invite a friend.** Choose **Human vs human**, create a game and use **Copy link** to share it. You can play a series and swap sides after each game.
- **Play offline on Windows 11 x64.** Get the installer from [GitHub Releases](https://github.com/LevelX2/NETGRID/releases). Play against the AI on your PC, or enable LAN access so friends on your home network can join from their browsers.
- **Host your own server.** Use the [Linux installation guide](https://github.com/LevelX2/NETGRID/wiki/Installation) for Debian or Ubuntu. You can [manage access](https://github.com/LevelX2/NETGRID/wiki/Server-administration) and choose between open registration and invitations.

Each installation has its own accounts, decks and match history. Saved games and replays may change format during the beta.

## Cards and decks

Explore **976 cards across six sets**. Start with the Original Set, mix in Proteus and Classic, or try Maintenance Window, Chrysalid Matrix and Repeat Intrusion Patterns. Copy a standard deck, change a few cards and try it against the AI.

Play or watch live on a phone, tablet or computer. You can choose English, German or French separately for the interface and the cards. NETGRID includes its own illustrations. You can also use [your own card scans](https://github.com/LevelX2/NETGRID/wiki/Personal-card-images).

[Explore the sets and formats](https://github.com/LevelX2/NETGRID/wiki/Card-sets-and-formats) · [Build your own deck](https://github.com/LevelX2/NETGRID/wiki/Deck-building)

<details>
<summary>See the Corp’s board, an AI game, the card catalogue and the deck editor</summary>

![Corp on turn 9 with four ICE-protected forts, four cards in HQ and a preview of the newly installed node](docs/screenshots/en-corp.jpg)

![Paused AI game with five data forts, a fully equipped rig and a preview of the Snowball icebreaker](docs/screenshots/en-ai.jpg)

![The catalogue shows Arena Champion with its three subroutines, strength and rez cost](docs/screenshots/en-cards.jpg)

![Ivory Bastion’s 52 cards in ten piles with format checks above and the card library on the right](docs/screenshots/en-decks.jpg)

</details>

## Feedback

If you see the bug icon in the top bar, click **Report a bug or give feedback**. Tell us what happened and what you expected, or share an idea. Once you confirm, your message becomes a **public GitHub issue**. Leave out personal details.

[Frequently asked questions and troubleshooting](https://github.com/LevelX2/NETGRID/wiki/FAQ-and-troubleshooting)

<details>
<summary>For developers · Technology and running from source</summary>

## Technology

NETGRID uses TypeScript, React, Next.js, Node.js and SQLite. See the [technical overview](https://github.com/LevelX2/NETGRID/wiki/Technical-overview) and [architecture guide](docs/architecture/README.md).

## Local start

With Node.js 24, Corepack and PowerShell installed, run these commands from the repository root.

~~~powershell
corepack pnpm install
powershell -ExecutionPolicy Bypass -File .\scripts\start-netgrid.ps1
~~~

[Maintenance](docs/runbooks/maintenance-control-plane.md) · [Account settings](docs/runbooks/account-alpha-operations.md) · [Beta registration and player slots](docs/runbooks/closed-beta-player-access.md#konten-plätze-und-partien)

</details>

## Licence and legal notice

The NETGRID source code is available under the [MIT Licence](LICENSE).

NETGRID is an unofficial private project. Card names, card text, game names, artwork, logos, and related trademarks remain the property of their respective rights holders. This repository does not distribute official card artwork.
