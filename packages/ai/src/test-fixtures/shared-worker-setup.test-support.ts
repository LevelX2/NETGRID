import { beforeAll } from "vitest";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";

// Files in a reused worker share module state. Each one starts without the
// plan portfolios that an earlier file has left behind.
beforeAll(() => {
  resetResidentPlanPortfolioMemory();
});
