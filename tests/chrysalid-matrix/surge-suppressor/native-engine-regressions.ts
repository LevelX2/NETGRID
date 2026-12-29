import { expect, it } from "vitest";
import { getPlayerView } from "../../../packages/engine/src/index";
import { getPublicCardView } from "../../../packages/cards/src/server/index";
import { moveRunnerCardCopyToGrip } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  apply,
  assertReplay,
  choose,
  offer,
  surgeState,
  throughDamagingEncounter,
} from "./fixture";

export function registerSurgeSuppressorEngineRegressions() {
  it("installs the correct unique hardware and accrues two separate Corp packets with no interim cards or randomness", () => {
    const { state: base, suppressor } = surgeState();
    const card = getPublicCardView(1049)!;
    expect(card.cardType).toBe("hardware");
    expect(card.numeric.installCost).toBe(2);
    expect(card.printings[0]).toMatchObject({
      printingId: "chrysalid_matrix_cm-r012",
      rarity: "common",
    });
    expect(card.localizations!.de?.title).toBe("Überspannungsschutz");
    const installed = apply(
      base,
      offer(
        base,
        "runner",
        (a) => a.type === "install_card" && a.source === suppressor,
      ),
    );
    expect(installed.runner.credits).toBe(base.runner.credits - 2);
    expect(installed.runner.rig.hardware).toContain(suppressor);
    const alternate = structuredClone(installed);
    const second = moveRunnerCardCopyToGrip(alternate, 1049);
    const installSecond = apply(
      alternate,
      offer(
        alternate,
        "runner",
        (a) => a.type === "install_card" && a.source === second,
      ),
    );
    expect(installSecond.pendingChoice?.source).toBe("rules.unique_cleanup");
    const kept = installSecond.pendingChoice!.options[0]!;
    const unique = choose(installSecond, kept.id);
    expect(
      unique.runner.rig.hardware.filter(
        (id) => unique.cardInstances[id]?.definitionId === 1049,
      ),
    ).toEqual([kept.value]);
    const exposed = throughDamagingEncounter(installed);
    expect(exposed.runner.grip).toEqual(installed.runner.grip);
    expect(exposed.randomCounter).toBe(installed.randomCounter);
    expect(exposed.deferredRunnerDamage?.debts).toEqual([
      {
        sourceCardId: suppressor,
        sourceDefinitionId: 1049,
        amount: 2,
        damageType: "net",
      },
    ]);
    expect(getPlayerView(exposed, "runner").deferredRunnerDamage).toMatchObject(
      {
        amount: 2,
        minimumDamage: 2,
        turnSerial: exposed.turnSerial,
      },
    );
    expect(
      getPlayerView(exposed, "corp").deferredRunnerDamage,
    ).not.toHaveProperty("minimumDamage");
    const after = apply(
      exposed,
      offer(exposed, "runner", (a) => a.type === "end_turn"),
    );
    expect(after.runner.grip).toHaveLength(exposed.runner.grip.length - 2);
    expect(after.randomCounter).toBe(exposed.randomCounter + 2);
    expect(after.deferredRunnerDamage).toBeUndefined();
    expect(after.turnSerial).toBe(exposed.turnSerial! + 1);
    expect(
      after.eventLog
        .at(-1)
        ?.publicPayload.resolvedEffects?.filter(
          (effect) => effect.reason === "deferred_damage_settled",
        ),
    ).toMatchObject([{ kind: "damage", sourceDefinitionId: 1049, amount: 2 }]);
    assertReplay(base, after);
  });

  it("settles on the Corp turn, permits real prevention, and resumes without another end-turn click", () => {
    const f = surgeState({ corp: true, shield: true });
    const tagged = apply(
      f.state,
      offer(
        f.state,
        "corp",
        (a) => a.type === "play_operation" && a.source === f.operation,
      ),
    );
    expect(tagged.imminentEvent?.source.definitionId).toBe(724);
    const deferred = choose(tagged, "pass");
    expect(deferred.activeSide).toBe("corp");
    expect(deferred.runner.grip).toEqual(f.state.runner.grip);
    const due = apply(
      deferred,
      offer(deferred, "corp", (a) => a.type === "end_turn"),
    );
    expect(due.imminentEvent).toMatchObject({
      controller: "runner",
      source: { definitionId: 1049 },
      deferredDamageRepayment: true,
      payload: { amount: 2 },
    });
    expect(due.turnSerial).toBe(deferred.turnSerial);
    const shield =
      due.pendingChoice!.options.find(
        (o) => o.id !== "pass" && o.value === 2,
      ) ??
      due.pendingChoice!.options.find((o) =>
        o.id.endsWith("__prevent_amount_2"),
      );
    expect(shield).toBeDefined();
    const saved = choose(due, shield!.id);
    expect(saved.pendingChoice?.source).toBe("discard_phase");
    expect(saved.pendingChoice?.side).toBe("corp");
    expect(saved.deferredRunnerDamage).toBeUndefined();
    expect(saved.runner.grip).toEqual(f.state.runner.grip);
    expect(
      saved.eventLog
        .at(-1)
        ?.publicPayload.resolvedEffects?.some(
          (effect) =>
            effect.reason === "deferred_damage_settled" && effect.amount === 0,
        ),
    ).toBe(true);
    const next = choose(saved, saved.pendingChoice!.options[0]!.id);
    expect(next.turnSerial).toBe(due.turnSerial! + 1);
    expect(next.activeSide).toBe("runner");
    assertReplay(f.state, next);
  });

  it("only defers the residual after actual prevention of a larger packet", () => {
    const f = surgeState({ ice: 446, shield: true, installed: true });
    const state = throughDamagingEncounter(
      f.state,
      (s) =>
        s.pendingChoice!.options.find((o) =>
          o.id.endsWith("__prevent_amount_2"),
        )!.id,
    );
    expect(state.deferredRunnerDamage?.debts[0]?.amount).toBe(1);
    expect(state.runner.grip.length).toBe(f.state.runner.grip.length);
    const end = apply(
      state,
      offer(state, "runner", (a) => a.type === "end_turn"),
    );
    expect(end.runner.grip.length).toBe(state.runner.grip.length - 1);
    expect(end.deferredRunnerDamage).toBeUndefined();
    assertReplay(f.state, end);
  });

  it("does not defer unpreventable Corp damage or preventable Runner self-damage", () => {
    const f = surgeState({ ice: 1127, installed: true });
    const hit = throughDamagingEncounter(f.state);
    expect(hit.runner.grip.length).toBe(f.state.runner.grip.length - 1);
    expect(hit.deferredRunnerDamage).toBeUndefined();
    const stressTest = moveRunnerCardCopyToGrip(hit, 730);
    const result = apply(
      hit,
      offer(
        hit,
        "runner",
        (a) => a.type === "play_event" && a.source === stressTest,
      ),
    );
    expect(result.runner.grip.length).toBe(hit.runner.grip.length - 3);
    expect(result.deferredRunnerDamage).toBeUndefined();
  });

  it("can flatline on repayment, not between the two Corp packets", () => {
    const f = surgeState({ installed: true, grip: 1 });
    const due = throughDamagingEncounter(f.state);
    expect(due.winner).toBeNull();
    const flatlined = apply(
      due,
      offer(due, "runner", (a) => a.type === "end_turn"),
    );
    expect(flatlined.winner).toBe("corp");
    expect(flatlined.gameEndReason).toBe("flatline");
    expect(flatlined.turnSerial).toBe(due.turnSerial);
    expect(flatlined.deferredRunnerDamage).toBeUndefined();
    assertReplay(f.state, flatlined);
  });
}
