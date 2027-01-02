import { describe, expect, it } from "vitest";

import {
  allocateCorpCentralDefense,
  corpCentralDefenseHqAgendaExposureIsDeadline,
  type CorpCentralDefenseAllocationInput,
  type CorpCentralDefenseFacts,
} from "../corp/defense/corp-central-defense-allocation.js";

function central(
  serverId: "hq" | "rd",
  overrides: Partial<CorpCentralDefenseFacts> = {},
): CorpCentralDefenseFacts {
  return {
    serverId,
    factsKnown: true,
    threat: "material",
    installedIceCount: 0,
    access: {
      successfulAccessProbability: { numerator: 1, denominator: 1 },
      accessibleCardCount: 1,
      isMultiaccess: false,
      recentRunOrAccessEvents: 0,
      recentSuccessfulAccessRunnerTurns: 0,
      serverBoundEffectIds: [],
    },
    cards: {
      populationCardCount: 5,
      agendaCardCount: 1,
      agendaPointValue: 1,
      importantTrashableCardCount: 0,
    },
    ...overrides,
  };
}

function input(
  hq = central("hq"),
  rd = central("rd"),
): CorpCentralDefenseAllocationInput {
  return {
    observedAtStateVersion: 17,
    turnKey: "corp:4",
    hq,
    rd,
  };
}

describe("allocateCorpCentralDefense", () => {
  it("prioritizes a certain terminal packet over a merely possible one, never through a stopped access", () => {
    const hq = central("hq", {
      threat: "terminal",
      cards: {
        populationCardCount: 4,
        agendaCardCount: 2,
        agendaPointValue: 2,
        importantTrashableCardCount: 0,
      },
    });
    const rd = central("rd", {
      threat: "terminal",
      cards: {
        populationCardCount: 4,
        agendaCardCount: 2,
        agendaPointValue: 6,
        importantTrashableCardCount: 0,
      },
    });
    const assured = {
      ...hq,
      access: {
        ...hq.access,
        accessibleCardCount: 3,
        isMultiaccess: true,
        guaranteedTerminalSample: true,
      },
    };
    const possible = {
      ...rd,
      access: {
        ...rd.access,
        accessibleCardCount: 2,
        isMultiaccess: true,
        guaranteedTerminalSample: false,
      },
    };
    expect(allocateCorpCentralDefense(input(assured, possible))).toMatchObject({
      status: "known",
      selectedServerId: "hq",
      canonicalNearTieCandidateServerIds: [],
      evidence: {
        hq: { guaranteedTerminalAccess: true },
        rd: { guaranteedTerminalAccess: false },
      },
    });
    const blocked = {
      ...assured,
      access: {
        ...assured.access,
        successfulAccessProbability: { numerator: 0, denominator: 1 },
      },
    };
    expect(allocateCorpCentralDefense(input(blocked, possible))).toMatchObject({
      status: "known",
      selectedServerId: "rd",
      evidence: {
        hq: {
          guaranteedTerminalAccess: false,
          expectedAgendaLoss: { numerator: 0, denominator: 1 },
        },
      },
    });
    const limited = {
      ...assured,
      access: {
        ...assured.access,
        accessibleCardCount: 2,
        guaranteedTerminalSample: false,
      },
    };
    expect(allocateCorpCentralDefense(input(limited, possible))).toMatchObject({
      status: "known",
      selectedServerId: "rd",
    });
  });

  it("prefers HQ when its exact agenda density has the larger expected loss", () => {
    const result = allocateCorpCentralDefense(
      input(
        central("hq", {
          cards: {
            populationCardCount: 5,
            agendaCardCount: 2,
            agendaPointValue: 4,
            importantTrashableCardCount: 0,
          },
        }),
        central("rd", {
          cards: {
            populationCardCount: 10,
            agendaCardCount: 1,
            agendaPointValue: 1,
            importantTrashableCardCount: 0,
          },
        }),
      ),
    );
    expect(result).toMatchObject({ status: "known", selectedServerId: "hq" });
  });

  it("accounts for important trashable HQ cards after agenda loss", () => {
    const result = allocateCorpCentralDefense(
      input(
        central("hq", {
          cards: {
            populationCardCount: 5,
            agendaCardCount: 1,
            agendaPointValue: 1,
            importantTrashableCardCount: 2,
          },
        }),
        central("rd", {
          cards: {
            populationCardCount: 5,
            agendaCardCount: 1,
            agendaPointValue: 1,
            importantTrashableCardCount: 0,
          },
        }),
      ),
    );
    expect(result).toMatchObject({ status: "known", selectedServerId: "hq" });
  });

  it("lets exact R&D multiaccess win a comparable central allocation", () => {
    const result = allocateCorpCentralDefense(
      input(
        central("hq"),
        central("rd", {
          access: {
            successfulAccessProbability: { numerator: 1, denominator: 1 },
            accessibleCardCount: 2,
            isMultiaccess: true,
            recentRunOrAccessEvents: 1,
            recentSuccessfulAccessRunnerTurns: 1,
            serverBoundEffectIds: ["effect:rd-dig"],
          },
        }),
      ),
    );
    expect(result).toMatchObject({ status: "known", selectedServerId: "rd" });
  });

  it("keeps current access to a populated central ahead of historical empty-server pressure", () => {
    const hq = central("hq", { threat: "none" });
    const rd = central("rd", { threat: "none" });
    const result = allocateCorpCentralDefense(
      input(
        {
          ...hq,
          access: {
            ...hq.access,
            successfulAccessProbability: { numerator: 0, denominator: 1 },
          },
        },
        {
          ...rd,
          access: {
            ...rd.access,
            accessibleCardCount: 3,
            isMultiaccess: true,
            recentRunOrAccessEvents: 3,
            recentSuccessfulAccessRunnerTurns: 2,
          },
          cards: {
            populationCardCount: 0,
            agendaCardCount: 0,
            agendaPointValue: 0,
            importantTrashableCardCount: 0,
          },
        },
      ),
    );
    expect(result).toMatchObject({
      status: "known",
      selectedServerId: "hq",
      canonicalNearTieCandidateServerIds: [],
    });
  });

  it("keeps pressured HQ agenda exposure as a score deadline even when R&D wins allocation", () => {
    const pressured = allocateCorpCentralDefense(
      input(
        central("hq", {
          access: {
            successfulAccessProbability: { numerator: 1, denominator: 1 },
            accessibleCardCount: 1,
            isMultiaccess: false,
            recentRunOrAccessEvents: 2,
            recentSuccessfulAccessRunnerTurns: 1,
            serverBoundEffectIds: [],
          },
        }),
        central("rd", {
          access: {
            successfulAccessProbability: { numerator: 1, denominator: 1 },
            accessibleCardCount: 3,
            isMultiaccess: true,
            recentRunOrAccessEvents: 3,
            recentSuccessfulAccessRunnerTurns: 2,
            serverBoundEffectIds: ["effect:rd-dig"],
          },
        }),
      ),
    );
    const unpressured = allocateCorpCentralDefense(input());

    expect(pressured).toMatchObject({
      status: "known",
      selectedServerId: "rd",
    });
    expect(corpCentralDefenseHqAgendaExposureIsDeadline(pressured)).toBe(true);
    expect(corpCentralDefenseHqAgendaExposureIsDeadline(unpressured)).toBe(
      false,
    );
    expect(
      corpCentralDefenseHqAgendaExposureIsDeadline({
        status: "unknown",
        reason: "incomplete_or_invalid_facts",
      }),
    ).toBe(false);
  });

  it("keeps real agenda loss ahead of non-terminal multiaccess pressure", () => {
    const result = allocateCorpCentralDefense(
      input(
        central("hq", {
          threat: "material",
          cards: {
            populationCardCount: 5,
            agendaCardCount: 2,
            agendaPointValue: 4,
            importantTrashableCardCount: 0,
          },
        }),
        central("rd", {
          threat: "acute",
          access: {
            successfulAccessProbability: { numerator: 1, denominator: 1 },
            accessibleCardCount: 3,
            isMultiaccess: true,
            recentRunOrAccessEvents: 3,
            recentSuccessfulAccessRunnerTurns: 2,
            serverBoundEffectIds: ["effect:rd-dig"],
          },
          cards: {
            populationCardCount: 10,
            agendaCardCount: 0,
            agendaPointValue: 0,
            importantTrashableCardCount: 0,
          },
        }),
      ),
    );
    expect(result).toMatchObject({
      status: "known",
      selectedServerId: "hq",
      canonicalNearTieCandidateServerIds: [],
    });
  });

  it("covers a naked agenda-bearing HQ before adding another non-terminal R&D layer", () => {
    const result = allocateCorpCentralDefense(
      input(
        central("hq", {
          installedIceCount: 0,
          cards: {
            populationCardCount: 6,
            agendaCardCount: 1,
            agendaPointValue: 2,
            importantTrashableCardCount: 0,
          },
        }),
        central("rd", {
          installedIceCount: 2,
          access: {
            successfulAccessProbability: { numerator: 1, denominator: 1 },
            accessibleCardCount: 2,
            isMultiaccess: true,
            recentRunOrAccessEvents: 3,
            recentSuccessfulAccessRunnerTurns: 2,
            serverBoundEffectIds: ["effect:rd-dig"],
          },
          cards: {
            populationCardCount: 6,
            agendaCardCount: 2,
            agendaPointValue: 4,
            importantTrashableCardCount: 0,
          },
        }),
      ),
    );

    expect(result).toMatchObject({
      status: "known",
      selectedServerId: "hq",
      canonicalNearTieCandidateServerIds: [],
      evidence: {
        hq: { installedIceCount: 0 },
        rd: { installedIceCount: 2 },
      },
    });
  });

  it("applies first agenda coverage symmetrically to a naked R&D", () => {
    const result = allocateCorpCentralDefense(
      input(
        central("hq", {
          installedIceCount: 2,
          cards: {
            populationCardCount: 2,
            agendaCardCount: 1,
            agendaPointValue: 2,
            importantTrashableCardCount: 0,
          },
        }),
        central("rd", {
          installedIceCount: 0,
          cards: {
            populationCardCount: 8,
            agendaCardCount: 1,
            agendaPointValue: 1,
            importantTrashableCardCount: 0,
          },
        }),
      ),
    );

    expect(result).toMatchObject({
      status: "known",
      selectedServerId: "rd",
      canonicalNearTieCandidateServerIds: [],
    });
  });

  it("keeps terminal danger ahead of first-coverage diversification", () => {
    const result = allocateCorpCentralDefense(
      input(
        central("hq", { installedIceCount: 0 }),
        central("rd", {
          installedIceCount: 2,
          threat: "terminal",
        }),
      ),
    );

    expect(result).toMatchObject({ status: "known", selectedServerId: "rd" });
  });

  it("does not reserve first coverage for an agenda-free central", () => {
    const result = allocateCorpCentralDefense(
      input(
        central("hq", {
          installedIceCount: 0,
          threat: "none",
          cards: {
            populationCardCount: 5,
            agendaCardCount: 0,
            agendaPointValue: 0,
            importantTrashableCardCount: 0,
          },
        }),
        central("rd", { installedIceCount: 2 }),
      ),
    );

    expect(result).toMatchObject({ status: "known", selectedServerId: "rd" });
  });

  it("offers one bounded HQ bluff only for the authorized five-card, one-agenda case", () => {
    const result = allocateCorpCentralDefense({
      ...input(
        central("hq"),
        central("rd", {
          access: {
            successfulAccessProbability: { numerator: 1, denominator: 1 },
            accessibleCardCount: 2,
            isMultiaccess: true,
            recentRunOrAccessEvents: 2,
            recentSuccessfulAccessRunnerTurns: 2,
            serverBoundEffectIds: ["effect:rd-dig"],
          },
        }),
      ),
      hqHoldCadence: {
        status: "available",
        receiptId: "receipt:bluff",
        turnKey: "corp:4",
        factsStateVersion: 17,
      },
    });
    expect(result).toMatchObject({
      status: "known",
      selectedServerId: "rd",
      canonicalNearTieCandidateServerIds: [],
      hqHold: { status: "eligible_once", receiptId: "receipt:bluff" },
    });
  });

  it("keeps an eligible one-use HQ hold pending behind near-tie randomization", () => {
    const result = allocateCorpCentralDefense({
      ...input(
        central("hq"),
        central("rd", {
          access: {
            successfulAccessProbability: { numerator: 1, denominator: 1 },
            accessibleCardCount: 2,
            isMultiaccess: true,
            recentRunOrAccessEvents: 1,
            recentSuccessfulAccessRunnerTurns: 1,
            serverBoundEffectIds: ["effect:rd-dig"],
          },
          cards: {
            populationCardCount: 10,
            agendaCardCount: 1,
            agendaPointValue: 1,
            importantTrashableCardCount: 0,
          },
        }),
      ),
      hqHoldCadence: {
        status: "available",
        receiptId: "receipt:near-tie-bluff",
        turnKey: "corp:4",
        factsStateVersion: 17,
      },
    });

    expect(result).toMatchObject({
      status: "known",
      selectedServerId: "rd",
      canonicalNearTieCandidateServerIds: ["hq", "rd"],
      hqHold: {
        status: "eligible_once",
        receiptId: "receipt:near-tie-bluff",
      },
    });
  });

  it("never offers the hold for terminal, multiaccess, multiple-agenda, or important-trashable HQ facts", () => {
    for (const hq of [
      central("hq", { threat: "terminal" }),
      central("hq", {
        access: {
          successfulAccessProbability: { numerator: 1, denominator: 1 },
          accessibleCardCount: 2,
          isMultiaccess: true,
          recentRunOrAccessEvents: 0,
          recentSuccessfulAccessRunnerTurns: 0,
          serverBoundEffectIds: [],
        },
      }),
      central("hq", {
        cards: {
          populationCardCount: 5,
          agendaCardCount: 2,
          agendaPointValue: 1,
          importantTrashableCardCount: 0,
        },
      }),
      central("hq", {
        cards: {
          populationCardCount: 5,
          agendaCardCount: 1,
          agendaPointValue: 1,
          importantTrashableCardCount: 1,
        },
      }),
    ]) {
      const result = allocateCorpCentralDefense({
        ...input(
          hq,
          central("rd", {
            access: {
              successfulAccessProbability: { numerator: 1, denominator: 1 },
              accessibleCardCount: 2,
              isMultiaccess: true,
              recentRunOrAccessEvents: 2,
              recentSuccessfulAccessRunnerTurns: 2,
              serverBoundEffectIds: ["effect:rd-dig"],
            },
          }),
        ),
        hqHoldCadence: {
          status: "available",
          receiptId: "receipt:bluff",
          turnKey: "corp:4",
          factsStateVersion: 17,
        },
      });
      expect(result).toMatchObject({
        status: "known",
        hqHold: { status: "ineligible" },
      });
    }
  });

  it("blocks a repeated hold through the resident consumed receipt", () => {
    const result = allocateCorpCentralDefense({
      ...input(),
      hqHoldCadence: {
        status: "consumed",
        receiptId: "receipt:bluff",
        turnKey: "corp:2",
        factsStateVersion: 16,
      },
    });
    expect(result).toMatchObject({
      status: "known",
      hqHold: { status: "consumed", receiptId: "receipt:bluff" },
    });
  });

  it("fails closed for unknown central facts", () => {
    const result = allocateCorpCentralDefense(
      input(central("hq", { factsKnown: false })),
    );
    expect(result).toEqual({
      status: "unknown",
      reason: "incomplete_or_invalid_facts",
    });
  });

  it("returns canonical candidates for an exact fully-known tie", () => {
    const result = allocateCorpCentralDefense(input());
    expect(result).toMatchObject({
      status: "known",
      canonicalNearTieCandidateServerIds: ["hq", "rd"],
    });
  });

  it("returns canonical candidates for exact loss projections inside the 80% near-tie band", () => {
    const result = allocateCorpCentralDefense(
      input(
        central("hq"),
        central("rd", {
          cards: {
            populationCardCount: 4,
            agendaCardCount: 1,
            agendaPointValue: 1,
            importantTrashableCardCount: 0,
          },
        }),
      ),
    );
    expect(result).toMatchObject({
      status: "known",
      selectedServerId: "rd",
      canonicalNearTieCandidateServerIds: ["hq", "rd"],
    });
  });

  it("does not randomize materially different exact loss projections", () => {
    const result = allocateCorpCentralDefense(
      input(
        central("hq"),
        central("rd", {
          cards: {
            populationCardCount: 2,
            agendaCardCount: 1,
            agendaPointValue: 1,
            importantTrashableCardCount: 0,
          },
        }),
      ),
    );
    expect(result).toMatchObject({
      status: "known",
      selectedServerId: "rd",
      canonicalNearTieCandidateServerIds: [],
    });
  });

  it("fails closed for stale available cadence evidence", () => {
    const result = allocateCorpCentralDefense({
      ...input(),
      hqHoldCadence: {
        status: "available",
        receiptId: "receipt:bluff",
        turnKey: "corp:4",
        factsStateVersion: 16,
      },
    });
    expect(result).toEqual({
      status: "unknown",
      reason: "incomplete_or_invalid_facts",
    });
  });
});
