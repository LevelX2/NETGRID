import { expect, it } from "vitest";
import { buildAiDecisionInputDto } from "./input-dto";
import { aiInput } from "./semantic-ai-runtime-cutover.test-support";

it.each(["corp", "runner"] as const)(
  "keeps install and rez credits on the Corp side of the %s view",
  (side) => {
    const input = aiInput(side, []);
    const [corp, runner] =
      side === "corp"
        ? (["own", "opponent"] as const)
        : (["opponent", "own"] as const);
    const pool = input.playerView[corp];
    pool.credits = 3;
    pool.installRezOnlyCredits = 3;
    const view = buildAiDecisionInputDto(input).playerView;
    expect(view[corp].installRezOnlyCredits).toBe(3);
    expect(view[runner]).not.toHaveProperty("installRezOnlyCredits");

    pool.installRezOnlyCredits = 4;
    expect(() => buildAiDecisionInputDto(input)).toThrow(
      /install\/rez-only credit pool/,
    );
    pool.installRezOnlyCredits = 0;
    expect(
      buildAiDecisionInputDto(input).playerView[corp].installRezOnlyCredits,
    ).toBe(0);
    input.playerView[runner].installRezOnlyCredits = 1;
    expect(() => buildAiDecisionInputDto(input)).toThrow(
      /install\/rez-only credit pool/,
    );
  },
);

it("distinguishes a zero click forecast from missing or invalid forecasts", () => {
  const input = aiInput("runner", []);
  const project = () => buildAiDecisionInputDto(input).playerView;
  expect(project()).not.toHaveProperty("runnerNextTurnBasicClicks");
  input.playerView.runnerNextTurnBasicClicks = 0;
  input.playerView.runnerNextTurnCreditClicks = 0;
  expect(project()).toMatchObject({
    runnerNextTurnBasicClicks: 0,
    runnerNextTurnCreditClicks: 0,
  });
  input.playerView.runnerNextTurnCreditClicks = -1;
  expect(project).toThrow(/credit-click forecast/);
});
