import { describe, expect, it } from "vitest";
import {
  actionNeedsRegionReplacementConfirmation,
  actionHasAbility,
  isDataFortReclamationInstallPayload,
  isDataFortReclamationRezPayload,
  isExposeOutermostIceEachDataFortPayload,
  isExposeServerCardPayload,
  isSecurityPurgePayload,
  payloadAbilityId,
  payloadHasAbility,
  payloadRandomRoll,
} from "./action-payload";

describe("action payload ability compatibility", () => {
  it("prefers stable abilityId over legacy release payload fields", () => {
    const payload = {
      abilityId: "stable_program_install_action_bundle",
      v1922RunnerEventAbility: "legacy_program_install_action_bundle",
    };
    expect(payloadAbilityId(payload)).toBe("stable_program_install_action_bundle");
    expect(actionHasAbility({ payload }, payload.abilityId)).toBe(true);
    expect(actionHasAbility({ payload }, payload.v1922RunnerEventAbility)).toBe(false);
  });

  it("keeps legacy payload fields and hidden-zone actions as fallback", () => {
    expect(
      actionHasAbility(
        {
          payload: {
            v1917AssetAbility: "rescheduler_hq_shuffle_draw",
          },
        },
        "rescheduler_hq_shuffle_draw",
      ),
    ).toBe(true);
    expect(
      payloadAbilityId({ hiddenZoneAction: "v1911_expose_server_card" }),
    ).toBe("v1911_expose_server_card");
  });

  it("keeps legacy agenda ability and random roll fields behind helper fallbacks", () => {
    expect(
      payloadHasAbility(
        { agendaAbility: "v1922_security_purge" },
        "v1922_security_purge",
      ),
    ).toBe(true);
    expect(
      payloadRandomRoll({
        amounts: { randomRoll: 6 },
        v1921DieRoll: 1,
      }),
    ).toBe(6);
    expect(payloadRandomRoll({ v1921DieRoll: 4 })).toBe(4);
  });

  it("exposes semantic UI predicates for release-legacy payload details", () => {
    expect(
      isDataFortReclamationInstallPayload({
        hiddenZoneAction: "v1922_data_fort_reclamation_install_sequence",
      }),
    ).toBe(true);
    expect(
      isDataFortReclamationRezPayload({
        hiddenZoneAction: "v1922_data_fort_reclamation_rez_sequence",
      }),
    ).toBe(true);
    expect(
      isExposeServerCardPayload({
        hiddenZoneAction: "v1911_expose_server_card",
      }),
    ).toBe(true);
    expect(
      isExposeOutermostIceEachDataFortPayload({
        hiddenZoneAction: "v1911_expose_outermost_ice_each_data_fort",
      }),
    ).toBe(true);
    expect(
      isSecurityPurgePayload({ agendaAbility: "v1922_security_purge" }),
    ).toBe(true);
    expect(isSecurityPurgePayload({ agendaAbility: "agenda_purge" })).toBe(
      true,
    );
  });

  it("requires confirmation for flagged Corp region replacements only", () => {
    expect(
      actionNeedsRegionReplacementConfirmation({
        side: "corp",
        type: "install_card",
        payload: { regionReplacementWarning: true },
      }),
    ).toBe(true);
    expect(
      actionNeedsRegionReplacementConfirmation({
        side: "runner",
        type: "install_card",
        payload: { regionReplacementWarning: true },
      }),
    ).toBe(false);
    expect(
      actionNeedsRegionReplacementConfirmation({
        side: "corp",
        type: "install_card",
        payload: {},
      }),
    ).toBe(false);
  });
});
