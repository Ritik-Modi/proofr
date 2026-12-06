import { describe, expect, it } from "vitest";
import { clientOptions } from "@/db";

describe("clientOptions", () => {
  it("never uses prepared statements (Neon's transaction pooler can't keep them)", () => {
    expect(clientOptions({}).prepare).toBe(false);
    expect(clientOptions({ VERCEL: "1" }).prepare).toBe(false);
  });

  it("uses a smaller pool that closes idle connections on Vercel", () => {
    expect(clientOptions({ VERCEL: "1" })).toMatchObject({ max: 3, idle_timeout: 20 });
    expect(clientOptions({})).toMatchObject({ max: 5, idle_timeout: undefined });
  });

  it("leaves TLS to the URL, so local URLs stay plain and Neon's sslmode=require applies", () => {
    expect(clientOptions({ VERCEL: "1" })).not.toHaveProperty("ssl");
  });
});
