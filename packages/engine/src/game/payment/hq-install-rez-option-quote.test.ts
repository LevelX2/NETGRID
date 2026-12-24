import type { CardInstanceId } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { createGameAfterSetup } from "../../index";
import { projectInstalledCorpSequenceRezPayment } from "./corp-rez-cost";

describe("Data Fort Reclamation sequence rez payment projection", () => {
  it("fails closed for variable-rez ICE without reconstructing a fixed cost", () => {
    const state = createGameAfterSetup({
      seed: "data-fort-variable-rez-projection",
    });
    const cardId = state.corp.hq[0] as CardInstanceId;
    state.corp.hq = state.corp.hq.filter((id) => id !== cardId);
    state.corp.servers.push({
      id: "r1",
      kind: "remote",
      label: "Remote 1",
      ice: [cardId],
      root: [],
    });
    state.cardInstances[cardId] = {
      ...state.cardInstances[cardId]!,
      definitionId: 71,
      owner: "corp",
      controller: "corp",
      faceup: false,
      rezzed: false,
      zone: { side: "corp", zone: "serverIce", serverId: "r1" },
    };

    expect(projectInstalledCorpSequenceRezPayment(state, cardId, 10)).toEqual({
      complete: false,
    });
  });

  it("quotes installed central ICE for shared preparation payments", () => {
    const state = createGameAfterSetup({
      seed: "data-fort-central-rez-projection",
    });
    const cardId = state.corp.hq[0] as CardInstanceId;
    state.corp.hq = state.corp.hq.filter((id) => id !== cardId);
    const hq = state.corp.servers.find((server) => server.id === "hq");
    if (!hq) throw new Error("Missing HQ");
    hq.ice.push(cardId);
    state.cardInstances[cardId] = {
      ...state.cardInstances[cardId]!,
      definitionId: 589,
      owner: "corp",
      controller: "corp",
      faceup: false,
      rezzed: false,
      zone: { side: "corp", zone: "serverIce", serverId: "hq" },
    };

    expect(
      projectInstalledCorpSequenceRezPayment(state, cardId, 10),
    ).toMatchObject({
      complete: true,
      cardType: "ice",
      baseCredits: 3,
      finalCredits: 3,
      temporaryCreditsApplied: 3,
      regularCreditsRequired: 0,
      affordable: true,
    });
    for (const regular of [0, 1]) {
      state.corp.credits = regular;
      const before = structuredClone(state);
      expect(projectInstalledCorpSequenceRezPayment(state, cardId, 2)).toMatchObject({
        complete: true,
        finalCredits: 3,
        temporaryCreditsApplied: 2,
        regularCreditsRequired: 1,
        affordable: regular === 1,
      });
      expect(state).toEqual(before);
    }

  });
});
