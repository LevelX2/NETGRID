import { spawnSync } from "node:child_process";

const pnpm = process.env.npm_execpath;
if (!pnpm) throw new Error("Run the workspace tests with pnpm test.");

const suites = [
  ["Test discovery", ["run", "check:test-discovery"]],
  [
    "Package tests",
    ["-r", "--filter", "!netgrid-app", "--no-bail", "--if-present", "test"],
  ],
  ["Root tests", ["run", "test:root"]],
];
const failures = [];
for (const [label, args] of suites) {
  const result = spawnSync(process.execPath, [pnpm, ...args], {
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  if (result.signal)
    throw new Error(`${label} interrupted by ${result.signal}`);
  if (result.status !== 0) failures.push(label);
}
if (failures.length > 0) {
  console.error(`Failed test groups: ${failures.join(", ")}`);
  process.exitCode = 1;
}
