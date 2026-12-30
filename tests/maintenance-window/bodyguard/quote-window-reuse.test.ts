import { expect, it } from "vitest";
import { getPlayerView, hashState } from "../../../packages/engine/src/index";
import { withEngineFactFrameForState } from "../../../packages/engine/src/game/engine-fact-frame";
import {
  apply,
  assertReplay,
  choose,
  encounter,
  fixture,
  offer,
  threaten,
} from "./fixture";

// Only synthetic public combat positions. Counts belong to the separate
// measurement, not these functional assertions.
it.each([1, 2])(
  "keeps all actually offered Bodyguard responses independent with %s copies",
  (copies) => {
    const f = fixture(copies === 1 ? [712, 686] : [712, 712, 686]);
    const target = f.installed[686]![0]!;
    const initial = structuredClone(f.state);
    const state = threaten(encounter(f), target);
    const before = structuredClone(state),
      hash = hashState(state);
    const runner = getPlayerView(state, "runner"),
      corp = getPlayerView(state, "corp");
    const framed = withEngineFactFrameForState(state, (s) => ({
      runner: getPlayerView(s, "runner"),
      corp: getPlayerView(s, "corp"),
    }));
    expect(framed).toEqual({ runner, corp });
    const nativeOptions = state.pendingChoice!.options.map((o) => o.id);
    expect(runner.pendingChoice!.options.map((o) => o.id)).toEqual(
      nativeOptions,
    );

    for (const option of runner.pendingChoice!.options) {
      const quote = option.runnerTrashPreventionQuote;
      expect(quote?.complete).toBe(true);
      if (!quote?.complete) throw Error("missing_complete_native_response");
      const selected = choose(state, option.id);
      if (option.id === "pass") {
        expect(selected.runner.rig.programs).not.toContain(target);
        expect(
          quote.outcomes.some((o) => o.lostProgramInstanceIds.includes(target)),
        ).toBe(true);
        assertReplay(initial, selected);
      } else if (selected.pendingChoice) {
        const current = getPlayerView(selected, "runner").pendingChoice!;
        expect(current.options.map((o) => o.id)).toEqual(
          selected.pendingChoice.options.map((o) => o.id),
        );
        for (const targetOption of current.options.filter(
          (o) => o.selectable !== false,
        )) {
          const done = choose(selected, targetOption.id);
          expect(
            quote.outcomes.some((o) => o.protectedTargetId === targetOption.id),
          ).toBe(true);
          assertReplay(initial, done);
        }
      }
    }
    expect(state).toEqual(before);
    expect(hashState(state)).toBe(hash);
    expect(state.randomCounter).toBe(before.randomCounter);

    const disabled = structuredClone(state);
    disabled.pendingChoice!.options[0]!.selectable = false;
    const disabledBefore = structuredClone(disabled);
    const disabledView = getPlayerView(disabled, "runner");
    expect(disabledView.pendingChoice!.options[0]).toMatchObject({
      selectable: false,
    });
    expect(
      disabledView.pendingChoice!.options[0]!.runnerTrashPreventionQuote,
    ).toBeUndefined();
    expect(disabled).toEqual(disabledBefore);
  },
);

it("rebinds the newly opened target and Bank payment windows before real protection", () => {
  const f = fixture([712, 712, 686, 191]);
  f.state.runner.credits = 1;
  const initial = structuredClone(f.state);
  const target = f.installed[686]![0]!,
    bank = f.installed[191]![0]!,
    bodyguard = f.installed[712]![0]!;
  const state = threaten(encounter(f), target);
  const saved = structuredClone(state);
  const view = getPlayerView(state, "runner");
  const chosen = state.pendingChoice!.options.find(
    (o) => o.metadata?.sourceCardInstanceId === bodyguard,
  )!;
  const quote = view.pendingChoice!.options.find(
    (o) => o.id === chosen.id,
  )!.runnerTrashPreventionQuote;
  expect(quote?.complete).toBe(true);
  const selection = choose(state, chosen.id);
  const selected = choose(selection, target);
  expect(selected.runnerCostPenaltySupportWindow).toBeDefined();
  const paid = apply(
    selected,
    offer(
      selected,
      "runner",
      "activated_card_ability",
      (a) => a.source === bank,
    ),
  );
  const done = choose(paid, target);
  expect(done.runnerCostPenaltySupportWindow).toBeUndefined();
  expect(done.runner.rig.programs).toContain(target);
  expect(done.cardInstances[bodyguard]!.maintenance).toBe(true);
  expect(done.runner.credits).toBeLessThan(paid.runner.credits);
  expect(state).toEqual(saved);
  assertReplay(initial, done);
});
