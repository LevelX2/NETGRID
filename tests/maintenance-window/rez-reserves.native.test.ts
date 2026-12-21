import { describe, expect, it } from "vitest";
import { cardDefinitionId } from "../../packages/cards/src/index";
import { authoredCardSpecByDefinitionId } from "../../packages/cards/src/editor/index";
import { createRuntimeCardSnapshot } from "../../packages/catalog/src/index";

describe("canonical normal ICE rez reserve cards", () => {
  it("keeps the original bilingual score reserve, common 4/2 values and normal publication", () => {
    const s = authoredCardSpecByDefinitionId(cardDefinitionId(656))!;
    expect(s.identity.title).toBe("On Standby");
    expect(s.text?.localizations?.de?.title).toBe("Auf Abruf");
    expect(s.engine.lifecycle?.on_score).toMatchObject([
      { kind: "add_hosted_credits", target: "source", amount: 5 },
    ]);
    expect(s.engine.characteristics.numeric).toMatchObject({
      advancementRequirement: 4,
      agendaPoints: 2,
    });
    expect(s.engine.restrictedHostedCreditSource).toMatchObject({
      availability: "corp_scored",
      usableFor: ["rez_ice"],
      onEmpty: "retain",
      spendPolicy: "automatic_scoring_order",
    });
    expect(s.printings[0]).toMatchObject({
      setId: "maintenance-window",
      rarity: "common",
    });
    expect(s.publication.status).toBe("active");
  });
  it("binds the non-unique Old Server Rack, its free rez and its ICE-only reserve", () => {
    const s = authoredCardSpecByDefinitionId(cardDefinitionId(657))!;
    expect(s.identity.title).toBe("Old Server Rack");
    expect(s.text?.localizations?.de?.title).toBe("Altes Serverrack");
    expect(s.engine.characteristics.numeric).toMatchObject({
      rezCost: 0,
      trashCost: 3,
    });
    expect(s.engine.unique).toBeUndefined();
    expect(s.engine.lifecycle?.on_rez).toEqual([
      {
        kind: "add_hosted_credits",
        target: "source",
        amount: 3,
        visibility: "public",
      },
    ]);
    expect(s.engine.restrictedHostedCreditSource).toMatchObject({
      availability: "corp_rezzed_root",
      usableFor: ["rez_ice"],
      onEmpty: "trash_source",
    });
    const normal = createRuntimeCardSnapshot({ excludedSetIds: ["testset"] });
    expect(
      normal.cards
        .filter((c) => [656, 657].includes(c.catalogCardId))
        .map((c) => c.catalogCardId),
    ).toEqual([656, 657]);
  });
});
