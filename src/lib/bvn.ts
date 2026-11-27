export const BVN_SERVICES = ["BVN Verification", "BVN Modification", "BVN Retriever", "BVN Android User", "Instant BVN Retriever", "BVN Central Risk"] as const;
export const BVN_VERIFICATIONS = [
  { name: "BVN Verification", fee: 150, description: "Full name, date of birth and other details for a valid BVN." },
  { name: "BVN V2 Verification", fee: 150, description: "Names, date of birth, phone number, image and other basic information." },
  { name: "BVN V3 Verification", fee: 60, description: "Names, date of birth and phone number." },
] as const;
export function isValidBvn(value: string) { return /^\d{11}$/.test(value); }