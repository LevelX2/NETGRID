import { afterEach, expect, it, vi } from "vitest";
import { listPlanningCardsWithFacts } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { deriveCardSpecAiHint } from "../../card-spec-ai-hint-compiler";
import { corpResourceTrashOperationProfile } from "../../runtime/corp-canonical-card-facts";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import {
  corpResourceTrashTargetSlots,
  selectedCorpResourceTrashOptionIdsFromResidentPunishPlan,
} from "./resource-trash-choice";

// These parameter witnesses model future declarations at the pure planning
// boundary. The separate native tests use the unmodified production registry.
const { bounds } = vi.hoisted(() => ({
  bounds: new Map<number, { min: number; max: number }>(),
}));
vi.mock("@netgrid/cards/planning", async (original) => {
  const actual = await original<typeof import("@netgrid/cards/planning")>();
  return {
    ...actual,
    planningCardByDefinitionId(id: number) {
      const card = actual.planningCardByDefinitionId(id);
      const range = bounds.get(id);
      if (!range || !card) return card;
      const result = structuredClone(card);
      Object.assign(result.engine.corpUtility!, resourceRule(range));
      return result;
    },
  };
});
function resourceRule(range: { min: number; max: number }) {
  return {
    kind: "trash_runner_resources",
    minimumRunsLastTurn: 3,
    selectionOrdering: "unordered",
    visibility: "public",
    ...range,
  } as const;
}
afterEach(() => bounds.clear());

it.each([
  [0, 2],
  [1, 2],
  [2, 3],
  [3, 5],
])(
  "carries the declared %i..%i targets through hints and canonical facts",
  (min, max) => {
    const entry = structuredClone(
      listPlanningCardsWithFacts().find((c) => c.facts.id === 663)!,
    );
    Object.assign(
      entry.planning.engine.corpUtility!,
      resourceRule({ min, max }),
    );
    const hint = deriveCardSpecAiHint(entry);
    expect(hint.effects).toContainEqual(
      expect.objectContaining({
        kind: "resource_trash",
        target: "runner.resource",
        amount: max,
      }),
    );
    bounds.set(663, { min, max });
    expect(corpResourceTrashOperationProfile(663)).toMatchObject({ min, max });
  },
);

it.each([
  [-1, 2],
  [0, 0],
  [3, 2],
  [1, 1.5],
  [NaN, 2],
  [1, Infinity],
])(
  "rejects malformed target bounds %s..%s at both interpretation boundaries",
  (min, max) => {
    const entry = structuredClone(
      listPlanningCardsWithFacts().find((c) => c.facts.id === 663)!,
    );
    Object.assign(
      entry.planning.engine.corpUtility!,
      resourceRule({ min, max }),
    );
    expect(() => deriveCardSpecAiHint(entry)).toThrow(
      "card_spec_unknown_resource_trash_after_runs_shape",
    );
    bounds.set(663, { min, max });
    expect(() => corpResourceTrashOperationProfile(663)).toThrow(
      "card_spec_invalid_resource_trash_parameters",
    );
  },
);

it("assesses the whole bounded public target set and never invents hidden identity value", () => {
  const input = {
    playerView: {
      opponent: {
        rig: [
          {
            instanceId: "hidden-b",
            type: "resource",
            controller: "runner",
            known: false,
            counters: { bit: 500 },
          },
          {
            instanceId: "visible-a",
            type: "resource",
            controller: "runner",
            known: true,
            counters: { bit: 1 },
          },
          {
            instanceId: "visible-b",
            type: "resource",
            controller: "runner",
            known: true,
            counters: { bit: 5 },
          },
          {
            instanceId: "hidden-a",
            type: "resource",
            controller: "runner",
            known: false,
          },
        ],
      },
    },
  } as unknown as AiDecisionInput;
  expect(corpResourceTrashTargetSlots(input, { min: 1, max: 2 })).toEqual([
    "visible-b",
    "visible-a",
  ]);
  const allTargets = corpResourceTrashTargetSlots(input, { min: 0, max: 5 })!;
  expect(allTargets.slice(0, 2)).toEqual(["visible-b", "visible-a"]);
  expect(allTargets.slice(2).sort()).toEqual(["hidden-a", "hidden-b"]);
  expect(
    corpResourceTrashTargetSlots(input, { min: 5, max: 5 }),
  ).toBeUndefined();
});

function continuation(
  min: number,
  max: number,
  selected = ["slot-b", "slot-a"],
  sourceDefinitionId = 663,
) {
  bounds.set(663, { min, max });
  const options = [
    { id: "offered-a", label: "Public slot A", value: "slot-a" },
    { id: "offered-b", label: "Public slot B", value: "slot-b" },
  ];
  const maximum = Math.min(max, options.length);
  const minimum = Math.min(min, maximum);
  const choice = {
    choiceId: "choice",
    side: "corp",
    stateVersion: 11,
    source: "card_implementation.runner_installed_multi_trash",
    sourceCardInstanceId: "source",
    sourceCardDefinitionId: sourceDefinitionId,
    kind: "select_cards",
    visibility: "public",
    selectionOrdering: sourceDefinitionId === 498 ? "ordered" : "unordered",
    minSelections: minimum,
    maxSelections: maximum,
    options,
  };
  const action: LegalAction = {
    actionId: "resolve",
    side: "corp",
    type: "resolve_choice",
    source: "game_rule",
    label: "Resolve",
    visibility: "public",
    timingPoint: "corp_action.main",
    expiresAtStateVersion: 11,
    costs: [],
    targetRequirements: [],
    choiceRequirements: [
      {
        choiceId: "choice",
        minSelections: minimum,
        maxSelections: maximum,
        optionIds: options.map((o) => o.id),
      },
    ],
  };
  const input = {
    side: "corp",
    legalActions: [action],
    playerView: {
      stateVersion: 11,
      timingPoint: "corp_action.main",
      pendingChoice: choice,
    },
  } as unknown as AiDecisionInput;
  const portfolio = {
    side: "corp",
    stateVersion: 10,
    executorInstanceId: "punish",
    rootForegroundInstanceId: "punish",
    instances: [
      {
        instanceId: "punish",
        moduleId: "corp.punish_campaign",
        executionState: "executor",
        moduleState: {
          kind: "punish_campaign",
          signal: {
            actionIds: ["play"],
            resourceTrashChoiceBinding: {
              sourceActionId: "play",
              sourceCardInstanceId: "source",
              sourceDefinitionId,
              selectedAtStateVersion: 10,
              targetSlotIds: selected,
            },
          },
        },
      },
    ],
  } as unknown as ResidentPlanPortfolio;
  return { input, action, portfolio };
}

it.each([
  [0, 2],
  [1, 2],
  [2, 3],
])(
  "copies a bound %i..%i set using the current offered option IDs",
  (min, max) => {
    const { input, action, portfolio } = continuation(min, max);
    expect(
      selectedCorpResourceTrashOptionIdsFromResidentPunishPlan(
        input,
        action,
        portfolio,
      )?.slice().sort(),
    ).toEqual(["offered-a", "offered-b"]);
  },
);

it("preserves a bound optional empty set without choosing another target", () => {
  const { input, action, portfolio } = continuation(0, 2, []);
  expect(
    selectedCorpResourceTrashOptionIdsFromResidentPunishPlan(
      input,
      action,
      portfolio,
    ),
  ).toEqual([]);
});

it("does not collapse a declared minimum to the number of offered targets", () => {
  const { input, action, portfolio } = continuation(3, 5);
  expect(() =>
    selectedCorpResourceTrashOptionIdsFromResidentPunishPlan(
      input,
      action,
      portfolio,
    ),
  ).toThrow();
});

it.each([
  [
    "duplicate targets",
    (f: ReturnType<typeof continuation>) => {
      (
        f.portfolio.instances[0]!.moduleState as never as {
          signal: { resourceTrashChoiceBinding: { targetSlotIds: string[] } };
        }
      ).signal.resourceTrashChoiceBinding.targetSlotIds = ["slot-a", "slot-a"];
    },
  ],
  [
    "missing target",
    (f: ReturnType<typeof continuation>) => {
      f.input.playerView.pendingChoice!.options[1]!.selectable = false;
    },
  ],
  [
    "changed range",
    (f: ReturnType<typeof continuation>) => {
      f.input.playerView.pendingChoice!.maxSelections = 1;
      f.action.choiceRequirements![0]!.maxSelections = 1;
    },
  ],
  [
    "stale plan",
    (f: ReturnType<typeof continuation>) => {
      f.portfolio.stateVersion -= 1;
    },
  ],
  [
    "different root",
    (f: ReturnType<typeof continuation>) => {
      f.portfolio.rootForegroundInstanceId = "other";
    },
  ],
] as const)("rejects %s without choosing a replacement", (_name, mutate) => {
  const fixture = continuation(1, 2);
  mutate(fixture);
  expect(() =>
    selectedCorpResourceTrashOptionIdsFromResidentPunishPlan(
      fixture.input,
      fixture.action,
      fixture.portfolio,
    ),
  ).toThrow();
});

it("retains the declared Corp heap order for Detective Agency", () => {
  const { input, action, portfolio } = continuation(0, 2, ["slot-b", "slot-a"], 498);
  const resolve = () => selectedCorpResourceTrashOptionIdsFromResidentPunishPlan(
    input, action, portfolio,
  );
  expect(resolve()).toEqual(["offered-b", "offered-a"]);
  input.playerView.pendingChoice!.selectionOrdering = "unordered";
  expect(resolve).toThrow();
});
