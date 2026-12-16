import { expect, it } from "vitest";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { gargoyle } from "../../../tests/chrysalid-matrix/gargoyle/fixture";
import {
  perpetual,
  start as startPerpetual,
} from "../../../tests/chrysalid-matrix/perpetual-motion/fixture";
import { swapped } from "../../../tests/chrysalid-matrix/top-down/fixture";
import { start as startDiagnostic } from "../../../tests/chrysalid-matrix/diagnostic-agent/fixture";
import { ready as vidRights } from "../../../tests/chrysalid-matrix/vid-rights/fixture";
import { choicePromptPresentationLabel } from "../app/action-board/choice-prompt";
import { choiceOptionPresentationLabel } from "../app/action-board/choice-option";
import { listPublicCardViews } from "@netgrid/cards/server";

const cards = Object.fromEntries(
  listPublicCardViews().map((c) => [
    c.cardDefinitionId,
    {
      title: c.title,
      type: c.cardType,
      ...(c.localizations?.de
        ? {
            localizations: {
              de: {
                title: c.localizations.de.title ?? c.title,
                rulesText: c.localizations.de.rulesText,
              },
            },
          }
        : {}),
    },
  ]),
);

const cases = [
  {
    key: "corp_run_start_self_move",
    side: "corp",
    open: () => gargoyle().started,
    terms: [/verschieben/i, /move/i, /déplacer/i],
  },
  {
    key: "corp_swapped_ice_rez",
    side: "corp",
    open: () => swapped().after,
    terms: [/rezzen/i, /rez/i, /activer/i],
  },
  {
    key: "corp_printed_fort_advance",
    side: "corp",
    open: () => startPerpetual(perpetual().s),
    terms: [/entwickeln/i, /advance/i, /avancer/i],
  },
  {
    key: "runner_hardware_reserve_roll",
    side: "runner",
    open: () => startDiagnostic().awaiting,
    terms: [/würfeln/i, /roll/i, /lancer/i],
  },
  {
    key: "bad_publicity_trade_amount",
    side: "runner",
    open: () => vidRights().opened,
    terms: [/publicity/i, /publicity/i, /publicité/i],
  },
] as const;

it.each(cases)(
  "presents real $key in three languages with opaque live IDs",
  ({ key, side, open, terms }) => {
    const state = open();
    const view = buildMatchPlayerOffer(getPlayerView(state, side));
    const choice = view.pendingChoice!;
    expect(choice.presentationKey).toBe(key);
    expect(choice.options).toHaveLength(state.pendingChoice!.options.length);
    expect(choice.options.every((o) => typeof o.id === "number")).toBe(true);
    for (const [i, locale] of (["de", "en", "fr"] as const).entries()) {
      expect(choicePromptPresentationLabel(choice, locale, cards)).toMatch(
        terms[i]!,
      );
      const labels = choice.options.map((o) =>
        choiceOptionPresentationLabel(choice, o, locale, cards, view),
      );
      expect(labels.join(" ")).toMatch(terms[i]!);
      expect(labels.every((s) => s.length > 0 && !s.includes("[missing"))).toBe(
        true,
      );
    }
    if (side === "corp")
      expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
  },
);
