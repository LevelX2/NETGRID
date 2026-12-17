import type { LegalAction } from "@netgrid/shared";

export function runnerConnectionProgrammePublicContext(action:LegalAction) {
  const p=action.payload;
  if (!p) return {};
  const result:Record<string,string|number>={};
  if (typeof p.distinctFortRunProgrammeStage==="string" &&
      typeof p.sourceDefinitionId==="number") {
    result.distinctFortRunProgrammeStage=p.distinctFortRunProgrammeStage;
    result.runnerConnectionProgrammeDefinitionId=p.sourceDefinitionId;
    for (const key of ["distinctFortRunRemaining","distinctFortRunForfeited","distinctFortRunOrdinal"] as const) {
      if (typeof p[key]==="number") result[key]=p[key];
    }
    if (typeof p.distinctFortRunServerId==="string") result.distinctFortRunServerId=p.distinctFortRunServerId;
  }
  if (typeof p.runnerConnectionProgrammeDefinitionId==="number") {
    result.runnerConnectionProgrammeDefinitionId=p.runnerConnectionProgrammeDefinitionId;
    if (typeof p.runnerConnectionUpkeepMode==="string") result.runnerConnectionUpkeepMode=p.runnerConnectionUpkeepMode;
    for(const key of ["runnerConnectionUpkeepIncome","runnerConnectionUpkeepCount","runnerConnectionUpkeepTrashedDefinitionId"] as const)
      if (typeof p[key]==="number") result[key]=p[key];
  }
  return result;
}
