import { fixture as exchangeFixture } from "../module-swap/fixture";
export {
  apply,
  install,
  swap,
  swaps,
  moveRunnerCardCopyToGrip,
} from "../module-swap/fixture";

export function fixture(returnId = 226, targetId = 266, iceTitle = "Hunter") {
  const { event, ...rest } = exchangeFixture(returnId, targetId, iceTitle, 716);
  return { ...rest, source: event };
}
