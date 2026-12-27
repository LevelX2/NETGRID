[English](README.md) | [Deutsch](README.de.md) | [Français](README.fr.md)

# NETGRID

**[Play online](https://netgrid-game.de/)** · [Public Beta 2 (v1.0.13079) – release notes and downloads](https://github.com/LevelX2/NETGRID/releases/tag/v1.0.13079) · [Player guide](https://github.com/LevelX2/NETGRID/wiki)

The Corp just advanced a face-down card behind a single piece of ICE. Is it an agenda you can steal, or a trap? You have one action left.

NETGRID brings the classic **Netrunner** card game to your browser. Play as the Runner or the Corp against a friend or a built-in computer opponent. NETGRID handles the rules and shows you what you can do next.

**Updating from Beta 1?** Finish any games you want to keep before updating. You may not be able to resume them in Beta 2.

**Joining the beta?** Click **Register**. If prompted, follow the link sent to your email address. Choose a username, display name and password. You’re signed in automatically. You don’t need an invitation code or a download. A verified email address lets you reset your password. You can also add one later under **Security**.

You can register even when all player slots are taken. The waiting room shows your place in the queue. When it’s your turn, click **Accept slot** before the timer runs out.

![On turn 12 the Runner encounters Fang at HQ. The run steps are on the left, the ICE preview and game log on the right.](docs/screenshots/en-runner.jpg)

## Your first game

**New to Netrunner?** [How to Play Netrunner](https://boardgamegeek.com/thread/736406/guide-how-to-play-netrunner) on BoardGameGeek explains the basics of the original card game.

1. Open **Play**, choose **Human vs Computer** and play the **Runner**. The Corp goes first. Watch where it installs ICE.
2. Pick the **Original Set** and **Unlimited**, then use the suggested decks.
3. Look for an unguarded fort. Break into HQ to see a random card from the Corp’s hand, or try R&D for a look at the top of its deck.

In a standard game, the first side to reach seven agenda points wins. Next game, switch sides and see if you can bluff the Runner into a trap.

[Follow a run step by step](https://github.com/LevelX2/NETGRID/wiki/Your-first-game) · [Review a game or watch a simulation](https://github.com/LevelX2/NETGRID/wiki/AI-and-replays)

On Windows you can watch **Computer vs Computer** locally. Other servers can enable it. The public beta keeps this mode off to limit server load.

![Local game setup with the Runner facing a Corp bot, the Original Set selected and one deck for each side](docs/screenshots/en-setup.jpg)

*The existing illustrations show an earlier interface. Some labels still say AI; the instructions use the current names.*

## Play with friends or on your own

- **Invite a friend.** Open **Play → Human vs Human**. For a link-only game, choose **Private** under **Access**. Click **Create lobby**, then **Copy link**. In a series you can swap sides after each game. **PIN required** restricts entry only. Spectating and replays remain public.
- **Take a break.** Choose **Request pause**. Once your opponent accepts, NETGRID saves the game and stops both clocks. Check **My games** for the deadline and resume when you’re both online and available.
- **Keep the Runner guessing.** Set **Window hold** to **Reinforced** in your player bar. The game will stop at key moments, such as just before access, even if all you can do is pass. The pause alone won’t give away a trap.
- **Play offline on Windows 11 x64.** Get the installer from [GitHub Releases](https://github.com/LevelX2/NETGRID/releases). Play against the computer on your PC, or enable LAN access so friends on your home network can join from their browsers.
- **Host your own server.** Use the [Linux installation guide](https://github.com/LevelX2/NETGRID/wiki/Installation) for Debian or Ubuntu. You can [manage access](https://github.com/LevelX2/NETGRID/wiki/Server-administration) and choose between open registration and invitations.

Each installation has its own accounts, decks and match history. Saved games and replays may change format during the beta.

## Cards and decks

Explore **976 cards across six sets**. Start with the Original Set, mix in Proteus and Classic, or try Maintenance Window, Chrysalid Matrix and Repeat Intrusion Patterns. Copy a standard deck, change a few cards and try it against a computer opponent. [Deck strategy support](https://github.com/LevelX2/NETGRID/wiki/Deck-building#deck-strategy-support) describes what has been verified for the selected bot; it is separate from whether the deck can be played.

Search for a card type or subtype in English or the language shown on screen. For example, with German selected, *Research* and *Forschung* find the same cards. Your search and filters stay in place when you switch tabs.

Play or watch live on a phone, tablet or computer. You can choose English, German or French separately for the interface and the cards. NETGRID includes its own illustrations. You can also use [your own scans of the original cards](https://github.com/LevelX2/NETGRID/wiki/Personal-card-images).

[Explore the sets and formats](https://github.com/LevelX2/NETGRID/wiki/Card-sets-and-formats) · [Build your own deck](https://github.com/LevelX2/NETGRID/wiki/Deck-building)

<details>
<summary>See the Corp’s board, a computer simulation, the card catalogue and the deck editor</summary>

![Corp on turn 11 with five cards in HQ, four forts protected by ICE and Corporate Coup in the preview](docs/screenshots/en-corp.jpg)

![Paused computer simulation with five data forts, a fully equipped rig and a preview of the Snowball icebreaker](docs/screenshots/en-ai.jpg)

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
