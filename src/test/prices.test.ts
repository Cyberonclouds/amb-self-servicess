import { describe, expect, it } from "vitest";
import { PRICE_ITEMS, resolvePrice } from "@/lib/prices";
describe("price control", () => {
  it("uses the super admin price when set", () => expect(resolvePrice({ "Self Services": 700 }, "Self Services", 500)).toBe(700));
  it("falls back to the default price", () => expect(resolvePrice({}, "Self Services", 500)).toBe(500));
  it("lists every service once", () => expect(new Set(PRICE_ITEMS.map((i) => i.key)).size).toBe(PRICE_ITEMS.length));
});
