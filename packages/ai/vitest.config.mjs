import path from "node:path";
import { testEnvironment } from "../../scripts/lib/job-environment.mjs";

export default {
  test: {
    env:
      process.argv[2] === "list"
        ? {}
        : testEnvironment(path.resolve(import.meta.dirname, "../..")),
  },
};
