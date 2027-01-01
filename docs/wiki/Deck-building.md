# Deck building

Start with a deck you have played. Pick one thing you want to improve. If you keep reaching ICE without enough credits to get through, try changing the economy before adding more breakers.

## Look through a standard deck

Open **New game** and choose **View on deck table** next to a deck. Even as a guest you can rearrange a standard deck without changing its contents. On the deck table, open **View → Arrange deck** and choose **Distribute among piles by card cost**. Use the arrow next to **Setup** to return to match setup.

![Ivory Bastion with 52 cards in ten piles by cost, 22 of 22 required agenda points and the card library on the right](https://raw.githubusercontent.com/LevelX2/NETGRID/main/docs/screenshots/en-decks.jpg)

## Make a personal copy

1. Sign in, open the deck name in the standard deck preview and choose **Copy as my deck**. You can also start from **Decks** with **Copy standard deck**.
2. Give the copy a descriptive name. If the standard deck has a **Deck guide**, read the plan before changing cards.
3. On the deck table, group cards by cost or by job. Moving cards between piles changes the layout. To change the list, adjust which cards are in the deck and how many copies it contains.
4. Choose **Validate**, review the results and **Save** the deck. An unfinished deck can be saved. It has to pass the checks for your intended match before you can use it.

If your personal deck library cannot be loaded, the deck editor shows the
problem and offers a reload. Switching to a game does not remove the incident
from the **Messages** history. A successful reload resolves that incident.
5. Choose **Use for next match start** and check the side, card pool and format in the game setup.

## Use the deck table

Open the deck name to see the sets in the deck and access **Deck performance**. The format symbol opens the checks for all three formats. Use **Select** to mark several cards, then drag them together to another pile. The check mark at the right changes to **Save** when you edit your deck. Use the arrow on the left to return to the list.

## Check the numbers

Both sides need at least 45 cards in the [classic formats](Card-sets-and-formats.md#constructed-formats). The Corp needs at least two agenda points for every five cards or part of five. Add up the point values printed on the agendas.

| Deck size | Minimum Corp agenda points | Copies of one card allowed under 1/15 |
| --- | ---: | ---: |
| 45 | 18 | 3 |
| 46–50 | 20 | 3 |
| 51–55 | 22 | 3 |
| 56–59 | 24 | 3 |
| 60 | 24 | 4 |

For example, adding one ICE to a legal 45-card Corp deck with 18 agenda points raises the minimum to 20. Swapping an existing non-agenda card for that ICE keeps the deck at 45 and the minimum at 18.

## Deck strategy support

In **New game**, the strategy summary shows how well the selected bot supports
its deck’s strategies. Expand it to see the assessment for each route to victory.
Limitations and warnings stay visible when the summary is collapsed.
A playable deck meets the card and format requirements. Strategy advice stays
available with diagnostics disabled and does not block the start of a game.

| Status | Meaning |
| --- | --- |
| **Supported** | The bot can independently carry out the essential steps of this strategy and relevant counter-cases have been checked. |
| **Limited** | At least one complete execution and a specific limitation have been demonstrated; the advice names that limitation. |
| **Unsupported** | An essential step is known to fail across all material alternatives. The game may still be playable. |
| **Unverified** | There is insufficient, missing or conflicting evidence about the overall strategy. |

For **TRQ 14 – Faked Hit – Alpha / 14 Mantis**, the Faked Hit route is
**Unverified**: “Whether the Runner bot can prepare and execute the required sequence of
Faked Hits is unverified.” Under **What has been demonstrated so far?**:
“In prepared positions, the bot was able to win immediately with a single
Faked Hit. Building up to the strategy was not tested.”

![The Runner bot’s Faked Hit route is Unverified. The expanded evidence describes the immediate win in a prepared position.](https://raw.githubusercontent.com/LevelX2/NETGRID/main/docs/screenshots/en-strategy.jpg)

The six successful prepared decisions across two difficulty levels are
profile observations, not proof of a complete run with Alpha. Acquiring,
funding and transitioning to the required sequence of hits are still open.
Other leading routes, such as agenda points in a mixed deck, are assessed
separately. A technical fetch error is shown separately, without a strategy
status. Match setup does not reveal the identity or strategy of a concealed
random deck, and does not request advice for wholly human-controlled slots.

## Read Deck performance

Open **Deck performance** for a saved list to see how it played. Look at
the number of games and opponents first. Repeated games against one Corp
can tell you a lot about that matchup. They tell you less about what to
expect against a different defence.

The AI and human results are separate. The deck lab contributes games
played by the AI. The averages can include different opponents, difficulty
levels and software versions. If a number changes, check whether you are
comparing the same list against similar opposition. A blank value means
there was no usable measurement for that statistic. A measured zero counts.

After a game, compare it with the previous average for that deck. If you
started later than usual, [review your opening turns](AI-and-replays.md#review-a-finished-game)
to see whether you lacked credits, drew the wrong cards or waited for a
better opportunity.

## Test one change at a time

**Runner.** Can you earn credits early, install the programs you need within your memory limit and still pay for a run? Watch for breakers that sit unused in your hand.

**Corp.** Can you afford to rez your opening ICE and still advance an agenda? Check whether your economy works even when the Runner challenges your first remote fort.

Play the original and the copy against the same opposing deck. [Review the turns](AI-and-replays.md#review-a-finished-game) where the change mattered. If the copy is missing from game setup, [check its eligibility](FAQ-and-troubleshooting.md#why-is-my-saved-deck-missing).

[Card sets and formats](Card-sets-and-formats.md) · [Contents](Home.md)
