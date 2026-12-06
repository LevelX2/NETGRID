import {
  corpFixture,
  toRunner,
  runRemote,
  apply,
  offer,
} from "../repair-reactive-group/fixture";
import {
  exactHq,
  emptyRdToFaceupArchives,
} from "../repair-reactive-group/ai-fixture";
export const matches = new Set<string>();
export function recoveryFixture(credits = 1, rdCount = 1, copies = 1) {
  const f = corpFixture([...Array<number>(copies).fill(675), 674]);
  const source = f.installed[675]![0]!,
    target = f.installed[674]![0]!;
  matches.add(f.state.matchId);
  exactHq(f.state, []);
  emptyRdToFaceupArchives(f.state);
  const remaining = f.state.corp.archives
    .filter((id) => f.state.cardInstances[id]!.definitionId === 635)
    .slice(0, rdCount);
  // Larger safe horizons may use other known non-agendas; their identities are not AI inputs.
  for (const id of f.state.corp.archives)
    if (remaining.length < rdCount && !remaining.includes(id))
      remaining.push(id);
  f.state.corp.archives = f.state.corp.archives.filter(
    (id) => !remaining.includes(id),
  );
  f.state.corp.rd.push(...remaining);
  for (const id of remaining)
    Object.assign(f.state.cardInstances[id]!, {
      zone: { side: "corp", zone: "rd" },
      faceup: false,
      rezzed: false,
    });
  f.state.corp.credits = credits;
  let state = runRemote(toRunner(f.state), target);
  state = apply(
    state,
    offer(state, "runner", (a) => a.type === "trash_accessed_card"),
  );
  return { state, source, target, sources: f.installed[675]! };
}
