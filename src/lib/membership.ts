export const SILVER_FEE = 3000;
export const PREMIUM_AVAILABLE = false;
export function membershipLabel(paid: boolean, staff = false) {
  return staff ? "Staff Account" : paid ? "Silver Agent" : "Personal Account";
}