import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
} from "@netgrid/engine";
import type { GameState, LegalAction } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { assessCorpScoreProtection } from "../../runtime/corp-score-protection-assessment";
import { assessCorpScoreRushRisk } from "../../runtime/corp-score-rush-risk";
import { assessCorpTerminalAgendaDefense } from "../defense/corp-terminal-agenda-defense";
import {
  assessCorpAgendaWindowRisk,
  type AgendaRiskNotes,
} from "../defense/corp-agenda-window-risk";

const sourceId = 271;
const breakerId = 242;
const agendaId = 403;
const iceId = 449;
const corpCards = [
  { id: agendaId, quantity: 3 },
  { id: iceId, quantity: 3 },
  { id: 588, quantity: 8 },
];

function corpStep(state: GameState, type: LegalAction["type"]): GameState {
  const action = getLegalActions(state, "corp").find(
    (candidate) => candidate.type === type,
  );
  if (!action) throw new Error("missing legal Corp action " + type);
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw new Error(result.error.message);
  return result.state;
}

function position({
  source = true,
  breaker = false,
  omitBreaker = false,
  emptyStack = false,
  readyAgenda = false,
} = {}) {
  const state = corpStep(
    createGameAfterSetup({
      seed: "public-in-run-hidden-install",
      runnerDeck: {
        id: "stack-install-runner",
        name: "Stack install",
        side: "runner",
        identity: 587,
        cards: [
          sourceId,
          omitBreaker ? 309 : breakerId,
          307,
          320,
        ].map((id) => ({ id, quantity: 3 })),
      },
      corpDeck: {
        id: "stack-install-corp",
        name: "Stack install",
        side: "corp",
        identity: 3,
        cards: corpCards,
      },
    }),
    "mandatory_draw",
  );
  const fixture = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpRemoteRoot("r1", agendaId, readyAgenda ? 5 : 1)
    .withRezzedCorpIceOnServer("r1", iceId)
    .withRunnerCredits(5)
    .withRunnerGripSize(0);
  if (source) fixture.withRunnerProgramInstalled(sourceId);
  if (breaker) fixture.withRunnerProgramInstalled(breakerId);
  if (emptyStack) {
    for (const id of state.runner.stack.splice(0)) {
      state.runner.grip.push(id);
      state.cardInstances[id] = {
        ...state.cardInstances[id]!,
        zone: { side: "runner", zone: "grip" },
      };
    }
  }
  if (readyAgenda) {
    const scored = state.corp.rd
      .filter((id) => state.cardInstances[id]!.definitionId === 588)
      .slice(0, 3);
    if (scored.length !== 3) throw new Error("missing fixture score cards");
    state.corp.rd = state.corp.rd.filter((id) => !scored.includes(id));
    state.corp.scoreArea.push(...scored);
    for (const id of scored) {
      state.cardInstances[id] = {
        ...state.cardInstances[id]!,
        zone: { side: "corp", zone: "scoreArea" },
        faceup: true,
        rezzed: true,
      };
    }
  }
  return buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "stack-install-corp",
      side: "corp",
      cards: corpCards.map(({ id, quantity }) => ({ cardId: id, quantity })),
    },
  });
}

function quote(input: ReturnType<typeof position>) {
  const view = input.playerView;
  const remote = view.servers.find((server) => server.id === "r1");
  if (!remote) throw new Error("missing remote");
  return assessCorpScoreProtection({
    serverIce: remote.ice,
    runnerRig: view.opponent.rig ?? [],
    runnerCredits: view.opponent.credits,
    runnerDeckCount: view.opponent.deckCount,
    maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
  });
}

describe("Corp score protection with a publicly active hidden-install ability", () => {
  it("explains an unquoted in-run install only on the affected protection path", () => {
    const input = position();
    const notes: AgendaRiskNotes = new WeakMap();
    const risk = assessCorpAgendaWindowRisk(input, 0, undefined, notes);
    expect(risk).toEqual(assessCorpAgendaWindowRisk(input));
    expect(risk).toMatchObject({
      knowledge: "unknown",
      reason: "unknown_protection:r1:subset_assessment_unknown",
    });
    const source = input.playerView.opponent.rig![0]!;
    expect(notes.get(risk)).toMatchObject({
      kind: "protection",
      inRunInstallers: [{ source: source.instanceId }],
    });
    // Same visible rig and stack size. The Corp cannot inspect whether the
    // Runner has this breaker left to install.
    const differentStack = position({ omitBreaker: true });
    expect(differentStack.playerView.opponent.rig).toEqual(
      input.playerView.opponent.rig,
    );
    expect(differentStack.playerView.opponent.deckCount).toEqual(
      input.playerView.opponent.deckCount,
    );
    const hidden = assessCorpAgendaWindowRisk(
      differentStack,
      0,
      undefined,
      notes,
    );
    expect(hidden).toEqual(risk);
    expect(notes.get(hidden)).toEqual(notes.get(risk));
    for (const options of [
      { emptyStack: true },
      { source: false },
      { breaker: true },
    ]) {
      const other = position(options);
      const quoted = assessCorpAgendaWindowRisk(other, 0, undefined, notes);
      expect(quoted).toEqual(assessCorpAgendaWindowRisk(other));
      expect(quoted.knowledge).toBe("known");
      expect(notes.has(quoted)).toBe(false);
    }
  });

  it("does not certify a stop based only on the installed breaker lineup", () => {
    const input = position();
    expect(
      input.playerView.opponent.rig?.map((card) => card.definitionId),
    ).toEqual([sourceId]);
    expect(input.playerView.opponent.deckCount).toBeGreaterThan(0);
    expect(input.playerView.opponent).not.toHaveProperty("stack");
    expect(input.playerView.opponent).not.toHaveProperty("gripOrHq");
    const remote = input.playerView.servers.find(
      (server) => server.id === "r1",
    );
    if (!remote) throw new Error("missing test remote");
    expect(
      assessCorpScoreRushRisk({
        input,
        server: remote,
        agendaPoints: 2,
        remainingAdvancementClicks: 4,
      }),
    ).toMatchObject({
      admission: "unknown",
      reason: "unquoted_in_run_program_install",
    });
    expect(quote(input)).toMatchObject({
      knowledge: "unknown",
      protectsScore: false,
      unknownReason: "unsupported_runner_access_effect",
      evidence: expect.arrayContaining([
        "publicRunnerInRunStackInstallUnquoted:true",
      ]),
    });
    expect(
      assessCorpTerminalAgendaDefense(input, "r1", "agenda:terminal"),
    ).toBeUndefined();
  });

  it.each([{ source: false }, { emptyStack: true }])(
    "preserves the certified stop when the public facts rule out the install %o",
    (options) => {
      expect(quote(position(options))).toMatchObject({
        knowledge: "known",
        protectsScore: true,
        runnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
      });
    },
  );

  it("preserves an already open exact route when the installed breaker is sufficient", () => {
    expect(quote(position({ breaker: true }))).toMatchObject({
      knowledge: "known",
      protectsScore: false,
      runnerAccessSuccessProbability: { numerator: 1, denominator: 1 },
    });
  });

  it("keeps the existing legal immediately winning score", () => {
    const input = position({ readyAgenda: true });
    expect(input.playerView.own.agendaPoints).toBe(6);
    const selected = chooseAiAction(input);
    const target = input.playerView.servers.find((server) => server.id === "r1")!
      .root.find((card) => card.definitionId === agendaId)!;
    expect(
      input.legalActions.find((action) => action.actionId === selected.actionId),
    ).toMatchObject({
      type: "score_agenda",
      source: target.instanceId,
      expiresAtStateVersion: input.playerView.stateVersion,
    });
    expect(selected.fallbackUsed).toBe(false);
    expect(selected.timeoutUsed).toBe(false);
  });
});
