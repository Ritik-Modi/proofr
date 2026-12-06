// Small helpers shared by route handlers.
import { NextResponse } from "next/server";
import type { z } from "zod";

export function badRequest(error: string, status = 400) {
  return NextResponse.json({ error }, { status });
}

/** Parses a JSON body with a zod schema; returns the data or a 400 response. */
export async function readJson<T extends z.ZodType>(
  request: Request,
  schema: T,
): Promise<{ data: z.infer<T> } | { response: NextResponse }> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return { response: badRequest("Body must be JSON.") };
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { response: badRequest(`Invalid ${issue?.path.join(".") || "body"}: ${issue?.message}`) };
  }
  return { data: parsed.data };
}
