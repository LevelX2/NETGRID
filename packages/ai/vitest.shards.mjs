import { readFileSync } from "node:fs";
import { configDefaults, defineConfig } from "vitest/config";

const { bundled, aliases } = JSON.parse(
  readFileSync(process.env.NETGRID_AI_TEST_MANIFEST, "utf8"),
);
export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "source",
          exclude: [...configDefaults.exclude, ...bundled],
        },
      },
      {
        test: { name: "bundled", include: bundled },
        resolve: {
          alias: Object.entries(aliases).map(([id, replacement]) => ({
            find: new RegExp("^" + RegExp.escape(id) + "$"),
            replacement,
          })),
        },
      },
    ],
  },
});
