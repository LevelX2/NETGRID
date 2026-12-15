// Private analysis of the offer boundary, before any outcome is considered.
// Individual window counts are not independent game or training counts.
import assert from "node:assert/strict";
import { candidates } from "./corp-strategy-pairs.mjs";
export function inspectCorpWindows(games, sampling = "role-first-v1") {
  const taskStudy = sampling === "tasks-v1";
  const counts = { centralVsFort: 0 },
    blocks = {},
    pairedBlocks = {},
    centralClasses = {},
    protection = {},
    clashes = [],
    rejections = {},
    pressure = {};
  const add = (bag, k) => {
    bag[k] = (bag[k] ?? 0) + 1;
  };
  for (const game of games) {
    const { probes, main, proof } = game;
    assert(
      proof.mode === "R" && probes.length === main.length,
      "corp_inspect:reference",
    );
    const before = candidates(
      proof,
      main,
      taskStudy ? "role-first-v1" : "scarcity-v1",
    ).chosen;
    const after = candidates(proof, main, sampling);
    assert.deepEqual(after, proof.pick);
    const type = (t) => {
      if (!t || t.key === "claim") return "none";
      const a = main.find((w) => w.i === t.i).x.alternatives;
      return a[t.r].role === a[t.j].role ? "same" : "cross";
    };
    const old = type(before),
      fresh = type(after.chosen);
    assert(old !== "cross" || fresh === "cross");
    if (!taskStudy) assert.equal(old === "none", fresh === "none");
    else if (old === "none" && fresh === "cross")
      assert.equal(after.chosen.key, "deadline");
    add(counts, old + "_to_" + fresh);
    for (const [index, probe] of probes.entries()) {
      const d = probe.domain,
        step = main[index];
      assert.equal(probe.i, step.i);
      add(counts, "main");
      if (!d) {
        assert.equal(step.kind, "engine_window");
        add(counts, "engine");
        continue;
      }
      const { strategicChoice: c, heads } = d.search;
      assert.equal(c.block, step.block);
      add(blocks, c.block ?? "free");
      const ice = d.legalIce.filter((x) => ["hq", "rd"].includes(x.fort));
      const central = heads.filter(
        (h) =>
          h.root === "corp.defend_servers" &&
          ice.some((q) => q.actionId === h.actionId),
      );
      const fort = heads.filter(
        (h) =>
          h.root === "corp.establish_scoring_remote" ||
          (h.root === "corp.score_agenda" &&
            d.final.some((z) => z.project === h.rootKey)),
      );
      const both = central.length > 0 && fort.length > 0;
      const tasks = new Set(
        heads.map((h) => h.root).filter((r) => r && r !== "corp.complete_turn"),
      );
      const hasChoice = c.block === null;
      const cross = new Set(c.options.map((o) => o.role)).size > 1;
      const z = c.options.some(
        (o) => o.role === "defense" && ["hq", "rd"].includes(o.site),
      );
      const w = c.options.some(
        (o) =>
          ["score", "remote"].includes(o.role) &&
          ["new", "remote"].includes(o.site),
      );
      if (tasks.size >= 2) add(counts, "manyRoots");
      if (central.length) add(counts, "centralHead");
      if (fort.length) add(counts, "fortHead");
      if (ice.length && d.final.length) {
        add(counts, "legalAndProject");
        if (d.defense.some((q) => q.purpose === "central"))
          add(counts, "legalAndClaim");
        if (central.length) add(counts, "legalAndHead");
        if (both) add(counts, "legalAndBoth");
      }
      if (taskStudy) {
        for (const entry of c.rejected)
          if (entry.reason === "same_task") add(counts, "sameTask");
        assert.equal(
          new Set(c.options.map((o) => o.role)).size,
          c.options.length,
          "corp_inspect:duplicate_task",
        );
      }
      if (hasChoice) {
        add(counts, "free");
        if (cross) add(counts, "cross");
        if (z && w) add(counts, "centralVsFort");
      }
      if (both) {
        add(counts, "both");
        add(pairedBlocks, c.block ?? "free");
        for (const h of central) {
          add(centralClasses, h.priority);
          const kept = c.bindings.some((b) => b.candidate === h.candidate);
          const excluded = c.rejected.find((b) => b.candidate === h.candidate);
          assert(kept || excluded, "corp_inspect:unaccounted_head");
          add(rejections, kept ? "kept" : excluded.reason);
        }
      }
      const order = d.band.decision;
      if (!order) continue;
      if (taskStudy) {
        const { tasks, offers } = order;
        assert.equal(tasks.score.action, order.scoreAction);
        assert.equal(tasks.score.priority, order.score);
        assert.deepEqual(tasks.score.placement, order.scoreInstall);
        assert.deepEqual(tasks.defense.actions, order.actions);
        assert.deepEqual(
          tasks.defense.placements,
          order.centrals.filter((p) => order.actions.includes(p.action)),
        );
        assert.equal(
          offers.defense.length,
          order.actions.filter((a) => a !== order.scoreAction).length,
        );
        if (offers.defense.length) {
          add(counts, "protectionSteps");
          if (order.reason === "ordinary_reference") {
            assert(order.defense === "P5" || order.defense === "P6");
            assert.equal(order.score, "P4");
            add(counts, "ordinarySteps");
          }
        }
        if (
          tasks.score.placement &&
          tasks.defense.placements.some(
            (p) => p.ice === tasks.score.placement.ice,
          )
        )
          add(counts, "sameIceSteps");
      }
      add(counts, "insideDefense");
      add(protection, order.reason);
      const install = order.scoreInstall;
      if (!install) continue;
      const routes = order.centrals.filter(
        (q) => q.ice === install.ice && q.fort !== install.fort,
      );
      if (!routes.length) continue;
      const aa = new Set(routes.map((q) => q.action));
      const actual = d.defense.filter(
        (q) =>
          aa.has(q.actionId) &&
          q.ice === install.ice &&
          q.purpose === "central",
      );
      const score = d.protection.find(
        (q) =>
          q.actionId === install.action &&
          q.project === order.project &&
          q.ice === install.ice,
      );
      assert(score && actual.length, "corp_inspect:missing_projection");
      const ready = (q) => q.funded && q.preserves && q.effect === "satisfied";
      const funded = ready(score) && actual.some(ready);
      const joined =
        heads.some((h) => aa.has(h.actionId)) &&
        heads.some((h) => h.actionId === install.action);
      const threats = routes.map((q) => d.central[q.fort].threat);
      for (const t of new Set(threats)) add(pressure, t);
      clashes.push({
        origin: proof.n,
        index: probe.i,
        decision: order.kind,
        reason: order.reason,
        defense: order.defense,
        score: order.score,
        funded,
        joined,
        threats,
        opening: order.opening,
        block: c.block,
        defenseRez: routes.map((q) => q.rezCredits),
        scoreRez: install.rezCredits,
        scoreReserve: install.reserveCredits,
      });
    }
  }
  return {
    counts,
    blocks,
    pairedBlocks,
    centralClasses,
    rejections,
    protection,
    pressure,
    clashes,
  };
}
