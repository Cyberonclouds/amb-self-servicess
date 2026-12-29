import { Link } from "@tanstack/react-router";
import { useEffect, useState, type ComponentType } from "react";
import {
  Award, BookOpen, Box, Building2, ChevronDown, Clock, FileText, GraduationCap, HelpCircle,
  LayoutGrid, Lock, LogOut, Menu, Newspaper, Printer, Settings, ShieldCheck, Smartphone,
  Tv, User, Wallet, Wifi, X, Zap,
} from "lucide-react";
import logo from "@/assets/amb-logo.png.asset.json";
import { UserAvatar } from "@/components/profile-picture";

type Icon = ComponentType<{ className?: string }>;
type RoutePath = "/" | "/self-services" | "/admin" | "/super-admin" | "/bvn-services" | "/nin-services" | "/data-airtime" | "/profile" | "/cac-registrations" | "/tax-jtb" | "/newspaper-services" | "/result-checker" | "/jamb-services" | "/academy" | "/wallet" | "/epin";

export type NavItem = { label: string; icon: Icon; to?: RoutePath; desc?: string };
export type NavGroup = { label: string; icon: Icon; items: NavItem[] };
export type NavEntry = NavItem | NavGroup;

const isGroup = (e: NavEntry): e is NavGroup => "items" in e;

/** Every service in the platform. Groups open as dropdowns in the menu. */
export const NAV: NavEntry[] = [
  { label: "Overview", icon: LayoutGrid, to: "/" },
  { label: "My Wallet", icon: Wallet, to: "/wallet", desc: "Balance and deposit wallet" },
  { label: "Self Services", icon: Box, to: "/self-services", desc: "Authenticator & work portal" },
  { label: "E-pin Print", icon: Printer, to: "/epin", desc: "MTN · Airtel · GLO · T2 (Premium)" },
  {
    label: "Identity Services", icon: ShieldCheck,
    items: [
      { label: "BVN Services", icon: ShieldCheck, to: "/bvn-services", desc: "Verification, modification, retrievers" },
      { label: "NIN Services", icon: User, to: "/nin-services", desc: "Modifications, IPE, validations" },
    ],
  },
  {
    label: "Business & CAC", icon: Building2,
    items: [
      { label: "CAC Registrations", icon: Building2, to: "/cac-registrations", desc: "Company and Business Name" },
      { label: "Tax / JTB Services", icon: FileText, to: "/tax-jtb", desc: "Individual and TIN certificates" },
      { label: "Newspaper Services", icon: Newspaper, to: "/newspaper-services", desc: "Name and company publications" },
    ],
  },
  {
    label: "Bills & Recharge", icon: Wifi,
    items: [
      { label: "Data", icon: Wifi, to: "/data-airtime", desc: "MTN, GLO, AIRTEL, 9MOBILE" },
      { label: "Airtime", icon: Smartphone, to: "/data-airtime", desc: "All networks, instant" },
      { label: "Cable Subscriptions", icon: Tv, desc: "GOtv, DStv, Startimes" },
      { label: "Electricity Bills", icon: Zap, desc: "Prepaid, postpaid, all discos" },
    ],
  },
  {
    label: "Education & Results", icon: BookOpen,
    items: [
      { label: "Result Checker", icon: BookOpen, to: "/result-checker", desc: "NECO, NABTEB, WAEC, NTAIS" },
      { label: "JAMB Services", icon: Award, to: "/jamb-services", desc: "Result upload, change course" },
      { label: "AMB Academy", icon: GraduationCap, to: "/academy", desc: "Hausa and English video lessons" },
    ],
  },
  { label: "Transactions", icon: Clock, desc: "Every service you used" },
  { label: "My Profile", icon: Settings, to: "/profile", desc: "Personal details and membership" },
];

type Props = { userName: string; avatarUrl?: string | null; admin: boolean; superAdmin: boolean; onSignOut: () => void };

function Leaf({ item, onNavigate, sub = false }: { item: NavItem; onNavigate?: (() => void) | undefined; sub?: boolean }) {
  const base = "flex w-full items-center gap-3 rounded-lg text-sm";
  const pad = sub ? "px-3 py-2 text-[13px]" : "px-3 py-3";
  const look = item.to
    ? "text-muted-foreground hover:bg-muted hover:text-foreground"
    : "cursor-not-allowed text-muted-foreground/70";
  const body = (
    <>
      <item.icon className={`shrink-0 ${sub ? "h-3.5 w-3.5" : "h-4 w-4"}`} />
      <span className="min-w-0 flex-1 text-left">
        <span className="block truncate">{item.label}</span>
        {item.desc && <span className="block truncate text-[10px] font-normal text-muted-foreground">{item.desc}</span>}
      </span>
      {!item.to && <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">Soon</span>}
    </>
  );
  if (item.to) {
    return (
      <Link to={item.to} {...(item.to === "/data-airtime" ? { search: { tab: item.label === "Airtime" ? "airtime" as const : "data" as const } } : {})} onClick={onNavigate} className={`${base} ${pad} font-medium hover:bg-muted`}>{body}</Link>
    );
  }
  return (
    <button type="button" disabled aria-disabled="true" className={`${base} ${pad} ${look}`}>{body}</button>
  );
}

function Group({ section, onNavigate }: { section: NavGroup; onNavigate?: (() => void) | undefined }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium text-muted-foreground hover:bg-muted"
      >
        <section.icon className="h-4 w-4 shrink-0" />
        <span className="flex-1 text-left">{section.label}</span>
        <span className="text-[10px] text-muted-foreground">{section.items.length}</span>
        <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="mb-1 ml-5 space-y-0.5 border-l border-border pl-2">
          {section.items.map((it) => <Leaf key={it.label} item={it} sub onNavigate={onNavigate} />)}
        </div>
      )}
    </div>
  );
}

function NavList({ admin, superAdmin, onNavigate, onSignOut }: Omit<Props, "userName"> & { onNavigate?: (() => void) | undefined }) {
  return (
    <nav className="space-y-1">
      {NAV.map((entry) => (
        isGroup(entry)
          ? <Group key={entry.label} section={entry} onNavigate={onNavigate} />
          : <Leaf key={entry.label} item={entry} onNavigate={onNavigate} />
      ))}
      <div className="my-2 border-t border-border" />
      {admin && <Leaf item={{ label: "Admin dashboard", icon: Lock, to: "/admin" }} onNavigate={onNavigate} />}
      {superAdmin && <Leaf item={{ label: "Super admin", icon: Lock, to: "/super-admin" }} onNavigate={onNavigate} />}
      <button onClick={onSignOut} className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium text-muted-foreground hover:bg-muted">
        <LogOut className="h-4 w-4 shrink-0" />Sign out
      </button>
    </nav>
  );
}

/** Desktop rail: full service list with grouped dropdowns. */
export function AppSidebar({ userName, avatarUrl, admin, superAdmin, onSignOut }: Props) {
  return (
    <aside className="sticky top-0 hidden h-screen w-72 shrink-0 flex-col overflow-y-auto border-r border-border bg-card p-4 lg:flex">
      <div className="flex items-center gap-3 border-b border-border px-2 pb-4">
        <img src={logo.url} alt="AMB Tech logo" className="h-12 w-12 rounded" />
        <div><p className="text-lg font-bold text-brand-deep">AMB TECH</p><p className="text-xs text-muted-foreground">Digital Services Platform</p></div>
      </div>
      <div className="mt-4 flex items-center gap-3 px-2">
        <div className="grid h-9 w-9 place-items-center overflow-hidden rounded-lg bg-primary font-bold text-primary-foreground"><UserAvatar url={avatarUrl} name={userName} className="h-full w-full" /></div>
        <div className="flex-1"><p className="max-w-40 truncate text-sm font-semibold">{userName}</p><p className="text-xs text-muted-foreground">Personal Account</p></div>
        <span className="h-2 w-2 rounded-full bg-success" />
      </div>
      <p className="mt-6 px-2 text-[10px] font-semibold tracking-[0.3em] text-muted-foreground">ALL SERVICES</p>
      <div className="mt-2"><NavList admin={admin} superAdmin={superAdmin} onSignOut={onSignOut} /></div>
      <div className="mt-auto rounded-xl border border-border bg-secondary/50 p-4">
        <p className="flex items-center gap-2 text-sm font-semibold text-accent-foreground"><HelpCircle className="h-4 w-4" />Need help?</p>
        <p className="mt-1 text-xs text-muted-foreground">Our support team is here.</p>
      </div>
      <p className="mt-6 text-center text-[10px] text-muted-foreground">AMB TECH LTD · VERSION 1.0</p>
    </aside>
  );
}

/** Mobile menu bar: hamburger opens the same service list as a slide-out panel. */
export function MobileMenuBar({ userName, avatarUrl, admin, superAdmin, onSignOut }: Props) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <header className="sticky top-0 z-40 flex h-14 items-center gap-3 border-b border-border bg-card px-4 lg:hidden">
        <button
          type="button"
          aria-label="Open menu"
          aria-expanded={open}
          onClick={() => setOpen(true)}
          className="grid h-9 w-9 place-items-center rounded-lg border border-border text-foreground hover:bg-muted"
        >
          <Menu className="h-5 w-5" />
        </button>
        <img src={logo.url} alt="AMB Tech logo" className="h-8 w-8 rounded" />
        <p className="flex-1 truncate text-sm font-bold text-brand-deep">AMB TECH</p>
        <Link to="/self-services" className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground">Self Services</Link>
      </header>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" aria-label="Close menu" onClick={close} className="absolute inset-0 bg-foreground/50" />
          <div role="dialog" aria-label="All services menu" className="absolute inset-y-0 left-0 flex w-[88%] max-w-xs flex-col overflow-y-auto border-r border-border bg-card p-4">
            <div className="flex items-center gap-3 border-b border-border pb-4">
              <img src={logo.url} alt="AMB Tech logo" className="h-10 w-10 rounded" />
              <div className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full bg-primary text-xs font-bold text-primary-foreground"><UserAvatar url={avatarUrl} name={userName} className="h-full w-full" /></div>
              <div className="min-w-0 flex-1"><p className="text-base font-bold text-brand-deep">AMB TECH</p><p className="max-w-36 truncate text-xs text-muted-foreground">{userName}</p></div>
              <button type="button" aria-label="Close menu" onClick={close} className="grid h-9 w-9 place-items-center rounded-lg border border-border hover:bg-muted"><X className="h-4 w-4" /></button>
            </div>
            <p className="mt-5 px-2 text-[10px] font-semibold tracking-[0.3em] text-muted-foreground">ALL SERVICES</p>
            <div className="mt-2">
              <NavList admin={admin} superAdmin={superAdmin} onNavigate={close} onSignOut={() => { close(); onSignOut(); }} />
            </div>
            <p className="mt-6 text-center text-[10px] text-muted-foreground">AMB TECH LTD · VERSION 1.0</p>
          </div>
        </div>
      )}
    </>
  );
}
