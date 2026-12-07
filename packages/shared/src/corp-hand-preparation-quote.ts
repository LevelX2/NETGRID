import type { CorpInstalledDrawQuote } from "./corp-installed-draw-quote";
/** Actor-private conditional installation/rez facts; no future action identifiers. */
export type CorpHandPreparationQuote = {
  schemaVersion: 1;
  actionId: string;
  stateVersion: number;
  sourceCardInstanceId: string;
  sourceDefinitionId: number;
  assumption: "after_install_and_normal_rez_before_activation";
} & (
  | {
      complete: false;
      reason:
        | "installation_response_required"
        | "rez_unavailable"
        | "rez_response_required";
    }
  | {
      complete: true;
      serverId: string;
      installCost: { clicks: number; credits: number };
      rezCredits: number;
      creditsAfterPreparation: number;
      generalCreditsAfterPreparation: number;
      clicksAfterPreparation: number;
      handCountAfterPreparation: number;
      handLimitAfterPreparation: number;
      rdCountAfterPreparation: number;
      netHandGain: number;
      draw: CorpInstalledDrawQuote;
    }
);
