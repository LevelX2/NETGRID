// node --import tsx scripts/corp-opening-study.mjs <study> train|compare [--turns|--defense]
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { readFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import assert from "node:assert/strict";
import {
  confirmDeckTurn,
  fitTurn,
  predictTurn,
  turnVector,
  fitDoctrine,
  turnDoctrine,
  predictDoctrine,
} from "./lib/corp-turn-model.mjs";
import { fitDefense, predictDefense } from "./lib/corp-defense-model.mjs";
import { save } from "./corp-strategy-learning.mjs";
import {
  verifyAbortedPair,
  checkGroups,
  fitOpening,
  predictOpening,
  summarizeOpening,
} from "./lib/corp-opening-model.mjs";

const require = createRequire(import.meta.url);
const {
  observeAllocationValues,
} = require("../packages/ai/src/simulation/corp-allocation-shadow.ts");
const {
  validateCorpAllocationInput,
} = require("../packages/ai/src/plans/corp-allocation-evaluation.ts");
const {
  discretionaryOpening,
} = require("../packages/ai/src/plans/corp-opening-choice.ts");
const {
  evaluateCorpTurn,
} = require("../packages/ai/src/plans/corp-turn-evaluation.ts");
const {
  evaluateDefenseTurn,
} = require("../packages/ai/src/plans/corp-defense-turn-evaluation.ts");
const sha = (b) => createHash("sha256").update(b).digest("hex");
const digest = (x) => sha(JSON.stringify(x));
const key = (g, k) => "G" + String(g.n).padStart(3, "0") + k;
export function openingStudy(dir, mode, variant = false) {
  const defense = variant === "defense";
  const turns = defense || variant === true;
  const line = (x) => (defense ? x.turn : x);
  const deckSource = defense
    ? "Decks.json"
    : "../phase-1-corp-abnahme-20261213/pilot.json";
  const bytes = (f) => readFileSync(join(dir, f)),
    json = (f) => JSON.parse(bytes(f));
  const series = json("Serie.json"),
    manifest = sha(bytes("Serie.json"));
  const { starts, head } = series;
  checkGroups(starts);
  const families = defense
    ? series.keys
    : ["C2R2", "C2R3", "C4R1", "C4R4", "V1W1", "V1W2"];
  const screened = defense ? json(deckSource).pairs : families;
  if (defense) {
    const deckSet = json(deckSource);
    assert.equal(
      deckSet.pilot,
      sha(bytes("../phase-1-corp-abnahme-20261213/pilot.json")),
    );
    assert.deepEqual(
      deckSet.allowedSets,
      json("../phase-1-corp-abnahme-20261213/pilot.json").allowedSets,
    );
    assert.equal(new Set(screened).size, screened.length);
    assert.deepEqual(
      screened.filter((k) => families.includes(k)),
      families,
    );
    assert(
      new Set(starts.filter((g) => g.stage === "train").map((g) => g.corp))
        .size >= 3,
    );
    const decks = Object.values(deckSet.snapshots);
    assert.equal(
      new Set(decks.map((d) => d.deckHash)).size,
      decks.length,
      "defense:duplicate_deck",
    );
    for (const g of starts)
      assert(g.stage === (g.corp.startsWith("C") ? "train" : "validation"));
  }
  assert.equal(new Set(series.ids).size, families.length);
  assert.deepEqual(
    series.ids.map((id) => {
      const g = starts.find((s) => s.id === id);
      return g.corp + g.runner;
    }),
    families,
  );
  for (const [name, sum] of Object.entries(series.sources))
    assert.equal(sha(bytes(name)), sum, "opening:source:" + name);
  // Rebind the input and both commands to the recorded selection. A replay
  // from a different branch or just an offered action cannot supply a label.
  const seen = new Set();
  const selected = screened.flatMap((pair) => {
    const id = series.ids[families.indexOf(pair)];
    const g = { corp: pair.slice(0, 2), runner: pair.slice(2) };
    const screen = json("Sichtung-" + g.corp + g.runner + ".json");
    assert.equal(screen.plan, series.sources["Versuchsplan.md"]);
    assert.equal(screen.screen, series.sources["sichtung.cjs"]);
    const limit = defense ? 300 : turns ? 450 : 250,
      target = defense ? 16 : turns ? 18 : 6;
    assert(screen.log.length <= limit);
    for (const [i, s] of screen.log.entries()) {
      assert.equal(s.j, i + 1);
      assert.equal(s.corp, g.corp);
      assert.equal(s.runner, g.runner);
      assert.equal(s.simulationRngSeed, s.seed + ":sim-rng");
      assert.equal(s.matchId, series.job + "-" + g.corp + g.runner + "-" + s.j);
      assert.equal(
        s.seed,
        sha(
          (defense ? "schutzbedarf|" : turns ? "zugfolge|" : "öffnung|") +
            s.matchId,
        ).slice(0, 32),
      );
      assert(!seen.has(s.seed));
      seen.add(s.seed);
    }
    const matches = screen.log.filter((s) => s.status === "qualified");
    assert(
      matches.length === target ||
        (matches.length < target && screen.log.length === limit),
    );
    if (turns) {
      const key = g.corp + g.runner;
      const preview = json("Angebot-" + key + ".json");
      assert.equal(preview.source, series.sources["Sichtung-" + key + ".json"]);
      assert.equal(preview.filter, series.sources["angebot.cjs"]);
      const cap = defense ? 5 : 8;
      const approved = [];
      for (const [i, t] of preview.log.entries()) {
        const s = matches[i];
        assert(
          approved.length < cap && s && s.j === t.j && s.round === i + 1,
          "turn:selection",
        );
        if (t.status !== "complete") {
          assert(/^corp_(turn|protection):/.test(t.status), "turn:exclusion");
          continue;
        }
        assert.deepEqual(line(t.input).opening, s.request.input);
        turnVector(line(t.input));
        assert.deepEqual(
          t.values,
          defense ? evaluateDefenseTurn(t.input) : evaluateCorpTurn(t.input),
        );
        assert.equal(
          t.confirmed,
          t.values.central > t.values.score ? "central" : "score",
        );
        approved.push({
          ...s,
          turn: t.input,
          rule: t.values,
          confirmed: t.confirmed,
          preview: t.hash,
          stage: s.corp.startsWith("C") ? "train" : "validation",
          id,
        });
      }
      assert(approved.length === cap || preview.log.length === matches.length);
      assert.equal(approved.length > 0, !!id, "turn:group_binding");
      return approved;
    }
    return matches.map((s, i) => {
      assert.equal(s.round, i + 1);
      return {
        ...s,
        stage: s.corp.startsWith("C") ? "train" : "validation",
        id,
      };
    });
  });
  assert.equal(seen.size, series.screened);
  assert.deepEqual(
    starts,
    selected.map((s, i) => ({ ...s, n: i + 1 })),
  );
  function checked(g, k) {
    const name = key(g, k),
      file = bytes(name + ".json.gz");
    const { sha: signature, ...proof } = json(name + ".json");
    assert.equal(sha(file), signature);
    const rec = json("Engine-" + name + ".json");
    assert.equal(rec.signature, signature);
    assert.equal(rec.head, head);
    assert.equal(rec.hash, proof.hash);
    assert.deepEqual(rec.before, [3]);
    const v = JSON.parse(gunzipSync(file));
    assert.deepEqual(v.proof, proof);
    const { binding: b, input } = g.request,
      a = v.entries[3],
      d = v.decision;
    assert.equal(proof.manifest, manifest);
    assert.equal(proof.head, head);
    assert.equal(proof.n, g.n);
    assert.equal(proof.mode, k);
    assert.equal(proof.matchId, g.matchId);
    assert.equal(proof.seed, g.seed);
    assert.equal(v.config.simulationRngSeed, g.simulationRngSeed);
    assert.equal(v.config.seed, g.seed);
    const pilot = json(deckSource);
    for (const side of ["corp", "runner"]) {
      assert.deepEqual(v.config.deckSnapshots[side], pilot.snapshots[g[side]]);
      for (const set of Object.keys(pilot.summary[g[side]].setCounts))
        assert(pilot.allowedSets.includes(set));
    }
    assert.equal(proof.input, digest(input));
    assert.equal(proof.termination, "game_result");
    assert(proof.replay && ["corp", "runner"].includes(proof.winner));
    assert.equal(v.hashes.at(-1), proof.hash);
    assert.equal(v.commands.length, proof.actions);
    for (const name of ["commands", "hashes", "journal", "random", "initial"])
      assert.equal(digest(v[name]), proof[name]);
    assert.equal(b.index, 3);
    assert.equal(b.version, proof.step.stateVersion);
    assert.equal(proof.step.kind, "plan");
    assert.equal(proof.step.actionId, a.action);
    assert.equal(a.type, "install_card");
    assert.equal(proof.step.planId, v.choice.bindings[v.choice.selected].plan);
    assert.equal(
      proof.step.candidateId,
      v.choice.bindings[v.choice.selected].candidate,
    );
    assert.equal(d.tasks.score.action, b.scoreAction);
    assert.equal(d.tasks.score.placement.fort, b.fort);
    assert.equal(d.project, b.project);
    assert.equal(d.need, b.need);
    assert.equal(d.tasks.score.placement.ice, b.ice);
    assert(
      d.tasks.defense.placements.some(
        (p) =>
          p.ice === b.ice &&
          p.action === b.centralAction &&
          p.fort === input.central.fort,
      ),
    );
    assert.equal(a.action, k === "R" ? b.scoreAction : b.centralAction);
    assert.equal(a.target, k === "R" ? b.fort : input.central.fort);
    assert.equal(
      d.reason,
      !turns && k === "R" ? "funded_opening" : "opening_choice",
    );
    if (turns) {
      const branch = k === "R" ? "score" : "central";
      assert.equal(proof.turn, digest(g.turn));
      assert.equal(proof.confirmed, branch);
      assert.deepEqual(v.confirmation.input, g.turn);
      assert.equal(v.confirmation.confirmed, branch);
      assert.deepEqual(v.confirmation.values, d.taskValues);
      if (g.confirmed === branch) {
        assert.deepEqual(v.confirmation.values, g.rule);
        assert.equal(v.hashes[6], g.preview);
      }
      for (const [i, step] of line(g.turn)[branch].steps.entries()) {
        const e = v.entries[3 + i];
        assert.equal(
          e.type,
          {
            advance: "advance_card",
            ice: "install_card",
            agenda: "install_card",
            income: "gain_credit",
          }[step.use],
        );
        assert.equal(e.cash, step.cashAfter);
        assert.equal(e.clicks, step.clicksAfter);
        if (step.use === "ice")
          assert.equal(
            ["hq", "rd"].includes(e.target) ? e.target : "remote",
            step.site,
          );
      }
      assert.equal(v.entries[6].type, "end_turn");
    }
    assert.equal(v.choice.options[v.choice.selected].provider, "defense");
    assert.equal(v.choice.bindings[v.choice.selected].action, a.action);
    if (k === "R") assert.equal(v.hashes[3], g.hash);
    return v;
  }
  function row(g, confirmation) {
    const r = checked(g, "R"),
      a = checked(g, "A");
    assert.equal(r.proof.initial, a.proof.initial);
    assert.deepEqual(r.hashes.slice(0, 3), a.hashes.slice(0, 3));
    assert.deepEqual(r.commands.slice(0, 3), a.commands.slice(0, 3));
    assert.deepEqual(r.entries[3].before, a.entries[3].before);
    assert.deepEqual(r.decision.tasks, a.decision.tasks);
    assert.notEqual(r.hashes[3], a.hashes[3]);
    if (turns && g.stage === "validation")
      confirmDeckTurn(
        confirmation.forecast,
        confirmation.receipt,
        r.hashes,
        a.hashes,
        defense ? "defenseLinear" : "deckLinear",
      );
    const reference = Number(r.proof.winner === "corp"),
      central = Number(a.proof.winner === "corp");
    return {
      input: turns ? g.turn : g.request.input,
      reference,
      central,
      delta: central - reference,
    };
  }
  const excluded = [];
  function complete(g) {
    if (!defense) return true;
    const cases = ["R", "A"].filter((k) =>
      existsSync(join(dir, "Abbruch-" + g.n + k + ".json")),
    );
    if (!cases.length) return true;
    assert.equal(cases.length, 1);
    const [k] = cases;
    const file = "Abbruch-" + g.n + k + ".json";
    for (const suffix of [".json", ".json.gz"])
      assert(
        !existsSync(join(dir, key(g, k) + suffix)),
        "defense:finished_run",
      );
    excluded.push({
      ...verifyAbortedPair(g, k, json(file), manifest, head),
      sha: sha(bytes(file)),
    });
    return false;
  }
  const train = starts.filter((s) => s.stage === "train" && complete(s)),
    valid = starts.filter((s) => s.stage === "validation");
  if (defense) assert(new Set(train.map((g) => g.corp)).size >= 3);
  for (const g of starts)
    assert(discretionaryOpening(g.request.input), "opening:ineligible");
  for (const g of starts) validateCorpAllocationInput(g.request.input);
  const training = train.map((g) => row(g));
  const controls = defense
    ? training.map((r) => ({ ...r, input: line(r.input) }))
    : training;
  const opening = fitOpening(
    turns ? controls.map((r) => ({ ...r, input: r.input.opening })) : training,
  );
  const doctrines = new Map();
  if (turns) {
    const {
      prepareCorpDeck,
    } = require("../packages/ai/src/simulation/corp-deck-preparation.ts");
    const p = json(deckSource);
    for (const g of starts) {
      if (!doctrines.has(g.corp)) {
        const deck = p.snapshots[g.corp];
        assert.equal(deck.deckHash, p.summary[g.corp].hash);
        doctrines.set(
          g.corp,
          turnDoctrine(
            prepareCorpDeck(deck, p.defaults.rulesFormatId).automatic,
          ),
        );
      }
    }
  }
  const deckInput = (input, g) => ({ input, doctrine: doctrines.get(g.corp) });
  const model = turns
    ? {
        opening,
        turn: fitTurn(controls),
        ...(defense
          ? {
              defense: fitDefense(
                training.map((r, i) => ({
                  input: deckInput(r.input, train[i]),
                  delta: r.delta,
                })),
              ),
            }
          : {}),
        deck: fitDoctrine(
          controls.map((r, i) => ({
            input: deckInput(r.input, train[i]),
            delta: r.delta,
          })),
        ),
      }
    : opening;
  const forecasts = valid.map((g) => {
    const input = g.request.input;
    const rule = observeAllocationValues(input).proposed;
    assert(rule, "opening:unknown_rule");
    const full = turns ? evaluateCorpTurn(line(g.turn)) : null;
    return {
      n: g.n,
      input: digest(turns ? g.turn : input),
      predictions: {
        rule: rule.central - rule.score,
        linear: predictOpening(opening, input),
        ...(turns
          ? {
              turnRule: full.central - full.score,
              ...(defense
                ? {
                    defenseRule: g.rule.central - g.rule.score,
                    defenseLinear: predictDefense(
                      model.defense,
                      deckInput(g.turn, g),
                    ),
                  }
                : {}),
              turnLinear: predictTurn(model.turn, line(g.turn)),
              deckLinear: predictDoctrine(
                model.deck,
                deckInput(line(g.turn), g),
              ),
            }
          : {}),
      },
    };
  });
  const split = (name, rows) => {
    save(
      dir,
      name + "-Eingaben.json",
      rows.map((r) => r.input),
    );
    save(
      dir,
      name + "-Ziele.json",
      rows.map((r) => r.delta),
    );
  };
  const seal = {
    manifest,
    head,
    model: sha(JSON.stringify(model) + "\n"),
    predictions: sha(JSON.stringify(forecasts) + "\n"),
    data: digest(training),
    ...(defense ? { excludedTraining: [...excluded] } : {}),
    ...(turns
      ? {
          doctrinePlan: sha(
            bytes(defense ? "Versuchsplan.md" : "Deckstrategie.md"),
          ),
          profiles: digest(starts.map((g) => doctrines.get(g.corp))),
        }
      : {}),
  };
  if (!existsSync(join(dir, "Festlegung.json"))) {
    assert.equal(mode, "train");
    for (const g of valid)
      for (const k of ["R", "A"])
        for (const suffix of [".json", ".json.gz"])
          assert(
            !(
              defense && existsSync(join(dir, "Abbruch-" + g.n + k + ".json"))
            ) && !existsSync(join(dir, key(g, k) + suffix)),
            "opening:late_freeze",
          );
  }
  if (mode === "compare") {
    assert.deepEqual(json("Festlegung.json"), seal);
    if (turns) assert.equal(digest(json("Deckprofile.json")), seal.profiles);
    assert.equal(sha(bytes("Prognosen.json")), seal.predictions);
    assert.equal(sha(bytes("Modell.json")), seal.model);
  } else {
    assert.equal(mode, "train");
    split("Training", training);
    if (turns)
      save(
        dir,
        "Deckprofile.json",
        starts.map((g) => doctrines.get(g.corp)),
      );
    save(dir, "Modell.json", model);
    save(dir, "Prognosen.json", forecasts);
    save(dir, "Festlegung.json", seal);
    return seal;
  }
  const trials = turns ? json("Modellwahl.json") : null;
  if (turns) {
    assert.equal(trials.head, head);
    assert.equal(trials.model, seal.model);
    assert.equal(trials.predictions, seal.predictions);
    assert.equal(trials.outcomes.length, valid.length);
  }
  const selectedValidation = valid
    .map((g, i) => ({ g, i }))
    .filter(({ g }) => complete(g));
  const validation = selectedValidation.map(({ g, i }) =>
    row(
      g,
      turns
        ? { forecast: forecasts[i], receipt: trials.outcomes[i] }
        : undefined,
    ),
  );
  split("Pruefung", validation);
  const checkedRows = validation.map(({ input, ...r }, j) => ({
    ...forecasts[selectedValidation[j].i],
    ...r,
    runner: selectedValidation[j].g.runner,
    ...(defense ? { corp: selectedValidation[j].g.corp } : {}),
  }));
  function summary(rows) {
    return {
      n: rows.length,
      reference: rows.reduce((s, r) => s + r.reference, 0),
      central: rows.reduce((s, r) => s + r.central, 0),
      changed: rows.filter((r) => r.delta !== 0).length,
      rule: summarizeOpening(rows, "rule"),
      linear: summarizeOpening(rows, "linear"),
      ...(turns
        ? {
            turnRule: summarizeOpening(rows, "turnRule"),
            turnLinear: summarizeOpening(rows, "turnLinear"),
            deckLinear: summarizeOpening(rows, "deckLinear"),
            ...(defense
              ? {
                  defenseRule: summarizeOpening(rows, "defenseRule"),
                  defenseLinear: summarizeOpening(rows, "defenseLinear"),
                }
              : {}),
          }
        : {}),
    };
  }
  const result = {
    ...seal,
    training: training.map((r) => r.delta),
    ...(defense ? { excluded } : {}),
    all: summary(checkedRows),
    ...(defense
      ? {
          corps: Object.fromEntries(
            [...new Set(valid.map((x) => x.corp))].map((k) => [
              k,
              summary(checkedRows.filter((r) => r.corp === k)),
            ]),
          ),
        }
      : {}),
    runners: Object.fromEntries(
      [...new Set(valid.map((g) => g.runner))].map((k) => [
        k,
        summary(checkedRows.filter((r) => r.runner === k)),
      ]),
    ),
    rows: checkedRows,
  };
  save(dir, "Vergleich.json", result);
  return result.all;
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const [root, mode, ...extra] = process.argv.slice(2);
  assert(
    root &&
      ["train", "compare"].includes(mode) &&
      (!extra.length ||
        (extra.length === 1 && ["--turns", "--defense"].includes(extra[0]))),
  );
  console.log(
    JSON.stringify(
      openingStudy(
        resolve(root),
        mode,
        extra[0] === "--defense" ? "defense" : extra[0] === "--turns",
      ),
    ),
  );
}
