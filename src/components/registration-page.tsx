import { Link } from "@tanstack/react-router";
import { ArrowLeft, Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ServiceRequestForm } from "@/components/service-request-form";
import { SERVICE_FORMS, type ServiceName } from "@/lib/service-requests";
import logo from "@/assets/amb-logo.png.asset.json";

export type RegistrationPath =
  "/cac-registrations" | "/tax-jtb" | "/newspaper-services" | "/result-checker" | "/jamb-services";

export function RegistrationPage({
  title,
  services,
  selected,
  path,
}: {
  title: string;
  services: readonly ServiceName[];
  selected: ServiceName;
  path: RegistrationPath;
}) {
  return (
    <div className="min-h-screen bg-background">
      <header className="flex items-center gap-3 border-b border-border bg-card px-4 py-4">
        <Button variant="ghost" size="sm" asChild>
          <Link to="/">
            <ArrowLeft />
            Dashboard
          </Link>
        </Button>
        <img src={logo.url} alt="AMB Tech" className="ml-auto h-9 w-9" />
      </header>
      <main className="mx-auto max-w-4xl space-y-7 p-4 md:p-8">
        <div className="border-b border-border pb-6">
          <p className="text-xs font-semibold text-primary">AMB COMMUNICATION TECH LTD</p>
          <h1 className="mt-2 flex items-center gap-3 text-2xl font-bold">
            <Building2 className="h-7 w-7 text-success" />
            {title}
          </h1>
        </div>
        <nav aria-label={title} className="flex flex-wrap gap-2">
          {services.map((service) => (
            <Button
              key={service}
              variant={selected === service ? "default" : "outline"}
              asChild
              className="h-auto min-h-10 whitespace-normal text-left"
            >
              <Link to={path} search={{ tab: service }}>
                {SERVICE_FORMS[service].title}
              </Link>
            </Button>
          ))}
        </nav>
        <ServiceRequestForm key={selected} service={selected} />
        <footer className="border-t border-border py-5 text-xs text-muted-foreground">
          © AMB Communication Tech Ltd
        </footer>
      </main>
    </div>
  );
}
