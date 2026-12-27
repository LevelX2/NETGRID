# Deckbuilding and the deck lab

How reliably can a deck do what it was built to do? A card test can succeed
in a lost game. A tournament list needs results against a relevant field.
The [library](README.md#zweck-und-kuration-der-standarddecks) records the
list and its purpose. The [deck lab](deck-lab.md) measures what happens
in play. Keep both pieces of evidence tied to the exact deck version.

## What counts as success

| Purpose | Question to answer |
| --- | --- |
| Tournament | Does this exact version win consistently against the intended field? |
| All-round | Can it adapt to different opponents and recover from an awkward start? |
| Beginner | Can learners recognize the plan, make the first decisions and recover from a mistake? |
| Fun | Do players experience the interaction the designer intended? |
| Experimental | Which observation would refute a specific hypothesis under a controlled comparison? |
| Card test | How often is the target interaction available, affordable and actually resolved? |

Use the [classification method](deck-purpose-method.md) to distinguish a
documented purpose from a proposal or an open question. The [inventory](deck-purpose-classification.md)
and [machine-readable bindings](deck-purpose-classification.json) record
primary and secondary purposes, evidence and alternatives. A historical
finish belongs to the list that played the event. An unusual strategy alone
does not establish an experiment. A question formulated after the fact
remains a proposal.

Bind the filter to the catalogue version of each deck. Using an internal
revision can yield an empty result even for a classified deck.
The purpose filter affects standard decks only. “Vorschlag” marks a
proposal and “Nicht eingestuft” groups open cases. There are six classes.
Filtering leaves format validation, current selection, personal decks and
random selection unchanged. The class precedes format indicators when space
permits. Keep the selector height and number of visible rows stable. The
guide retains the full explanation on narrow screens.

## From card distribution to a comparison

1. **Define the opportunity.** In [Schlagzeilenjäger](chrysalid-rip-standard-decks.md#schlagzeilenjäger),
   Techs should enable extra R&D accesses and Cops extra HQ accesses.
   Count eligible runs and the accesses gained. A final score cannot tell
   whether the crew ever had a chance to work.
2. **Check availability.** Use the [analysis tool](../../../scripts/score-standard-decks.ts)
   and the [twelve worked examples](deckbuilding-twelve-analyses.md#reproduktion-der-zwölf-profile)
   to examine type counts, overlapping roles, costs and draw probabilities.
   Exclude the identity from deck size. Five, ten and fifteen draws are
   card counts. Search, mulligans and extra draws change the assumptions.
3. **Check feasibility.** Account for timing, available actions, MU, legal
   payment sources and opposing ICE. Redirector requires stealth credits.
   A hand can contain every required card and still be unable to pay.
   Check the live CardSpec and the [format rules](format-validation.md).
   Uniqueness in play and deck construction limits answer different questions.
4. **Inspect games.** Compare similar defences with and without the right
   crew. Separate a missed draw, a missing opportunity, insufficient funds,
   a controller decision and a rule error. Use the
   [five performance measures](deck-performance.md#die-fünf-werte-zusammen-lesen)
   together, then trace the relevant turns.
5. **Compare one change.** Match opponents and seeds, record format,
   software version and controller, and evaluate human and AI games
   separately. Follow the [comparison design](deck-performance.md#vergleich-planen)
   and [lab procedure](../../runbooks/deck-lab.md) for the actual sample.

For example, “Gestohlenes Feuer” has five copies of Prometheus in 45 cards.
Without search, the chance of seeing one or more in the first ten draws is
`1 − C(40, 10) / C(45, 10) ≈ 73.43%`. To measure installation reliability,
check how often the Runner also had 12 credits and 3 MU at the right time.

## Maintenance and limits

- Recheck the version, list, key cards, guide and evidence when a deck
  changes. Keep proposals separate from confirmed intent. For unresolved
  lists, look for the original brief and exact variant before assigning a
  purpose. There is no target distribution.
- Use the [deckbuilding workflow](../../../.agents/skills/netgrid-deckbau/SKILL.md)
  for consistent analysis. Record a conclusion with source, version,
  scope and counterexample in the [knowledge base](deckbuilding-knowledge.md#konflikte-quellenlücken-und-pflege).
  Static analysis yields hypotheses. It cannot establish an ideal card
  ratio, current win rate or quality of AI play.
- To evaluate “Stealth Interface Starter” for beginners, observe how new
  players select breakers, fund the first run and recover from a bad
  purchase. Keep the purpose open until evidence supports it. The
  [First Blood plan](projekt-first-blood-phase-2.md) identifies what the
  deck list can tell a player or an AI about its strategy and constraints.
