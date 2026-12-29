export const EPIN_NETWORKS = ["MTN", "Airtel", "GLO", "T2"] as const;
export type EpinNetwork = (typeof EPIN_NETWORKS)[number];

export const EPIN_DENOMINATIONS = [100, 200, 500, 1000, 2000, 5000] as const;
export type EpinDenomination = (typeof EPIN_DENOMINATIONS)[number];

export const EPIN_MAX_QUANTITY = 50;

export function isValidEpinNetwork(value: string): value is EpinNetwork {
  return (EPIN_NETWORKS as readonly string[]).includes(value);
}

export function isValidEpinDenomination(value: number): value is EpinDenomination {
  return (EPIN_DENOMINATIONS as readonly number[]).includes(value);
}

export function isValidEpinQuantity(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 1 && value <= EPIN_MAX_QUANTITY;
}

export function epinTotal(denomination: number, quantity: number): number {
  return denomination * quantity;
}
