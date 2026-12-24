import { expect, it } from "vitest";
import {
  prototypeFixture,
  movePrior,
  addIce,
} from "../../../index-tests/maintenance-window/from-prototype-to-production.test-support";
import { definitionFor } from "../../state/card-server-lookup";
import { placeCorpIce } from "../../install/corp-ice-placement";
import {
  startDistinctFortIceInstall,
  resolveDistinctFortIceInstall,
} from "./distinct-fort-ice-install-sequence";
import type { CorpInstallRezSequenceHandlerHost as Host } from "./scored-agenda-sequence-host";

it.each([1, 2])(
  "keeps quantity %s independent of subtype and position through payment and continuation",
  (maxCards) => {
    for (const subtype of ["research", "gray_ops"])
      for (const matches of [false, true]) {
        const f = prototypeFixture(undefined, true),
          state = f.state;
        const second = state.corp.rd.find(
          (id) => state.cardInstances[id]!.definitionId === 590,
        )!;
        movePrior(state, second, "archives");
        state.corp.archives = state.corp.archives.filter((id) => id !== second);
        state.corp.hq.push(second);
        state.cardInstances[second]!.zone = { side: "corp", zone: "hq" };
        addIce(state, "rd", 622);
        movePrior(state, f.agenda, "corp");
        const spec = {
          kind: "score_install_hq_ice_on_distinct_forts" as const,
          sourceZone: "hq" as const,
          maxCards,
          anyPositionIfPreviouslyScoredSubtype: subtype,
          payNormalInstallCosts: true as const,
          visibility: "hidden_info_barrier" as const,
        };
        // Narrow unit ports: only this owner's callbacks are implemented. The native
        // suite separately proves payment, lifecycle and actual applyAction.
        const host = {
          state,
          legalAction: { side: "corp", payload: {} },
          cards: {
            definitionFor: (id: string) => definitionFor(state, id),
            scoredAgendaForCard: () => spec,
          },
          servers: {
            mustServer: (id: string) =>
              state.corp.servers.find((s) => s.id === id)!,
          },
          callbacks: {
            quoteHqIceInstallCost: (_id: string, serverId: string) =>
              serverId === "new_remote"
                ? 0
                : state.corp.servers.find((s) => s.id === serverId)!.ice.length,
            payHqInstallCost: (
              _id: string,
              server: (typeof state.corp.servers)[number],
            ) => {
              state.corp.credits -= server.ice.length;
              return {
                corpCreditsSpent: server.ice.length,
                temporaryCreditsSpent: 0,
                temporaryCreditsRemaining: 0,
              };
            },
            finalizeCorpInstallAfterExternalPayment: (
              id: string,
              server: (typeof state.corp.servers)[number],
              index: number,
            ) => placeCorpIce(state, server, id, index),
            recordSuccessfulCorpInstall: () => {},
          },
        } as unknown as Host;
        startDistinctFortIceInstall(host, f.agenda, [
          matches ? subtype : "connection",
        ]);
        expect(
          state.pendingChoice!.corpScoredIceInstall!.allowAnyPosition,
        ).toBe(matches);
        const positions = state.pendingChoice!.options.filter(
          (o) => o.value === f.source && o.metadata?.targetServerId === "hq",
        );
        expect(positions.map((o) => o.metadata!.iceInstallIndex)).toEqual(
          matches ? [0, 1, 2, 3] : [3],
        );
        state.stateVersion++;
        host.playerAction = {
          matchId: state.matchId,
          side: "corp",
          actionId: "parameter-test",
          clientKnownStateVersion: state.stateVersion,
          selectedChoices: { selectedOptionIds: [positions[0]!.id] },
        };
        resolveDistinctFortIceInstall(host);
        expect(state.corp.credits).toBe(17);
        expect(state.cardInstances[f.source]!.zone).toEqual({ side: "corp", zone: "serverIce", serverId: "hq" });
        expect(state.corp.hq).not.toContain(f.source);
        expect(state.corp.scoreArea).toContain(f.agenda);
        expect(state.corp.hq).toContain(second);
        expect(
          state.corp.servers.find((s) => s.id === "hq")!.ice[matches ? 0 : 3],
        ).toBe(f.source);
        if (maxCards === 1) expect(state.pendingChoice).toBeUndefined();
        else {
          expect(state.pendingChoice!.corpScoredIceInstall).toMatchObject({
            remaining: 1,
            allowAnyPosition: matches,
            usedServerIds: ["hq"],
          });
          expect(state.pendingChoice!.options.filter((o) => o.metadata?.targetServerId === "hq")).toEqual([]);
          const remaining = state.pendingChoice!.options.filter(
            (o) => o.value === second && o.metadata?.targetServerId === "rd",
          );
          expect(remaining.map((o) => o.metadata!.iceInstallIndex)).toEqual(
            matches ? [0, 1] : [1],
          );
          state.stateVersion++;
          host.playerAction = {
            matchId: state.matchId,
            side: "corp",
            actionId: "parameter-test",
            clientKnownStateVersion: state.stateVersion,
            selectedChoices: { selectedOptionIds: [remaining[0]!.id] },
          };
          resolveDistinctFortIceInstall(host);
          expect(state.corp.credits).toBe(16);
          expect(state.corp.servers.find(({ id }) => id === "rd")!.ice[matches ? 0 : 1]).toBe(second);
          expect(state.cardInstances[second]!.zone).toEqual({ side: "corp", zone: "serverIce", serverId: "rd" });
          expect(state.corp.hq).not.toContain(second);
          expect(state.corp.servers.find(({ id }) => id === "hq")!.ice).toContain(f.source);
          expect(state.pendingChoice).toBeUndefined();
        }
      }
  },
);
