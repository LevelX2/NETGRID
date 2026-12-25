import { createGameAfterSetup, getPlayerView } from "@netgrid/engine";
import type { CardInstance } from "@netgrid/shared";
import { expect, it } from "vitest";
import { settlePublicInstallations } from "../../engine/src/game/state/public-installation";
import { aiInput } from "./semantic-ai-runtime-cutover.test-support";
import { bindPublicBoardStealQuoteCompanion } from "./public-board-steal-quotes.test-support";

it.each([
  { rezzed: true, known: true, minimum: 5, agenda: 7, archived: false },
  { rezzed: false, known: true, minimum: 0, agenda: 2, archived: false },
  {
    rezzed: true,
    known: false,
    minimum: 5,
    agenda: undefined,
    archived: false,
  },
  { rezzed: true, known: true, minimum: 0, agenda: 2, archived: true },
])(
  "quotes only the current public board through the Engine: %j",
  ({ rezzed, known, minimum, agenda, archived }) => {
    const state = createGameAfterSetup({ seed: "public-board-quote-witness" });
    const instance = (
      id: string,
      definitionId: number,
      faceup: boolean,
      isRezzed: boolean,
    ): CardInstance => ({
      instanceId: id,
      definitionId,
      owner: "corp",
      controller: "corp",
      zone: { side: "corp", zone: "serverRoot", serverId: "r1" },
      faceup,
      rezzed: isRezzed,
      advancementCounters: 0,
      strengthModifier: 0,
    });
    state.cardInstances["public-tax"] = instance(
      "public-tax",
      578,
      rezzed,
      rezzed,
    );
    const agendaId = "fixture-public-agenda-id";
    state.cardInstances[agendaId] = instance(
      agendaId,
      62,
      known,
      false,
    );
    state.corp.servers.push({
      id: "r1",
      kind: "remote",
      label: "Remote 1",
      ice: [],
      root: ["public-tax", agendaId],
    });
    if (archived) {
      state.corp.servers.find((server) => server.id === "r1")!.root = [
        agendaId,
      ];
      state.corp.archives.push("public-tax");
      state.cardInstances["public-tax"]!.zone = {
        side: "corp",
        zone: "archives",
      };
    }
    settlePublicInstallations(state);
    const agendaRef = state.cardInstances[agendaId]!.publicInstallation;
    expect(agendaRef).toBeDefined();
    expect(agendaRef).not.toBe(agendaId);
    const view = getPlayerView(state, "runner");
    const native = {
      ...aiInput("runner", view.legalActions),
      playerView: view,
      legalActions: view.legalActions,
    };
    const before = native.playerView.servers.find(
      (server) => server.id === "r1",
    )!;
    expect(before.runnerAgendaStealCostQuote?.minimumCreditCost).toBe(minimum);
    const agendaIndex = state.corp.servers.find((server) => server.id === "r1")!.root.indexOf(agendaId);
    const projectedAgenda = before.root[agendaIndex];
    expect(projectedAgenda).toMatchObject({ known });
    expect(projectedAgenda?.instanceId).not.toBe(agendaId);
    if (known) {
      expect(projectedAgenda).toMatchObject({ instanceId: agendaRef, definitionId: 62 });
      expect(projectedAgenda?.effectiveStealCostQuote).toMatchObject({ agendaInstanceId: agendaRef, creditCost: agenda });
    } else {
      expect(projectedAgenda?.definitionId).toBeUndefined();
      expect(projectedAgenda?.effectiveStealCostQuote).toBeUndefined();
    }
    const companion = structuredClone(native);
    for (const server of companion.playerView.servers) {
      delete server.runnerAgendaStealCostQuote;
      for (const card of server.root) delete card.effectiveStealCostQuote;
    }
    bindPublicBoardStealQuoteCompanion(companion);
    const companionRemote = companion.playerView.servers.find(
      (server) => server.id === "r1",
    )!;
    const hiddenRoots = companionRemote.root.filter((card) => !card.known);
    if (!known) expect(hiddenRoots.length).toBeGreaterThan(0);
    for (const hidden of hiddenRoots) {
      expect(hidden.effectiveStealCostQuote).toBeUndefined();
    }
    expect(
      companion.playerView.servers.map((server) => ({
        id: server.id,
        quote: server.runnerAgendaStealCostQuote,
        agendas: server.root
          .filter((card) => card.known && card.type === "agenda")
          .map((card) => card.effectiveStealCostQuote),
      })),
    ).toEqual(
      native.playerView.servers.map((server) => ({
        id: server.id,
        quote: server.runnerAgendaStealCostQuote,
        agendas: server.root
          .filter((card) => card.known && card.type === "agenda")
          .map((card) => card.effectiveStealCostQuote),
      })),
    );
  },
);
