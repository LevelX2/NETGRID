import { analyse } from "./analyse.mts";
const { report, windows, check } = analyse();
console.log(JSON.stringify(report, null, 2));
for (const key of process.argv.slice(2)) {
  const match = [...windows, ...check].find((r) => r.id + "/" + r.index === key);
  if (!match) throw Error("missing agenda window " + key);
  console.log(JSON.stringify(match, null, 2));
}
