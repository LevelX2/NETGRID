export type RunnerInstalledAgendaScoreSignal = {
  sourceCardInstanceId: string;
  actionId: string;
  observedAtStateVersion: number;
  agendaPoints: number;
  winningSources: string[];
  evidenceCode: string;
};

export type InstalledAgendaScoreState = {
  kind: "installed_agenda_score";
  phase: "score_installed_agenda";
  signal: RunnerInstalledAgendaScoreSignal;
};
