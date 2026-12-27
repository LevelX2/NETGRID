import { cohort } from "./cohort.mts";
import { hash } from "../corp-paired-decks.mts";
const { games, completed, targets, guards } = cohort(Number(process.argv[2]));
const changes = completed.flatMap((g) => g.changes);
console.log(
  JSON.stringify({
    starts: games.length,
    complete: completed.length,
    failed: games.filter((g) => !completed.includes(g)).map((g) => g.start.id),
    commands: completed.reduce((n, g) => n + g.result.actions, 0),
    windows: completed.reduce((n, g) => n + g.windows, 0),
    changes: changes.length,
    operations: changes.filter((c) => c.monetary).length,
    onlyExposure: changes.filter((c) => c.match).length,
    first: targets.map((t) => t.key),
    corp: [...new Set(targets.map((t) => t.corp))],
    agendaChecks: guards.map((t) => t.key),
    digest: hash(games.map((g) => hash(g))),
  }),
);
