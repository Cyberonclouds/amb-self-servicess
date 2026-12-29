import { z } from "zod";
import { BVN_MODIFICATION_OPTIONS } from "./bvn";
import { NIN_MODIFICATIONS } from "./nin";
// Browser-safe catalogue of manually processed request forms. Fees are enforced again in submit_service_request.
export const NIGERIAN_STATES = [
  "Abia",
  "Adamawa",
  "Akwa Ibom",
  "Anambra",
  "Bauchi",
  "Bayelsa",
  "Benue",
  "Borno",
  "Cross River",
  "Delta",
  "Ebonyi",
  "Edo",
  "Ekiti",
  "Enugu",
  "FCT Abuja",
  "Gombe",
  "Imo",
  "Jigawa",
  "Kaduna",
  "Kano",
  "Katsina",
  "Kebbi",
  "Kogi",
  "Kwara",
  "Lagos",
  "Nasarawa",
  "Niger",
  "Ogun",
  "Ondo",
  "Osun",
  "Oyo",
  "Plateau",
  "Rivers",
  "Sokoto",
  "Taraba",
  "Yobe",
  "Zamfara",
] as const;

export type FieldKind =
  | "text"
  | "textarea"
  | "email"
  | "phone"
  | "account"
  | "date"
  | "dob"
  | "state"
  | "gender"
  | "select"
  | "year"
  | "file"
  | "digits11";
export type FieldSpec = {
  name: string;
  label: string;
  kind: FieldKind;
  options?: readonly string[];
  optional?: boolean;
  showWhen?: { field: string; equals: readonly string[] };
};
export type FormPricing = {
  field: string;
  options: Record<string, { priceKey: string; fee: number }>;
};
export type ServiceForm = {
  service: string;
  title: string;
  fee: number;
  intro: string;
  sections: { title: string; fields: FieldSpec[] }[];
  proprietors?: { min: number; label: string };
  attestation?: string;
  pricing?: FormPricing;
};

const f = (
  name: string,
  label: string,
  kind: FieldKind = "text",
  extra: Partial<FieldSpec> = {},
): FieldSpec => ({ name, label, kind, ...extra });
const o = (
  name: string,
  label: string,
  kind: FieldKind = "text",
  extra: Partial<FieldSpec> = {},
): FieldSpec => f(name, label, kind, { ...extra, optional: true });
const select = (
  name: string,
  label: string,
  options: readonly string[],
  extra: Partial<FieldSpec> = {},
) => f(name, label, "select", { options, ...extra });
const optionalSelect = (
  name: string,
  label: string,
  options: readonly string[],
  extra: Partial<FieldSpec> = {},
) => o(name, label, "select", { options, ...extra });

export const PROPRIETOR_FIELDS = [
  f("name", "Name of Proprietor"),
  f("dob", "Date of Birth", "dob"),
  f("gender", "Gender", "gender"),
  f("nationality", "Nationality"),
  f("occupation", "Occupation"),
  f("address", "Proprietor Address", "textarea"),
  f("phone", "Proprietor Phone No.", "phone"),
  f("email", "Proprietor Email", "email"),
  f("passport", "Proprietor Passport Photograph", "file"),
  f("signature", "Proprietor Signature", "file"),
  f("nin", "Proprietor NIN / Valid ID", "file"),
];

const NIN_MODIFICATION_PRICES: FormPricing = {
  field: "modification_type",
  options: Object.fromEntries(
    NIN_MODIFICATIONS.map((m) => [m.name, { priceKey: `NIN Mod:${m.name}`, fee: m.fee }]),
  ),
};
const BVN_MODIFICATION_PRICES: FormPricing = {
  field: "modification_type",
  options: Object.fromEntries(
    BVN_MODIFICATION_OPTIONS.map((m) => [m.name, { priceKey: `BVN Mod:${m.name}`, fee: m.fee }]),
  ),
};

const NAME_MODIFICATION_TYPES = ["Change of Name", "Correction of Name", "Name Arrangement"] as const;
const nameFields = (prefix: "old" | "new", label: string): FieldSpec[] => {
  const showWhen = { field: "modification_type", equals: NAME_MODIFICATION_TYPES };
  return [
    f(`${prefix}_surname`, `${label} Surname`, "text", { showWhen }),
    f(`${prefix}_first_name`, `${label} First Name`, "text", { showWhen }),
    o(`${prefix}_middle_name`, `${label} Middle / Other Name`, "text", { showWhen }),
  ];
};
const MODIFICATION_SECTIONS = (idLabel: string): ServiceForm["sections"] => [
  {
    title: `${idLabel} Details`,
    fields: [
      f(idLabel === "NIN" ? "nin" : "bvn", `${idLabel} Number`, "digits11"),
      select(
        "modification_type",
        "Modification Type",
        idLabel === "NIN"
          ? NIN_MODIFICATIONS.map((m) => m.name)
          : BVN_MODIFICATION_OPTIONS.map((m) => m.name),
      ),
    ],
  },
  {
    title: "Old Name",
    fields: nameFields("old", "Old"),
  },
  {
    title: "New Name",
    fields: nameFields("new", "New"),
  },
  {
    title: "New Phone Number",
    fields: [
      f("new_phone", "New Phone Number", "phone", {
        showWhen: { field: "modification_type", equals: ["Change of Phone Number"] },
      }),
    ],
  },
  {
    title: "Date of Birth",
    fields: [
      f("old_dob", "Old Date of Birth", "dob", {
        showWhen: { field: "modification_type", equals: ["Change Date Of Birth"] },
      }),
      f("new_dob", "New Date of Birth", "dob", {
        showWhen: { field: "modification_type", equals: ["Change Date Of Birth"] },
      }),
    ],
  },
];
const APPLICANT_DETAILS_SECTION: ServiceForm["sections"][number] = {
  title: "Applicant Details",
  fields: [
    f("full_name", "Full Name"),
    f("phone", "Phone No.", "phone"),
    f("email", "Email", "email"),
    f("state", "State", "state"),
    f("lga", "LGA"),
    f("address", "Residential Address", "textarea"),
  ],
};

const NEWSPAPER_OPTIONS = [
  "The Guardian",
  "The Punch",
  "The Nation",
  "ThisDay",
  "Vanguard",
  "Daily Trust",
  "Any available national newspaper",
] as const;
const JAMB_DOCUMENTS = [
  f("jamb_profile_slip", "JAMB Profile Slip / Registration Slip", "file"),
  f("utme_result", "UTME Result Slip", "file"),
  f("olevel_result", "O'Level Result / Statement of Result", "file"),
  f("passport", "Passport Photograph", "file"),
  f("id_document", "Valid ID / NIN Slip", "file"),
];

const resultCheckerForm = (
  service: string,
  title: string,
  fee: number,
  intro: string,
  numberLabel: string,
): ServiceForm => ({
  service,
  title,
  fee,
  intro,
  sections: [
    {
      title: `${title} Request`,
      fields: [
        f("candidate_name", "Candidate Name"),
        f("exam_number", numberLabel),
        f("exam_year", "Exam Year", "year"),
        f("phone", "Phone No.", "phone"),
        f("email", "Email", "email"),
        f("state", "State", "state"),
        f("lga", "LGA"),
        o("supporting_document", "Supporting Document / Valid ID (if available)", "file"),
        o("notes", "Additional Notes", "textarea"),
      ],
    },
  ],
});

export const SERVICE_FORMS = {
  "CAC Company": {
    service: "CAC Company",
    title: "Company",
    fee: 100000,
    intro:
      "A Company is a business arrangement which enjoys legal personality. It is a corporate body and separate from its members (owners). The liabilities of members may be limited by shares or guarantee or may be unlimited. A Company may be public or private. The name must end with “Limited”, “Limited by Guarantee”, “Unlimited” or their abbreviations (Ltd, PLC, Unltd, Ltd/Gte).",
    sections: [
      {
        title: "Company Details",
        fields: [
          f("option1", "Proposed Name — Option 1"),
          f("option2", "Proposed Name — Option 2"),
          select("company_type", "Company Type", [
            "Private Company Limited by Shares",
            "Company Limited by Guarantee",
            "Public Limited Company (PLC)",
            "Unlimited Company",
          ]),
          f("nature", "Nature of the Company", "textarea"),
          f("share_capital", "Share Capital"),
          f("address", "Company Registered Address", "textarea"),
          f("email", "Company Email", "email"),
          f("phone", "Company Phone No.", "phone"),
        ],
      },
      {
        title: "Company Documents",
        fields: [
          o("memart", "Memorandum & Articles of Association (if already prepared)", "file"),
          o("proof_of_address", "Proof of Registered Address", "file"),
        ],
      },
    ],
    proprietors: { min: 2, label: "Proprietor" },
    attestation:
      "I attest that all the information and documents supplied for the Company are correct, valid and accurate. AMB Communication Tech Ltd shall not be liable for any wrong information provided by me.",
  },
  "CAC Business Name": {
    service: "CAC Business Name",
    title: "Business Name",
    fee: 35000,
    intro:
      "A Business Name is the name and style under which a business is carried on. It may be a Sole Proprietorship (one individual or corporate body) or a Partnership (two or more). A Business Name does not enjoy legal personality and is not separate from the proprietor or partners; their liability is not limited.",
    sections: [
      {
        title: "Business Details",
        fields: [
          f("option1", "Proposed Name — Option 1"),
          f("option2", "Proposed Name — Option 2"),
          select("business_type", "Business Type", ["Sole Proprietorship", "Partnership"]),
          f("nature", "Nature of the Business", "textarea"),
          f("address", "Business Address", "textarea"),
          f("email", "Business Email", "email"),
          f("phone", "Business Phone No.", "phone"),
          o("commencement_date", "Business Commencement Date", "date"),
        ],
      },
      {
        title: "Business Documents",
        fields: [o("proof_of_address", "Proof of Business Address", "file")],
      },
    ],
    proprietors: { min: 1, label: "Proprietor" },
    attestation:
      "I attest that all the information and documents supplied for the Business Name are correct, valid and accurate. AMB Communication Tech Ltd shall not be liable for any wrong information provided by me.",
  },
  "JTB Individual Certificate": {
    service: "JTB Individual Certificate",
    title: "JTB Individual Certificate",
    fee: 2000,
    intro: "Waiting time is 48 to 72 hours, excluding weekends.",
    sections: [
      {
        title: "JTB Individual Certificate",
        fields: [
          f("nin", "NIN", "digits11"),
          f("bvn", "BVN", "digits11"),
          f("dob", "Date of Birth", "dob"),
          f("first_name", "First Name"),
          o("middle_name", "Middle Name"),
          f("last_name", "Last Name"),
          f("phone", "Phone No.", "phone"),
          f("email", "Email", "email"),
          f("gender", "Gender", "gender"),
          optionalSelect("marital_status", "Marital Status", [
            "Single",
            "Married",
            "Divorced",
            "Widowed",
          ]),
          f("state", "State", "state"),
          f("lga", "LGA"),
          f("birth_place", "Birth Place"),
          o("town", "Town / Village"),
          o("occupation", "Occupation"),
          f("state_resident", "State of Residence", "state"),
          f("lga_resident", "LGA of Residence"),
          f("address", "Address", "textarea"),
          o("passport", "Passport Photograph", "file"),
          o("id_document", "Valid ID / NIN Slip", "file"),
        ],
      },
    ],
  },
  "JTB TIN Certificate": {
    service: "JTB TIN Certificate",
    title: "JTB TIN Certificate",
    fee: 2000,
    intro: "Waiting time is 48 to 72 hours, excluding weekends.",
    sections: [
      {
        title: "JTB TIN Certificate",
        fields: [
          f("company_name", "Company Name"),
          f("cac_no", "CAC No."),
          select("company_type", "Company Type", [
            "Business Name",
            "Limited Liability Company",
            "NGO",
            "PLC",
            "Partnership",
            "Enterprise",
          ]),
          f("phone", "Phone No.", "phone"),
          f("state_origin", "State of Origin", "state"),
          f("state_resident", "Resident State", "state"),
          f("lga_origin", "LGA of Origin"),
          f("lga_resident", "LGA of Residence"),
          f("company_address", "Company Address", "textarea"),
          f("contact_person", "Contact Person"),
          o("contact_phone", "Contact Person Phone No.", "phone"),
          o("designation", "Contact Person Designation"),
          f("cac_file", "CAC File", "file"),
          f("email", "Email", "email"),
        ],
      },
    ],
  },
  "BVN Android User": {
    service: "BVN Android User",
    title: "BVN Android User Registration",
    fee: 8000,
    intro:
      "Register as a BVN Android enrolment agent. Fill every field exactly as on your bank records.",
    sections: [
      {
        title: "Agent Details",
        fields: [
          f("agent_location", "Agent Location"),
          f("agent_bvn", "Agent BVN", "digits11"),
          f("account_number", "Account Number", "account"),
          f("bank_name", "Bank Name"),
          f("account_name", "Account Name"),
          f("first_name", "First Name"),
          o("middle_name", "Middle / Other Name"),
          f("last_name", "Last Name"),
          f("nin", "NIN", "digits11"),
          f("dob", "Date of Birth", "dob"),
          f("email", "Email", "email"),
          o("alt_email", "Alternative Email", "email"),
          f("phone", "Phone No.", "phone"),
          o("alt_phone", "Alternative Phone No.", "phone"),
          f("address", "Residential Address"),
          f("state", "State of Residence", "state"),
          f("lga", "LGA"),
        ],
      },
    ],
  },
  "NIN Modification": {
    service: "NIN Modification",
    title: "NIN Modification",
    fee: 7000,
    intro:
      "Select the modification type and fill the corresponding details. For name changes, correction or rearrangement, provide the old and new surname, first name and middle/other name. Select the modification type to see the applicable fee.",
    pricing: NIN_MODIFICATION_PRICES,
    sections: [
      ...MODIFICATION_SECTIONS("NIN"),
      APPLICANT_DETAILS_SECTION,
      {
        title: "Supporting Documents",
        fields: [
          f("nin_slip", "NIN Slip", "file"),
          f("passport", "Passport Photograph", "file"),
          f("affidavit", "Affidavit / Supporting Evidence", "file"),
          o(
            "supporting_document",
            "Birth Certificate / Marriage Certificate (if applicable)",
            "file",
          ),
        ],
      },
    ],
    attestation:
      "I confirm that all the information and documents supplied for this NIN modification are true, valid and accurate.",
  },
  "BVN Modification": {
    service: "BVN Modification",
    title: "BVN Modification",
    fee: 7000,
    intro:
      "Enter a valid BVN number, choose the modification type and fill the corresponding details. For name changes, correction or rearrangement, provide the old and new surname, first name and middle/other name.",
    pricing: BVN_MODIFICATION_PRICES,
    sections: [
      ...MODIFICATION_SECTIONS("BVN"),
      APPLICANT_DETAILS_SECTION,
      {
        title: "Supporting Documents",
        fields: [
          f("bvn_slip", "BVN Slip / Bank Verification", "file"),
          f("passport", "Passport Photograph", "file"),
          f("affidavit", "Affidavit / Supporting Evidence", "file"),
          o(
            "supporting_document",
            "Birth Certificate / Marriage Certificate (if applicable)",
            "file",
          ),
        ],
      },
    ],
    attestation:
      "I confirm that all the information and documents supplied for this BVN modification are true, valid and accurate.",
  },
  "Newspaper Change of Name": {
    service: "Newspaper Change of Name",
    title: "Change of Name",
    fee: 15000,
    intro:
      "Publish a change of name notice in a national newspaper. Provide the old and new names and the supporting documents for the publication.",
    sections: [
      {
        title: "Applicant Details",
        fields: [
          f("current_name", "Current Full Name"),
          f("new_name", "New Full Name"),
          o("previous_name", "Former Name (if any)"),
          f("dob", "Date of Birth", "dob"),
          f("gender", "Gender", "gender"),
          f("nationality", "Nationality"),
          f("state_origin", "State of Origin", "state"),
          f("lga_origin", "LGA of Origin"),
          f("occupation", "Occupation"),
          f("address", "Residential Address", "textarea"),
          f("phone", "Phone No.", "phone"),
          f("email", "Email", "email"),
        ],
      },
      {
        title: "Publication Details",
        fields: [
          f("reason", "Reason for Change of Name", "textarea"),
          select("newspaper", "Preferred Newspaper", NEWSPAPER_OPTIONS),
          o("publication_date", "Preferred Publication Date", "date"),
        ],
      },
      {
        title: "Supporting Documents",
        fields: [
          f("id_document", "Valid ID / NIN Slip", "file"),
          f("affidavit", "Sworn Affidavit / Change of Name Declaration", "file"),
          f("passport", "Passport Photograph", "file"),
          o("supporting_document", "Supporting Document (Marriage Certificate, etc.)", "file"),
        ],
      },
    ],
    attestation:
      "I attest that the names and documents supplied for this publication are correct and valid.",
  },
  "Newspaper Name Publication": {
    service: "Newspaper Name Publication",
    title: "Name Publication",
    fee: 15000,
    intro: "Publish a name change, correction or public notice in a national newspaper.",
    sections: [
      {
        title: "Contact Details",
        fields: [
          f("full_name", "Full Name"),
          f("phone", "Phone No.", "phone"),
          f("email", "Email", "email"),
          f("state", "State", "state"),
          f("lga", "LGA"),
          f("address", "Address", "textarea"),
        ],
      },
      {
        title: "Publication Details",
        fields: [
          select("publication_purpose", "Publication Purpose", [
            "Change of Name",
            "Correction of Name",
            "Public Notice",
            "Lost Document / Item",
            "Other",
          ]),
          f("subject_name", "Name / Subject to Publish"),
          f("notice_details", "Notice Details", "textarea"),
          select("newspaper", "Preferred Newspaper", NEWSPAPER_OPTIONS),
          o("publication_date", "Preferred Publication Date", "date"),
        ],
      },
      {
        title: "Supporting Documents",
        fields: [
          f("id_document", "Valid ID / NIN Slip", "file"),
          o("affidavit", "Sworn Affidavit (if applicable)", "file"),
          o("supporting_document", "Supporting Document", "file"),
        ],
      },
    ],
    attestation: "I attest that the details supplied for this publication are correct and valid.",
  },
  "Newspaper Company Publication": {
    service: "Newspaper Company Publication",
    title: "Company Publication",
    fee: 25000,
    intro:
      "Publish a company notice such as change of company name, directors, share capital or general meeting notice in a national newspaper.",
    sections: [
      {
        title: "Company Details",
        fields: [
          f("company_name", "Company Name"),
          f("rc_number", "RC / BN Number"),
          select("company_type", "Company Type", [
            "Business Name",
            "Limited Liability Company",
            "NGO",
            "PLC",
            "Partnership",
            "Enterprise",
          ]),
          f("company_address", "Company Address", "textarea"),
          f("contact_person", "Contact Person"),
          f("phone", "Phone No.", "phone"),
          f("email", "Email", "email"),
        ],
      },
      {
        title: "Publication Details",
        fields: [
          select("publication_type", "Publication Type", [
            "Change of Company Name",
            "Change of Directors",
            "Change of Share Capital",
            "Annual General Meeting Notice",
            "Company Winding-Up Notice",
            "Other Corporate Notice",
          ]),
          f("notice_details", "Notice Details", "textarea"),
          select("newspaper", "Preferred Newspaper", NEWSPAPER_OPTIONS),
          o("publication_date", "Preferred Publication Date", "date"),
        ],
      },
      {
        title: "Supporting Documents",
        fields: [
          f("cac_document", "CAC Registration Certificate / Supporting CAC Document", "file"),
          f("authorization_document", "Board Resolution / Authority Letter", "file"),
          f("id_document", "Valid ID of Contact Person", "file"),
        ],
      },
    ],
    attestation:
      "I attest that the company details and documents supplied for this publication are correct and valid.",
  },
  "Newspaper Other Services": {
    service: "Newspaper Other Services",
    title: "Other Newspaper Services",
    fee: 15000,
    intro: "Request any other newspaper publication or notice not listed above.",
    sections: [
      {
        title: "Contact Details",
        fields: [
          f("full_name", "Full Name"),
          f("phone", "Phone No.", "phone"),
          f("email", "Email", "email"),
          f("address", "Address", "textarea"),
        ],
      },
      {
        title: "Request Details",
        fields: [
          f("subject", "Publication Subject"),
          f("description", "Describe What Should Be Published", "textarea"),
          optionalSelect("newspaper", "Preferred Newspaper", NEWSPAPER_OPTIONS),
          o("preferred_date", "Preferred Publication Date", "date"),
        ],
      },
      {
        title: "Supporting Documents",
        fields: [
          f("id_document", "Valid ID / NIN Slip", "file"),
          o("supporting_document", "Supporting Document", "file"),
        ],
      },
    ],
    attestation: "I attest that the request details and documents supplied are correct and valid.",
  },
  "Result Checker NECO": resultCheckerForm(
    "Result Checker NECO",
    "NECO Result Checker",
    2500,
    "Request a NECO result checker token. Provide the candidate and exam details.",
    "NECO Candidate / Exam",
  ),
  "Result Checker NABTEB": resultCheckerForm(
    "Result Checker NABTEB",
    "NABTEB Result Checker",
    2500,
    "Request a NABTEB result checker token. Provide the candidate and exam details.",
    "NABTEB Candidate / Exam",
  ),
  "Result Checker WAEC": resultCheckerForm(
    "Result Checker WAEC",
    "WAEC Result Checker",
    3500,
    "Request a WAEC result checker token. Provide the candidate and exam details.",
    "WAEC Candidate / Exam",
  ),
  "Result Checker NTAIS": resultCheckerForm(
    "Result Checker NTAIS",
    "NTAIS Result Checker",
    2000,
    "Request an NTAIS result checker token. Provide the candidate and registration details.",
    "NTAIS Candidate / Registration",
  ),
  "JAMB Result Upload": {
    service: "JAMB Result Upload",
    title: "JAMB Result Upload",
    fee: 5000,
    intro:
      "Upload your O'Level result to your JAMB profile. Provide your JAMB details and clear result documents.",
    sections: [
      {
        title: "JAMB Details",
        fields: [
          f("jamb_reg_no", "JAMB Registration Number"),
          f("candidate_name", "Candidate Name"),
          f("exam_year", "JAMB Exam Year", "year"),
          select("olevel_exam_type", "O'Level Exam Type", [
            "WAEC",
            "NECO",
            "NABTEB",
            "NTAIS",
            "Other",
          ]),
          f("olevel_exam_number", "O'Level Exam Number"),
          f("olevel_exam_year", "O'Level Exam Year", "year"),
          f("phone", "Phone No.", "phone"),
          f("email", "Email", "email"),
          f("state", "State", "state"),
          f("lga", "LGA"),
          o("notes", "Additional Notes", "textarea"),
        ],
      },
      { title: "Supporting Documents", fields: JAMB_DOCUMENTS },
    ],
    attestation:
      "I attest that the JAMB and O'Level details and documents supplied are correct and valid.",
  },
  "JAMB Change Course": {
    service: "JAMB Change Course",
    title: "JAMB Change Course",
    fee: 3500,
    intro:
      "Apply for a change of course on your JAMB profile. Provide your current and preferred course details.",
    sections: [
      {
        title: "JAMB Details",
        fields: [
          f("jamb_reg_no", "JAMB Registration Number"),
          f("candidate_name", "Candidate Name"),
          f("exam_year", "JAMB Exam Year", "year"),
          f("current_institution", "Current Institution"),
          f("current_course", "Current Course"),
          f("new_course", "New Course"),
          f("reason", "Reason for Change of Course", "textarea"),
          f("phone", "Phone No.", "phone"),
          f("email", "Email", "email"),
          f("state", "State", "state"),
          f("lga", "LGA"),
        ],
      },
      { title: "Supporting Documents", fields: JAMB_DOCUMENTS },
    ],
    attestation:
      "I attest that the JAMB details and documents supplied for this change of course are correct and valid.",
  },
  "JAMB Change Institution": {
    service: "JAMB Change Institution",
    title: "JAMB Change Institution",
    fee: 3500,
    intro:
      "Apply for a change of institution or course on your JAMB profile. Provide your current and new institution details.",
    sections: [
      {
        title: "JAMB Details",
        fields: [
          f("jamb_reg_no", "JAMB Registration Number"),
          f("candidate_name", "Candidate Name"),
          f("exam_year", "JAMB Exam Year", "year"),
          f("current_institution", "Current Institution"),
          f("new_institution", "New Institution"),
          f("current_course", "Current Course"),
          f("new_course", "New Course"),
          f("reason", "Reason for Change", "textarea"),
          f("phone", "Phone No.", "phone"),
          f("email", "Email", "email"),
          f("state", "State", "state"),
          f("lga", "LGA"),
        ],
      },
      { title: "Supporting Documents", fields: JAMB_DOCUMENTS },
    ],
    attestation:
      "I attest that the JAMB details and documents supplied for this change of institution are correct and valid.",
  },
  "JAMB NTAIS": {
    service: "JAMB NTAIS",
    title: "JAMB NTAIS",
    fee: 3000,
    intro:
      "Request JAMB NTAIS support. Describe the issue clearly and upload the required documents.",
    sections: [
      {
        title: "JAMB Details",
        fields: [
          f("jamb_reg_no", "JAMB Registration Number"),
          f("candidate_name", "Candidate Name"),
          f("exam_year", "JAMB Exam Year", "year"),
          f("ntais_issue", "Describe the NTAIS Issue / Request", "textarea"),
          f("phone", "Phone No.", "phone"),
          f("email", "Email", "email"),
          f("state", "State", "state"),
          f("lga", "LGA"),
        ],
      },
      {
        title: "Supporting Documents",
        fields: [
          f("jamb_profile_slip", "JAMB Profile Slip / Registration Slip", "file"),
          o("utme_result", "UTME Result Slip (if available)", "file"),
          f("id_document", "Valid ID / NIN Slip", "file"),
          o("supporting_document", "Other Supporting Document", "file"),
        ],
      },
    ],
    attestation:
      "I attest that the JAMB details and documents supplied for this NTAIS request are correct and valid.",
  },
} satisfies Record<string, ServiceForm>;
export type ServiceName = keyof typeof SERVICE_FORMS;
export const CAC_REGISTRATION_SERVICES = [
  "CAC Company",
  "CAC Business Name",
] as const satisfies readonly ServiceName[];
export const TAX_JTB_SERVICES = [
  "JTB Individual Certificate",
  "JTB TIN Certificate",
] as const satisfies readonly ServiceName[];
export const NEWSPAPER_SERVICES = [
  "Newspaper Change of Name",
  "Newspaper Name Publication",
  "Newspaper Company Publication",
  "Newspaper Other Services",
] as const satisfies readonly ServiceName[];
export const RESULT_CHECKER_SERVICES = [
  "Result Checker NECO",
  "Result Checker NABTEB",
  "Result Checker WAEC",
  "Result Checker NTAIS",
] as const satisfies readonly ServiceName[];
export const JAMB_SERVICES = [
  "JAMB Result Upload",
  "JAMB Change Course",
  "JAMB Change Institution",
  "JAMB NTAIS",
] as const satisfies readonly ServiceName[];

export const isPhone = (v: string) => /^0[789][01]\d{8}$/.test(v.trim());
export function fieldError(spec: FieldSpec, value: unknown): string | null {
  if (spec.kind === "file") {
    if (spec.optional && (value === undefined || value === null || value === "")) return null;
    return typeof File !== "undefined" && value instanceof File
      ? value.size > 5 * 1024 * 1024
        ? `${spec.label} must be 5MB or smaller`
        : !["image/jpeg", "image/png", "application/pdf"].includes(value.type)
          ? `${spec.label} must be a JPG, PNG or PDF`
          : null
      : `Upload ${spec.label}`;
  }
  const v = typeof value === "string" ? value.trim() : "";
  if (!v) return spec.optional ? null : `Enter ${spec.label}`;
  if (v.length > 500) return `${spec.label} is too long`;
  if (spec.kind === "phone" && !isPhone(v))
    return `${spec.label} must be an 11-digit Nigerian number`;
  if (spec.kind === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v))
    return `${spec.label} is not a valid email`;
  if (spec.kind === "digits11" && !/^\d{11}$/.test(v)) return `${spec.label} must be 11 digits`;
  if (spec.kind === "account" && !/^\d{10}$/.test(v)) return `${spec.label} must be 10 digits`;
  if (
    (spec.kind === "date" || spec.kind === "dob") &&
    (!/^\d{4}-\d{2}-\d{2}$/.test(v) || !Number.isFinite(Date.parse(v)))
  )
    return `Enter a valid ${spec.label}`;
  if (spec.kind === "dob" && (Date.parse(v) > Date.now() || Number(v.slice(0, 4)) < 1900))
    return `Enter a valid ${spec.label}`;
  if (
    spec.kind === "date" &&
    (Number(v.slice(0, 4)) < 1900 || Number(v.slice(0, 4)) > new Date().getFullYear() + 10)
  )
    return `Enter a valid ${spec.label}`;
  if (
    spec.kind === "year" &&
    (!/^\d{4}$/.test(v) || Number(v) < 1950 || Number(v) > new Date().getFullYear() + 1)
  )
    return `Enter a valid ${spec.label}`;
  if (spec.kind === "state" && !(NIGERIAN_STATES as readonly string[]).includes(v))
    return `Select ${spec.label}`;
  if (spec.kind === "gender" && !["Male", "Female"].includes(v)) return `Select ${spec.label}`;
  if (spec.kind === "select" && !(spec.options ?? []).includes(v)) return `Select ${spec.label}`;
  return null;
}
export function isFieldVisible(
  spec: FieldSpec,
  values: Record<string, unknown>,
): boolean {
  if (!spec.showWhen) return true;
  const raw = values[spec.showWhen.field];
  const value = typeof raw === "string" ? raw.trim() : "";
  return spec.showWhen.equals.includes(value);
}
export function validateRequest(
  form: ServiceForm,
  values: Record<string, unknown>,
  proprietors: Record<string, unknown>[],
  attested: boolean,
): string | null {
  for (const s of form.sections)
    for (const spec of s.fields) {
      if (!isFieldVisible(spec, values)) continue;
      const e = fieldError(spec, values[spec.name]);
      if (e) return e;
    }
  if (form.proprietors) {
    if (proprietors.length < form.proprietors.min)
      return `Add at least ${form.proprietors.min} proprietor(s)`;
    for (const [i, p] of proprietors.entries())
      for (const spec of PROPRIETOR_FIELDS) {
        const e = fieldError(spec, p[spec.name]);
        if (e) return `Proprietor ${i + 1}: ${e}`;
      }
  }
  if (form.attestation && !attested) return "Please confirm the attestation";
  return null;
}
export function validateProfile(p: {
  full_name: string;
  phone: string;
  state: string;
  lga: string;
}): string | null {
  if (p.full_name.trim().length < 2 || p.full_name.trim().length > 100)
    return "Enter your full name";
  if (!isPhone(p.phone)) return "Enter an 11-digit Nigerian phone number, e.g. 08012345678";
  if (!(NIGERIAN_STATES as readonly string[]).includes(p.state)) return "Select your state";
  if (p.lga.trim().length < 2 || p.lga.trim().length > 80)
    return "Enter your Local Government Area";
  return null;
}

export const profileSchema = z.object({
  full_name: z.string().trim().min(2).max(100),
  phone: z
    .string()
    .trim()
    .regex(/^0[789][01]\d{8}$/),
  state: z.enum(NIGERIAN_STATES),
  lga: z.string().trim().min(2).max(80),
});
const SERVICE_NAMES = Object.keys(SERVICE_FORMS) as [ServiceName, ...ServiceName[]];
export const requestSchema = z
  .object({
    service: z.enum(SERVICE_NAMES),
    consent: z.literal(true),
    requestKey: z.string().uuid(),
    values: z.record(z.string(), z.string().trim().max(500)),
    proprietors: z.array(z.record(z.string(), z.string().trim().max(500))).max(10),
    attested: z.boolean(),
  })
  .superRefine((data, ctx) => {
    const form: ServiceForm = SERVICE_FORMS[data.service];
    const validate = (spec: FieldSpec, value: string | undefined) => {
      if (spec.kind === "file") {
        if (spec.optional && !value) return null;
        return value && /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(pdf|jpg|png)$/.test(value)
          ? null
          : `Upload ${spec.label}`;
      }
      if (spec.optional && !value) return null;
      return fieldError(spec, value);
    };
    const allowed = new Set(
      form.sections.flatMap((section) => section.fields.map((spec) => spec.name)),
    );
    const extraKeys = Object.keys(data.values).filter(
      (key) => !allowed.has(key) && data.values[key] !== "",
    );
    if (extraKeys.length)
      ctx.addIssue({ code: "custom", message: "Unexpected form field supplied" });
    for (const section of form.sections)
      for (const spec of section.fields) {
        if (!isFieldVisible(spec, data.values)) continue;
        const error = validate(spec, data.values[spec.name]);
        if (error) ctx.addIssue({ code: "custom", message: error });
      }
    const allowedProprietor = new Set(PROPRIETOR_FIELDS.map((spec) => spec.name));
    if (form.proprietors) {
      if (data.proprietors.length < form.proprietors.min)
        ctx.addIssue({ code: "custom", message: "Missing proprietors" });
      for (const p of data.proprietors) {
        if (Object.keys(p).some((key) => !allowedProprietor.has(key) && p[key] !== ""))
          ctx.addIssue({ code: "custom", message: "Unexpected proprietor field supplied" });
        for (const spec of PROPRIETOR_FIELDS) {
          const error = validate(spec, p[spec.name]);
          if (error) ctx.addIssue({ code: "custom", message: error });
        }
      }
    } else if (data.proprietors.length) {
      ctx.addIssue({ code: "custom", message: "Proprietors are not used by this service" });
    }
    if (form.attestation && !data.attested)
      ctx.addIssue({ code: "custom", message: "Confirm the attestation" });
  });

export function requestStatusLabel(status: string): string {
  if (status === "Processing") return "Under Review";
  if (status === "Pending" || status === "Completed" || status === "Rejected") return status;
  return status;
}
export function rejectionReason(details: unknown): string {
  if (!details || typeof details !== "object" || Array.isArray(details)) return "";
  const value = (details as Record<string, unknown>)["rejection_reason"];
  return typeof value === "string" ? value.trim() : "";
}
