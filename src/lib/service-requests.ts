// Browser-safe catalogue of manually processed request forms. Fees are enforced again in submit_service_request.
export const NIGERIAN_STATES = ["Abia","Adamawa","Akwa Ibom","Anambra","Bauchi","Bayelsa","Benue","Borno","Cross River","Delta","Ebonyi","Edo","Ekiti","Enugu","FCT Abuja","Gombe","Imo","Jigawa","Kaduna","Kano","Katsina","Kebbi","Kogi","Kwara","Lagos","Nasarawa","Niger","Ogun","Ondo","Osun","Oyo","Plateau","Rivers","Sokoto","Taraba","Yobe","Zamfara"] as const;

export type FieldKind = "text" | "textarea" | "email" | "phone" | "account" | "date" | "state" | "gender" | "file" | "digits11";
export type FieldSpec = { name: string; label: string; kind: FieldKind };
export type ServiceForm = { service: string; title: string; fee: number; intro: string; sections: { title: string; fields: FieldSpec[] }[]; proprietors?: { min: number; label: string }; attestation?: string };

const f = (name: string, label: string, kind: FieldKind = "text"): FieldSpec => ({ name, label, kind });
export const PROPRIETOR_FIELDS = [f("name", "Name of Proprietor"), f("address", "Proprietor Address"), f("phone", "Proprietor Phone No.", "phone"), f("email", "Proprietor Email", "email"), f("passport", "Proprietor Passport", "file"), f("signature", "Proprietor Signature", "file"), f("nin", "NIN", "file")];

export const SERVICE_FORMS = {
  "CAC Company": { service: "CAC Company", title: "Company", fee: 100000,
    intro: "A Company is a business arrangement which enjoys legal personality. It is a corporate body and separate from its members (owners). The liabilities of members may be limited by shares or guarantee or may be unlimited. A Company may be public or private. The name must end with “Limited”, “Limited by Guarantee”, “Unlimited” or their abbreviations (Ltd, PLC, Unltd, Ltd/Gte).",
    sections: [{ title: "Company Details", fields: [f("option1", "Proposed Name — Option 1"), f("option2", "Proposed Name — Option 2"), f("nature", "Nature of the Company", "textarea"), f("address", "Company Address")] }],
    proprietors: { min: 2, label: "Proprietor" }, attestation: "I attest that all the information and documents supplied for the Company are correct, valid and accurate. AMB Communication Tech Ltd shall not be liable for any wrong information provided by me." },
  "CAC Business Name": { service: "CAC Business Name", title: "Business Name", fee: 35000,
    intro: "A Business Name is the name and style under which a business is carried on. It may be a Sole Proprietorship (one individual or corporate body) or a Partnership (two or more). A Business Name does not enjoy legal personality and is not separate from the proprietor or partners; their liability is not limited.",
    sections: [{ title: "Business Details", fields: [f("option1", "Proposed Name — Option 1"), f("option2", "Proposed Name — Option 2"), f("nature", "Nature of the Business", "textarea"), f("address", "Business Address")] }],
    proprietors: { min: 1, label: "Proprietor" }, attestation: "I attest that all the information and documents supplied for the Business Name are correct, valid and accurate. AMB Communication Tech Ltd shall not be liable for any wrong information provided by me." },
  "JTB Individual Certificate": { service: "JTB Individual Certificate", title: "JTB Individual Certificate", fee: 2000, intro: "Waiting time is 48 to 72 hours, excluding weekends.",
    sections: [{ title: "JTB Individual Certificate", fields: [f("nin", "NIN", "digits11"), f("bvn", "BVN", "digits11"), f("dob", "Date of Birth", "date"), f("first_name", "First Name"), f("last_name", "Last Name"), f("phone", "Phone No.", "phone"), f("email", "Email", "email"), f("gender", "Gender", "gender"), f("state", "State", "state"), f("lga", "LGA"), f("birth_place", "Birth Place"), f("state_resident", "State of Residence", "state"), f("lga_resident", "LGA of Residence"), f("address", "Address", "textarea")] }] },
  "JTB TIN Certificate": { service: "JTB TIN Certificate", title: "JTB TIN Certificate", fee: 2000, intro: "Waiting time is 48 to 72 hours, excluding weekends.",
    sections: [{ title: "JTB TIN Certificate", fields: [f("company_name", "Company Name"), f("cac_no", "CAC No."), f("phone", "Phone No.", "phone"), f("state_origin", "State of Origin", "state"), f("state_resident", "Resident State", "state"), f("lga_origin", "LGA of Origin"), f("cac_file", "CAC File", "file"), f("email", "Email", "email")] }] },
  "BVN Android User": { service: "BVN Android User", title: "BVN Android User Registration", fee: 8000, intro: "Register as a BVN Android enrolment agent. Fill every field exactly as on your bank records.",
    sections: [{ title: "Agent Details", fields: [f("agent_location", "Agent Location"), f("agent_bvn", "Agent BVN", "digits11"), f("account_number", "Account Number", "account"), f("bank_name", "Bank Name"), f("account_name", "Account Name"), f("first_name", "First Name"), f("last_name", "Last Name"), f("nin", "NIN", "digits11"), f("dob", "Date of Birth", "date"), f("email", "Email", "email"), f("alt_email", "Alternative Email", "email"), f("phone", "Phone No.", "phone"), f("alt_phone", "Alternative Phone No.", "phone"), f("address", "Residential Address"), f("state", "State of Residence", "state"), f("lga", "LGA")] }] },
} satisfies Record<string, ServiceForm>;
export type ServiceName = keyof typeof SERVICE_FORMS;

export const isPhone = (v: string) => /^0[789][01]\d{8}$/.test(v.trim());
export function fieldError(spec: FieldSpec, value: unknown): string | null {
  if (spec.kind === "file") return value instanceof File ? (value.size > 5 * 1024 * 1024 ? `${spec.label} must be 5MB or smaller` : null) : `Upload ${spec.label}`;
  const v = typeof value === "string" ? value.trim() : "";
  if (!v) return `Enter ${spec.label}`;
  if (v.length > 500) return `${spec.label} is too long`;
  if (spec.kind === "phone" && !isPhone(v)) return `${spec.label} must be an 11-digit Nigerian number`;
  if (spec.kind === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return `${spec.label} is not a valid email`;
  if (spec.kind === "digits11" && !/^\d{11}$/.test(v)) return `${spec.label} must be 11 digits`;
  if (spec.kind === "account" && !/^\d{10}$/.test(v)) return `${spec.label} must be 10 digits`;
  return null;
}
export function validateRequest(form: ServiceForm, values: Record<string, unknown>, proprietors: Record<string, unknown>[], attested: boolean): string | null {
  for (const s of form.sections) for (const spec of s.fields) { const e = fieldError(spec, values[spec.name]); if (e) return e; }
  if (form.proprietors) {
    if (proprietors.length < form.proprietors.min) return `Add at least ${form.proprietors.min} proprietor(s)`;
    for (const [i, p] of proprietors.entries()) for (const spec of PROPRIETOR_FIELDS) { const e = fieldError(spec, p[spec.name]); if (e) return `Proprietor ${i + 1}: ${e}`; }
  }
  if (form.attestation && !attested) return "Please confirm the attestation";
  return null;
}
export function validateProfile(p: { full_name: string; phone: string; state: string; lga: string }): string | null {
  if (p.full_name.trim().length < 2 || p.full_name.trim().length > 100) return "Enter your full name";
  if (!isPhone(p.phone)) return "Enter an 11-digit Nigerian phone number, e.g. 08012345678";
  if (!(NIGERIAN_STATES as readonly string[]).includes(p.state)) return "Select your state";
  if (p.lga.trim().length < 2 || p.lga.trim().length > 80) return "Enter your Local Government Area";
  return null;
}
