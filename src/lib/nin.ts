export const NIN_SERVICES = ["NIN Verification", "NIN Modification", "NIN Instant IPE", "Instant NIN Validation", "Personalization [New]"] as const;
export type NinService = (typeof NIN_SERVICES)[number];
export const NIN_VERIFY_BY_NIN = [
  { name: "Version 1", fee: 150, note: "Returns the full name, date of birth and other details of the supplied NIN if valid." },
  { name: "Version 2", fee: 150, note: "" },
  { name: "Version 3", fee: 150, note: "You will be charged ₦90 if no record is found." },
  { name: "Version 4", fee: 150, note: "You will be charged ₦90 if no record is found." },
] as const;
export const NIN_VERIFY_BY_PHONE = [
  { name: "Version 1", fee: 160, note: "Returns the full name, date of birth and other details of the supplied phone number if valid." },
  { name: "Version 2", fee: 150, note: "" },
  { name: "Version 3", fee: 150, note: "Returns the full name, date of birth and other details of the supplied phone number if valid." },
] as const;
export const NIN_VERIFY_DEMOGRAPHIC_FEE = 150;
export const NIN_MODIFICATIONS = [
  { name: "Change of Name", fee: 7000 },
  { name: "Correction of Name", fee: 7000 },
  { name: "Name Arrangement", fee: 7000 },
  { name: "Change of Phone Number", fee: 7000 },
  { name: "Change Date Of Birth", fee: 45000 },
] as const;
export const NIN_IPE_FEE = 500;
export const NIN_VALIDATION_PURPOSES = [
  { name: "No Record", fee: 900 }, { name: "Sim Card Issues", fee: 1000 }, { name: "Bank Validation", fee: 1000 },
  { name: "Photographer Error", fee: 1200 }, { name: "NIN Mod Validation", fee: 1500 },
] as const;
export const NIN_PERSONALIZATION_FEE = 150;
export function isValidNin(v: string) { return /^\d{11}$/.test(v); }
export function isValidPhone(v: string) { return /^0\d{10}$/.test(v); }
export function isValidTrackingId(v: string) { return /^[A-Za-z0-9]{15}$/.test(v); }
export function batchLines(v: string) { return v.split(/\r?\n/).map((l) => l.trim()).filter(Boolean); }
