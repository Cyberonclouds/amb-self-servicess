import { describe, expect, it } from "vitest";
import {
  EPIN_DENOMINATIONS,
  EPIN_NETWORKS,
  epinTotal,
  isValidEpinDenomination,
  isValidEpinNetwork,
  isValidEpinQuantity,
} from "@/lib/epin";
import {
  PREMIUM_SWITCH_FEE,
  PREMIUM_UPGRADE_FEE,
  SILVER_FEE,
  membershipLabel,
  premiumFeeFor,
} from "@/lib/membership";
import { MAX_DEPOSIT, MIN_DEPOSIT, isValidDepositAmount } from "@/lib/wallet";

describe("wallet deposits and premium membership", () => {
  it("uses the supported E-pin networks", () => {
    expect(EPIN_NETWORKS).toEqual(["MTN", "Airtel", "GLO", "T2"]);
    expect(isValidEpinNetwork("mtn")).toBe(false);
    expect(isValidEpinNetwork("T2")).toBe(true);
  });

  it("validates E-pin amounts, quantities and totals", () => {
    expect(EPIN_DENOMINATIONS).toContain(500);
    expect(isValidEpinDenomination(150)).toBe(false);
    expect(isValidEpinQuantity(0)).toBe(false);
    expect(isValidEpinQuantity(50)).toBe(true);
    expect(isValidEpinQuantity(51)).toBe(false);
    expect(epinTotal(1000, 3)).toBe(3000);
  });

  it("charges 5,000 from Silver Agent and 7,000 from an Individual Account", () => {
    expect(SILVER_FEE).toBe(3000);
    expect(PREMIUM_UPGRADE_FEE).toBe(5000);
    expect(PREMIUM_SWITCH_FEE).toBe(7000);
    expect(premiumFeeFor(true)).toBe(5000);
    expect(premiumFeeFor(false)).toBe(7000);
  });

  it("labels paid and Premium accounts", () => {
    expect(membershipLabel(false)).toBe("Personal Account");
    expect(membershipLabel(true)).toBe("Silver Agent");
    expect(membershipLabel(true, false, true)).toBe("Premium User");
    expect(membershipLabel(false, true)).toBe("Staff Account");
  });

  it("accepts whole-naira deposit amounts within limits", () => {
    expect(isValidDepositAmount(MIN_DEPOSIT)).toBe(true);
    expect(isValidDepositAmount(MAX_DEPOSIT)).toBe(true);
    expect(isValidDepositAmount(MAX_DEPOSIT + 1)).toBe(false);
    expect(isValidDepositAmount(150.5)).toBe(false);
    expect(isValidDepositAmount(0)).toBe(false);
  });
});
