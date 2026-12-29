export const BVN_SERVICES = ["BVN Verification", "BVN Modification", "BVN Retriever", "BVN Android User", "Instant BVN Retriever", "BVN Central Risk"] as const;
export const BVN_VERIFICATIONS = [
  { name: "BVN Verification", fee: 150, description: "Full name, date of birth and other details for a valid BVN." },
  { name: "BVN V2 Verification", fee: 150, description: "Names, date of birth, phone number, image and other basic information." },
  { name: "BVN V3 Verification", fee: 60, description: "Names, date of birth and phone number." },
] as const;
export function isValidBvn(value: string) { return /^\d{11}$/.test(value); }export const BVN_MOD_BANKS = ["First Bank", "Heritage Bank", "Unity Bank", "Fidelity Bank"] as const;
export const BVN_MOD_INSTRUCTIONS = "Submit only First Bank, Heritage Bank, Unity Bank and Fidelity Bank — those are the banks we treat for now. Do not submit total change of name. Do not send change of date of birth of 5 years and above. Make sure the documents you upload are very clear and the deponent on the affidavit is well signed. Failure to follow these rules will lead to a failed request and a refund to your wallet.";
export const BVN_MOD_CATEGORIES = {
  "BANK BVN": [
    { name: "Date of Birth", fee: 6000 }, { name: "Name Arrangement", fee: 8000 }, { name: "Correction of Names", fee: 7000 },
    { name: "Change of Name", fee: 8000 }, { name: "Date of Birth & Others", fee: 7000 }, { name: "Phone Number", fee: 7000 },
    { name: "Date of Birth & Name", fee: 13000 },
  ],
  "CAFE BVN": [
    { name: "Date of Birth", fee: 5000 }, { name: "Arrangement of Names", fee: 5000 }, { name: "Correction of Names", fee: 5000 },
    { name: "Change of Name", fee: 6000 }, { name: "Date of Birth & Others", fee: 10000 }, { name: "Phone Number", fee: 5000 },
    { name: "Date of Birth & Name", fee: 10000 },
  ],
} as const;
export type BvnModType = keyof typeof BVN_MOD_CATEGORIES;
export const BVN_MODIFICATION_OPTIONS = [
  { name: "Change of Name", fee: 8000 },
  { name: "Correction of Name", fee: 7000 },
  { name: "Name Arrangement", fee: 8000 },
  { name: "Change of Phone Number", fee: 7000 },
  { name: "Change Date Of Birth", fee: 6000 },
] as const;
