# Roadmap

Only bug fixes are planned before the upcoming release. The ideas below describe where we want to take NETGRID afterwards. Timing and priorities are open. Check the [release notes](https://github.com/LevelX2/NETGRID/releases) to see what has shipped.

## Make the board easier to read

During a run, it should be easy to tell who needs to act, which piece of ICE is involved and what each choice will cost. We want to make those cues clearer on crowded boards and make it easier to follow a decision from the action menu to the game log.

<a id="improve-the-runner-and-corp-ai"></a>

## Improve the Runner and Corp bots

We want the Runner to judge when to invest in programs and when to risk a run. For the Corp, we want better decisions about which forts to defend and when to advance an agenda. Both sides should adapt their plans as the board changes, using only information available to their side. Future neural or external AI systems are distinct possibilities; the present computer-player choices are the built-in bots. Strategy support reports verified scope, not a strength rating.

## Build decks during an event

- **Sealed** gives each player a separate random pool of cards. The challenge is to build a working deck from what you open.
- **Draft** lets players pick cards from a pack and pass the rest on. What you take now affects what the next player can pick and which options may come back to you.

## Organise tournaments and server rankings

We want groups to run tournaments on their own server, from pairing players each round to recording results and showing standings. A server leaderboard would let players follow their progress across matches within that community.

## Choose a release and schedule the update

On a [manually deployed Linux server with the update service](https://github.com/LevelX2/NETGRID/blob/main/docs/runbooks/linux-release-output.md#geplante-updates-mit-laufenden-partien), an administrator can already schedule a prepared release and players see a countdown. The administrator currently has to put the release on the server first.

We want the whole process to start in the administration screen. For example, an administrator could see that a release is available in the afternoon and schedule it for **22:00** without having to return that evening.

1. Review the release notes and select the version to install.
2. Let the server download, verify and prepare the package automatically.
3. Choose **in 15 minutes**, **in two hours** or a specific date and time. Players see the planned interruption. The administrator can reschedule or cancel the update.
4. At the scheduled time, protect ongoing games, back up the data and apply the update. After restart, check that the server is ready and report the installed version or any problem that needs attention.

[Installation and hosting](Installation.md) · [Server administration](Server-administration.md) · [Contents](Home.md)
