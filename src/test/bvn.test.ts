import { describe, expect, it } from "vitest";
import { BVN_VERIFICATIONS, isValidBvn } from "@/lib/bvn";

describe("BVN verification options", () => {
  it("lists the standard verification fee as 150 naira", () => { expect(BVN_VERIFICATIONS[0].fee).toBe(150); });
  it("lists the V2 fee as 150 naira", () => { expect(BVN_VERIFICATIONS[1].fee).toBe(150); });
  it("lists the V3 fee as 60 naira", () => { expect(BVN_VERIFICATIONS[2].fee).toBe(60); });
  it("accepts exactly eleven digits", () => {
    expect(isValidBvn("12345678901")).toBe(true);
    for (const value of ["1234567890", "123456789012", "1234567890a", ""]) expect(isValidBvn(value)).toBe(false);
  });
});