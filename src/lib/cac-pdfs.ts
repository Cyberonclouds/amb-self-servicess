export type CacDocumentKind = "certificate" | "status-report" | "memorandum";
export type CacDocument = { kind: CacDocumentKind; label: string };
export type CacRequestRecord = {
  id: string;
  service: string;
  user_email?: string | null;
  fee?: number;
  created_at?: string;
  details: unknown;
};

export const CAC_DOCUMENTS: Record<string, CacDocument[]> = {
  "CAC Business Name": [
    { kind: "certificate", label: "Download CAC Certificate" },
    { kind: "status-report", label: "Download Status Report" },
  ],
  "CAC Company": [
    { kind: "certificate", label: "Download CAC Certificate" },
    { kind: "status-report", label: "Download Status Report" },
    { kind: "memorandum", label: "Download Memorandum" },
  ],
};

export function cacDocumentsFor(service: string): CacDocument[] {
  return CAC_DOCUMENTS[service] ?? [];
}

type ParsedDetails = {
  values: Record<string, string>;
  proprietors: Record<string, string>[];
};

function parseDetails(details: unknown): ParsedDetails {
  if (!details || typeof details !== "object" || Array.isArray(details)) {
    return { values: {}, proprietors: [] };
  }
  const raw = details as Record<string, unknown>;
  const rawValues =
    raw["values"] && typeof raw["values"] === "object" && !Array.isArray(raw["values"])
      ? (raw["values"] as Record<string, unknown>)
      : {};
  const values: Record<string, string> = {};
  for (const [key, value] of Object.entries(rawValues)) {
    if (typeof value === "string") values[key] = value.trim();
  }
  const proprietors = Array.isArray(raw["proprietors"])
    ? raw["proprietors"]
        .filter(
          (p): p is Record<string, unknown> =>
            Boolean(p) && typeof p === "object" && !Array.isArray(p),
        )
        .map((p) => {
          const clean: Record<string, string> = {};
          for (const [key, value] of Object.entries(p)) {
            if (typeof value === "string") clean[key] = value.trim();
          }
          return clean;
        })
    : [];
  return { values, proprietors };
}

function proprietorName(proprietor: Record<string, string>): string {
  const parts = [
    proprietor["first_name"],
    proprietor["other_name"],
    proprietor["surname"],
  ].filter(Boolean);
  if (parts.length) return parts.join(" ");
  return proprietor["name"] ?? "";
}

function escapePdfText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)")
    .replace(/[^\x20-\x7E]/g, "?");
}

function wrapLine(value: string, maxChars: number): string[] {
  const result: string[] = [];
  for (const raw of value.split("\n")) {
    if (!raw.trim()) {
      result.push("");
      continue;
    }
    let current = "";
    for (const word of raw.trim().split(/\s+/)) {
      if (!current) current = word;
      else if (`${current} ${word}`.length <= maxChars) current = `${current} ${word}`;
      else {
        result.push(current);
        current = word;
      }
    }
    if (current) result.push(current);
  }
  return result;
}

type PdfLine = { text: string; size?: number; bold?: boolean; gapAfter?: number };

function createPdfBlob(lines: PdfLine[]): Blob {
  const encoder = new TextEncoder();
  const pages: { text: string; size: number; bold: boolean; y: number }[][] = [];
  let current: { text: string; size: number; bold: boolean; y: number }[] = [];
  let y = 790;
  for (const line of lines) {
    const size = line.size ?? 11;
    const lineHeight = size + 6;
    const maxChars = size >= 16 ? 52 : size >= 13 ? 74 : 94;
    for (const text of wrapLine(line.text, maxChars)) {
      if (y - lineHeight < 50) {
        pages.push(current);
        current = [];
        y = 790;
      }
      current.push({ text, size, bold: Boolean(line.bold), y });
      y -= lineHeight;
    }
    if (line.gapAfter) y -= line.gapAfter;
  }
  if (current.length || !pages.length) pages.push(current);

  const contents = pages.map(
    (page) =>
      "BT\n" +
      page
        .map(
          (line) =>
            `/${line.bold ? "F2" : "F1"} ${line.size} Tf 1 0 0 1 50 ${line.y} Tm (${escapePdfText(line.text)}) Tj`,
        )
        .join("\n") +
      "\nET",
  );
  const objects: string[] = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Kids [${pages.map((_, index) => `${5 + index * 2} 0 R`).join(" ")}] /Count ${pages.length} >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>",
  ];
  pages.forEach((_, index) => {
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + index * 2} 0 R >>`,
    );
    const stream = contents[index];
    objects.push(
      `<< /Length ${encoder.encode(stream).length} >>\nstream\n${stream}\nendstream`,
    );
  });

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  objects.forEach((object, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let index = 1; index <= objects.length; index++) {
    pdf += `${String(offsets[index]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return new Blob([encoder.encode(pdf)], { type: "application/pdf" });
}

function documentLines(
  kind: CacDocumentKind,
  row: CacRequestRecord,
  values: Record<string, string>,
  proprietors: Record<string, string>[],
): PdfLine[] {
  const reference = `AMB-${row.id.slice(0, 8).toUpperCase()}`;
  const issued = new Date().toISOString().slice(0, 10);
  const isCompany = row.service === "CAC Company";
  const name = values["option1"] || values["option2"] || "(Proposed name)";
  const alternativeName = values["option2"] || "";
  const entityType =
    values["company_type"] || values["business_type"] || (isCompany ? "Company" : "Business Name");
  const address = values["address"] || "";
  const nature = values["nature"] || "";
  const shareCapital = values["share_capital"] || "";
  const owners = proprietors.map(proprietorName).filter(Boolean);
  const lines: PdfLine[] = [];
  const push = (text: string, options: Omit<PdfLine, "text"> = {}) =>
    lines.push({ text, ...options });

  if (kind === "certificate") {
    push("CORPORATE AFFAIRS COMMISSION", { size: 16, bold: true });
    push("CAC CERTIFICATE", { size: 20, bold: true, gapAfter: 8 });
    push(isCompany ? "Certificate of Incorporation" : "Certificate of Registration", {
      size: 14,
      bold: true,
      gapAfter: 12,
    });
    push(`Registration Reference: ${reference}`);
    push(`Name: ${name}`);
    if (alternativeName) push(`Alternative Name: ${alternativeName}`);
    push(`Registration Type: ${entityType}`);
    if (address) push(`Registered Address: ${address}`);
    if (shareCapital) push(`Share Capital: ${shareCapital}`);
    if (owners.length) push(`Proprietors / Directors: ${owners.join(", ")}`);
    push(`Status: Completed`, { gapAfter: 10 });
    push(
      `This certifies that the ${isCompany ? "company" : "business name"} described above has completed its registration process with AMB Communication Tech Ltd.`,
      { gapAfter: 10 },
    );
    push(`Issued Date: ${issued}`);
    push(`Request Reference: ${reference}`);
  } else if (kind === "status-report") {
    push("CORPORATE AFFAIRS COMMISSION", { size: 16, bold: true });
    push("CAC STATUS REPORT", { size: 20, bold: true, gapAfter: 8 });
    push("Official Status Report", { size: 14, bold: true, gapAfter: 12 });
    push(`Report Reference: ${reference}`);
    push(`Requested By: ${row.user_email ?? "Customer"}`);
    push(`Service: ${row.service}`);
    push(`Name: ${name}`);
    push(`Alternative Name: ${alternativeName || "N/A"}`);
    push(`Registration Type: ${entityType}`);
    push(`Registered Address: ${address || "N/A"}`);
    push(`Nature of Business: ${nature || "N/A"}`);
    if (shareCapital) push(`Share Capital: ${shareCapital}`);
    if (owners.length) push(`Proprietors / Directors: ${owners.join(", ")}`);
    push(`Current Status: COMPLETED`, { gapAfter: 10 });
    push("This status report is generated from the completed AMB CAC registration record.", {
      gapAfter: 10,
    });
    push(`Report Date: ${issued}`);
  } else {
    push("CORPORATE AFFAIRS COMMISSION", { size: 16, bold: true });
    push("MEMORANDUM AND ARTICLES OF ASSOCIATION", { size: 18, bold: true, gapAfter: 8 });
    push(name, { size: 14, bold: true, gapAfter: 12 });
    push(`Registration Reference: ${reference}`);
    push(`Company Type: ${entityType}`);
    push(`Registered Address: ${address || "N/A"}`);
    push(`Share Capital: ${shareCapital || "N/A"}`);
    push(`Nature of Business / Objects: ${nature || "N/A"}`);
    if (owners.length) push(`Subscribers / Proprietors: ${owners.join(", ")}`, { gapAfter: 10 });
    push("MEMORANDUM OF ASSOCIATION", { size: 13, bold: true, gapAfter: 4 });
    push(
      `The company is a ${entityType} with its registered office at ${address || "the address stated above"}. Its objects include: ${nature || "the business stated above"}.`,
      { gapAfter: 8 },
    );
    push("ARTICLES OF ASSOCIATION", { size: 13, bold: true, gapAfter: 4 });
    push(
      "The company shall be governed by the applicable company rules, with the proprietors/directors listed above as the subscribers.",
      { gapAfter: 10 },
    );
    push(`Issued Date: ${issued}`);
  }
  push("", { gapAfter: 4 });
  push("Generated by AMB Communication Tech Ltd", { size: 9 });
  return lines;
}

export function buildCacPdf(row: CacRequestRecord, kind: CacDocumentKind): Blob {
  const { values, proprietors } = parseDetails(row.details);
  return createPdfBlob(documentLines(kind, row, values, proprietors));
}

export function downloadCacPdf(row: CacRequestRecord, kind: CacDocumentKind): void {
  const blob = buildCacPdf(row, kind);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${row.service.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-${kind}.pdf`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
