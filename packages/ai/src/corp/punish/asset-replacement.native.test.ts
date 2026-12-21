import { getLegalActions, validateGameState } from "@netgrid/engine";
import { DEMO_DECKS } from "@netgrid/shared";
import { expect, it } from "vitest";
import { beginCorpDevelopmentTurn } from "../../../../engine/src/mechanics/corp-development";
import { createMechanicFixtureGameAfterSetup } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  nativeInput,
  offered,
  apply,
} from "../../../../../tests/maintenance-window/final-support/fixture";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { chooseAiAction, releaseAiMatchRuntime } from "../../index";
import {
  native577Step,
  replay577,
} from "../../test-fixtures/meta-577.native.test-support";

it.each([false, true])(
  "keeps a functioning tag source and admits the other fort (rezzed=%s)",
  (rezzed) => {
    const opening = createMechanicFixtureGameAfterSetup({
      seed: "two-tag-sources-" + rezzed,
      corpDeck: {
        ...DEMO_DECKS.demo_corp_001,
        cards: [
          { id: 525, quantity: 9 },
          { id: 551, quantity: 8 },
          { id: 411, quantity: 6 },
          { id: 493, quantity: 11 },
          { id: 512, quantity: 3 },
          { id: 108, quantity: 8 },
        ],
      },
    });
    const state = apply(
      opening,
      offered(opening, "corp", (a) => a.type === "mandatory_draw"),
    );
    RealEngineFixtureBuilder.forState(state)
      .withCorpHqSize(0)
      .withCorpCredits(5)
      .withCorpRemoteRoot("r1", 525, 0, { faceup: rezzed, rezzed })
      .withCorpCardInHq(411)
      .withCorpCardInHq(551)
      .withCorpCardInHq(493)
      .withCorpCardInHq(108);
    const copy = state.corp.rd.find(
      (id) => state.cardInstances[id]!.definitionId === 525,
    )!;
    state.corp.rd = state.corp.rd.filter((id) => id !== copy);
    state.corp.hq.push(copy);
    state.cardInstances[copy]!.zone = { side: "corp", zone: "hq" };
    beginCorpDevelopmentTurn(state);
    state.corp.clicks = 2;
    expect(validateGameState(state).ok).toBe(true);
    const actions = getLegalActions(state, "corp");
    const installs = actions.filter(
      (a) => a.type === "install_card" && a.source === copy,
    );
    const discard = installs.find(
      (a) => a.payload?.rootReplacement === "asset_to_asset",
    )!;
    const fresh = installs.find((a) => a.payload?.serverId === "new_remote")!;
    expect(discard.payload?.serverId).toBe("r1");
    const decision = chooseAiAction(nativeInput(state, "corp"));
    releaseAiMatchRuntime(state.matchId);
    const plan = decision.decisionDebug!.planFirstDecision!;
    const heads = plan.turnPlanning!.heads.map((h) => h.actionId);
    expect(heads).toContain(fresh.actionId);
    expect(heads).not.toContain(discard.actionId);
    expect(plan.dispositions).toContainEqual(
      expect.objectContaining({
        actionId: discard.actionId,
        evidenceCode: "corp_conditional_punish_setup_has_no_feasible_campaign",
      }),
    );
    expect(decision.fallbackUsed).toBe(false);
    const chosen = actions.find((a) => a.actionId === decision.actionId)!;
    const after = native577Step(state, chosen, decision.selectedChoices);
    expect(after.corp.servers.find((s) => s.id === "r1")!.root).toContain(
      discard.payload!.replacedRootCardId,
    );
    replay577(state, after);
  },
);
