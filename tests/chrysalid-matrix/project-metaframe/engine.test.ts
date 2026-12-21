import { expect, it } from "vitest";
import { getLegalActions } from "../../../packages/engine/src/index";
import {
  assertReplay,
  endWith,
  metaframeFixture,
  offer,
  pay,
  score,
  strength,
} from "./fixture";

it("scores 3-for-2, binds the chosen Fort, quotes actual ICE count, and gives +1 for exactly the next Runner turn", () => {
  const f = metaframeFixture();
  const [outside, inside, rd] = f.ice;
  const selected = score(f.s, f.agenda, "hq");
  expect(selected.corp.scoreArea).toContain(f.agenda);
  expect(selected.cardInstances[f.agenda]!.selectedServerId).toBe("hq");
  expect(strength(selected, outside)).toBe(strength(f.s, outside));
  selected.corp.credits = 2;
  const paidAction = pay(selected, f.agenda);
  expect(paidAction.costs[0]?.credits).toBe(2);
  const started = endWith(selected, paidAction);
  expect(started.activeSide).toBe("runner");
  expect(started.corp.credits).toBe(0);
  expect(strength(started, outside)).toBe(strength(selected, outside) + 1);
  expect(strength(started, inside)).toBe(strength(selected, inside) + 1);
  expect(strength(started, rd)).toBe(strength(selected, rd));
  const expired = endWith(
    started,
    offer(started, "runner", (a) => a.type === "end_turn"),
  );
  expect(strength(expired, outside)).toBe(strength(selected, outside));
  expect(expired.paidScoredFortIceStrength).toBeUndefined();
  assertReplay(selected, expired);
});

it("re-quotes after an ICE actually changes forts in the test board, not the original two-piece price", () => {
  const f = metaframeFixture();
  const selected = score(f.s, f.agenda, "hq");
  const [moved, remains] = f.ice;
  const hq = selected.corp.servers.find((s) => s.id === "hq")!;
  const rd = selected.corp.servers.find((s) => s.id === "rd")!;
  hq.ice.splice(hq.ice.indexOf(moved), 1);
  rd.ice.push(moved);
  selected.cardInstances[moved]!.zone = {
    side: "corp",
    zone: "serverIce",
    serverId: "rd",
  };
  selected.corp.credits = 1;
  const paid = pay(selected, f.agenda);
  expect(paid.costs[0]?.credits).toBe(1);
  const started = endWith(selected, paid);
  expect(strength(started, moved)).toBe(strength(selected, moved));
  expect(strength(started, remains)).toBe(strength(selected, remains) + 1);
  assertReplay(selected, started);
});

it("offers the zero-ICE Fort at zero cost and allows the true, free decline when HQ payment is unavailable", () => {
  const f = metaframeFixture();
  const empty = score(f.s, f.agenda, "archives");
  empty.corp.credits = 0;
  expect(pay(empty, f.agenda).costs[0]?.credits).toBe(0);
  const zero = endWith(empty, pay(empty, f.agenda));
  expect(zero.paidScoredFortIceStrength?.[0]?.serverId).toBe("archives");
  expect(zero.corp.credits).toBe(0);
  const selected = score(f.s, f.agenda, "hq");
  selected.corp.credits = 1;
  expect(
    getLegalActions(selected, "corp").some(
      (a) => a.source === f.agenda && a.payload?.paidFortIceStrength,
    ),
  ).toBe(false);
  const refuse = endWith(
    selected,
    offer(
      selected,
      "corp",
      (a) => a.type === "end_turn" && !a.payload?.paidFortIceStrength,
    ),
  );
  expect(refuse.corp.credits).toBe(1);
  expect(refuse.paidScoredFortIceStrength).toBeUndefined();
  assertReplay(selected, refuse);
});

it("two purchased copies resolve only in the same closing window and do not reopen other Corp actions", async () => {
  const { removeFromAllZones } =
    await import("../../../packages/engine/src/game/state/zone-mutation");
  const { apply } = await import("./fixture");
  const f = metaframeFixture(2);
  const a = score(f.s, f.agenda, "hq");
  const other = Object.values(a.cardInstances).find(
    (c) => c.definitionId === 1001 && c.instanceId !== f.agenda,
  )!.instanceId;
  removeFromAllZones(a, other);
  a.corp.hq.push(other);
  a.cardInstances[other]!.zone = { side: "corp", zone: "hq" };
  const b = apply(
    a,
    offer(
      a,
      "corp",
      (o) =>
        o.type === "install_card" &&
        o.source === other &&
        o.payload?.serverId === "new_remote",
    ),
  );
  b.cardInstances[other]!.advancementCounters = 3;
  const ready = score(b, other, "hq");
  ready.corp.credits = 4;
  const first = apply(ready, pay(ready, f.agenda));
  expect(first.activeSide).toBe("corp");
  expect(
    getLegalActions(first, "corp").every((o) => o.type === "end_turn"),
  ).toBe(true);
  expect(
    getLegalActions(first, "corp").some((o) => o.source === f.agenda),
  ).toBe(false);
  const last = endWith(first, pay(first, other));
  expect(last.activeSide).toBe("runner");
  expect(last.corp.credits).toBe(0);
  expect(strength(last, f.ice[0])).toBe(strength(ready, f.ice[0]) + 2);
  assertReplay(ready, last);
});
