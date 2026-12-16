import { createGameAfterSetup } from "../../../packages/engine/src/index";
import {
  apply,
  toRunnerTurn,
  ONR_V1_RUNNER_DECK,
  ONR_V1_CORP_DECK,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addRunnerHandCard } from "../electronic-interference/fixture";

export const hitOnHqId = 1204;
export const hitOnRdId = 1205;
export const chuckLieId = 1262;
export const clytonId = 1263;
export const derekId = 1258;
export function cyberpunkBreachFixture({
  cops = 2,
  solos = 1,
  seed = "cyberpunk-hq",
  cardId = hitOnHqId,
  target = "hq",
  targetCards = [493, 493, 493, 493],
  blockOtherCentrals = false,
}: {
  cops?: number;
  solos?: number;
  seed?: string;
  cardId?: number;
  target?: "hq" | "rd";
  targetCards?: number[];
  blockOtherCentrals?: boolean;
} = {}) {
  const initial = toRunnerTurn(
    createGameAfterSetup({
      seed,
      matchId: seed,
      runnerDeck: ONR_V1_RUNNER_DECK,
      corpDeck: ONR_V1_CORP_DECK,
      agendaPointsToWin: 7,
    }),
  );
  initial.runner.credits = 40;
  initial.runner.clicks = 1 + cops + solos;
  initial.corp.credits = 10;
  const source = "cyberpunk-breach-event";
  addRunnerHandCard(initial, source, cardId);
  const crew = [
    ...Array.from({ length: cops }, (_, n) => ({
      definitionId: chuckLieId,
      id: `hq-cop-${n}`,
    })),
    ...[clytonId, derekId]
      .slice(0, solos)
      .map((definitionId, n) => ({ definitionId, id: `hq-solo-${n}` })),
  ];
  for (const item of crew)
    addRunnerHandCard(initial, item.id, item.definitionId);
  // Excess HQ or R&D cards are not in the sample. No hidden card data enters the AI projection.
  const holding = target === "hq" ? "rd" : "hq";
  for (const existing of initial.corp[target]) {
    initial.corp[holding].push(existing);
    initial.cardInstances[existing]!.zone = { side: "corp", zone: holding };
  }
  const targetIds = targetCards.map((definitionId, n) => {
    const id = `cyberpunk-hidden-central-${target}-${n}`;
    initial.cardInstances[id] = {
      instanceId: id,
      definitionId,
      owner: "corp",
      controller: "corp",
      zone: { side: "corp", zone: target },
      faceup: false,
      rezzed: false,
      advancementCounters: 0,
      strengthModifier: 0,
    };
    return id;
  });
  initial.corp[target] = targetIds;
  if (blockOtherCentrals) {
    for (const server of initial.corp.servers) {
      if (server.kind === "remote" || server.id === target) continue;
      const id = `cyberpunk-visible-wall-${server.id}`;
      initial.cardInstances[id] = {
        instanceId: id,
        definitionId: 456,
        owner: "corp",
        controller: "corp",
        zone: { side: "corp", zone: "serverIce", serverId: server.id },
        faceup: true,
        rezzed: true,
        advancementCounters: 0,
        strengthModifier: 0,
      };
      server.ice.push(id);
    }
  }
  let before = initial;
  for (const item of crew)
    before = apply(
      before,
      "runner",
      (a) => a.type === "install_card" && a.source === item.id,
    );
  return { source, targetIds, crew, before, initial, target };
}
