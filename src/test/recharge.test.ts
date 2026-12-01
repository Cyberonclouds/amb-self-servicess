import { describe, expect, it } from "vitest";
import { isValidAirtimeAmount, isValidPhone } from "@/lib/recharge";
describe("recharge rules", () => {
  it("accepts airtime from ₦50 to ₦50,000 only", () => {
    expect(isValidAirtimeAmount(50)).toBe(true); expect(isValidAirtimeAmount(50000)).toBe(true);
    expect(isValidAirtimeAmount(49)).toBe(false); expect(isValidAirtimeAmount(50001)).toBe(false);
  });
  it("requires an 11-digit number starting with 0", () => {
    expect(isValidPhone("08012345678")).toBe(true); expect(isValidPhone("8012345678")).toBe(false);
  });
});
