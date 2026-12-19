import { visibleInstalledRoot } from "./visible-server-cards";
import { type AiDecisionInput } from "@netgrid/shared";
import { classifyTagSourceFromOntology } from "../tag-punish-ontology-consumer";

export type ServerFeatures = {
  iceCount: number;
  rootCount: number;
};

export function buildServerFeatures(
  input: AiDecisionInput,
): Map<string, ServerFeatures> {
  return new Map(
    input.playerView.servers.map((server) => [
      server.id,
      {
        iceCount: server.ice.length,
        rootCount: visibleInstalledRoot(server).length,
      },
    ]),
  );
}

export function visibleRunnerDrawTaxSourceCount(
  input: AiDecisionInput,
): number {
  return input.playerView.servers.reduce(
    (count, server) =>
      count +
      visibleInstalledRoot(server).filter(
        (card) =>
          card.known &&
          card.rezzed === true &&
          drawTaxProfileMatches(card.definitionId),
      ).length,
    0,
  );
}

function drawTaxProfileMatches(definitionId: number | undefined): boolean {
  const profile = classifyTagSourceFromOntology(definitionId);
  return Boolean(
    profile?.conditionKinds.includes("requires_runner_draw") &&
    profile.conditionKinds.includes("requires_runner_pay_or_take_tag"),
  );
}
