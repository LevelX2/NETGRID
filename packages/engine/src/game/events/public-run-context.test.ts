import type { GameState, LegalAction } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { applyPublicRunContinuationContext } from "./public-run-context";

describe("public subroutine payment context", () => {
  it.each([0, 2])(
    "keeps an ordinary continue-run payment of %s out of modal choice projection",
    (amount) => {
      const state = {
        corp: { servers: [{ id: "rd", name: "R&D", ice: [], root: [] }] },
        ...(amount > 0
          ? {
              run: {
                attackedServerId: "rd",
                position: { kind: "ice", iceIndex: 0 },
              },
            }
          : {}),
      } as unknown as GameState;
      const action = {
        type: "continue_run",
        payload: {
          sourceDefinitionId: 642,
          payOrEndRunSubroutinePayment: amount,
        },
      } as unknown as LegalAction;
      const context: Record<string, unknown> = {};
      applyPublicRunContinuationContext(state, action, context);
      expect(context.result).toBe(amount > 0 ? "continued" : "ended");
      expect(context).not.toHaveProperty("subroutineIndex");
      expect(context).not.toHaveProperty("subroutineModeSelected");
      expect(context).not.toHaveProperty("payOrEndRunSubroutinePayment");
    },
  );

  it.each([0, 2])(
    "keeps the exact binding of a modal payment choice of %s",
    (amount) => {
      const action = {
        type: "resolve_choice",
        payload: {
          sourceDefinitionId: 659,
          subroutineIndex: 0,
          payOrEndRunSubroutinePayment: amount,
        },
      } as unknown as LegalAction;
      const context: Record<string, unknown> = {};
      applyPublicRunContinuationContext({} as GameState, action, context);
      expect(context).toEqual(action.payload);
    },
  );

  it.each(["sourceDefinitionId", "subroutineIndex"] as const)(
    "rejects a real modal payment choice without %s",
    (missingField) => {
      const action = {
        type: "resolve_choice",
        payload: {
          sourceDefinitionId: 659,
          subroutineIndex: 0,
          payOrEndRunSubroutinePayment: 2,
        },
      } as unknown as LegalAction;
      delete action.payload![missingField];
      expect(() =>
        applyPublicRunContinuationContext({} as GameState, action, {}),
      ).toThrow("public_subroutine_mode_binding_missing");
    },
  );
});
