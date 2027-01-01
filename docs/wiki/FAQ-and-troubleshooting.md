# FAQ and troubleshooting

[Connecting](#connecting) · [Playing](#playing) · [Cards and decks](#cards-and-decks) · [Replays and updates](#replays-and-updates)

## Connecting

### How do I join the public beta?

Open [netgrid-game.de](https://netgrid-game.de/) in your browser. Choose **Register** and follow the steps. If the page asks for your email address, open the link you receive within 30 minutes and check your spam folder if it doesn’t arrive. Then choose a username, display name and password. Use a unique password with at least 15 characters and leave out the word NETGRID. You’re signed in automatically. You don’t need an invitation code.

### What if the beta server is full?

The limit applies to people playing at the same time. You can still create an account. When you first sign in, NETGRID requests a slot for you. If all slots are taken, the waiting room shows your position and updates it automatically.

You can also [install NETGRID](Installation.md) on your own PC, host a game on your home network or run your own server. Accounts and saved games stay on the original server.

Keep the tab open. When a slot is offered to you, click **Accept slot** before the timer runs out. If you’ve left the queue, click **Join waiting list** to return when the server is full.

### How can I reset my password?

If you didn’t confirm an email address when registering, add and verify one under **Security** while signed in. If you forget your password later, select **Forgot password?** on the sign-in page. If you haven’t verified an address and can’t sign in, ask the server administrator for help.

### Do I need to install NETGRID to accept an invitation?

Open the game link in your browser. Only the host needs to install NETGRID. Use your account for that server or choose **Register** if available. On an invitation-only server, ask the host for a separate [account invitation](Server-administration.md#invite-players).

### Why does the game work on the host but not on my laptop?

Check that the host is running in LAN mode and both devices are on the same home network. Open the host’s LAN address on the laptop. An address starting with `localhost` points back to the laptop itself. See [home network setup](Installation.md#a-home-network).

### What should I do after a disconnect?

Keep the original tab open while it reconnects. If you have closed it, sign in to the same server with the same account and open **My games**. Check the return deadline and choose **Resume** for an interrupted game. For a two-player game, both players should have **My games** open and be free to play. If either of you is busy, try again when you are both ready.

A game can disappear from the public list while you can still resume it privately. With the default settings, you have 48 hours after a disconnect in a two-player game if a save slot is available. If storage is full, the deadline can be as short as five minutes. **Check the time shown for your game.** A disconnect can leave the game clock running.

If your opponent disconnects, you can wait or choose **Abort without rating** once the countdown ends. The default wait is five minutes. You can also return to the overview. If NETGRID warns you about a pending decision while you are still playing, choose **I am still here**.

### How do we save a game for later?

Open **Match** and choose **Request pause**. When the other player accepts, both clocks stop. Each player needs a save slot. By default, you can return within 100 days. Both players must choose **Resume** in **My games** within 60 seconds of each other. If you miss that window, try again together. Against the computer, you can save and resume on your own. See [Sealed](Sealed.md#play-pause-and-resume) for games with a reserved card pool.

Wait for the save confirmation before closing the tab. To leave the server, choose **Sign out** next to **Profile** in the main menu. Signing out by itself does not save a game for later.

## Playing

### Is there an interactive tutorial?

NETGRID doesn’t have an interactive tutorial yet. [Your first game](Your-first-game.md) shows you how to set up a practice game against the computer and walks you through a run. You can open it in a second tab while you wait for a player slot.

### Why is the other side deciding on my turn?

Some actions give the other player a choice. For example, during a run the Corp may decide whether to rez ICE. The turn counter still belongs to the Runner. Check the decision indicator and the latest game log entry.

### Why can’t I use an installed icebreaker?

Check which ICE you are encountering, which types the breaker can affect and whether you can pay for both strength increases and the subroutines you want to break. The available actions depend on the current step of the encounter. [Follow a run](Your-first-game.md#follow-a-run).

## Cards and decks

### Why is my saved deck missing?

Check the selected side and card sets. Open the deck and choose **Validate** for the intended format. A saved deck can still fail the deck size, agenda or copy limits. A computer-controlled deck also needs technical playability (`aiPlayable`). [Check the numbers](Deck-building.md#check-the-numbers). A separate [Deck strategy support](Deck-building.md#deck-strategy-support) notice describes the evidence for the selected bot’s strategy and does not prevent an otherwise legal start.

### Where did my scans go?

Check **Options → Cards → Preferred image source**. Select **Personal imports and originals** and check whether the set appears under **Image packs in this browser**. A different site, browser profile or account may need its own import. [Import a pack](Personal-card-images.md#import-and-check-the-result).

## Replays and updates

### Why can I see a result but no replay?

[Private games](Your-first-game.md#invite-a-friend) have no public replay. For a public game, both players must [agree to share the replay](AI-and-replays.md#review-a-finished-game). Statistics can also outlive the recorded steps. Look for **View replay** on the completed game. To keep another game available through routine cleanup, see [Keep a game for later](AI-and-replays.md#keep-a-game-for-later).

### Why can’t I select a new release on the server?

Check the [update procedure for your installation](Server-administration.md#choose-the-update-procedure). The Linux scheduler works with an already staged release. The Debian package uses the system package manager.

## Feedback and bug reports

On the beta server, look for the bug icon in the top bar after signing in. Open **Report a bug or give feedback** and choose **Bug** or **Feedback**. For a bug, describe what you did, what you expected and what happened. Include the turn and the last visible action if relevant.

Review your message before confirming. It will be **public on GitHub**. Leave out personal details, private game links and hidden cards.

## Still stuck?

If the bug icon is missing, contact the host. Include the browser you used and the exact error message. Check any screenshots for private information before sharing them.

[Contents](Home.md)

## Where can I find an earlier message?

Open **Messages** using the information symbol beside the connection or
sign-in status. The history is stored only for the current sign-in in this
browser tab. It survives a reload in that tab and is cleared for a new
sign-in. Closing a message does not resolve its problem. Match connection
and action errors are separate; a successful matching recovery marks the
corresponding problem as resolved. The game chronicle and chat are separate.

If the connection drops, you can collapse the warning or open **Messages**
to review it. Neither action starts a connection attempt. Choose **Reconnect**
to try again. Once the connection returns, the history shows how long the
interruption lasted. Reloading the game normally does not count as an outage.
