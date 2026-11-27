import { describe, it, expect } from "vitest";
import { normalizeFlags } from "../utils/flags";

describe("normalizeFlags", () => {
  it("returns nothing for missing or empty flags", () => {
    expect(normalizeFlags(undefined)).toEqual([]);
    expect(normalizeFlags(null)).toEqual([]);
    expect(normalizeFlags([])).toEqual([]);
    expect(normalizeFlags(["   ", ""])).toEqual([]);
  });

  it("drops duplicates ignoring case and keeps the first spelling", () => {
    expect(normalizeFlags(["Mobile", "mobile", "MOBILE"])).toEqual(["Mobile"]);
    expect(normalizeFlags(["backend", "Backend"])).toEqual(["backend"]);
  });

  it("orders Backend, Mobile, Frontend in that fixed order", () => {
    expect(normalizeFlags(["Frontend", "Mobile", "Backend"])).toEqual(["Backend", "Mobile", "Frontend"]);
    expect(normalizeFlags(["Mobile", "Backend"])).toEqual(["Backend", "Mobile"]);
  });

  it("keeps unknown flags after the known ones, alphabetically", () => {
    expect(normalizeFlags(["zzz", "Backend", "aaa"])).toEqual(["Backend", "aaa", "zzz"]);
  });

  it("trims surrounding spaces", () => {
    expect(normalizeFlags(["  Backend  ", " Mobile "])).toEqual(["Backend", "Mobile"]);
  });
});
