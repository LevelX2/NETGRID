import { describe, expect, it, vi } from "vitest";
import {
  ACCESSED_AGENDA_PROGRAM_INSTALL_ACTION_ID,
  DEMO_DECKS,
  formatAccessProgramInstallRoute,
  type AiDecisionInput,
  type LegalAction,
} from "@netgrid/shared";
import { createGameAfterSetup } from "@netgrid/engine";
import {
  apply,
  installRunnerProgramForTest,
  keepOnlyCorpHqCard,
  moveCorpCardToHq,
  toRunnerTurn,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import type { PendingChoice } from "../../runtime/plan-bound-choice-contract";
import { selectedRunnerAccessProgramInstallMemoryOptionIds } from "./run-window-choice-binding";

// Reduced actor-visible contract only: no concealed Corp card or complete
// private game frame. The native remote/R&D cases are separately reproduced.
function fixture() {
  const target = "installed-position-v2:12";
  const option = { id: "card_program", value: "program", label: "Program" };
  const makeSource = (
    outer: string,
    routeTarget: string,
    memoryCost = 2,
    originalActionId: string = ACCESSED_AGENDA_PROGRAM_INSTALL_ACTION_ID,
  ) =>
    `runner.program_install_memory:access:${outer}:0:${originalActionId}:${encodeURIComponent(formatAccessProgramInstallRoute(routeTarget, memoryCost))}`;
  const choice = {
    choiceId: "runner_program_install_memory_205",
    source: makeSource(target, target),
    side: "runner",
    stateVersion: 205,
    visibility: "hidden_info_barrier",
    kind: "select_cards",
    minSelections: 1,
    maxSelections: 1,
    options: [option],
  };
  const action = {
    actionId: "rn",
    side: "runner",
    type: "resolve_choice",
    source: "game_rule",
    timingPoint: "access.resolve_card",
    expiresAtStateVersion: 205,
    choiceRequirements: [
      {
        choiceId: choice.choiceId,
        minSelections: 1,
        maxSelections: 1,
        optionIds: [option.id],
      },
    ],
  };
  const receipt = {
    stateVersionBefore: 204,
    stateVersionAfter: 205,
    publicPayload: {
      actor: "runner",
      actionType: "steal_agenda",
      serverId: "r1",
      cardDefinitionId: 8,
      installedPositionKey: target,
    },
  };
  const view = {
    timingPoint: "access.resolve_card",
    stateVersion: 205,
    pendingChoice: choice,
    own: {
      memoryUsed: 3,
      memoryLimit: 4,
      rig: [
        {
          instanceId: "program",
          known: true,
          controller: "runner",
          type: "program",
        },
      ],
    },
    run: {
      runId: 194,
      phase: "access",
      successful: true,
      attackedServerId: "r1",
      breach: { completed: false, serverId: "r1" },
      accessedCard: {
        instanceId: target,
        known: true,
        type: "agenda",
        definitionId: 8,
      },
    },
  };
  const input = {
    side: "runner",
    playerView: view,
    legalActions: [action],
    eventTail: [receipt],
  };
  const select = vi.fn(() => [option.id]);
  return {
    target,
    choice,
    action,
    receipt,
    view,
    input,
    select,
    makeSource,
    resolve: () =>
      selectedRunnerAccessProgramInstallMemoryOptionIds(
        input as unknown as AiDecisionInput,
        action as unknown as LegalAction,
        choice as PendingChoice,
        choice.options as PendingChoice["options"],
        select,
      ),
  };
}
describe("accessed-agenda memory choice", () => {
  it.each(["installed-position-v2:12", "current-access", "archives-1"])(
    "accepts the exact current public access binding %s",
    (ref) => {
      const f = fixture();
      f.choice.source = f.makeSource(ref, ref);
      f.view.run.accessedCard.instanceId = ref;
      if (ref !== "installed-position-v2:12") {
        f.view.run.attackedServerId =
          ref === "current-access" ? "rd" : "archives";
        f.view.run.breach.serverId = f.view.run.attackedServerId;
        f.receipt.publicPayload.serverId = f.view.run.attackedServerId;
        f.receipt.publicPayload.installedPositionKey = "";
      }
      expect(f.resolve()).toEqual(["card_program"]);
      expect(f.select).toHaveBeenCalledOnce();
    },
  );

  it.each([
    [
      "foreign nested route",
      (f: ReturnType<typeof fixture>) => {
        f.choice.source = f.makeSource(f.target, "installed-position-v2:13");
      },
    ],
    [
      "foreign outer target",
      (f: ReturnType<typeof fixture>) => {
        f.choice.source = f.makeSource(
          "installed-position-v2:13",
          "installed-position-v2:13",
        );
      },
    ],
    [
      "physical opponent id",
      (f: ReturnType<typeof fixture>) => {
        f.choice.source = f.makeSource("corp-raw", "corp-raw");
        f.view.run.accessedCard.instanceId = "corp-raw";
      },
    ],
    [
      "old action id",
      (f: ReturnType<typeof fixture>) => {
        f.choice.source = f.makeSource(
          f.target,
          f.target,
          2,
          "rt.corp-raw.corp-raw",
        );
      },
    ],
    [
      "wrong memory price",
      (f: ReturnType<typeof fixture>) => {
        f.choice.source = f.makeSource(f.target, f.target, 3);
      },
    ],
    [
      "no necessary cleanup",
      (f: ReturnType<typeof fixture>) => {
        f.view.own.memoryUsed = 2;
      },
    ],
    [
      "completed breach",
      (f: ReturnType<typeof fixture>) => {
        f.view.run.breach.completed = true;
      },
    ],
    [
      "foreign run fort",
      (f: ReturnType<typeof fixture>) => {
        f.view.run.breach.serverId = "r2";
      },
    ],
    [
      "wrong receipt target",
      (f: ReturnType<typeof fixture>) => {
        f.receipt.publicPayload.installedPositionKey =
          "installed-position-v2:13";
      },
    ],
    [
      "missing receipt",
      (f: ReturnType<typeof fixture>) => {
        f.input.eventTail.pop();
      },
    ],
    [
      "foreign choice offer",
      (f: ReturnType<typeof fixture>) => {
        f.action.choiceRequirements[0]!.choiceId = "other";
      },
    ],
    [
      "non-program option",
      (f: ReturnType<typeof fixture>) => {
        f.view.own.rig[0]!.type = "resource";
      },
    ],
  ] as const)(
    "fails closed for %s before invoking the selector",
    (_name, mutate) => {
      const f = fixture();
      mutate(f);
      expect(() => f.resolve()).toThrow("window_origin_missing");
      expect(f.select).not.toHaveBeenCalled();
    },
  );
});

it("binds the memory choice to the actual redirected native breach and its receipt", () => {
  const runnerDeck = {
    ...DEMO_DECKS.demo_runner_001,
    cards: [
      ...DEMO_DECKS.demo_runner_001.cards.filter(
        (c) => ![226, 274].includes(c.id),
      ),
      { id: 226, quantity: 1 },
      { id: 274, quantity: 1 },
    ],
  };
  const corpDeck = {
    ...DEMO_DECKS.demo_corp_001,
    cards: [
      ...DEMO_DECKS.demo_corp_001.cards.filter((c) => c.id !== 8),
      { id: 8, quantity: 1 },
    ],
  };
  const initial = toRunnerTurn(
    createGameAfterSetup({
      seed: "access-program-memory-redirect",
      runnerDeck,
      corpDeck,
    }),
  );
  const uplink = installRunnerProgramForTest(initial, 274);
  installRunnerProgramForTest(initial, 226);
  // Controlled fixture: Shredder Uplink uses 2 MU, Codecracker 1 MU.
  initial.runner.memoryUsed = 3;
  const agenda = moveCorpCardToHq(initial, 8);
  keepOnlyCorpHqCard(initial, agenda);
  let state = apply(
    initial,
    "runner",
    (a) =>
      a.type === "activated_card_ability" &&
      a.source === uplink &&
      a.payload?.serverId === "archives",
  );
  state = apply(state, "runner", (a) => a.type === "access_card");
  state = apply(
    state,
    "runner",
    (a) =>
      a.type === "steal_agenda" &&
      a.actionId === ACCESSED_AGENDA_PROGRAM_INSTALL_ACTION_ID,
  );
  const input = buildAiDecisionInput(state, "runner", {
    ownDeckSnapshot: {
      side: "runner",
      deckSnapshotId: "access-program-memory-redirect",
      cards: runnerDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  });
  const choice = input.playerView.pendingChoice!;
  const action = input.legalActions.find((a) => a.type === "resolve_choice")!;
  expect(input.playerView.run).toMatchObject({
    attackedServerId: "archives",
    successfulServerId: "hq",
    accessServerOverride: "hq",
    breach: { serverId: "hq", completed: false },
    accessedCard: { instanceId: "current-access", definitionId: 8 },
  });
  expect(input.eventTail.at(-1)?.publicPayload.serverId).toBe("hq");
  const select = vi.fn(() => [choice.options[0]!.id]);
  const resolve = (frame: typeof input) =>
    selectedRunnerAccessProgramInstallMemoryOptionIds(
      frame,
      frame.legalActions[0]!,
      frame.playerView.pendingChoice!,
      frame.playerView.pendingChoice!.options,
      select,
    );
  expect(action.actionId).toBe("rn");
  expect(resolve(input)).toEqual([choice.options[0]!.id]);
  expect(select).toHaveBeenCalledOnce();
  // The actual access override, breach and receipt must all agree. An old
  // attack-server receipt, wrong breach or an invented override cannot bind.
  for (const field of ["override", "breach", "receipt"] as const) {
    const altered = structuredClone(input);
    if (field === "override")
      altered.playerView.run!.accessServerOverride = "rd";
    if (field === "breach")
      altered.playerView.run!.breach!.serverId = "archives";
    if (field === "receipt")
      altered.eventTail.at(-1)!.publicPayload.serverId = "archives";
    expect(() => resolve(altered)).toThrow("window_origin_missing");
  }
  expect(select).toHaveBeenCalledOnce();
});
