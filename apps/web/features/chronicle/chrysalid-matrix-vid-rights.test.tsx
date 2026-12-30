import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import type { GameState, PublicGameEvent } from "@netgrid/shared";
import { expect, it } from "vitest";
import { assertReplay, pick, play, ready } from "../../../../tests/chrysalid-matrix/vid-rights/fixture";
import { addRunnerHandCard } from "../../../../tests/cards/electronic-interference/fixture";
import * as catalogue from "../../../../tests/maintenance-window/spare-parts-catalogue/fixture";
import { projectEngineEventToPublicEvent } from "../../../server/src/event-projection";
import { spectatorEvent } from "../../../server/src/spectator-view";
import { markupElementTexts } from "../../test-utils/markup";
import { presentation } from "../../test-utils/chronicle-run-start";
import { formatChronicleEvent } from "./chronicle";

const cards = listPublicCardViews();
const modes = ["simple", "medium", "full"] as const;
const { state, source } = ready(4);
state.runner.credits = 4;
addRunnerHandCard(state, "next", 1069);
const first = pick(play(state, source), 2);
const second = pick(play(first, "next"), 2);
const empty = ready(0);
function search(prototype: boolean) {
  const initial = catalogue.fixture(prototype ? 20 : 5);
  if (prototype) initial.cardInstances.found!.definitionId = 1259;
  const offered = catalogue.choose(catalogue.play(initial), ["card_found"]);
  const result = catalogue.choose(offered, [catalogue.installOption(offered, "found")]);
  return { initial, result };
}
const base = search(false), memory = search(true);

it("credits each real exchange once and confirms the additional installation gain through replay", () => {
  expect([state, first, second].map(s => [s.corp.badPublicity, s.runner.credits])).toEqual([[4, 4], [2, 10], [0, 16]]);
  assertReplay(state, second);
  for (const { initial, result } of [base, memory]) catalogue.assertReplay(initial, result);
});

it.each((["de", "en", "fr"] as const).flatMap(locale =>
  (["runner", "corp", "observer"] as const).map(side => ({ locale, side })),
))("keeps gains distinct from balance changes and folded questions for $side in $locale", ({ locale, side }) => {
  const ui = presentation(cards, locale, side);
  const { cardPresentationsById: titles, translate: t } = ui;
  const events = (s: GameState, count: number) => side === "observer"
    ? s.eventLog.slice(-count).map(e => spectatorEvent(projectEngineEventToPublicEvent(e)))
    : getPlayerView(s, side).publicEvents.slice(-count);
  const headings = (list: PublicGameEvent[], mode: typeof modes[number]) =>
    markupElementTexts(ui.renderMarkup(list, mode), "strong", undefined, true);
  const trade = (id: number, amount = 2) => t("details.runnerBadPublicityCreditSwap", {
    source: titles[id]!.title, amount, gained: amount * 3,
  });
  const payouts = events(second, 4);
  for (const [event, before] of [[payouts[1]!, 4], [payouts[3]!, 10]] as const) {
    expect(event.publicPayload).toMatchObject({
      badPublicityTradeSourceDefinitionId: 1069, badPublicityTradeCreditsGained: 6, badPublicityTradeRemoved: 2,
      creditChanges: [{ side: "runner", before, after: before + 6 }],
    });
    expect(ui.show(event)).toMatchObject({ title: trade(1069), cardDefinitionId: 1069 });
    if (locale === "de")
      expect(formatChronicleEvent(event, side, { cardPresentationsById: titles }).title).toBe(trade(1069));
  }
  // Control: a second, independent outcome already supplies a headline.
  const combined = structuredClone(payouts[1]!);
  Object.assign(combined.publicPayload, {
    runnerRecombinedSourceDefinitionId: 1068, runnerRecombinedInstallResolved: true, runnerRecombinedInstalled: false,
  });
  const result = ui.show(combined).title;
  for (const text of [trade(1069), t("details.runnerRecombinedNotInstalled", { source: titles[1068]!.title })])
    expect(result.split(text), result).toHaveLength(2);
  const wu = events(memory.result, 3);
  expect(wu.at(-1)!.publicPayload).toMatchObject({
    creditChanges: [{ side: "runner", before: 19, after: 20 }],
    resolvedEffects: [{ effectId: 0, kind: "gain_credits", sourceDefinitionId: 1259, amount: 1 }],
  });
  const subject = t(side === "runner" ? "actor.you" : "actor.runner");
  const gain = (id: number, amount: number) => t("effect.creditsGained", { subject, source: titles[id]!.title, amount });
  for (const mode of modes) {
    expect(headings(payouts, mode).filter(line => line === trade(1069))).toHaveLength(2);
    expect(ui.render(events(empty.opened, 1), mode).split(trade(1069, 0))).toHaveLength(2);
    const installed = headings(wu, mode);
    expect(installed.filter(line => line === gain(1259, 1)), installed.join(" ")).toHaveLength(1);
    const original = events(base.result, 3);
    const summary = t("details.searchRevealed", { target: titles[351]!.title });
    expect(ui.render(original, mode).split(summary)).toHaveLength(2);

    // D control: synthetic trade in a copy of the native catalogue sequence.
    // The trade and the balance are one gain. A separate effect can have the same source and amount.
    for (const position of [0, 1, 2]) {
      const copy = structuredClone(original);
      const p = copy[position]!.publicPayload;
      Object.assign(p, {
        badPublicityTradeResolved: true, badPublicityTradeMode: "runner_gain_credits",
        badPublicityTradeSourceDefinitionId: 351, badPublicityTradeRemoved: 2,
        badPublicityTradeAgendaPaid: 0, badPublicityTradeCreditsGained: 6,
        creditChanges: [{ side: "runner", before: 4, after: 10 }],
      });
      const lines = ui.render(copy, mode);
      expect(lines).toContain(summary!);
      expect(lines.split(trade(351))).toHaveLength(2);
      expect(lines.replace(trade(351), "")).not.toMatch(/\b6\b/u);
      p.resolvedEffects = [{ effectId: 0, kind: "gain_credits", visibility: "public", side: "runner",
        amount: 6, reason: "card_resolver", sourceDefinitionId: 351 }];
      p.creditChanges![0]!.after = 16;
      const two = ui.render(copy, mode);
      for (const line of [summary!, trade(351), gain(351, 6)]) expect(two.split(line), two).toHaveLength(2);
      p.resolvedEffects[0]!.lastCorpScoredPoints = 2;
      const scored = t("details.runnerLastCorpScorePayout", { points: 2, gained: t("details.compactGain", { amount: 6 }) });
      for (const window of [copy, [copy[position]!]]) {
        const panel = headings(window, mode).join(" ");
        for (const line of [trade(351), scored]) expect(panel.split(line), panel).toHaveLength(2);
      }
    }
  }
});
