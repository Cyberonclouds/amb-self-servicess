import { createFileRoute } from "@tanstack/react-router";
import { RegistrationPage } from "@/components/registration-page";
import { RESULT_CHECKER_SERVICES, type ServiceName } from "@/lib/service-requests";
export const Route = createFileRoute("/_authenticated/result-checker")({
  validateSearch: (search: Record<string, unknown>) => ({
    tab: typeof search["tab"] === "string" ? search["tab"] : "Result Checker NECO",
  }),
  head: () => ({
    meta: [
      { title: "Result Checker — AMB Tech" },
      {
        name: "description",
        content: "Request NECO, NABTEB, WAEC and NTAIS result checker tokens.",
      },
      { property: "og:title", content: "Result Checker — AMB Tech" },
      {
        property: "og:description",
        content: "NECO, NABTEB, WAEC and NTAIS result checker requests.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ResultCheckerPage,
});
function ResultCheckerPage() {
  const { tab } = Route.useSearch();
  const selected = (RESULT_CHECKER_SERVICES as readonly string[]).includes(tab)
    ? (tab as ServiceName)
    : "Result Checker NECO";
  return (
    <RegistrationPage
      title="Result Checker"
      path="/result-checker"
      services={RESULT_CHECKER_SERVICES}
      selected={selected}
    />
  );
}
