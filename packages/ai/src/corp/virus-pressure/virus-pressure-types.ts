export type CorpVirusPressureSignal = {
  pressureId: string;
  actionId: string;
  stateVersion: number;
  /** Total price, including later forfeitures. */
  actionCost: number;
  minimumClicks?: number;
  opensScore?: {
    agendaId: string;
    serverId: string;
    wins: boolean;
    points: number;
  };
  drawRoute?: import("@netgrid/shared").CorpVirusRemovalQuote;
  fundingNeedId?: string;
  virusCounters: number;
  /** Measurements before Oldboy's admission and ranking. */
  scope?: import("./corp-purge-impact").CorpPurgeScope;
  impactValue: number;
  critical: boolean;
  purgeUseful: boolean;
  /** Requires our own marker choice before it takes effect. */
  selectiveDrawRescue?: true;
  removesMandatoryDrawShortfall?: true;
  evidenceCode: string;
};

export type VirusState = { kind: "virus"; signal: CorpVirusPressureSignal };
