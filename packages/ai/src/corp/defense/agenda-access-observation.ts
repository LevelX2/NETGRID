import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput } from "@netgrid/shared";

export type AccessStep = {
  entry: string;
  target: string;
  // Central quota before clipping to the population. Other servers
  // are assessed as one pile, without a central sampling count.
  depth: number | null;
  maximumGain: number;
  exposureGain: number;
};

type Line = {
  preparationClicks: number;
  steps: AccessStep[];
};

export type AccessSample = {
  reached: Set<string>;
  maximum?: AccessStep[];
  exposure?: AccessStep[];
};

/** Private receipts for an existing calculation, never a new choice.
 * The two bounds need not have been reached on the same path. */
export function agendaAccessRecorder() {
  const reached = new Set<string>();
  let maximum: Line | null = null;
  let exposure: Line | null = null;
  return {
    sample(): AccessSample {
      return { reached };
    },
    keep(
      sample: AccessSample,
      preparationClicks: number,
      higher: boolean,
      higherExposure: boolean,
    ) {
      if (higher && sample.maximum)
        maximum = { preparationClicks, steps: sample.maximum };
      if (higherExposure && sample.exposure)
        exposure = { preparationClicks, steps: sample.exposure };
    },
    finish(view: AiDecisionInput["playerView"]) {
      // The inventory describes which copies are in exposed piles.
      // No ordering, identity or selection of a card in R&D is implied.
      const agendas = view.servers.flatMap((server) => {
        if (!reached.has(server.id) || server.id === "rd") return [];
        const cards =
          server.id === "hq"
            ? view.own.gripOrHq
            : server.id === "archives"
              ? view.own.heapOrArchives
              : server.root;
        return cards.flatMap((card) => {
          if (!card.known) return [];
          // Match Defense's central inventory and current installed values.
          const fact =
            server.id === "hq" && card.definitionId
              ? planningCardFactsByDefinitionId(card.definitionId)
              : card;
          if (fact?.type !== "agenda" || fact.agendaPoints === 0) return [];
          return [
            {
              source: card.instanceId,
              title: card.title ?? null,
              site: server.id,
              points: fact.agendaPoints ?? null,
            },
          ];
        });
      });
      return { maximum, exposure, agendas, rd: reached.has("rd") };
    },
  };
}

export type AgendaAccessObservation = ReturnType<
  ReturnType<typeof agendaAccessRecorder>["finish"]
>;
