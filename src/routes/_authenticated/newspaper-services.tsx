import { createFileRoute } from "@tanstack/react-router";
import { RegistrationPage } from "@/components/registration-page";
import { NEWSPAPER_SERVICES, type ServiceName } from "@/lib/service-requests";
export const Route = createFileRoute("/_authenticated/newspaper-services")({
  validateSearch: (search: Record<string, unknown>) => ({
    tab: typeof search["tab"] === "string" ? search["tab"] : "Newspaper Change of Name",
  }),
  head: () => ({
    meta: [
      { title: "Newspaper Services — AMB Tech" },
      {
        name: "description",
        content: "Publish change of name, name and company notices in national newspapers.",
      },
      { property: "og:title", content: "Newspaper Services — AMB Tech" },
      { property: "og:description", content: "Change of name and company publication requests." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: NewspaperPage,
});
function NewspaperPage() {
  const { tab } = Route.useSearch();
  const selected = (NEWSPAPER_SERVICES as readonly string[]).includes(tab)
    ? (tab as ServiceName)
    : "Newspaper Change of Name";
  return (
    <RegistrationPage
      title="Newspaper Services"
      path="/newspaper-services"
      services={NEWSPAPER_SERVICES}
      selected={selected}
    />
  );
}
