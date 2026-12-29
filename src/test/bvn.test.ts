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
import { BVN_MOD_CATEGORIES, BVN_MODIFICATION_OPTIONS } from "@/lib/bvn";
describe("BVN modification fees", () => {
  it("bank date of birth & name is 13000", () => { expect(BVN_MOD_CATEGORIES["BANK BVN"].find((c) => c.name === "Date of Birth & Name")?.fee).toBe(13000); });
  it("cafe change of name is 6000", () => { expect(BVN_MOD_CATEGORIES["CAFE BVN"].find((c) => c.name === "Change of Name")?.fee).toBe(6000); });
  it("bank date of birth is 6000 and cafe is 5000", () => {
    expect(BVN_MOD_CATEGORIES["BANK BVN"][0].fee).toBe(6000);
    expect(BVN_MOD_CATEGORIES["CAFE BVN"][0].fee).toBe(5000);
  });
  it("lists the five BVN modification form types with fees", () => {
    expect(BVN_MODIFICATION_OPTIONS.map((m) => m.name)).toEqual([
      "Change of Name",
      "Correction of Name",
      "Name Arrangement",
      "Change of Phone Number",
      "Change Date Of Birth",
    ]);
    expect(BVN_MODIFICATION_OPTIONS.find((m) => m.name === "Change Date Of Birth")?.fee).toBe(6000);
  });
});
