import { describe, expect, it } from "vitest";
import { isValidSessionId, newSessionId } from "../session-id";

describe("session id", () => {
  it("generates valid v4 uuids", () => {
    const id = newSessionId();
    expect(isValidSessionId(id)).toBe(true);
    expect(newSessionId()).not.toBe(id);
  });

  it("rejects missing or tampered values", () => {
    expect(isValidSessionId(undefined)).toBe(false);
    expect(isValidSessionId("")).toBe(false);
    expect(isValidSessionId("not-a-uuid")).toBe(false);
    expect(isValidSessionId("'; drop table profiles; --")).toBe(false);
  });
});
