import { validateGameState } from "@netgrid/engine";
import { expect, it } from "vitest";
import {
  apply,
  offered,
} from "../../../../tests/maintenance-window/final-support/fixture";
import { assertReplay } from "../../../../tests/maintenance-window/repair-reactive-group/fixture";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { agenda, compare, other, setup } from "./corp-draw-income.test-support";

const cheap = 502,
  expensive = 493,
  campaign = 521;
const protectingIce = 619;
type Option = ReturnType<
  typeof compare
>["financing"]["direct"]["options"][number];

function sequence(row: Option) {
  return row.steps
    ?.map((s) => (s.kind === "credit" ? s.kind : s.definitionId))
    .join("/");
}

it("does not mistake the largest cash balance for the best use of the last click", () => {
  const { state } = setup(507, 2, 2, 3, [cheap, expensive]);
  const { financing: f } = compare(state);
  expect(f.status).toBe("known");
  const direct = f.direct;
  const lines = direct.options.map(sequence);
  expect(lines).not.toContain("493");
  expect(direct.starts.find((s) => s.first.kind === "credit")).toMatchObject({
    total: -16,
    behind: 2,
    affordable: true,
  });
  expect(
    direct.starts.filter((s) => s.status === "known" && s.behind === 0),
  ).toHaveLength(2);
  expect(lines).not.toContain("502/502");
  expect(
    direct.options.find((o) => sequence(o) === "502/493/65"),
  ).toMatchObject({
    steps: [
      { cost: 0, cashAfter: 5, clicksLeft: 2 },
      { cost: 5, cashAfter: 9, clicksLeft: 1 },
      { cashAfter: 9, clicksLeft: 0 },
    ],
    price: { at: "fort", total: -16, balance: 5 },
  });
  expect(direct.leaders.map(sequence).sort()).toEqual(["502/65", "65/502"]);
  expect(direct.leaders[0]!.price).toMatchObject({
    at: "fort",
    total: -14,
    balance: 1,
    components: { clicks: 3 },
  });
  expect(f.margin).toBe(-3);
  const short = compare(
    setup(507, 2, 1, 3, [cheap, expensive]).state,
  ).financing;
  expect(short.direct.options.map(sequence)).not.toContain("502/493/65");
  expect(short.direct.options.map(sequence)).toContain("502/credit/493");
});

it("consumes each physical copy once even for two identical cheap operations", () => {
  const { state } = setup(cheap, 4, 0);
  RealEngineFixtureBuilder.forState(state).withCorpCardInHq(cheap);
  const second = state.corp.rd.find(
    (id) => state.cardInstances[id]!.definitionId === cheap,
  )!;
  state.corp.rd = state.corp.rd.filter((id) => id !== second);
  state.corp.hq.push(second);
  state.cardInstances[second]!.zone = { side: "corp", zone: "hq" };
  expect(validateGameState(state).ok).toBe(true);
  const { direct } = compare(state).financing;
  expect(direct.status).toBe("known");
  const both = direct.options.filter((o) => sequence(o) === "502/502");
  expect(
    both.map((o) => o.steps!.map((s) => ("copy" in s ? s.copy : 0))).sort(),
  ).toEqual([
    [1, 2],
    [2, 1],
  ]);
  expect(direct.options.map(sequence)).not.toContain("502/502/502");
});

it.each([
  [1, [1]],
  [3, [2, 3]],
  [4, [2, 4]],
] as const)(
  "rechecks the depleting payout before pricing the next action (%i hosted credits)",
  (bits, receipts) => {
    const { state } = setup(cheap, 1, 1, 3, [campaign, expensive]);
    RealEngineFixtureBuilder.forState(state).withCorpRemoteRoot(
      "r2",
      campaign,
      0,
      { faceup: true, rezzed: true },
    );
    const id = state.corp.servers.find((s) => s.id === "r2")!.root[0]!;
    state.cardInstances[id]!.counters = { bit: bits };
    expect(validateGameState(state).ok).toBe(true);
    const f = compare(state).financing;
    expect(f.status).toBe("known");
    const { options } = f.direct;
    const payout = options.filter((o) =>
      o.steps?.every((s) => s.kind === "payout"),
    );
    expect(
      payout
        .map((o) => ({
          steps: o.steps!.length,
          credits: o.steps!.at(-1)!.cashAfter - 1,
        }))
        .sort((a, b) => a.steps - b.steps),
    ).toEqual(
      receipts.map((credits, index) => ({ steps: index + 1, credits })),
    );
    expect(options.some((o) => sequence(o) === "521/521/493")).toBe(bits === 4);
    if (bits === 4) {
      expect(f.direct.leaders.map(sequence).sort()).toEqual([
        "521/521/65",
        "521/65/521",
        "65/521/521",
      ]);
      expect(
        options.find((o) => sequence(o) === "521/521/493")!.price,
      ).toMatchObject({ at: "hq", balance: 5 });
    }
    expect(state.cardInstances[id]!.counters!.bit).toBe(bits);
  },
);

function protectedProject(credits: number, clicks: number, both = false) {
  const { state } = setup(
    both ? 507 : expensive,
    2,
    credits,
    clicks,
    both ? [cheap, expensive, protectingIce] : [cheap, protectingIce],
  );
  const project = { agenda: state.corp.hq[0]!, target: "r1" as const };
  RealEngineFixtureBuilder.forState(state)
    .withCorpRemoteRoot("r1", agenda)
    .withCorpIceOnServer("r1", protectingIce);
  expect(validateGameState(state).ok).toBe(true);
  return { state, project };
}

it("keeps all equally good starting actions and binds the same installed agenda after each receipt", () => {
  const { state, project } = protectedProject(1, 3, true);
  const f = compare(state, undefined, project).financing;
  expect(f.direct.leaders.map(sequence).sort()).toEqual([
    "502/credit/493",
    "credit/502/493",
  ]);
  expect(
    f.direct.starts.some((s) => s.status === "known" && s.protectedInTime),
  ).toBe(true);
  expect(f.direct.leaders[0]!.price).toMatchObject({
    at: "fort",
    attack: { rez: 5, exposure: 0 },
    reserve: 4,
    balance: 0,
  });
  expect(f.margin).toBe(-23);
  const rich = protectedProject(2, 3, true);
  const g = compare(rich.state, undefined, rich.project).financing;
  expect(g.direct.leaders.map(sequence)).toEqual(["502/493"]);
  expect(g).toMatchObject({
    preference: "direct",
    margin: -3,
    direct: { total: 11 },
  });
});

it("values the draw before the reveal and uses the known HQ offer on both sides", () => {
  const { state, project } = protectedProject(2, 3);
  const f = compare(state, undefined, project).financing;
  expect(f).toMatchObject({
    status: "known",
    preference: "draw_card",
    margin: 2.5,
    direct: { total: -11 },
    covered: 8,
    quoted: 8,
  });
  expect(f.direct.leaders.map(sequence)).toEqual(["502"]);
  expect(f.direct.leaders[0]!.protection).toMatchObject({
    status: "known",
    funded: false,
  });
  expect(f.cases.find((c) => c.definitionId === other)).toMatchObject({
    copies: 6,
    total: -14,
  });
  const hit = f.cases.find((c) => c.definitionId === expensive)!;
  expect(hit).toMatchObject({
    copies: 2,
    total: 8,
    leaders: [
      {
        steps: [
          { definitionId: cheap, origin: "hq", cashAfter: 5, clicksLeft: 1 },
          {
            definitionId: expensive,
            origin: "draw",
            cost: 5,
            cashAfter: 9,
            clicksLeft: 0,
          },
        ],
        protection: { status: "known", funded: true, access: 0 },
        price: { attack: { rez: 5, exposure: 0 }, reserve: 4, balance: 0 },
      },
    ],
  });
  expect(f.draw).toBe((2 * 8 + 6 * -14) / 8);
  const reverse = structuredClone(state);
  reverse.corp.rd.reverse();
  expect(compare(reverse, undefined, project).financing).toEqual(f);
  const drawn = apply(
    state,
    offered(state, "corp", (a) => a.type === "draw_card"),
  );
  const first = apply(
    drawn,
    offered(
      drawn,
      "corp",
      (a) =>
        a.type === "play_operation" &&
        drawn.cardInstances[a.source]!.definitionId === cheap,
    ),
  );
  const last = apply(
    first,
    offered(
      first,
      "corp",
      (a) =>
        a.type === "play_operation" &&
        first.cardInstances[a.source]!.definitionId === expensive,
    ),
  );
  expect(last.corp).toMatchObject({ credits: 9, clicks: 0 });
  expect(validateGameState(last).ok).toBe(true);
  assertReplay(state, last);

  const short = protectedProject(2, 2);
  expect(
    compare(short.state, undefined, short.project).financing,
  ).toMatchObject({ preference: "direct", margin: -3 });
});

it("never declares a winner from a truncated forecast or a missing draw outcome", () => {
  const { state } = setup(cheap, 2, 1);
  const incomplete = compare(state, (samples) => {
    samples.pop();
  }).financing;
  expect(incomplete).toMatchObject({
    status: "open",
    reason: "incomplete_draw_population",
    quoted: 2,
    margin: null,
    preference: null,
  });
  const limited = compare(setup(cheap, 2, 1, 5).state).financing;
  expect(limited).toMatchObject({
    status: "open",
    reason: "forecast_depth",
    direct: { leaders: [] },
    preference: null,
    change: null,
  });
});
