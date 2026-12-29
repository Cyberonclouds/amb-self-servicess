import { describe, expect, it } from "vitest";
import {
  CAC_REGISTRATION_SERVICES,
  JAMB_SERVICES,
  NEWSPAPER_SERVICES,
  PROPRIETOR_FIELDS,
  RESULT_CHECKER_SERVICES,
  SERVICE_FORMS,
  TAX_JTB_SERVICES,
  isFieldVisible,
  rejectionReason,
  requestStatusLabel,
  validateRequest,
  type ServiceName,
} from "@/lib/service-requests";

describe("service request catalogue", () => {
  it("covers CAC, NIN, Tax/JTB, Newspaper, Result Checker and JAMB services", () => {
    for (const service of [
      "CAC Company",
      "CAC Business Name",
      "BVN Modification",
      "NIN Modification",
      "JTB Individual Certificate",
      "JTB TIN Certificate",
      "Newspaper Change of Name",
      "Newspaper Name Publication",
      "Newspaper Company Publication",
      "Newspaper Other Services",
      "Result Checker NECO",
      "Result Checker NABTEB",
      "Result Checker WAEC",
      "Result Checker NTAIS",
      "JAMB Result Upload",
      "JAMB Change Course",
      "JAMB Change Institution",
      "JAMB NTAIS",
    ])
      expect(SERVICE_FORMS).toHaveProperty(service);
  });

  it("every tab service has a form definition", () => {
    const all: readonly ServiceName[] = [
      ...CAC_REGISTRATION_SERVICES,
      ...TAX_JTB_SERVICES,
      ...NEWSPAPER_SERVICES,
      ...RESULT_CHECKER_SERVICES,
      ...JAMB_SERVICES,
    ];
    for (const service of all) expect(SERVICE_FORMS[service].service).toBe(service);
  });

  it("uses the NIN modification fee for the selected modification type", () => {
    expect(SERVICE_FORMS["NIN Modification"].pricing?.options["Change Date Of Birth"]?.fee).toBe(
      45000,
    );
    expect(SERVICE_FORMS["NIN Modification"].pricing?.options["Change of Name"]?.priceKey).toBe(
      "NIN Mod:Change of Name",
    );
  });

  it("accepts a complete result checker request", () => {
    const values = {
      candidate_name: "Ada Obi",
      exam_number: "1234567890",
      exam_year: "2025",
      phone: "08012345678",
      email: "ada@example.com",
      state: "Lagos",
      lga: "Ikeja",
    };
    expect(validateRequest(SERVICE_FORMS["Result Checker NECO"], values, [], false)).toBeNull();
  });

  it("requires the core fields for new service requests", () => {
    expect(validateRequest(SERVICE_FORMS["Result Checker NECO"], {}, [], false)).toBe(
      "Enter Candidate Name",
    );
    expect(validateRequest(SERVICE_FORMS["JAMB Change Course"], {}, [], false)).toBe(
      "Enter JAMB Registration Number",
    );
    expect(validateRequest(SERVICE_FORMS["Newspaper Change of Name"], {}, [], false)).toBe(
      "Enter Current Full Name",
    );
  });

  it("allows future publication dates but not future dates of birth", () => {
    const publication = {
      current_name: "Ada Obi",
      new_name: "Ada Obi-Ade",
      dob: "1995-01-01",
      gender: "Female",
      nationality: "Nigerian",
      state_origin: "Lagos",
      lga_origin: "Ikeja",
      occupation: "Trader",
      address: "1 Main Street",
      phone: "08012345678",
      email: "ada@example.com",
      reason: "Marriage",
      newspaper: "The Guardian",
      publication_date: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
      id_document: new File(["x"], "id.jpg", { type: "image/jpeg" }),
      affidavit: new File(["x"], "affidavit.pdf", { type: "application/pdf" }),
      passport: new File(["x"], "passport.png", { type: "image/png" }),
    };
    expect(
      validateRequest(SERVICE_FORMS["Newspaper Change of Name"], publication, [], true),
    ).toBeNull();
    expect(
      validateRequest(
        SERVICE_FORMS["Newspaper Change of Name"],
        { ...publication, dob: "2999-01-01" },
        [],
        true,
      ),
    ).toContain("Date of Birth");
  });

  it("uses optional middle name and alternative contact fields for BVN Android User", () => {
    const values = {
      agent_location: "Ikeja",
      agent_bvn: "12345678901",
      account_number: "0123456789",
      bank_name: "First Bank",
      account_name: "Ada Obi",
      first_name: "Ada",
      last_name: "Obi",
      nin: "12345678901",
      dob: "1995-01-01",
      email: "ada@example.com",
      phone: "08012345678",
      address: "1 Main Street",
      state: "Lagos",
      lga: "Ikeja",
    };
    expect(validateRequest(SERVICE_FORMS["BVN Android User"], values, [], false)).toBeNull();
    expect(
      validateRequest(
        SERVICE_FORMS["BVN Android User"],
        { ...values, dob: "1995-01-01", middle_name: "Grace", alt_email: "alt@example.com", alt_phone: "08087654321" },
        [],
        false,
      ),
    ).toBeNull();
  });

  it("removes applicant details and supporting documents from NIN and BVN modification forms", () => {
    for (const service of ["NIN Modification", "BVN Modification"] as const) {
      const titles = SERVICE_FORMS[service].sections.map((section) => section.title);
      expect(titles).not.toContain("Applicant Details");
      expect(titles).not.toContain("Supporting Documents");
    }
  });

  it("splits CAC proprietor names into first name, surname and optional other names", () => {
    const names = PROPRIETOR_FIELDS.map((field) => field.name);
    expect(names).toEqual(expect.arrayContaining(["first_name", "surname", "other_name"]));
    expect(names).not.toContain("name");
    expect(PROPRIETOR_FIELDS.find((field) => field.name === "other_name")?.optional).toBe(true);
  });

  it("shows only the matching NIN Modification fields and validates dates of birth", () => {
    const base = {
      nin: "12345678901",
    };
    const form = SERVICE_FORMS["NIN Modification"];
    const nameFields = form.sections.flatMap((s) => s.fields);
    expect(
      isFieldVisible(
        nameFields.find((f) => f.name === "old_surname")!,
        { modification_type: "Correction of Name" },
      ),
    ).toBe(true);
    expect(
      isFieldVisible(
        nameFields.find((f) => f.name === "new_phone")!,
        { modification_type: "Correction of Name" },
      ),
    ).toBe(false);
    expect(
      validateRequest(
        form,
        { ...base, modification_type: "Change of Phone Number", new_phone: "08087654321" },
        [],
        true,
      ),
    ).toBeNull();
    expect(
      validateRequest(
        form,
        {
          ...base,
          modification_type: "Change Date Of Birth",
          old_dob: "1990-01-01",
          new_dob: "1991-02-02",
        },
        [],
        true,
      ),
    ).toBeNull();
    expect(
      validateRequest(
        form,
        {
          ...base,
          modification_type: "Change Date Of Birth",
          old_dob: "1990-01-01",
          new_dob: "2999-02-02",
        },
        [],
        true,
      ),
    ).toContain("New Date of Birth");
  });

  it("maps statuses for users and reads rejection reasons", () => {
    expect(requestStatusLabel("Pending")).toBe("Pending");
    expect(requestStatusLabel("Processing")).toBe("Under Review");
    expect(requestStatusLabel("Completed")).toBe("Completed");
    expect(requestStatusLabel("Rejected")).toBe("Rejected");
    expect(rejectionReason({ rejection_reason: "Incomplete document" })).toBe(
      "Incomplete document",
    );
    expect(rejectionReason({})).toBe("");
  });
});
