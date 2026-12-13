import {
  validateCorpAllocationInput,
  type CorpAllocationInput,
} from "../plans/corp-allocation-evaluation";
import type { CorpAllocationOffers } from "../corp/defense/corp-allocation-offers";
import {
  validateCorpPositionFeatures,
  type CorpPositionFeatures,
} from "./corp-position-features";

type CorpAllocationFrame = {
  index: number;
  before: { stateVersion: number };
  features: CorpPositionFeatures;
  intent: { active: string; decisions: number };
  hand: {
    goal: string;
    groups: { name: string; inDeck: number; inHand: number }[];
  }[];
  domain: { resources: { allocation: CorpAllocationOffers } } | null;
};

// Assemble only facts copied before Defense chose a protection request.
// No selected plan, outcome, action identity or sorted candidate position
// crosses the evaluator boundary. Bindings stay in the private simulation.
export function corpAllocationRequests(window: CorpAllocationFrame) {
  const { features: f, intent, hand } = window;
  if (!window.domain) return [];
  const offers = window.domain.resources.allocation;
  if (
    offers.version !== window.before.stateVersion ||
    offers.index !== window.index
  )
    throw Error("corp_allocation:window_binding");
  validateCorpPositionFeatures(f);
  function tool(goal: string, name: string) {
    const group = hand
      .find((way) => way.goal === goal)
      ?.groups.find((g) => g.name === name);
    if (!group) throw Error("corp_allocation:missing_deck_tool");
    return { inDeck: group.inDeck, inHand: group.inHand };
  }
  return offers.centers.flatMap((center) => {
    const central = center.facts;
    if (!central) return [];
    return offers.scores
      .filter((s) => s.ice === center.ice)
      .map((s) => {
        const input: CorpAllocationInput = {
          schema: "corp-allocation-v1",
          situation: {
            credits: f.corpCredits,
            installRezOnlyCredits: f.installRezOnlyCredits,
            clicks: f.clicks,
            corpPoints: f.corpPoints,
            runnerPoints: f.runnerPoints,
            runnerCredits: f.runnerCredits,
            visibleBreakers: f.visibleBreakers,
            hqPressure: f.hqPressure,
            rdPressure: f.rdPressure,
            remotePressure: f.remotePressure,
            strategy: intent.active,
            committedDecisions: intent.decisions,
          },
          tools: {
            ice: tool("protected_score", "ice"),
            agendas: tool("protected_score", "agenda"),
            income: tool("fund_setup", "income"),
          },
          central,
          score: s.facts,
        };
        validateCorpAllocationInput(input);
        return {
          binding: {
            version: offers.version,
            index: window.index,
            ice: s.ice,
            centralAction: center.action,
            scoreAction: s.action,
            project: s.project,
            need: s.need,
            fort: s.fort,
          },
          input,
        };
      });
  });
}
