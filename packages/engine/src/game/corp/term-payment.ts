/** Shares the installed-ICE lifecycle's payment semantics with side-safe planners.
 * A missed payment extends the term. It does not create negative credits. */
export function quoteCorpTermPayment(credits: number, term: number) {
  if (
    !Number.isSafeInteger(credits) ||
    credits < 0 ||
    !Number.isSafeInteger(term) ||
    term <= 0
  )
    throw new Error("invalid_term_payment");
  const due = 2;
  const paid = credits >= due;
  return {
    due,
    creditsAfter: paid ? credits - due : credits,
    termAfter: term + (paid ? -1 : 1),
    paid,
  };
}
