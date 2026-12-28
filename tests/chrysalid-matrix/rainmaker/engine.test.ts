import { expect, it } from "vitest";
import { getPlayerView } from "../../../packages/engine/src/index";
import {
  apply,
  assertReplay,
  breaks,
  choice,
  choices,
  enter,
  offer,
  rainmaker,
  selectedKiller,
} from "./fixture";

it("offers only non-primary keywords on public rezzed ICE, not an ordinary or hidden ICE", () => {
  const { s, ice, other, hidden, source } = rainmaker(449);
  const options = choices(s, source);
  expect(
    options
      .map((a) => [a.payload?.targetCardId, a.payload?.selectedSubtype])
      .sort(),
  ).toEqual([
    [other, "ap"],
    [other, "hellhound"],
  ]);
  expect(
    options.every(
      (a) =>
        a.payload?.targetCardId !== ice && a.payload?.targetCardId !== hidden,
    ),
  ).toBe(true);
  const unknown = getPlayerView(s, "runner").servers.find(
    (k) => k.id === "archives",
  )?.ice[0];
  expect(unknown?.known).toBe(false);
  const picked = apply(s, choice(s, source, other, "hellhound"));
  expect(choices(picked, source)).toHaveLength(0);
  expect(picked.runner.clicks).toBe(s.runner.clicks);
  expect(picked.runner.credits).toBe(s.runner.credits);
  expect(breaks(enter(picked, ice), source)).toHaveLength(0);
  assertReplay(s, picked);
});

it("chooses during a real encounter for free, then breaks only the selected keyword for zero credits", () => {
  const { s, source, encounter, selected } = selectedKiller();
  expect(breaks(encounter, source)).toHaveLength(0);
  expect(selected.cardInstances[source]?.selectedSubtype).toBe("killer");
  expect(choices(selected, source)).toHaveLength(0);
  const offers = breaks(selected, source);
  expect(offers.map((a) => a.payload?.subroutineIndex).sort()).toEqual([0, 1]);
  const broken = apply(
    selected,
    offers.find((a) => a.payload?.subroutineIndex === 0)!,
  );
  expect(broken.runner.credits).toBe(encounter.runner.credits);
  expect(broken.run?.brokenSubroutineIndexes).toEqual([0]);
  assertReplay(s, broken);
});

it("uses the printed four-credit pump to qualify, not a free increase", () => {
  const f = rainmaker(462);
  const encounter = enter(f.s, f.ice);
  const chosen = apply(encounter, choice(encounter, f.source, f.ice, "killer"));
  expect(breaks(chosen, f.source)).toHaveLength(0);
  const pumped = apply(
    chosen,
    offer(
      chosen,
      "runner",
      (a) => a.type === "pump_breaker" && a.source === f.source,
    ),
  );
  expect(pumped.runner.credits).toBe(encounter.runner.credits - 4);
  expect(
    breaks(pumped, f.source).map((a) => a.payload?.subroutineIndex).sort(),
  ).toEqual([0, 1]);
  assertReplay(f.s, pumped);
});
