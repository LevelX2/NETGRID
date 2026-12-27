import type { quoteRunnerPublicityCloseout } from "@netgrid/engine";

export type PublicityProof = NonNullable<
  ReturnType<typeof quoteRunnerPublicityCloseout>
>;

export type RunnerTerminalWinSignal = {
  terminalId: string;
  semanticActionTypes: string[];
  actionIds: string[];
  evidenceCode: string;
} & (
  | {
      terminalCondition:
        | "corp_empty_rd_mandatory_draw"
        | "licensed_rd_last_card"
        | "licensed_encounter_victory"
        | "runner_immediate_agenda_point";
    }
  | {
      terminalCondition: "runner_immediate_bad_publicity";
      proof: PublicityProof;
    }
);

export type TerminalWinState = {
  kind: "terminal_win";
  signal: RunnerTerminalWinSignal;
};
