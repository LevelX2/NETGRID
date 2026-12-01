import { describe, expect, it } from "vitest";
import { cardDefinitionId } from "../../packages/cards/src/index";
import { authoredCardSpecByDefinitionId } from "../../packages/cards/src/editor/index";
import { createRuntimeCardSnapshot } from "../../packages/catalog/src/index";

describe("canonical normal ICE rez reserve cards", () => {
  it("keeps the original bilingual score reserve, common 4/2 values and normal publication", () => {
    const s = authoredCardSpecByDefinitionId(cardDefinitionId(656))!;
    expect(s.identity.title).toBe("Startup Reserve");
    expect(s.text?.localizations?.de?.title).toBe("Anlaufreserve");
    expect(s.text?.rulesText).toBe(
      "When you score Startup Reserve, put 5 credits from the bank on this agenda.\n\nPay the rez costs of your ice using as many credits from this agenda as possible before using other sources. Use multiple scored Startup Reserves in scoring order, oldest first.",
    );
    expect(s.text?.localizations?.de?.rulesText).toBe(
      "Wenn du Anlaufreserve wertest, lege 5 Credits aus der Bank auf diese Agenda.\n\nBezahle die Rezkosten deiner ICE zuerst mit so vielen Credits von dieser Agenda wie möglich. Verwende mehrere gewertete Anlaufreserven in Wertungsreihenfolge, älteste zuerst.",
    );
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
  it("keeps the original bilingual unique node, normal 2/3 values and additive on-rez loading", () => {
    const s = authoredCardSpecByDefinitionId(cardDefinitionId(657))!;
    expect(s.identity.title).toBe("Reserve Substation");
    expect(s.text?.localizations?.de?.title).toBe("Reservestation");
    expect(s.text?.rulesText).toBe(
      "When you rez Reserve Substation, put 5 credits from the bank on it.\n\nYou may use these credits to pay the rez costs of your ice.\n\nWhen there are no credits left on Reserve Substation, trash it.",
    );
    expect(s.text?.localizations?.de?.rulesText).toBe(
      "Wenn du Reservestation rezzst, lege 5 Credits aus der Bank darauf.\n\nDu darfst diese Credits zum Bezahlen der Rezkosten deiner ICE verwenden.\n\nWenn keine Credits mehr auf Reservestation liegen, trashe diese Karte.",
    );
    expect(s.engine.characteristics.numeric).toMatchObject({
      rezCost: 2,
      trashCost: 3,
    });
    expect(s.engine.unique).toEqual({
      kind: "unique_by_title",
      controller: "corp",
    });
    expect(s.engine.lifecycle?.on_rez).toEqual([
      {
        kind: "add_hosted_credits",
        target: "source",
        amount: 5,
        visibility: "public",
      },
    ]);
    expect(s.engine.restrictedHostedCreditSource).toMatchObject({
      availability: "corp_rezzed_root",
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
