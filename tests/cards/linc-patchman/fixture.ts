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
import {
  fridgeId,
  scorchedId,
  soloId,
  wastelandId,
} from "../wasteland/fixture";

export const linc = 1299;
export const countryside = 513;

export function lincFixture({
  installed = true,
  wasteland = false,
  fridge = false,
  tag = true,
} = {}) {
  const f = rustbeltFixture({ seed: "rip-linc-points", credits: 12 });
  let runner = f.state;
  const source = "linc-in-grip";
  const fridgeSource = "linc-fridge";
  const waste = "linc-wasteland";
  addRunnerHandCard(runner, source, linc);
  runner.runner.tags = tag ? 1 : 0;
  runner.runner.credits = 12;
  if (fridge) {
    addRunnerHandCard(runner, fridgeSource, fridgeId);
    runner = apply(
      runner,
      "runner",
      (a) => a.type === "install_card" && a.source === fridgeSource,
    );
  }
  if (wasteland) {
    addRunnerHandCard(runner, waste, wastelandId);
    runner = apply(
      runner,
      "runner",
      (a) => a.type === "install_card" && a.source === waste,
    );
  }
  if (installed)
    runner = apply(
      runner,
      "runner",
      (a) => a.type === "install_card" && a.source === source,
    );
  for (let i = runner.runner.grip.length; i < 5; i++)
    addRunnerHandCard(runner, `linc-filler-${i}`, 309);
  const solo = addRezzedCorpRootForTest(runner, soloId, "r1", "linc-solo");
  const earth = addCorpCardToHqForTest(runner, scorchedId, "linc-earth");
  const two = addCorpCardToHqForTest(runner, countryside, "linc-two");
  runner.corp.credits = 16;
  return { runner, source, solo, earth, two, fridgeSource };
}

export function lincCorpFixture(options?: Parameters<typeof lincFixture>[0]) {
  const f = lincFixture(options);
  let corp = apply(f.runner, "runner", (a) => a.type === "end_turn");
  if (corp.pendingChoice?.source === "discard_phase") {
    const choice = corp.pendingChoice;
    corp = applyChoices(
      corp,
      "runner",
      choice.options
        .filter((option) => option.value !== f.source)
        .slice(0, choice.minSelections)
        .map((option) => option.id),
    );
  }
  corp = apply(corp, "corp", (a) => a.type === "mandatory_draw");
  return { ...f, corp };
}
