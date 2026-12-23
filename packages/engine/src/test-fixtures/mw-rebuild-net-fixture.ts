import { DEMO_DECKS } from "@netgrid/shared";
import { createGameAfterSetup } from "../index";
import { addInstalledIceCounters } from "../ability-engine/installed-ice-counters";
import { apply, moveCorpCardCopyToHq } from "./mechanic-smoke-fixtures";

export function rebuildNetFixture(additionalCorpCards: number[] = []) {
  let state = createGameAfterSetup({
    seed: "native-wartungsfenster-rebuild-net",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: 1320, quantity: 1 },
        { id: 1318, quantity: 1 },
        { id: 1317, quantity: 1 },
        ...additionalCorpCards.map((id) => ({ id, quantity: 1 })),
      ],
    },
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state.corp.credits = 60;
  const hq = (definitionId: number) =>
    state.corp.hq.find(
      (id) => state.cardInstances[id]?.definitionId === definitionId,
    ) ?? moveCorpCardCopyToHq(state, definitionId);
  const mobius = hq(1318);
  const tribunal = hq(1317);
  const source = hq(1320);
  for (const [ice, fort] of [
    [mobius, "rd"],
    [tribunal, "hq"],
  ]) {
    state = apply(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === ice &&
        a.payload?.serverId === fort,
    );
    addInstalledIceCounters(state, ice!, "strain", 2);
  }
  // Existing rez status is intentionally held constant by the operation.
  state.cardInstances[tribunal]!.rezzed = true;
  state.cardInstances[tribunal]!.faceup = true;
  return { state, mobius, tribunal, source };
}
