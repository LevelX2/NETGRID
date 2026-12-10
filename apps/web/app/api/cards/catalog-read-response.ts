import { createHash } from "node:crypto";
import { NextResponse } from "next/server";

export function catalogReadResponse(
  request: Request,
  result: { status: number; body: unknown },
): Response {
  if (result.status !== 200)
    return NextResponse.json(result.body, {
      status: result.status,
      headers: { "Cache-Control": "private, no-store" },
    });

  const json = JSON.stringify(result.body);
  const etag = `"${createHash("sha256").update(json).digest("base64url")}"`;
  const headers = {
    "Cache-Control": "private, no-cache",
    "Content-Type": "application/json; charset=utf-8",
    ETag: etag,
  };
  if (
    request.headers
      .get("if-none-match")
      ?.split(",")
      .some((tag) => {
        const validator = tag.trim();
        return validator === "*" || validator.replace(/^W\//, "") === etag;
      })
  ) {
    return new NextResponse(null, { status: 304, headers });
  }
  return new NextResponse(json, { status: 200, headers });
}
