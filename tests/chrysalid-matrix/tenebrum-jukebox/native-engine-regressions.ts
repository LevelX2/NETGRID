import { installRunnerProgramForTest } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { expect, it } from "vitest";
import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
} from "../../../packages/engine/src/index";
import { getPublicCardView } from "../../../packages/cards/src/server/index";
import {
  accessShock,
  apply,
  assertReplay,
  choose,
  jukeboxFixture,
  nextRunnerTurn,
  offer,
  pile,
} from "./fixture";

const stack = (
  state: ReturnType<typeof jukeboxFixture>["state"],
  host: string,
) => state.cardInstances[host]?.orderedHostedProgramIds;

export function registerTenebrumJukeboxEngineRegressions() {
  it("pays real installation costs and keeps exactly the top program in play with ordinary MU", () => {
    const f = jukeboxFixture(false);
    expect(getPublicCardView(1052)).toMatchObject({
      cardType: "hardware",
      numeric: { installCost: 6 },
      printings: [
        { printingId: "chrysalid_matrix_cm-r015", rarity: "uncommon" },
      ],
    });
    const hosted = apply(
      f.state,
      offer(
        f.state,
        "runner",
        (a) => a.type === "install_card" && a.source === f.host,
      ),
    );
    expect(hosted.runner.credits).toBe(f.state.runner.credits - 6);
    expect(
      getLegalActions(hosted, "runner").some(
        (a) => a.source === f.breaker && a.payload?.hostOnCardId === f.host,
      ),
    ).toBe(false);
    const first = pile(hosted, f.host, f.filter);
    expect(first.runner.credits).toBeLessThan(hosted.runner.credits);
    expect(first.runner.clicks).toBe(hosted.runner.clicks - 1);
    expect(
      getLegalActions(first, "runner").some(
        (a) => a.source === f.filter && a.type === "activated_card_ability",
      ),
    ).toBe(true);
    const final = pile(first, f.host, f.shield);
    expect(stack(final, f.host)).toEqual([f.shield, f.filter]);
    expect(final.runner.rig.programs).toContain(f.shield);
    expect(final.runner.rig.programs).not.toContain(f.filter);
    expect(final.runner.memoryUsed).toBe(1);
    expect(final.cardInstances[f.filter]).toMatchObject({
      rezzed: false,
      hostedOn: f.host,
      zone: { side: "special", zone: "set_aside", visibility: "public" },
    });
    expect(
      getLegalActions(final, "runner").some(
        (a) => a.source === f.filter && a.type === "activated_card_ability",
      ),
    ).toBe(false);
    for (const side of ["runner", "corp"] as const) {
      const view = getPlayerView(final, side);
      const rig = side === "runner" ? view.own.rig : view.opponent.rig;
      const parkedIndex = final.specialZones!.setAside.indexOf(f.filter);
      expect(parkedIndex).toBeGreaterThanOrEqual(0);
      const hostRef = side === "runner" ? f.host : publicInstallationOf(final, f.host);
      const activeRef = side === "runner" ? f.shield : publicInstallationOf(final, f.shield);
      const parkedRef = side === "runner" ? f.filter : `hs${parkedIndex.toString(36)}`;
      const host = rig?.find((card) => card.instanceId === hostRef);
      expect(host?.definitionId).toBe(1052);
      expect(host?.orderedHostedPrograms?.map((card) => [
        card.instanceId,
        card.definitionId,
        card.inPlay,
      ])).toEqual([
        [activeRef, final.cardInstances[f.shield]!.definitionId, true],
        [parkedRef, final.cardInstances[f.filter]!.definitionId, false],
      ]);
      expect(rig?.some((card) => card.instanceId === parkedRef)).toBe(false);
      if (side === "corp") {
        for (const id of [f.host, f.shield, f.filter]) {
          expect(JSON.stringify(rig)).not.toContain(JSON.stringify(id));
        }
      }
    }
    assertReplay(f.state, final);
  });

  it("rejects a memory underflow while parking a program without charging the install", () => {
    const f = jukeboxFixture();
    const state = pile(f.state, f.host, f.filter);
    state.runner.memoryUsed = 0;
    const before = structuredClone(state);

    expect(() => pile(state, f.host, f.shield)).toThrow(
      "runner_program_memory_release_invalid",
    );
    expect(state).toEqual(before);
  });

  it("rotates a three-card order from top to bottom at the printed action and credit price", () => {
    const f = jukeboxFixture();
    const installed = pile(f.state, f.host, f.filter, f.shield);
    const before = installed.runner.credits;
    const paid = apply(
      installed,
      offer(
        installed,
        "runner",
        (a) => a.type === "activated_card_ability" && a.source === f.host,
      ),
    );
    expect(paid.runner.credits).toBe(before - 1);
    expect(paid.runner.clicks).toBe(installed.runner.clicks - 1);
    expect(stack(paid, f.host)).toEqual([f.filter, f.shield]);
    expect(paid.runner.rig.programs).toEqual([f.filter]);
    expect(paid.runner.memoryUsed).toBe(2);
    const start = nextRunnerTurn(paid, f.seeya);
    const kept = choose(start, "keep");
    expect(kept.runner.credits).toBe(start.runner.credits - 1);
    expect(stack(kept, f.host)).toEqual([f.filter, f.shield]);
    const third = pile(kept, f.host, f.seeya);
    const rotated = apply(
      third,
      offer(
        third,
        "runner",
        (a) => a.type === "activated_card_ability" && a.source === f.host,
      ),
    );
    expect(stack(rotated, f.host)).toEqual([f.filter, f.shield, f.seeya]);
    expect(rotated.runner.rig.programs).toEqual([f.filter]);
    assertReplay(f.state, rotated);
  });

  it("cannot skip the first-turn upkeep and rotates once without a choice if unable to pay", () => {
    const f = jukeboxFixture();
    let state = pile(f.state, f.host, f.filter, f.shield);
    state.runner.credits = 0;
    const base = structuredClone(state);
    const next = nextRunnerTurn(base);
    expect(next.pendingChoice).toBeUndefined();
    expect(next.runner.credits).toBe(0);
    expect(next.runner.memoryUsed).toBe(2);
    expect(stack(next, f.host)).toEqual([f.filter, f.shield]);
    expect(
      next.eventLog.flatMap((e) => e.publicPayload.resolvedEffects ?? []),
    ).toContainEqual(
      expect.objectContaining({
        reason: "ordered_program_upkeep_forced",
        cardDefinitionId: 257,
      }),
    );
    assertReplay(base, next);
  });

  it("trashes active and inactive programs when the host leaves play", () => {
    const f = jukeboxFixture(true, false, true);
    const installed = pile(f.state, f.host, f.shield, f.filter);
    installed.runner.tags = 4;
    const base = structuredClone(installed);
    const next = accessShock(base);
    for (const id of [f.shield, f.filter, f.host]) {
      expect(next.runner.heap).toContain(id);
      expect(next.cardInstances[id]?.hostedOn).toBeUndefined();
    }
    expect(next.runner.memoryUsed).toBe(0);
    expect(stack(next, f.host)).toBeUndefined();
    for (const side of ["runner", "corp"] as const) {
      const losses = getPlayerView(next, side).publicEvents
        .flatMap(event => event.publicPayload.resolvedEffects ?? [])
        .filter(effect => effect.reason === "ordered_program_trashed_with_host");
      expect(losses.map(e => [e.sourceDefinitionId, e.cardDefinitionId])).toEqual([[1052, 257], [1052, 273]]);
    }
    assertReplay(base, next);
  });

  it("opens the ordinary memory checkpoint when a rotation makes the new top too large", () => {
    const f = jukeboxFixture();
    const installed = pile(f.state, f.host, f.filter, f.shield);
    // Controlled current-position setup: two 1-MU ordinary programs are already
    // installed. The upcoming 2-MU host top has to displace one more program.
    const second = installRunnerProgramForTest(installed, 270);
    const breaker = installRunnerProgramForTest(installed, 226);
    installed.runner.memoryLimit = 3;
    installed.runner.credits = 1;
    const before = structuredClone(installed);
    const offerAtOne = offer(
      before,
      "runner",
      (a) => a.source === f.host && a.type === "activated_card_ability",
    );
    const noMoney = structuredClone(before);
    noMoney.runner.credits = 0;
    const rejected = applyAction(noMoney, {
      matchId: noMoney.matchId,
      side: "runner",
      actionId: offerAtOne.actionId,
      clientKnownStateVersion: noMoney.stateVersion,
    });
    expect(rejected.ok).toBe(false);
    expect(stack(noMoney, f.host)).toEqual([f.shield, f.filter]);
    const rotated = apply(before, offerAtOne);
    expect(rotated.runner.credits).toBe(0);
    expect(rotated.runner.memoryUsed).toBe(4);
    expect(rotated.pendingChoice?.source).toContain(
      "runner.checkpoint_memory_cleanup",
    );
    expect(
      rotated.pendingChoice?.options.some((o) => o.value === f.shield),
    ).toBe(false);
    const recovered = choose(rotated, `card_${breaker}`);
    expect(recovered.runner.memoryUsed).toBe(3);
    expect(recovered.runner.rig.programs).toEqual(
      expect.arrayContaining([second, f.filter]),
    );
    expect(stack(recovered, f.host)).toEqual([f.filter, f.shield]);
    assertReplay(before, recovered);
  });

  it("resolves forced-rotation memory before the next start-of-turn choice", () => {
    const f = jukeboxFixture();
    const installed = pile(f.state, f.host, f.filter, f.shield);
    const diagnostic = installRunnerProgramForTest(installed, 1039);
    const breaker = installRunnerProgramForTest(installed, 226);
    installed.runner.memoryLimit = 3;
    installed.runner.credits = 0;
    const before = structuredClone(installed);
    const order = nextRunnerTurn(before);
    expect(order.pendingChoice?.source).toMatch(/^runner_start\.order:/);
    expect(
      order.pendingChoice?.options.some((o) => o.value === diagnostic),
    ).toBe(true);
    const forced = choose(order, `source_${f.host}`);
    expect(forced.pendingChoice?.source).toContain(
      "runner.checkpoint_memory_cleanup",
    );
    expect(forced.runner.memoryUsed).toBe(4);
    const memoryFixed = choose(forced, `card_${breaker}`);
    expect(memoryFixed.runner.memoryUsed).toBe(3);
    expect(memoryFixed.pendingChoice?.source).toBe(
      "runner_start.hardware_reserve_roll",
    );
    expect(memoryFixed.pendingChoice?.sourceCardInstanceId).toBe(diagnostic);
    assertReplay(before, choose(memoryFixed, "decline"));
  });
}
