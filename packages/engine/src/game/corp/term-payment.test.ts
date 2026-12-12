import { describe, expect, it } from "vitest";
import { quoteCorpTermPayment } from "./term-payment";

describe("term payment", () => {
  it("charges each installed ICE in order and extends only unpaid terms", () => {
    const paid = quoteCorpTermPayment(3, 1);
    expect(paid).toEqual({ due: 2, paid: true, creditsAfter: 1, termAfter: 0 });
    expect(quoteCorpTermPayment(paid.creditsAfter, 3)).toEqual({
      due: 2,
      paid: false,
      creditsAfter: 1,
      termAfter: 4,
    });
  });
  it.each([
    [-1, 1],
    [0, 0],
    [1, 1.5],
  ])("rejects invalid credits %i or term %i", (credits, term) => {
    expect(() => quoteCorpTermPayment(credits, term)).toThrow(
      "invalid_term_payment",
    );
  });
});
