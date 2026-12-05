import { createFileRoute } from "@tanstack/react-router";
import { RegistrationPage } from "@/components/registration-page";
export const Route = createFileRoute("/_authenticated/tax-jtb")({
  validateSearch: (search: Record<string, unknown>) => ({ tab: typeof search["tab"] === "string" ? search["tab"] : "JTB Individual Certificate" }),
  head: () => ({ meta: [{ title: "Tax / JTB Certificates — AMB Tech" }, { name: "description", content: "Prepare JTB individual and company TIN certificate applications." }, { property: "og:title", content: "Tax / JTB Certificates — AMB Tech" }, { property: "og:description", content: "Individual and company TIN certificate applications." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: TaxPage,
});
function TaxPage() { const { tab } = Route.useSearch(); return <RegistrationPage title="Tax / JTB Services" services={["JTB Individual Certificate", "JTB TIN Certificate"]} selected={tab === "JTB TIN Certificate" ? tab : "JTB Individual Certificate"} />; }