import assert from "node:assert/strict";
import { hash } from "../corp-paired-decks.mts";
import { manifest, read, file, type screen } from "./development.mts";

// Count first relevant choices, never the number of correlated switches as games.
export function cohort(limit: number) {
  assert([32, 64, 80].includes(limit));
  const starts = manifest().slice(0, limit);
  const games = starts.map((s) => {
    const game: ReturnType<typeof screen> = read(file(s));
    assert.deepEqual(game.start, s);
    const { result, audit, changes } = game;
    assert.equal(result.replay, true);
    assert.equal(result.actions, audit.steps.length);
    assert.equal(game.windows, audit.windows.length);
    assert(
      audit.windows.every((w) => hash(w.executed) === audit.steps[w.index]),
    );
    for (const [j, c] of changes.entries()) {
      assert(c.index > (changes[j - 1]?.index ?? -1));
      const w = audit.windows.find((x) => x.index === c.index)!;
      const b = c.picked.binding;
      assert.equal(w.executed.action, b.action);
      assert.equal(w.resolution.kind, "plan");
      assert.equal(w.resolution.planId, b.plan);
      assert.equal(w.resolution.candidateId, b.candidate);
      assert.equal(w.root, b.root);
      assert(audit.planExecutions?.some((x) => x.index === c.index));
      if (c.match) {
        const { previous: a, picked: p } = c;
        assert.equal(a.provider, "economy");
        assert.equal(a.first, "play_operation");
        assert.equal(p.first, "gain_credit");
        assert(a.end.free > p.end.free);
        assert(a.end.attack && p.end.attack);
        assert.deepEqual(a.row.attack, a.end.attack);
        assert.deepEqual(p.row.attack, p.end.attack);
        assert.equal(a.end.attack.rez, p.end.attack.rez);
        assert.equal(a.end.attack.maximum, p.end.attack.maximum);
        assert.equal(a.end.attack.terminal, p.end.attack.terminal);
        assert(a.end.attack.exposure > p.end.attack.exposure);
        const { exposure: x, ...prior } = a.row.components,
          { exposure: y, ...chosen } = p.row.components;
        assert.deepEqual(prior, chosen);
        assert(y > x && Math.abs(p.row.total - a.row.total - (y - x)) < 1e-8);
      }
    }
    return game;
  });
  const completed = games.filter((g) => g.result.kind === "game_result");
  const targets = completed.flatMap((g) => {
    const c = g.changes.find((c) => c.match);
    return c
      ? [
          {
            key: Number(g.start.id.slice(-3)) + "/" + c.index,
            corp: g.start.corp,
            game: g,
            change: c,
          },
        ]
      : [];
  });
  const guards = completed.flatMap((g) => {
    const c = g.changes.find(
      (c) =>
        c.previous.provider === "score" &&
        c.previous.first === "install_card" &&
        c.picked.first === "gain_credit",
    );
    return c
      ? [
          {
            key: Number(g.start.id.slice(-3)) + "/" + c.index,
            corp: g.start.corp,
            game: g,
            change: c,
          },
        ]
      : [];
  });
  return { games, completed, targets, guards };
}
