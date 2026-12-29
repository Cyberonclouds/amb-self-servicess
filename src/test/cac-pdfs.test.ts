import { describe, expect, it } from "vitest";
import { buildCacPdf, cacDocumentsFor } from "@/lib/cac-pdfs";

const details = {
  values: {
    option1: "Sunrise Ventures Ltd",
    option2: "Sunrise Enterprises",
    company_type: "Private Company Limited by Shares",
    share_capital: "1000000",
    address: "1 Main Street, Ikeja",
    nature: "General trading",
  },
  proprietors: [
    {
      first_name: "Ada",
      other_name: "Grace",
      surname: "Obi",
    },
  ],
};

describe("CAC PDF documents", () => {
  it("gives Business Name two PDFs and Company three PDFs", () => {
    expect(cacDocumentsFor("CAC Business Name").map((doc) => doc.kind)).toEqual([
      "certificate",
      "status-report",
    ]);
    expect(cacDocumentsFor("CAC Company").map((doc) => doc.kind)).toEqual([
      "certificate",
      "status-report",
      "memorandum",
    ]);
    expect(cacDocumentsFor("NIN Modification")).toEqual([]);
  });

  it("builds downloadable PDF blobs for each CAC document", async () => {
    for (const service of ["CAC Business Name", "CAC Company"]) {
      for (const doc of cacDocumentsFor(service)) {
        const blob = buildCacPdf(
          { id: "12345678-1234-1234-1234-123456789012", service, details },
          doc.kind,
        );
        expect(blob.type).toBe("application/pdf");
        const text = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(reader.error);
          reader.readAsText(blob);
        });
        expect(text.startsWith("%PDF-1.4")).toBe(true);
        expect(text).toContain("AMB-12345678");
      }
    }
  });
});
