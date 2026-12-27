import type { PublicGameEvent } from "@netgrid/shared";
import { publicCardTitle } from "../../cards/public-card-presentation";
import { cardDefinitionIdValue } from "../../cards/card-definition-id";
import type { ChronicleContext,ChronicleTranslate } from "./types";

export function runnerConnectionProgrammeChronicle(
  event:PublicGameEvent,context:Omit<ChronicleContext,"side"> & {translate:ChronicleTranslate},
):string[] {
  const p=event.publicPayload;
  if (!p.runnerConnectionProgrammeDefinitionId || p.distinctFortRunProgrammeStage === "run_started") return [];
  const title=publicCardTitle(cardDefinitionIdValue(p.runnerConnectionProgrammeDefinitionId),context.cardPresentationsById);
  if (!title) throw Error("runner_connection_programme_chronicle_unbound");
  const t=context.translate;
  const lines:string[]=[];
  if(p.distinctFortRunProgrammeStage==="opened")
    lines.push(t("details.runnerProgrammeOpened",{title}));
  if(p.distinctFortRunProgrammeStage==="forfeited" && typeof p.distinctFortRunForfeited==="number")
    lines.push(t("details.runnerProgrammeForfeited",{title,count:p.distinctFortRunForfeited}));
  if(p.runnerConnectionUpkeepMode==="tag_attempted")
    lines.push(t("details.runnerProgrammeUpkeepTag",{title}));
  if(p.runnerConnectionUpkeepMode==="trashed_connection") {
    const card=publicCardTitle(cardDefinitionIdValue(p.runnerConnectionUpkeepTrashedDefinitionId),context.cardPresentationsById);
    if (!card) throw Error("runner_connection_programme_chronicle_connection_missing");
    lines.push(t("details.runnerProgrammeUpkeepTrash",{title,card}));
  }
  if(typeof p.runnerConnectionUpkeepIncome==="number" && typeof p.runnerConnectionUpkeepCount==="number")
    lines.push(t("details.runnerProgrammeUpkeepIncome",{title,count:p.runnerConnectionUpkeepCount,credits:p.runnerConnectionUpkeepIncome}));
  return lines;
}
