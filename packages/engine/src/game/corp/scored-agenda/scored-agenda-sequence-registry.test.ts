import { describe, expect, it } from "vitest";
import { findScoredAgendaSequenceChoiceResolver } from "./scored-agenda-sequence-registry";

describe("scored agenda sequence registry", () => {
  it("routes each sequence choice kind to its own resolver", () => {
    const sources = [
      "card_implementation.scored_agenda_free_rez:priority_agenda:8",
      "card_implementation_primitive.score_install_hq_cards_into_new_remote_then_rez:data_fort_agenda:8",
      "card_implementation_primitive.score_install_hq_cards_into_new_remote_then_rez.rez:data_fort_agenda:r1:10:8",
      "card_implementation.agenda_purge_runner_review:agenda_purge_agenda:ice_1,asset_1:8",
      "card_implementation.agenda_purge_install_targets:agenda_purge_agenda:ice_1,asset_1:8",
    ];

    const ids = sources.map(
      (source) => findScoredAgendaSequenceChoiceResolver(source)?.id,
    );
    expect(ids).not.toContain(undefined);
    expect(new Set(ids).size).toBe(sources.length);
  });

  it("does not route a kind that only shares a prefix", () => {
    expect(
      findScoredAgendaSequenceChoiceResolver(
        "card_implementation.scored_agenda_free_rez_later:priority_agenda:8",
      ),
    ).toBeUndefined();
  });
});
