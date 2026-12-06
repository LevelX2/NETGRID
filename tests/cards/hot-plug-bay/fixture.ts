import {
  apply,
  moveCorpCardToHq,
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import { CARD_DEFINITIONS } from "../../../packages/engine/src/card-definitions";
export function hotPlugFixture(
  doctor = false,
  iceTitle = "Hunter",
  supportBank = false,
  programTitle = "Raptor",
) {
  const programDefinition = CARD_DEFINITIONS.find((d) => d.title === programTitle)!;
  const iceDefinition = CARD_DEFINITIONS.find((d) => d.title === iceTitle)!;
  let state = createGameAfterSetup({
    seed: "hot-plug-bay",
    corpDeck: {
      ...ONR_V1_1_2K_CORP_DECK,
      cards: [
        ...ONR_V1_1_2K_CORP_DECK.cards.filter((c) => c.id !== iceDefinition.id),
        { id: iceDefinition.id, quantity: 1 },
      ],
    },
    runnerDeck: {
      ...ONR_V1_1_2K_RUNNER_DECK,
      cards: [
        ...ONR_V1_1_2K_RUNNER_DECK.cards.filter(
          (c) => c.id !== programDefinition.id,
        ),
        { id: 650, quantity: 2 },
        { id: 647, quantity: 1 },
        ...[245, 287, ...(supportBank ? [210] : [])]
          .filter(
            (id) => !ONR_V1_1_2K_RUNNER_DECK.cards.some((c) => c.id === id),
          )
          .map((id) => ({ id, quantity: 1 })),
        { id: programDefinition.id, quantity: 2 },
      ],
    },
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state.corp.credits = 30;
  state.corp.clicks = 8;
  const ice = moveCorpCardToHq(state, iceDefinition.id);
  state = apply(
    state,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.source === ice &&
      a.payload?.serverId === "hq",
  );
  state = toRunnerTurnFromCorpMain(state);
  state.runner.credits = 30;
  state.runner.clicks = 8;
  const bay = moveRunnerCardToGrip(state, 650);
  state = apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.source === bay,
  );
  if (doctor) {
    const id = moveRunnerCardToGrip(state, 647);
    state = apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === id,
    );
  }
  let bank: string | undefined;
  if (supportBank) {
    bank = moveRunnerCardToGrip(state, 210);
    state = apply(state, "runner", a => a.type === "install_card" && a.payload?.cardId === bank);
  }
  const program = moveRunnerCardToGrip(state, programDefinition.id);
  return { state, bay, ice, program, programDefinition, ...(bank ? { bank } : {}) };
}
export function openHotPlug(f: ReturnType<typeof hotPlugFixture>) {
  let state = apply(
    f.state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  for (let i = 0; !state.run?.preEncounterInstallWindow && i < 6; i++) {
    const corp = getLegalActions(state, "corp");
    if (corp.some((a) => a.type === "rez_ice" && a.source === f.ice))
      state = apply(
        state,
        "corp",
        (a) => a.type === "rez_ice" && a.source === f.ice,
      );
    else if (corp.some((a) => a.type === "decline_rez"))
      state = apply(state, "corp", (a) => a.type === "decline_rez");
    else throw new Error("pre-encounter window was not reached");
  }
  return { ...f, state };
}
