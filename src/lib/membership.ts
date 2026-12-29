export const SILVER_FEE = 3000;
export const PREMIUM_UPGRADE_FEE = 5000;
export const PREMIUM_SWITCH_FEE = 7000;
export const PREMIUM_AVAILABLE = true;

export function premiumFeeFor(silver: boolean): number {
  return silver ? PREMIUM_UPGRADE_FEE : PREMIUM_SWITCH_FEE;
}

export function membershipLabel(paid: boolean, staff = false, premiumUser = false) {
  return staff ? "Staff Account" : premiumUser ? "Premium User" : paid ? "Silver Agent" : "Personal Account";
}
