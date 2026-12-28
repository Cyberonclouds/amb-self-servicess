import { createFileRoute } from "@tanstack/react-router";
import { RegistrationPage } from "@/components/registration-page";
import { CAC_REGISTRATION_SERVICES } from "@/lib/service-requests";
export const Route = createFileRoute("/_authenticated/cac-registrations")({
  validateSearch: (search: Record<string, unknown>) => ({
    tab: typeof search["tab"] === "string" ? search["tab"] : "CAC Company",
  }),
  head: () => ({
    meta: [
      { title: "CAC Company & Business Name Registration — AMB Tech" },
      {
        name: "description",
        content:
          "Prepare company and business name registrations with proprietor details and documents.",
      },
      { property: "og:title", content: "CAC Registrations — AMB Tech" },
      {
        property: "og:description",
        content: "Company and business name registration applications.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CacPage,
});
function CacPage() {
  const { tab } = Route.useSearch();
  return (
    <RegistrationPage
      title="CAC Registrations"
      path="/cac-registrations"
      services={CAC_REGISTRATION_SERVICES}
      selected={tab === "CAC Business Name" ? tab : "CAC Company"}
    />
  );
}
