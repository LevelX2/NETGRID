import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import type { PublicGameEvent, PublicResolvedGameEffect } from "@netgrid/shared";
import { expect, it } from "vitest";
import { apply, offers, paid } from "../../../../tests/chrysalid-matrix/insider-trading/fixture";
import { projectEngineEventToPublicEvent } from "../../../server/src/event-projection";
import { spectatorEvent } from "../../../server/src/spectator-view";
import { presentation } from "../../test-utils/chronicle-run-start";
import { formatChronicleEvent } from "./chronicle";

const cards = listPublicCardViews();
const f = paid();
const again = apply(f.after, offers(f.after, f.cards)[0]!);
const modes = ["simple", "medium", "full"] as const;

it.each(
  (["de", "en", "fr"] as const).flatMap(locale =>
    (["runner", "corp", "observer"] as const).map(side => ({ locale, side })),
  ),
)("shows each real payout after the later point payment to $side in $locale", ({ locale, side }) => {
  const events = side === "observer"
    ? again.eventLog.map(e => spectatorEvent(projectEngineEventToPublicEvent(e)))
    : getPlayerView(again, side).publicEvents;
  const ui = presentation(cards, locale, side);
  const { translate: t, cardPresentationsById } = ui;
  const gained = t("details.compactGain", { amount: 12 });
  const result = t("details.runnerLastCorpScorePayout", { points: 4, gained });
  expect(again.runner.credits - f.runner.runner.credits).toBe(24);
  for (const event of events.slice(-2)) {
    expect(event.publicPayload).toMatchObject({
      cardDefinitionId: 1067, resolvedEffects: [{
        effectId: 0, kind: "gain_credits", sourceDefinitionId: 1067, lastCorpScoredPoints: 4, amount: 12,
      }],
    });
    const item = ui.show(event);
    expect(item.title).toContain(cardPresentationsById[1067]!.title);
    expect(item.title).toContain(result);
    if (locale === "de")
      expect(formatChronicleEvent(event, side, { cardPresentationsById }).title).toBe(item.title);
  }
  for (const mode of modes) {
    const panel = ui.render(events, mode);
    expect(panel.split(result), panel).toHaveLength(3);
    expect(ui.render(events.slice(-2), mode).split(gained)).toHaveLength(3);
  }

  // Controlled projection: a second gain with the same source and amount,
  // in the same event. Only one effect is based on the previous score.
  const event = events.at(-2)!;
  const p = event.publicPayload;
  const payout = p.resolvedEffects![0]!;
  const extra: PublicResolvedGameEffect = {
    effectId: 1, kind: "gain_credits", reason: "card_resolver", amount: 12,
    sourceDefinitionId: 1067, side: "runner", visibility: "public",
  };
  for (const first of [true, false]) {
    const ordered = first ? [payout, extra] : [extra, payout];
    const combined: PublicGameEvent = { ...event, publicPayload: {
      ...p, resolvedEffects: ordered.map((effect, effectId) => ({ ...effect, effectId })),
      creditChanges: [{ side: "runner", before: 0, after: 24 }], runnerCreditsAfter: 24,
    } };
    for (const mode of modes) {
      const panel = ui.render([combined], mode);
      expect(panel.split(gained), panel).toHaveLength(3);
      expect(panel.split(result), panel).toHaveLength(2);
      expect(panel, panel).toContain((first ? [result, gained] : [gained, result]).join(" · "));
    }
  }
});
