# Maintenance Window · Wartungsfenster

Maintenance Window is an expansion for experienced players. Its central
decision is when to push equipment beyond normal limits. The benefit is
immediate. The other player can exploit the downtime or loss of strength
that follows. A player should be able to see what happened, what remains
available and what recovery will cost.

## Set and design brief

There are **166 active cards**, 83 Corp (`MW-C01` to `MW-C83`) and 83
Runner (`MW-R01` to `MW-R83`). The [spoiler](../../../spoiler/maintenance-window.md)
links each definition. The [import index](../../../../packages/cards/src/generated/card-spec-import-index.ts)
establishes membership. The active [CardSpecs](../../../../packages/cards/src/specs/maintenance-window/)
determine names, rules, costs and subtypes. Use the
[integration contract](../../../architecture/card-rules/maintenance-window-pilot-contract.md)
for card-specific timing, answers and limits.

The Studio reads the following target with this brief. The preferred
size uses Proteus as a reference. The active set is within range. This
block does not commission more cards or reopen existing ones.

```netgrid-set-assignment
{"target":{"preferred":154,"min":140,"max":170}}
```

- Apply the [common design rules](../../knowledge/set-design-defaults.md)
  and the usual deck rules across Original, Proteus, Classic, Chrysalid
  Matrix, Repeat Intrusion Patterns and Maintenance Window. Test the
  expansion in this pool. A self-contained environment would need a
  separate brief. The 24 early concepts remain sources of inspiration.
- Aim for three or four distinctive cards that enable new deck ideas.
  Identify the setup, support, payoff and realistic opposing responses.
  Experienced players can handle some complex interactions. Keep the
  number of simultaneous effects and things to remember manageable.
- The extension guideline is 3 common to 2 uncommon to 2 rare. This set
  has 66 common, 45 uncommon and 55 rare cards. Assess each rare card's
  purpose and document a reason for any change to the design constraints.
- Core cards express the trade-off directly. Support cards connect it to
  existing plans. Economy, defence, breakers and answers can earn their
  place on function alone. These roles carry no quota or faction change.

## How the mechanics differ

| Mechanism | What changes | What the opponent can exploit |
| --- | --- | --- |
| [Overload and maintenance](../../../architecture/card-rules/maintenance-state.md) | A stronger effect disables the card until maintenance restores it. Argus and Lichtbogenlampe illustrate the cycle. | The missing function can open a window for the next attack or response. |
| [Strain and repair](../../../architecture/card-rules/ice-strain.md) | ICE keeps working and loses strength for each strain counter. Repair removes counters as specified. Lastregler applies the boost and strain to the same ICE. | A later encounter may be cheaper even though the ICE remains active. |

The Runner chooses when to commit a tool to a run. The Corp can react to
an ongoing attack. Track each cost on its actual source. A repair, a
repeated use or a change of side does not grant another first-overload
reward from a scored copy of *Wir nennen das Effizienz* in the same turn.

### Spare parts

Salvaging removes the part from its host. Corp parts go face up to Archives
and Runner parts to the heap, regardless of who salvaged them. The host
remains in play. Salvaging does not trigger trash effects. Only the card
text awards a benefit.

For example, *Wo ist die Lieferung?* (MW-R74) can salvage a face-up part
from either side on a successful run. It can reach beyond the attacked
fort, including Reservehalle Delta in the score area. Selling at Graumarkt
am Ring removes the part from the game instead.

### Economy, targeting and timing

- Both sides need accessible income early and midgame. Separate one-time
  payouts, recurring income and finite dedicated reserves. Koffer für alle
  Fälle funds normal maintenance only. Auf Abruf pays mandatory ICE rez
  costs before optional sources, oldest scored copy first.
- *Wrong Address* (MW-R36) requires at least two Corp credits and an
  installed unrezzed Corp ICE when checked. Transfer exactly two credits.
  Installation time is irrelevant.
- *We Know Your Friends* (MW-C30) costs two. The Corp may trash a face-up
  installed Connection or Cyberpunk resource or privately inspect the Runner's
  hand. Inspection remains available without a trash target. Neither a
  previous run nor a tag is required.
- MW-C36 is the node *Nemesis Defense Center*. For Kalibrierstation,
  Stellwerk, Sicherheitszone and Lastregler use the live upgrade rules.
  Distinguish choices made on rez, relocation at run start, effects shared
  across copies and effects local to a single encounter.

## Names and art direction

Use *Maintenance Window* and *Wartungsfenster* without a subtitle.
Keep timing, targets, costs, quantities and limits equivalent across
languages. Follow the [naming palette](../../knowledge/naming-and-evidence.md#verbindliche-namenspalette-neuer-sets)
and [language contract](../../knowledge/localization-contract.md).
Combine technical terms, product lines, software, people, places and
short sayings. Preserve meaningful names such as Flechtwerk.

The [art briefs](../../../ui-designsets/maintenance-window-studio/art/art-briefs.md)
combine corporate noir, industrial hardware and surreal network imagery.
Vary the cast. Avoid repeating the short-haired woman in purple workwear.
Show Lichtbogenlampe, Phantomsender, Aster B-3, Aktentresor, Altes
Serverrack and Stellwerk as recognizable objects without people.
Argus uses an arch of eyes, *Für eine bessere Zukunft* a peeling city
poster, Nachtapotheke low light and gesture, and Generalschlüssel early
computer graphics. Keep the subject legible inside the
[type window](../../../ui-designsets/maintenance-window-studio/type-card-previews.md#typen-und-bildfenster).

The [art manifest](../../../ui-designsets/maintenance-window-studio/art/manifest.json)
binds each motif to a printing. The [production contract](../../../architecture/card-asset-retention-2026-07-10.md#wartungsfenster)
identifies special source images and the three language editions. Inspect
narrow ICE windows, long titles, symbols, MU, strength and costs. Preserve
all three routes on Dreibrücken and the orange detour and blue barrier on
Geisterstadt.

## Balance questions

All 166 cards are playable. Studio review
`826df63d-efd0-4ea8-b342-295ea563c079` recorded a blocked rules verdict
on revision `9367d78356` because source descriptions disagreed. Check
the current definitions and the decision in Studio when revisiting a
finding. The following questions require controlled play before changing
costs or limits.

- Count repeated payouts from Emergency Footbridge with Vortex during a
  single run. Compare one payout per copy per run. For Line Nine use
  the current cost per active copy when testing multiple upgrades.
- Compare access to other upgrades after trashing One at a Time, especially
  with Sicherheitszone present. Measure repeated charges from several
  copies of Identification, Please in the same fort.
- Check whether a two-credit We Know Your Friends removes expensive
  Connections too cheaply. For Cashout measure the value of all accesses
  forgone. Test the cost of A Few Good Clients and the MU requirement of
  Master Key separately. Track Cavitation and Prometheus over repeated
  use before changing the repair options.
- Check wording against live effects. Removing an overload counter for
  free on Just a Small Favor has its own instructions. Where’s the
  Shipment? must include both sides and the score area. Use the approved
  term for wear counters throughout.

## Evidence and limits

The [source extracts](cost-curve-draft.md) preserve citations in card
definitions. The [binding file](implementation-bindings-166.json) supports
the [baseline comparison](../../../../scripts/check-maintenance-window-166.mts)
for the specific 74 changed printings. Its exact diff is valid only for
that baseline. For current work check the affected live definitions and
the shared mechanics.

The [self-play samples](validation/selfplay.md) record the actual lists
and limits of two matchups. The [deck library](../../../architecture/deck-library/README.md#wartungsfenster-in-revised-constructed)
tracks curated decks and their versions. Being present in a deck does
not establish that an ability resolved. For balance changes examine
opportunities, uses, counterplay and outcomes in games of the relevant
version. Keep rule checks, game evidence and human feedback separate.
