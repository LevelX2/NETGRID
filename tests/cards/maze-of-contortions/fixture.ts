import { gladiatorEncounter } from "../gladiator-2-0/fixture";
import { decoder, labyrinthEncounter } from "../labyrinth/fixture";

export const contortions = 1128;
export const contortionsBeforeLabyrinth = (amount: number, credits: number) =>
  labyrinthEncounter({
    amount,
    contest: true,
    credits,
    outer: { definitionId: contortions, rezCost: 2 },
  });

export const contortionsViaDreff = () =>
  gladiatorEncounter({
    definitionId: contortions,
    temporary: true,
    contest: true,
    breakerDefinitionId: decoder,
    credits: 0,
    rezCost: 2,
  });

export const contortionsNativeRoute = (credits: number) =>
  gladiatorEncounter({
    amount: 1,
    contest: true,
    credits,
    definitionId: 1125,
    rezCost: 8,
    breakerDefinitionId: decoder,
    outer: { definitionId: contortions, rezCost: 2 },
    caseId: "native-known-inner",
    configure(state, server) {
      const ice = state.corp.servers
        .find((s) => s.id === server)
        ?.ice.find((id) => state.cardInstances[id]?.definitionId === 1125);
      if (!ice) throw Error("missing inner Labyrinth");
      state.cardInstances[ice]!.rezzed = true;
      state.cardInstances[ice]!.faceup = true;
    },
  });
