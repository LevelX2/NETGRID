import type { GameState } from "../../../packages/shared/src/index";
import {
  apply,
  applyChoices,
  installRunnerResourceForTest,
  moveRunnerCardToGrip,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { makeStackRecallFixture, lylewood } from "./stack-recall-fixture";

export const ebm = 1298;
export const miscForSale = 312;
export const adaptekt = 1214;
export const wuTech = 1259;
export const nash = 1297;
export const wns = 1292;

export function prepareEbm(license = true, licenseShield?: number) {
  const f = makeStackRecallFixture({
    additionalRunnerCards: [
      ebm,
      adaptekt,
      wuTech,
      nash,
      lylewood,
      wns,
      miscForSale,
    ].map((id) => ({
      id,
      quantity: id === adaptekt ? 2 : 1,
    })),
  });
  let runner = apply(f.state, "corp", (a) => a.type === "end_turn");
  if (runner.pendingChoice?.source === "discard_phase") {
    const discard = runner.pendingChoice;
    runner = applyChoices(
      runner,
      "corp",
      discard.options
        .filter((option) => option.value !== f.source)
        .slice(0, discard.minSelections)
        .map((option) => option.id),
    );
  }
  runner.runner.credits = 12;
  const source = moveRunnerCardToGrip(runner, ebm);
  if (license)
    runner = apply(
      runner,
      "runner",
      (a) => a.type === "install_card" && a.source === source,
    );
  if (licenseShield !== undefined)
    installRunnerResourceForTest(runner, licenseShield);
  const oldDeck = moveRunnerCardToGrip(runner, adaptekt);
  const chip = moveRunnerCardToGrip(runner, wuTech);
  return { ...f, recall: f.source, source, runner, oldDeck, chip };
}

export function corpTrashEbm(corp: GameState, target: string) {
  return apply(
    corp,
    "corp",
    (a) => a.type === "trash_resource" && a.payload?.cardId === target,
  );
}

export function ebmCorpTurn(runner: GameState, keep: readonly string[] = []) {
  let corp = apply(runner, "runner", (a) => a.type === "end_turn");
  if (corp.pendingChoice?.source === "discard_phase") {
    const discard = corp.pendingChoice;
    corp = applyChoices(
      corp,
      "runner",
      discard.options
        .filter(
          (option) =>
            typeof option.value !== "string" || !keep.includes(option.value),
        )
        .slice(0, discard.minSelections)
        .map((option) => option.id),
    );
  }
  return apply(corp, "corp", (a) => a.type === "mandatory_draw");
}
