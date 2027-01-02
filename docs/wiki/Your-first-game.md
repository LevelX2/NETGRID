# Your first game

**New to Netrunner?** Read Mateui’s [How to Play Netrunner](https://boardgamegeek.com/thread/736406/guide-how-to-play-netrunner) on BoardGameGeek for the basics of the original card game. To learn by playing, [start a practice game against the computer](#set-up-a-practice-game).

The Runner steals agendas from the Corp. The Corp installs agendas in remote forts, advances them and scores them. In a standard game, the first side to reach seven agenda points wins. Keep an eye on the cards in your hand as well. If the Runner takes more damage than they have cards to discard, the Corp wins.

**Playing online?** Open the [public beta](https://netgrid-game.de/) and click **Register** to create your account without an invitation code. If you already have an account, choose **Sign in**. If the server is full, [wait for a player slot](FAQ-and-troubleshooting.md#what-if-the-beta-server-is-full).

## Set up a practice game

1. Open **New game**, choose **Human vs Computer** and pick **Runner**. The Corp goes first, so you can see what it protects before you act.
2. Choose a single game, the **Original Set** and **Unlimited**. Use the suggested standard decks. Open **Deck guide** if available to see what your deck does well.
3. Check who can watch live or access the replay. Use **Edit** to change those settings. Select **Start game** and review your opening hand. Look for a way to earn credits and a program that can break ICE. Decide whether to keep the hand.

![Local setup with Human vs Computer, Runner, Unlimited and the Original Set selected](https://raw.githubusercontent.com/LevelX2/NETGRID/main/docs/screenshots/en-setup.jpg)

This example uses a local installation. The public beta requires an account and leaves **Computer vs Computer** off. You can still practise against the computer on either side.

For a surprise opponent, open **Advanced options**, set **Computer decks** to **Deterministically random** and select **Hide the opposing deck’s name and icon**. You can still check your own deck in the player bar and match details. Oldboy 0.9 is the default Corp bot; Maestro 0.1 is experimental. The Runner-Bot plays the Runner side. For the selected deck, [Deck strategy support](Deck-building.md#deck-strategy-support) distinguishes verified strategy from card playability.

## Adjust the display during a game

Open **Options** while playing. Under **Gameplay → Action alerts**, expand
**Alert position** to move the preview marker or restore its default position.
Under **Display**, you can change the hand position, card highlights and
action panel. Your changes are saved automatically.

A gold border marks new installations in forts and the Runner’s rig.
It fades over 10 seconds by default. Under **Display**, you can turn
**Highlight new installations** off or set the duration from 1 to 30 seconds.
Face-down cards stay hidden.

Press **Escape** to close the top window. Press it again on the options
page to return to the board. On the result screen, Escape works like
**View board**. Required game decisions still need your answer.

## Phones, tablets and desktops

Open the host’s game link in your browser. For a game hosted on a PC at home, use the [host’s LAN address](Installation.md#a-home-network) on your phone or tablet.

**Phone in portrait mode.** The playmat puts forts side by side. Tap **Hand** on the bottom bar to see your cards, **Rig** to jump to the Runner’s installed cards or **Log** to check what just happened. The last button changes between **Actions**, **Run** and **Choice** as play progresses. Your hand opens automatically when you need to choose a card from it.

![Portrait view during a run on HQ with Hand, Rig, Log and Run along the bottom](https://raw.githubusercontent.com/LevelX2/NETGRID/main/docs/screenshots/en-phone.jpg)

**Tablet and phone touch controls.** Swipe to scroll. To rearrange your hand, hold a card still until it lifts, drag it to the gap you want and release. As the Runner, you can also rearrange installed cards within each group of programs, hardware or resources. Try landscape mode for more room across the board.

**Action window.** On desktop, use the button just to the right of **Window hold** to switch between **Float action window** and **Dock action window**. Drag the floating window by its title bar. During a run, the same window grows upward from its lower left corner as space allows. If you keep your hand at the bottom, the cards stay centered on the available board.

**Desktop and second monitor.** On a wide screen, drag the dividers to resize the side panel and its sections. To keep the board on one screen and follow the action on another, open **Window layout** and choose **Open Game log in a window**. Drag the new window to your second monitor. You can do the same with **Card preview** and, against another player, **Chat**. Use **Dock Game log** to bring just the log back or **Reset layout** to restore the default arrangement.

## Read the board

| Target        | What you can find there                                       |
| ------------- | ------------------------------------------------------------- |
| HQ            | Cards in the Corp’s hand.                                     |
| R&D           | Cards on top of the Corp’s deck.                              |
| Archives      | Cards the Corp has discarded.                                 |
| A remote fort | A facedown card might be an agenda, a useful asset or a trap. |

ICE guards the approach to a fort. The Corp can install it facedown and pay to **rez** it, turning it face up and activating it. A fort with no ICE is an opportunity to learn how access works, though the cards inside can still be dangerous.

## Whose turn is it?

The compact status above your actions shows the turn number and side, who
is deciding, and the current phase and step. These can be different: during
a Runner's run the Corp might be asked to pass or rez. Even on an unprotected
fort, the run-start window, the Corp's fort reaction, the Runner's choice
before access and the access itself are different steps. The decision owner
comes from the confirmed match status even if no player clock is enabled. On a portrait phone
the status stays in the bottom bar even when Hand and Actions are closed.
The status stays visible at all three window-hold levels. Your own offered
turn-end steps distinguish moving to the end of the turn from confirming
it. Your opponent's private choices are not exposed; an unconfirmed detail
of their turn remains a neutral phase. Use the existing action buttons to
play; waiting does not add a new confirmation button.

## Follow a run

1. Pick a fort and start a run. Look at how many credits each side has before committing.
2. When you reach ICE, check who is deciding. It can still be your turn while the Corp decides whether to rez a card.
3. If you encounter active ICE, read its effects, called **subroutines**. Check whether an installed icebreaker can handle that type of ICE, how much strength it needs and what it costs to break each subroutine. Unbroken subroutines can end the run or cause damage.
4. If you reach the cards inside, follow the access prompts. Check the game log to see what you accessed and whether you stole an agenda.

On turn 12 below, the Corp has just rezzed _Fang_ at HQ. The Runner has four credits. Compare the strength of _Krash_ with _Fang_ before spending credits to boost the breaker. The highlighted step on the left shows when you can break subroutines.

![Fang at HQ, the Break step highlighted and the option to increase strength on the left](https://raw.githubusercontent.com/LevelX2/NETGRID/main/docs/screenshots/en-runner.jpg)

## Window hold and hidden responses

The **Window hold** button beside the turn and phase display cycles through
**Off → Normal → Reinforced → Off**. It shows a pause icon when off,
**Ⅰ** for Normal and **Ⅱ** for Reinforced. It follows the turn display
into the run window and stays visible in the bottom bar on a phone.
The tooltip explains the current level and the next click. Your choice is
saved in your personal preferences. Guests keep it in their browser.

When playing against a bot, choose **Paced** or **Fast** under **Bot speed**.
With Normal or Reinforced window hold, **Resume bot** advances one bot action
at a time, even on Fast. Turn window hold off to resume your selected speed.
**Single step** remains available when watching two bots play.

| Level         | What happens                                                                                                                                                      |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Off (default) | Play follows the usual automatic flow. Windows with no available action can be skipped.                                                                           |
| Normal        | Automatic computer advancement pauses. This is the previous window-hold behaviour; it does not conceal whether a response is available.                                 |
| Reinforced    | You also explicitly pass or continue at protected reaction windows when there is no other legal action. This helps conceal which hidden responses you could make. |

As the Runner, choose **Go to end of turn** to give up your remaining actions
and decide which end-of-turn abilities to use. For example, you can trash one
copy of Loan from Chiba, pay 10 credits and keep the other copy. Choose
**End turn** to finish. With Off or Normal, the choices appear directly after
your last action. If there are no choices, you can finish in one step.
With Reinforced, you confirm both steps even when no card offers an ability.
The Corp's turn ends as usual.

Reinforced hold applies to your side independently. Your opponent is not sent
your setting. They see the same waiting step whether you can act or only pass;
only legal actions appear on your screen. Runs, rez opportunities, reactions
before access, card access completion and ordinary prevention windows use their
public timing to determine when to stop. With a card in your grip, you may
also see a chance to decline a damage replacement before ordinary prevention.
This happens when preventable damage exceeds your grip size or you face
meat damage during the Corp's turn. Passing keeps the contents of your grip
private until the rules reveal cards.

If you survive a hit, **Cards lost** in the damage window shows which cards
left your grip, even if your grip is now empty. Select a card to enlarge it.
Close the preview or press Escape to return to the same hit. Choose
**Continue** to move on.

As the Corp, you also get a chance to pass when the Runner would give you
bad publicity, even if you have no way to prevent it. Rezzing Department of
Plausible Deniability alone does not prevent a point. Before Faked Hit deals
damage, you must pay for prevention and trash a rezzed Sysop to stop the
point. If the Corp reaches seven, the Runner wins even if the damage is lethal.

When you have a face-down resource, damage prevention and tag avoidance can
give you more than one chance to pass. For example, an early Runner response
can come before a Corp payment. The Corp sees the same sequence even if
your resource cannot help. There is no artificial waiting time.
Real actions and revealed effects still disclose the information required by
the rules; human response time can still invite guesses.

**Auto-pass the rest of the run** is disabled while Reinforced is active.
Enabling Reinforced also cancels an already selected run auto-pass. Switching
back does not restart it. Reloading or reconnecting preserves your setting and
open decisions. Undo restores game actions, while your current preference stays
in place. Replays use the settings recorded when the actions were played.
Computer-controlled sides and simulations continue using automatic passing.

## Try the Corp

On your next game, switch sides. Try protecting a central fort and saving enough credits to rez its ICE. When you install an agenda in a remote fort, count how many actions you will need to advance and score it. What can the Runner do before your next turn?

![The Corp has five cards in HQ, ICE protecting four forts and an advancement counter on the card in Remote 2](https://raw.githubusercontent.com/LevelX2/NETGRID/main/docs/screenshots/en-corp.jpg)

## Invite a friend

Open **New game → Human vs Human**. Under **Access**, choose who can join before you click **Create lobby**.

During play, each of you sees only your own deck name and icon. The other player can still see the cards you reveal.

| Access               | Who can join?                                                    | Who can watch?                                            |
| -------------------- | ---------------------------------------------------------------- | --------------------------------------------------------- |
| **Public** (default) | Anyone who can play on the server can join from **Find games**.       | The host decides whether to allow live spectators.        |
| **PIN required**     | Share your four-digit PIN with the other player.                 | The PIN is only for joining the game.                     |
| **Private**          | Use **Copy link** in the lobby and send the link to your friend. | The game stays off public lists and has no public replay. |

To join a private game, open the invitation link. If you already have it on your clipboard, choose **New game → Join via invitation link** below the setup form and paste it there.

New players start with public games, live spectators and replay downloads enabled. Under **Advanced options**, the host can turn **Allow live spectators** off. NETGRID remembers the access setting but never saves a game PIN.

For public and PIN games, both players choose **Replay for others**. The more restrictive choice applies to the whole series. For example, if you choose **Allow viewing only** and your friend chooses **Allow viewing and downloads**, others can [watch the replay](AI-and-replays.md#review-a-finished-game) but cannot download the gamebook. Your friend’s own preference stays the same for the next game.

![Human vs Human setup with Private selected under Access and Create lobby below the deck choices](https://raw.githubusercontent.com/LevelX2/NETGRID/main/docs/screenshots/en-private.jpg)

On the public beta, both players need an account and a player slot. An invitation link to a game does not create an account. If you want to find an opponent instead, open **Find games → Open**. Look for game tags such as **Beginners welcome**.

Check the sides and decks in the lobby. Once both players are ready, the game starts after the countdown. For LAN play, use the [host’s network address](Installation.md#a-home-network).

[Build a deck](Deck-building.md) · [Replays and computer games](AI-and-replays.md) · [Contents](Home.md)


## Match information and messages

Select the connection or sign-in status with the information symbol to open
the information window. In a game, **Match** shows the current status, mode,
format, players, deck names that your current view is allowed to know and a
copyable full match ID. Expand the technical details if you need the match or
state version. The **Messages** tab lists messages from this sign-in, with
open problems first. You can filter the list, close or collapse a notice
without marking it resolved, and retry a connection when available. The
window overlays the board and does not change the game or its rules.
