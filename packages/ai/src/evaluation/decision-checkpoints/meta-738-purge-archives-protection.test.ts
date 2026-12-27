import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { expectedPlanId } from "../../test-fixtures/expected-plan-id.test-support";
import { afterEach, expect, it } from "vitest";
import capture from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-738-r1-g14-d300.json";
import quoteFixture from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-738-r1-g14-d300-archives-quote.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";
import type { VisibleAgendaPurgeArchivesProtectionQuote } from "@netgrid/shared";

const checkpoint = capture as unknown as {
  input: AiDecisionInputWithDeckCapabilities;
  runtime: AiRuntimeCheckpointV1;
  validation: Record<string, boolean>;
};
const nativeQuote =
  quoteFixture as unknown as VisibleAgendaPurgeArchivesProtectionQuote;
const options = checkpoint.input.playerView.pendingChoice!.options;
const stops = options.filter((o) => o.selectable === false && o.card?.definitionId === 17)
  .map(o => o.card!.instanceId);
const placement = (cardId: string, serverId: string) =>
  options.find(o => o.card?.instanceId === cardId &&
    o.metadata?.targetServerId === serverId && o.metadata?.optionKind === "fixed")!.id;
const split = [placement(stops[0]!, "rd"), placement(stops[1]!, "archives")];
const together = stops.map(id => placement(id, "archives"));
const owner = expectedPlanId("corp.defend_servers", "server-defense-portfolio");
afterEach(resetResidentPlanPortfolioMemory);

function decide(
  adjust?: (input: AiDecisionInputWithDeckCapabilities) => void,
  useQuote = true,
  useDto = false,
) {
  const captured = structuredClone(checkpoint.input);
  captured.playerView.pendingChoice!.agendaPurgeArchivesProtectionQuote =
    structuredClone(nativeQuote);
  adjust?.(captured);
  if (!useQuote)
    delete captured.playerView.pendingChoice!
      .agendaPurgeArchivesProtectionQuote;
  const input = useDto
    ? { ...captured, ...buildAiDecisionInputDto(captured) }
    : captured;
  if (!input.ownDeckSnapshot) throw Error("Deck snapshot missing");
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot.deckSnapshotId,
    checkpoint.runtime,
  );
  const decision = chooseAiAction(input);
  expect(decision.actionId).toBe(currentOffer(input, "resolve_choice").actionId);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
    rootPlanInstanceId: owner,
    leafExecutorInstanceId: owner,
  });
  expect(decision.selectedChoices?.choiceId).toBe(
    input.playerView.pendingChoice!.choiceId,
  );
  return decision.selectedChoices?.selectedOptionIds;
}

it("puts both legal stops in front of the newly revealed winning Archives agenda", () => {
  expect(Object.values(checkpoint.validation)).toEqual(Array(9).fill(true));
  expect(decide()).toEqual(together);
});

it("binds the same two options after the normal decision DTO sanitizes the choice", () => {
  expect(decide(undefined, true, true)).toEqual(together);
});

it("retains the existing allocation without an exact Engine package quote", () => {
  expect(decide(undefined, false)).toEqual(split);
});

it.each([
  [
    "the agenda cannot end the game",
    (input: AiDecisionInputWithDeckCapabilities) => {
      input.playerView.opponent.agendaPoints = 4;
    },
  ],
  [
    "the public runner budget still reaches both layers",
    (input: AiDecisionInputWithDeckCapabilities) => {
      input.playerView.opponent.credits = 40;
    },
  ],
  [
    "the second placement would reduce the Corp reserve",
    (input: AiDecisionInputWithDeckCapabilities) => {
      const alternative =
        input.playerView.pendingChoice!.agendaPurgeArchivesProtectionQuote!.packages.find(
          (entry) => entry.archivesIce.length === 2,
        )!;
      alternative.corpCreditsAfter--;
    },
  ],
  [
    "the revealed agenda is unavailable to this actor",
    (input: AiDecisionInputWithDeckCapabilities) => {
      const choice = input.playerView.pendingChoice!;
      const reveal = choice.options.find(
        (option) => option.card?.instanceId === nativeQuote.revealedAgendaId,
      )!;
      delete reveal.card;
    },
  ],
] as const)("keeps the original legal allocation when %s", (_label, adjust) => {
  const baseline = decide(adjust, false);
  resetResidentPlanPortfolioMemory();
  expect(decide(adjust)).toEqual(baseline);
});
