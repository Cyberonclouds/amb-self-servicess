import { createFileRoute } from "@tanstack/react-router";
import { RegistrationPage } from "@/components/registration-page";
import { JAMB_SERVICES, type ServiceName } from "@/lib/service-requests";
export const Route = createFileRoute("/_authenticated/jamb-services")({
  validateSearch: (search: Record<string, unknown>) => ({
    tab: typeof search["tab"] === "string" ? search["tab"] : "JAMB Result Upload",
  }),
  head: () => ({
    meta: [
      { title: "JAMB Services — AMB Tech" },
      {
        name: "description",
        content: "JAMB result upload, change of course, change of institution and NTAIS support.",
      },
      { property: "og:title", content: "JAMB Services — AMB Tech" },
      {
        property: "og:description",
        content: "JAMB result upload, change of course and institution requests.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: JambPage,
});
function JambPage() {
  const { tab } = Route.useSearch();
  const selected = (JAMB_SERVICES as readonly string[]).includes(tab)
    ? (tab as ServiceName)
    : "JAMB Result Upload";
  return (
    <RegistrationPage
      title="JAMB Services"
      path="/jamb-services"
      services={JAMB_SERVICES}
      selected={selected}
    />
  );
}
