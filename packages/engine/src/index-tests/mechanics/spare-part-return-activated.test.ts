import { afterEach, expect, it, vi } from "vitest";
import * as bindings from "../../ability-engine/card-capability-binding";
import type { ActivatedCardAbilityImplementation } from "../../ability-engine/definition-types";
import {
  apply,
  applyChoice,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  sparePartReturnFixture,
  reachSparePartReturn,
} from "../../test-fixtures/spare-part-return-fixture";
import {
  hashState,
  replayEvents,
  getLegalActions,
  validateGameState,
} from "../../index";
afterEach(() => vi.restoreAllMocks());

function activatedFixture(amount: number | undefined, returns: boolean) {
  const project = (binding: bindings.ActivatedAbilityBinding) => {
    if (binding.capabilityKey !== "store_credits") return binding;
    const { limit: _limit, ...ability } = binding.ability;
    return {
      ...binding,
      ability: {
        ...ability,
        costs: [
          { kind: "action", amount: 1 },
          { kind: "credit", amount: 2 },
        ],
        effects: [
          {
            kind: "make_run",
            target: { kind: "central_server", server: "hq" },
            ...(amount === undefined
              ? {}
              : { successfulRunBeforeAccessCreditGain: amount }),
            ...(returns ? { successfulRunReturnSparePart: true } : {}),
            visibility: "public",
          },
        ],
      } satisfies ActivatedCardAbilityImplementation,
    };
  };
  const offered = bindings.activatedAbilityBindingsForDefinition;
  vi.spyOn(
    bindings,
    "activatedAbilityBindingsForDefinition",
  ).mockImplementation((def, sources) =>
    offered(def, sources).map((b) => (def.id === 366 ? project(b) : b)),
  );
  const execute = bindings.activatedAbilityBindingForLegalAction;
  vi.spyOn(
    bindings,
    "activatedAbilityBindingForLegalAction",
  ).mockImplementation((def, a, sources) => {
    const b = execute(def, a, sources);
    return def.id === 366 ? project(b) : b;
  });
  const resume = bindings.activatedAbilityBindingForPersistedIdentity;
  vi.spyOn(
    bindings,
    "activatedAbilityBindingForPersistedIdentity",
  ).mockImplementation((def, id, sources) => {
    const b = resume(def, id, sources);
    return def.id === 366 ? project(b) : b;
  });
  const f = sparePartReturnFixture(),
    source = "activated_run";
  f.state.runner.rig.resources.push(source);
  f.state.cardInstances[source] = {
    instanceId: source,
    definitionId: 366,
    owner: "runner",
    controller: "runner",
    zone: { side: "runner", zone: "rig" },
    faceup: true,
    rezzed: true,
    advancementCounters: 0,
    strengthModifier: 0,
  };
  return { ...f, activatedSource: source };
}

it.each([
  [undefined, false],
  [undefined, true],
  [0, false],
  [0, true],
  [5, false],
  [5, true],
] as const)(
  "preserves independent amount %s and movement %s through a paid activated Run caller",
  (amount, returns) => {
    const f = activatedFixture(amount, returns);
    const before = structuredClone(f.state);
    const action = getLegalActions(f.state, "runner").find(
      (a) =>
        a.type === "activated_card_ability" && a.source === f.activatedSource,
    )!;
    expect(action.payload).toMatchObject({
      ...(amount === undefined
        ? {}
        : { successfulRunBeforeAccessCreditGain: amount }),
      ...(returns ? { successfulRunReturnSparePart: true } : {}),
    });
    let state = reachSparePartReturn(
      apply(f.state, "runner", (a) => a.actionId === action.actionId),
    );
    expect(state.runner.credits).toBe(8 + (amount ?? 0));
    expect(state.pendingChoice?.source).toBe(
      returns ? "successful_run.return_spare_part" : undefined,
    );
    if (returns) state = applyChoice(state, "runner", f.target);
    expect(state.runner.credits).toBe(8 + (amount ?? 0));
    expect(state.corp.archives.includes(f.target)).toBe(returns);
    expect(validateGameState(state).errors).toEqual([]);
    expect(
      replayEvents(before, state.eventLog.slice(before.eventLog.length)),
    ).toMatchObject({ ok: true, actualFinalStateHash: hashState(state) });
  },
);
