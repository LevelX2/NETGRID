# Chrysalid Matrix and Repeat Intrusion Patterns

Both expansions are playable in the catalogue, deck editor and match
setup. A source number identifies the original card. A printing ID joins
its illustration and language editions. The numeric definition ID selects
the rules used by NETGRID. Treating these as interchangeable can bind a
card to another rule or image.

| Expansion and source edition | Corp | Runner | Current references |
| --- | ---: | ---: | --- |
| Chrysalid Matrix v1.1e2 | 37 | 37 | [List and PDF positions](../spoiler/chrysalid-matrix.md) · [CardSpecs](../../packages/cards/src/specs/chrysalid-matrix/) |
| Repeat Intrusion Patterns V0.5 in collection v2.24 | 77 | 77 | [List and PDF positions](../spoiler/repeat-intrusion-patterns.md) · [CardSpecs](../../packages/cards/src/specs/repeat-intrusion-patterns/) |

The 228 registered cards have original NETGRID illustrations and full
cards in German, English and French. The [gallery](../set-design/expansion-gallery.md)
pairs each illustration with its three printings. The spoilers link the
individual rules and source locations. Use the [source library](netrunner-expansion-sources.md)
for original wording, editions, attribution and private PDF locations.
Its initial gap analysis is a comparison with an earlier engine.

## Identity and source checks

- Preserve the printed CM side and number. For RIP, number each side in
  PDF reading order, left to right and top to bottom. Page, row and
  column start at one. Use the source ID even when two cards share a name.
- For example, `CM-C015` maps to `chrysalid_matrix_cm-c015` and definition
  `1015`. `RIP-R054` maps to `repeat_intrusion_patterns_rip-r054` and
  definition `1258`. The apparent value `1231` for Derek, Street Ronin
  was already in use. The original offsets of 1000 and 1100 are unsafe
  for allocating IDs. Check the [registry](../../packages/cards/src/generated/card-spec-import-index.ts).
- Active CardSpecs determine play, values, names and capabilities. Derive
  the catalogue and AI hints from them. Keep source wording separate from
  localized NETGRID terms. A spoiler comparison alone cannot establish
  that an original PDF was visually inspected.

## Rulings that matter in play

### Chrysalid Matrix

The four upgrades on page 2 of the Corp PDF illustrate four different
lifetimes. Check the printed target, the moment costs are paid and the
event that ends each effect.

| Source | Scope and resolution |
| --- | --- |
| CM-C015 · Mother Hen | Install in HQ or R&D. The +2 trash cost applies to stored and installed nodes and upgrades in that fort, including the source. If active when trashed during a run, protection lasts through that run. |
| CM-C016 · lady@butterfield.bm | HQ only. Host the actual pool loss forced by a Runner card effect. Normal spending does not qualify. Its action adds one bank credit per full five in the pool without spending the pool. At turn start take up to two hosted credits. |
| CM-C017 · Remote Retinal Scan | Access, including from central storage, blocks new runs on that fort for the rest of the turn. Continue the current run. Keep the ambush hidden before access. |
| CM-C018 · Berlin City Grid | Apply the region installation, mandatory rez and replacement rules. Pay four credits and trash a local installed card, including protecting ICE or the source if eligible. Recheck that an advanceable target survives payment. The ability costs no action. |

### Repeat Intrusion Patterns

- **Breaker use and RIP counters.** Bind the breaker actually used and
  resolve the printed effect at the end of the encounter. An installed
  breaker and another program carrying counters can have different effects
  on price. Keep temporary encounters distinct from installed, rezzed ICE.
  See [RIP pricing and targets](../architecture/card-rules/rip-marker-pricing-and-targets.md).
- **Offers and interruptions.** Corporate Payoff, Corporate Bribery and
  Public Knowledge require the other side's answer before the agreed
  exchange. Preserve the offered terms, selected objects and eligible
  side across interruption. For Corporate Payoff choose the amount and
  the installed non-agenda card before making the offer. Only acceptance
  transfers the credits and removes and exposes the card. Do not reveal
  hidden targets in the offer. A pending decision can have its own state
  under the [execution contract](../architecture/engine/execution-stack.md#warum-weitere-zustandsfelder-nötig-sind).
- **Scoring and damage.** Synthetic Intelligence, Arena Champion and
  Magnetic Grapple exercise [score timing and printed damage](../architecture/card-rules/score-timing-and-printed-damage.md).
  Recheck scoring eligibility at execution. Unpreventable damage keeps
  that property across resumption and leaves prevention resources intact.
- **Prices and scope.** Charity Work checks the balance after paying to
  play it. At most two credits yields six, otherwise two, before normal
  modifiers. Data Fort Technical Readouts affects ICE rezzed anywhere
  during the bound run. Use the shared quote for discounts and free rezzes.
- **Derek, Street Ronin.** Discounts stack for nodes and upgrades, with
  a floor of zero. The Corp may spend an action and one credit to trash
  Derek without a tag. Normal prevention applies. Resuming the attempt
  must not charge the costs twice.

### Cases worth preserving

- Roanoke City Grid is restricted to subsidiary forts. Shanghai City Grid
  can also protect a central fort. Rolling a one there returns the Runner
  to the outermost ICE in the same run. The four extra credits are due
  when jacking out.
- Gravekeeper assigns all RIP counters from one resolution to one breaker.
  The Wasteland prevents the first two preventable meat damage points per
  turn across events. Unpreventable damage leaves the allowance intact.
- A single break can change a later subroutine. When Icepick leaves play,
  check for other marked breakers before resolving Labyrinth. Compare
  [Labyrinth](../../packages/ai/src/runner/run-window/rip-labyrinth-icepick.native.test.ts)
  and [Maze of Thorns](../../packages/ai/src/runner/run-window/rip-maze-of-thorns.native.test.ts).
  For [Infocomp License](../../packages/ai/src/runner/remote-contest/rip-infocomp-license.native.test.ts)
  include the subtype choice, its cost and any remaining steal cost in
  the decision before running. A mere move to the score area cannot
  trigger a theft bonus.
- In the ten-game sample for pairings 1480–1483, the effect of the
  Technology Sell-Off alternatives on later play remained unresolved
  (SP-1046). Keep that local evidence and the aborted original separate
  from the completeness of the card pool.

## Images and verification

CM has a separate private English browser pack. For a local rebuild, render
the outer card frames at 480 dpi with attribution intact. Check number and
title against the catalogue and map each side from 001 to 037. Use profile
`chrysalid-matrix` with
`data/local-assets/card-image-packs/source/chrysalid-matrix/mapping.csv`.
The older `personal-images.csv` covers only 15 cards. The local inbox is
`data/local-assets/card-image-import/inbox/chrysalid-matrix/` and the archive
is `data/local-assets/card-image-packs/build/netgrid-private-chrysalid-matrix-images.zip`.
Keep both private. See [personal image import](../architecture/card-images/personal-card-image-import.md).
The RIP source cards had placeholders. All public artwork is original.

Use the [CM](../architecture/card-asset-retention-2026-07-10.md#chrysalid-matrix)
and [RIP](../architecture/card-asset-retention-2026-07-10.md#repeat-intrusion-patterns)
rendering rules for fonts, cropping, manifests and activation. Check a
changed definition against its source and printing, then check legal
actions, execution, interruption, replay and what each side can see.
Verify AI choices through the same player interface and inspect event
text in all three languages. A complete inventory establishes coverage.
Balance and deck performance require actual games with identified lists.
