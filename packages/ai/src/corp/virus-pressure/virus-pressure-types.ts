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
  impactValue: number;
  critical: boolean;
  purgeUseful: boolean;
  removesMandatoryDrawShortfall?: true;
  evidenceCode: string;
};

export type VirusState = { kind: "virus"; signal: CorpVirusPressureSignal };
