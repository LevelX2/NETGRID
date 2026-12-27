import assert from "node:assert/strict";
import { reviewDecision } from "../lib/corp-decision-questions.mts";
import { load, controls, series, type run } from "./source.mts";
import { starts } from "../meister-c3/development.mts";
type Data = ReturnType<typeof run>;

export function trace(data: Data) {
  const { id, windows } = data;
  return windows.flatMap((w) => {
    const { installs, priority, score } = reviewDecision(w, windows),
      d = w.decision;
    if (!installs.length) return [];
    const commands = installs.map((a) => {
      const candidates =
        d?.options.filter((c) => c.binding.action === a.action) ?? [];
      const options = candidates.map((c) => {
        const h = a.offers.find(
          (x) => x.option === c.index && x.candidate === c.binding.candidate,
        );
        assert(
          h &&
            h.invocation === c.binding.invocation &&
            h.plan === c.binding.plan,
        );
        const row = d?.competition?.rows?.find((x) => x.index === c.index);
        return {
          id: c.index,
          candidate: h.candidate,
          plan: h.plan,
          invocation: h.invocation,
          origins: h.score?.origins,
          provider: c.provider,
          goal: c.goal,
          priority: c.binding.priority,
          compared: !!row,
          total: row?.total,
          selected: d?.selected === c.index,
        };
      });
      const orders = a.paths.map((p) => {
        const check = w.observation.windowChecks.find(
          (c) =>
            c.purpose === p.purpose &&
            c.origins.includes(p.origin) &&
            c.action === a.action,
        );
        const owner = w.observation.ownerDecisions.find(
          (x) => x.scoreOrigin === p.origin && x.action === a.action,
        );
        const original = w.score[p.origin]!;
        assert(
          original.agenda === a.source &&
            original.fort === a.site &&
            original.project === p.project,
        );
        return {
          ...p,
          owner: owner?.reason,
          check: check?.pair,
          used: a.selectedBy.includes(p.origin),
          // A failed risk comparison can coexist with a feasible alternative.
          // Keep the earlier objection (first) separate from the actual cut.
          stop: !p.feasible ? p.disposition : !p.admitted ? p.reason : null,
        };
      });
      const stage = a.executed
        ? "executed"
        : options.some((c) => c.compared)
          ? "compared"
          : options.length
            ? "option"
            : a.available
              ? "upstream"
              : a.final;
      return {
        action: a.action,
        source: a.source,
        site: a.site,
        stage,
        options,
        orders,
        reentered: a.reentered,
        exclusions: a.exclusion.map((e) => e.reason),
        safeguards: a.safeguards,
        offers: a.offers,
      };
    });
    const sequence = [
      "executed",
      "compared",
      "option",
      "upstream",
      "open",
      "excluded",
    ];
    const stage = sequence.find((s) => commands.some((c) => c.stage === s))!;
    assert(stage);
    const reasons = [
      ...new Set(
        commands.flatMap((c) =>
          c.orders.length
            ? c.orders.map((p) => p.stop ?? "unresolved")
            : ["no_discovery"],
        ),
      ),
    ].sort();
    return [
      {
        id,
        index: w.index,
        version: w.version,
        stage,
        block: d?.block,
        competition: d?.competition?.reason,
        action: w.execution.action,
        command: w.execution.command,
        priority: priority.finding,
        urgent: priority.priority?.cause,
        returned: score.executedAfterObjection,
        reasons,
        commands,
      },
    ];
  });
}

function distribution(keys: string[]) {
  return Object.fromEntries(
    [...new Set(keys)].map((k) => [k, keys.filter((v) => v === k).length]),
  );
}
export function analyse() {
  const sample = starts().slice(0, series.length);
  assert.equal(new Set(sample.map((a) => a.corp)).size, 8);
  assert.equal(new Set(sample.map((a) => a.runner)).size, 4);
  const raw = series.map((id) => load(id).data);
  const windows = raw.flatMap((d) => trace(d));
  const check = controls.flatMap((id) => trace(load(id).data));
  const fast = check.find((r) => r.id === "fast" && r.index === 28)!;
  const executed = fast.commands.find((c) => c.stage === "executed")!;
  assert(
    fast.returned &&
      executed.reentered &&
      executed.orders.some((p) => p.origin === 1 && p.first && !p.used) &&
      executed.orders.some((p) => p.origin === 3 && p.used && p.admitted),
  );
  const c3 = check.find((r) => r.id === "38" && r.index === 121)!;
  assert(
    c3.stage === "compared" &&
      c3.command === "gain_credit" &&
      c3.commands.some(
        (c) =>
          c.site === "r1" &&
          c.options.some((o) => o.compared && o.origins?.includes(1)),
      ),
  );
  const collisions = windows.filter((w) => w.priority !== "outside");
  const before = windows.find((r) => r.id === "7" && r.index === 4)!;
  const after = windows.find((r) => r.id === "7" && r.index === 5)!;
  const taken = after.commands.find((c) => c.stage === "executed")!;
  assert(
    before.stage === "upstream" &&
      before.priority === "requires_pre_admission_trial" &&
      before.commands.some(
        (c) =>
          c.action === taken.action &&
          c.source === taken.source &&
          c.site === taken.site &&
          c.offers.some((o) => o.outcome === "priority" && o.priority === "P3"),
      ),
  );
  const cut = windows.find((r) => r.id === "2" && r.index === 132)!;
  assert(
    cut.stage === "excluded" &&
      cut.commands.some((c) =>
        c.orders.some((p) => p.feasible && p.stop === "same_project"),
      ),
  );
  const report = {
    total: raw.reduce((s, d) => s + d.windows.length, 0),
    legal: windows.length,
    stage: distribution(windows.map((w) => w.stage)),
    offeredOnly: distribution(
      windows
        .filter((w) => w.stage === "option")
        .map((w) => w.block ?? w.competition ?? "open"),
    ),
    returns: windows.filter((r) => r.returned).length,
    collisions: distribution(collisions.map((w) => w.stage)),
    stops: distribution(
      windows
        .filter((w) => w.stage === "excluded")
        .map((w) => w.reasons.join("+")),
    ),
  };
  return { report, windows, check };
}
