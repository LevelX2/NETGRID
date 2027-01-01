import { printedRez } from "../../test-fixtures/printed-card.test-support";
import { afterEach, describe, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  validateGameState,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { ORIGINALSET_DEFAULT_DECKS } from "@netgrid/shared";
import {
  apply, applyChoice, removeEverywhere, toRunnerTurnFromCorpMain,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { allocateCorpCentralDefenseFromAiFacts } from "./corp-central-defense-facts-adapter";
import { corpStartRunRedirectInstallSignal } from "./start-run-redirect-install";

function board(credits: number) {
  const cards = [
    { id: 132, quantity: 2 },
    { id: 5, quantity: 5 },
    { id: 560, quantity: 5 },
    { id: 573, quantity: 1 },
  ];
  let state = createGameAfterSetup({
    seed: "exposed-hq-start-run-redirect",
    runnerDeck: ORIGINALSET_DEFAULT_DECKS.runner,
    corpDeck: { ...ORIGINALSET_DEFAULT_DECKS.corp, cards },
  });
  const draw = getLegalActions(state, "corp").find(
    (action) => action.type === "mandatory_draw",
  )!;
  const drawn = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: draw.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!drawn.ok) throw Error(drawn.error.message);
  state = drawn.state;
  state.corp.clicks = 1;
  state.corp.credits = credits;
  const agendas = Object.values(state.cardInstances).filter(
    (c) => c.owner === "corp" && c.definitionId === 5,
  );
  const sources = Object.values(state.cardInstances).filter(
    (c) => c.owner === "corp" && c.definitionId === 132,
  );
  for (const c of Object.values(state.cardInstances).filter(
    (c) => c.owner === "corp" && cards.some((d) => d.id === c.definitionId),
  )) {
    removeEverywhere(state, c.instanceId);
    if (agendas.slice(0, 3).includes(c)) {
      c.zone = { side: "runner", zone: "scoreArea" };
      c.faceup = true;
      state.runner.scoreArea.push(c.instanceId);
    } else if (agendas.includes(c) || c === sources[0]) {
      c.zone = { side: "corp", zone: "hq" };
      state.corp.hq.push(c.instanceId);
    } else {
      c.zone = { side: "corp", zone: "rd" };
      state.corp.rd.push(c.instanceId);
    }
  }
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  function readInput() {
    const raw = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "redirect-install-test",
        side: "corp",
        cards: cards.map((c) => ({ cardId: c.id, quantity: c.quantity })),
      },
    });
    return { ...raw, ...buildAiDecisionInputDto(raw) };
  }
  return { state, readInput, source: sources[0]!, spare: sources[1]!, agendas };
}

function placement(
  input: ReturnType<ReturnType<typeof board>["readInput"]>,
  serverId = "new_remote",
) {
  const source = input.playerView.own.gripOrHq.find(
    (c) => c.definitionId === 132,
  )!;
  const action = input.legalActions.find(
    (a) =>
      a.type === "install_card" &&
      a.source === source.instanceId &&
      a.payload?.serverId === serverId,
  )!;
  const [candidate] = buildActionSemanticCandidates({
    legalActions: [action],
    observerSide: "corp",
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: {
      [source.instanceId]: source.definitionId!,
    },
  });
  const allocation = allocateCorpCentralDefenseFromAiFacts({ input });
  return {
    action,
    candidate: candidate!,
    allocation,
    signal: corpStartRunRedirectInstallSignal(
      input,
      candidate!,
      allocation,
      [],
    ),
  };
}

afterEach(resetResidentPlanPortfolioMemory);
describe("funded run redirection from an agenda-free fort", () => {
  it("keeps a freely removable redirect legal but outside Maestro's funded defense", () => {
    const { readInput } = board(4);
    const input = readInput();
    const maestro = placement({
      ...input,
      profileId: "corp-maestro-v0.1-hard",
    });
    expect(maestro.action.payload?.serverId).toBe("new_remote");
    expect(maestro.signal).toBeUndefined();
    expect(placement(input).signal?.phase).toBe("install_defense_support");
  });

  it("assigns the exact native install to Defense when HQ contains match-winning agendas", () => {
    const { state, readInput, source } = board(4),
      input = readInput();
    const { signal, action } = placement(input);
    expect(signal).toMatchObject({
      phase: "install_defense_support",
      protectedCentralServerId: "hq",
      actionIds: [action.actionId],
    });
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({
      actionId: action.actionId,
      fallbackUsed: false,
      timeoutUsed: false,
      decisionDebug: {
        planFirstDecision: {
          selectedPlan: { moduleId: "corp.defend_servers" },
          route: {
            actionId: action.actionId,
            stateVersion: state.stateVersion,
            semanticActionType: "install.card",
          },
        },
      },
    });
    const plan = decision.decisionDebug!.planFirstDecision!;
    expect(plan.rootPlanInstanceId).toBe(plan.leafExecutorInstanceId);
    expect(plan.route!.stepId).toBe(plan.selectedStep!.stepId);
    const installed = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      idempotencyKey: "funded-redirect-install",
    });
    if (!installed.ok) throw Error(JSON.stringify(installed.error));
    expect(installed.state.cardInstances[source.instanceId]!.rezzed).toBe(true);
    expect(installed.state.corp.credits).toBe(state.corp.credits - printedRez(132));
    const fort = installed.state.corp.servers.find((s) => s.root.includes(source.instanceId))!;
    const approached = apply(
      toRunnerTurnFromCorpMain(installed.state), "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    );
    const option = approached.pendingChoice!.options.find((o) => o.value === source.instanceId)!;
    // Siren's printed activation price, independent of the installed quote.
    expect(option.metadata?.creditCost).toBe(1);
    const redirected = applyChoice(approached, "corp", option.id);
    expect(redirected.corp.credits).toBe(0);
    expect(redirected.run?.attackedServerId).toBe(fort.id);
    expect(replayEvents(state, redirected.eventLog.slice(state.eventLog.length))).toMatchObject({
      ok: true, actualFinalStateHash: hashState(redirected),
    });
  });
  it("requires enough money for the first redirect and a current, known access risk", () => {
    const low = board(3);
    const offered = placement(low.readInput());
    expect(offered.signal).toBeUndefined();
    const unfunded = apply(low.state, "corp", (a) => a.actionId === offered.action.actionId);
    expect(unfunded.corp.credits).toBe(0);
    const approached = apply(
      toRunnerTurnFromCorpMain(unfunded), "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    );
    expect(approached.pendingChoice?.options.some((o) => o.value === low.source.instanceId) ?? false).toBe(false);
    expect(approached.run?.attackedServerId).toBe("hq");
    const input = board(4).readInput(),
      { candidate, allocation } = placement(input);
    expect(
      corpStartRunRedirectInstallSignal(
        input,
        candidate,
        { status: "unknown", reason: "incomplete_or_invalid_facts" },
        [],
      ),
    ).toBeUndefined();
    expect(
      corpStartRunRedirectInstallSignal(
        input,
        { ...candidate, stateVersion: candidate.stateVersion! + 1 },
        allocation,
        [],
      ),
    ).toBeUndefined();
  });
  it("leaves an active diversion in place and avoids a legal second slot next to an agenda", () => {
    const { state, readInput, spare, agendas } = board(7);
    removeEverywhere(state, spare.instanceId);
    const server = {
      id: "r1" as const,
      kind: "remote" as const,
      label: "Remote 1",
      ice: [],
      root: [spare.instanceId],
    };
    state.corp.servers.push(server);
    spare.zone = { side: "corp", zone: "serverRoot", serverId: "r1" };
    spare.rezzed = true;
    spare.faceup = true;
    expect(placement(readInput()).signal).toBeUndefined();
    const agenda = agendas.at(-1)!;
    const plaza = Object.values(state.cardInstances).find(
      (c) => c.definitionId === 573,
    )!;
    removeEverywhere(state, agenda.instanceId);
    removeEverywhere(state, spare.instanceId);
    removeEverywhere(state, plaza.instanceId);
    state.cardInstances[spare.instanceId]!.zone = {
      side: "corp",
      zone: "archives",
    };
    state.cardInstances[spare.instanceId]!.rezzed = false;
    state.cardInstances[spare.instanceId]!.faceup = true;
    state.corp.archives.push(spare.instanceId);
    state.cardInstances[agenda.instanceId]!.zone = {
      side: "corp",
      zone: "serverRoot",
      serverId: "r1",
    };
    Object.assign(state.cardInstances[plaza.instanceId]!, {
      zone: { side: "corp", zone: "serverRoot", serverId: "r1" },
      rezzed: true,
      faceup: true,
    });
    state.corp.servers.find((s) => s.id === "r1")!.root = [
      agenda.instanceId,
      plaza.instanceId,
    ];
    expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
    expect(placement(readInput(), "r1").signal).toBeUndefined();
  });
});
