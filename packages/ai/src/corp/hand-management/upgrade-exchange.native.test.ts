import {
  printedPlay,
  printedRez,
} from "../../test-fixtures/printed-card.test-support";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../index";
import { currentUpgradeExchangeChoicePrice } from "./upgrade-exchange-facts";
import { getPlayerView, buildMatchPlayerOffer } from "@netgrid/engine";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { putCorpRootInRemote } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  fixture,
  operation,
  apply,
  offered,
  nativeInput,
  assertReplay,
} from "../../../../../tests/maintenance-window/replacement-by-parts-list/fixture";

afterEach(resetResidentPlanPortfolioMemory);
function ready(useful: boolean, overloaded = true) {
  const f = fixture(700, [626]);
  if (overloaded) f.state.cardInstances[f.predecessor]!.maintenance = true;
  if (useful) {
    const receiver = putCorpRootInRemote(f.state, 671);
    Object.assign(f.state.cardInstances[receiver]!, {
      rezzed: true,
      faceup: true,
    });
  }
  return f;
}
it.each([true, false])(
  "natively chooses the useful replacement or keeps the predecessor (receiver=%s)",
  (useful) => {
    const f = ready(useful);
    const started = apply(f.state, operation(f.state, f.source, f.predecessor));
    const input = nativeInput(started, "corp");
    const decision = chooseAiAction(input);
    const action = offered(
      started,
      "corp",
      (a) => a.actionId === decision.actionId,
    );
    expect(action.type).toBe("resolve_choice");
    expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
      selectedPlan: {
        moduleId: "corp.hand_and_agenda_management",
        phase: "upgrade_exchange_choice",
      },
      route: { actionId: action.actionId, stateVersion: started.stateVersion },
    });
    const selected = decision.selectedChoices?.selectedOptionIds;
    if (!Array.isArray(selected))
      throw Error("missing_bound_upgrade_exchange_selection");
    expect(selected.length).toBe(useful ? 1 : 0);
    if (useful)
      expect(
        input.playerView.pendingChoice!.options.find(
          (o) => o.id === selected[0],
        )?.card?.definitionId,
      ).toBe(626);
    const result = apply(started, action, decision.selectedChoices);
    expect(result.corp.archives.includes(f.predecessor)).toBe(useful);
    const root = result.corp.servers.find((s) => s.id === f.server)?.root;
    if (useful) {
      const replacementId = started.pendingChoice!.options.find(
        (o) => o.id === selected[0],
      )!.value;
      expect(root).toContain(replacementId);
      expect(root).not.toContain(f.predecessor);
    } else {
      expect(root).toContain(f.predecessor);
      expect(result.corp.rd).toContain(f.targets[0]);
    }
    expect(result.corpUpgradeExchange).toBeUndefined();
    expect(result.corp.credits).toBe(f.state.corp.credits - printedPlay(1230));
    assertReplay(f.state, result);
    const offer = buildMatchPlayerOffer(getPlayerView(started, "corp"));
    expect(JSON.stringify(offer)).not.toContain("corpRootInstallOptionQuotes");
    expect(getPlayerView(started, "runner").pendingChoice).toBeUndefined();
  },
);

it("preserves an active investment despite affordable replacement options", () => {
  const f = ready(true, false);
  const state = apply(f.state, operation(f.state, f.source, f.predecessor));
  const decision = chooseAiAction(nativeInput(state, "corp"));
  expect(decision.selectedChoices?.selectedOptionIds).toEqual([]);
  const done = apply(
    state,
    offered(state, "corp", (a) => a.actionId === decision.actionId),
    decision.selectedChoices,
  );
  expect(done.corp.servers.find((s) => s.id === f.server)?.root).toContain(
    f.predecessor,
  );
});

it("selects and applies the native search head with competing actions, then the bound replacement", () => {
  const f = ready(false);
  putCorpRootInRemote(f.state, 63);
  f.state.corp.clicks = 1;
  const input = nativeInput(f.state, "corp");
  const decision = chooseAiAction(input);
  const action = offered(
    f.state,
    "corp",
    (a) => a.actionId === decision.actionId,
  );
  expect(action.type).toBe("play_operation");
  expect(action.source).toBe(f.source);
  let state = apply(f.state, action, decision.selectedChoices);
  const next = chooseAiAction(nativeInput(state, "corp"));
  state = apply(
    state,
    offered(state, "corp", (a) => a.actionId === next.actionId),
    next.selectedChoices,
  );
  expect(state.corp.archives).toContain(f.predecessor);
  expect(state.corp.clicks).toBe(0);
  const installed = state.corp.servers
    .find((s) => s.id === f.server)!
    .root.find((id) => state.cardInstances[id]!.definitionId === 725)!;
  expect(installed).toBeDefined();
  const rezDecision = chooseAiAction(nativeInput(state, "corp"));
  const rez = offered(
    state,
    "corp",
    (a) => a.actionId === rezDecision.actionId,
  );
  expect(rez.type).toBe("rez_card");
  expect(rez.source).toBe(installed);
  state = apply(state, rez, rezDecision.selectedChoices);
  expect(state.cardInstances[installed]!.rezzed).toBe(true);
  expect(state.corp.credits).toBe(
    f.state.corp.credits - printedPlay(1230) - printedRez(725),
  );
  assertReplay(f.state, state);
});

it.each([
  [652, 130, 4],
  [700, 626, 0],
])(
  "binds the current replacement price from the real option (%s -> %s)",
  (old, replacement, credits) => {
    const f = fixture(old, [replacement]);
    const opened = apply(f.state, operation(f.state, f.source, f.predecessor));
    const input = nativeInput(opened, "corp"),
      action = input.legalActions.find((a) => a.type === "resolve_choice")!;
    const option = input.playerView.pendingChoice!.options.find(
      (o) => o.value === f.targets[0],
    )!;
    expect(
      currentUpgradeExchangeChoicePrice(input, action, [option.id]),
    ).toMatchObject({ credits });
    expect(currentUpgradeExchangeChoicePrice(input, action, [])).toMatchObject({
      credits: 0,
    });
    expect(() =>
      currentUpgradeExchangeChoicePrice(input, action, ["not-offered"]),
    ).toThrow();
    const paid = apply(opened, action, {
      choiceId: input.playerView.pendingChoice!.choiceId,
      selectedOptionIds: [option.id],
    });
    expect(paid.corp.credits).toBe(opened.corp.credits - credits);
    const stale = structuredClone(input);
    stale.playerView.stateVersion++;
    expect(() =>
      currentUpgradeExchangeChoicePrice(stale, action, [option.id]),
    ).toThrow();
  },
);
