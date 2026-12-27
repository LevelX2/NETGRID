import { matchAdvice } from "../first-blood-advice";

export const runtime = "nodejs";
export async function POST(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ status: "unavailable" }, { headers, status: 400 });
  }
  return Response.json(
    matchAdvice(body, process.env.NETGRID_FIRST_BLOOD_SOFTWARE),
    { headers },
  );
}
