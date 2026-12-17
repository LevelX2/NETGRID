import type { GameState, ServerId } from "../../../packages/shared/src/index";
import { createGameAfterSetup } from "../../../packages/engine/src/index";
import {
  apply,
  applyChoice,
  ONR_V1_CORP_DECK,
  ONR_V1_RUNNER_DECK,
  putCorpIceOnServer,
  putCorpIceCopyOnServer,
  putCorpRootInRemote,
  scoreRunnerAgendaForTest,
  setCardCounterForTest,
  toRunnerTurn,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  addCorpCardToHqForTest,
  addInstalledRunnerProgramForTest,
  addRezzedCorpRootForTest,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";

export const gladiator = 1121;
export const raptor = 266;
export const gladiatorDeck = [
  ...ONR_V1_RUNNER_DECK.cards,
  { id: raptor, quantity: 1 },
].map(({ id, quantity }) => ({ cardId: id, quantity }));

type EncounterFixtureOptions = {
  amount?: number;
  temporary?: boolean;
  contest?: boolean;
  credits?: number;
  definitionId?: number;
  breakerDefinitionId?: number;
  secondBreakerDefinitionId?: number;
  utilityDefinitionId?: number;
  stealth?: readonly number[];
  rezCost?: number;
  outer?: { definitionId: number; rezCost: number; separateCopy?: boolean };
  configure?: (
    state: GameState,
    server: Exclude<ServerId, "new_remote">,
    breaker: string,
  ) => void;
  caseId?: string;
};

export function gladiatorEncounter({
  amount = 0,
  temporary = false,
  contest = false,
  credits = 5,
  definitionId = gladiator,
  breakerDefinitionId = raptor,
  secondBreakerDefinitionId = 248,
  utilityDefinitionId = 276,
  stealth = [],
  rezCost = definitionId === gladiator ? 8 : 5,
  outer,
  configure,
  caseId = "",
}: EncounterFixtureOptions = {}) {
  const matchId = `rip-encounter-${definitionId}-${temporary}-${amount}-${contest}-${credits}-${outer?.definitionId ?? "single"}-${stealth.join(".")}${caseId ? `-${caseId}` : ""}`;
  const before = toRunnerTurn(
    createGameAfterSetup({
      seed: matchId,
      matchId,
      runnerDeck: ONR_V1_RUNNER_DECK,
      corpDeck: ONR_V1_CORP_DECK,
      agendaPointsToWin: 7,
    }),
  );
  before.runner.credits = credits;
  before.corp.credits =
    (temporary ? Math.ceil(rezCost / 2) : rezCost) + (outer?.rezCost ?? 0);
  const iceInHq = addCorpCardToHqForTest(before, definitionId, "source");
  const secondCopy = addCorpCardToHqForTest(before, definitionId, "other_copy");
  const server = temporary || contest ? "r1" : "rd";
  if (temporary) addRezzedCorpRootForTest(before, 570, "r1", "dreff");
  const breaker = addInstalledRunnerProgramForTest(
    before,
    breakerDefinitionId,
    "breaker",
  );
  const secondBreaker = addInstalledRunnerProgramForTest(
    before,
    secondBreakerDefinitionId,
    "second_breaker",
  );
  const nonBreaker = addInstalledRunnerProgramForTest(
    before,
    utilityDefinitionId,
    "nonbreaker",
  );
  if (amount) {
    setCardCounterForTest(before, breaker, "rip", amount > 1 ? amount - 1 : 0);
    setCardCounterForTest(before, secondBreaker, "rip", 1);
  }
  setCardCounterForTest(before, nonBreaker, "rip", 2);
  const stealthSources = stealth.map((count, i) => {
    const options = [223, 247, 283];
    const id = addInstalledRunnerProgramForTest(
      before,
      options[i]!,
      `stealth-${i}`,
    );
    if (count) setCardCounterForTest(before, id, "bit", count);
    return id;
  });
  let agenda: ReturnType<typeof putCorpRootInRemote> | undefined;
  if (contest) {
    for (const id of [599, 617])
      addCorpCardToHqForTest(before, id, `scored-${id}`);
    scoreRunnerAgendaForTest(before, 599);
    scoreRunnerAgendaForTest(before, 617);
    addCorpCardToHqForTest(before, 599, "agenda");
    agenda = putCorpRootInRemote(before, 599);
    before.cardInstances[agenda]!.faceup = true;
    before.cardInstances[agenda]!.advancementCounters = 3;
  }
  const ice = temporary
    ? iceInHq
    : putCorpIceOnServer(before, server, definitionId);
  let outerIce: typeof ice | undefined;
  if (outer) {
    addCorpCardToHqForTest(before, outer.definitionId, "outer");
    outerIce = (
      outer.separateCopy ? putCorpIceCopyOnServer : putCorpIceOnServer
    )(before, server, outer.definitionId);
  }
  configure?.(before, server, breaker);
  const approach = apply(
    before,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === server,
  );
  const encounter = temporary
    ? applyChoice(
        approach,
        "corp",
        approach.pendingChoice!.options.find((o) => o.value === ice)!.id,
      )
    : apply(
        approach,
        "corp",
        (a) => a.type === "rez_ice" && a.source === (outerIce ?? ice),
      );
  return {
    before,
    approach,
    encounter,
    ice,
    breaker,
    secondBreaker,
    secondCopy,
    agenda,
    server,
    outerIce,
    nonBreaker,
    stealthSources,
  };
}
