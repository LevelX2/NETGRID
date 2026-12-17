import {
  addCorpCardToHqForTest,
  addRezzedCorpRootForTest,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  apply,
  applyChoices,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addRunnerHandCard } from "../electronic-interference/fixture";
import { rustbeltFixture } from "../rustbelt/fixture";

export const wastelandId = 1273;
export const scorchedId = 514;
export const fridgeId = 333;
export const soloId = 554;

export function wastelandFixture({
  seed = "wasteland-packets",
  fridge = false,
  credits = 0,
} = {}) {
  const f = rustbeltFixture({ seed, credits });
  f.state.runner.tags = 1;
  if (fridge) {
    f.state.runner.credits = 3;
    addRunnerHandCard(f.state, "wasteland-fridge", fridgeId);
    f.state = apply(
      f.state,
      "runner",
      (a) => a.type === "install_card" && a.source === "wasteland-fridge",
    );
  }
  f.state.runner.maxHandSize = 5;
  addRunnerHandCard(f.state, "wasteland-in-hand", wastelandId);
  addRunnerHandCard(f.state, "wasteland-second-copy", wastelandId);
  for (let i = f.state.runner.grip.length; i < 7; i++)
    addRunnerHandCard(f.state, `wasteland-filler-${i}`, 309);
  const ready = f.state;
  const source = "wasteland-in-hand",
    second = "wasteland-second-copy";
  const installed = apply(
    ready,
    "runner",
    (a) => a.type === "install_card" && a.source === source,
  );
  const solo = addRezzedCorpRootForTest(
    installed,
    soloId,
    "r1",
    "wasteland-solo",
  );
  const earth = addCorpCardToHqForTest(
    installed,
    scorchedId,
    "wasteland-earth",
  );
  installed.corp.credits = 10;
  return { ready, installed, source, second, solo, earth, replaced: f.rust };
}

export function wastelandCorpFixture(
  options?: Parameters<typeof wastelandFixture>[0],
) {
  const f = wastelandFixture(options);
  let corp = apply(f.installed, "runner", (a) => a.type === "end_turn");
  while (corp.pendingChoice?.source === "discard_phase") {
    const choice = corp.pendingChoice;
    corp = applyChoices(
      corp,
      "runner",
      choice.options.slice(0, choice.minSelections).map((o) => o.id),
    );
  }
  corp = apply(corp, "corp", (a) => a.type === "mandatory_draw");
  return { ...f, corp };
}
