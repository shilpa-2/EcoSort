import React, { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  BarChart3,
  BookOpen,
  Building2,
  ExternalLink,
  GitCompare,
  History,
  Home,
  Info,
  Mail,
  MapPin,
  Menu,
  Phone,
  ScanLine,
  Sparkles,
  X,
} from "lucide-react";
import { EcoLogo } from "../components/EcoLogo";

const PRIMARY_NAV = [
  { type: "route", to: "/", label: "Home", icon: Home, end: true },
  { type: "hash", to: "/#how-it-works", hash: "how-it-works", label: "How It Works", icon: Sparkles },
  { type: "route", to: "/classify", label: "Classify Waste", icon: ScanLine },
  { type: "route", to: "/dashboard", label: "Dashboard", icon: BarChart3 },
  { type: "route", to: "/history", label: "History", icon: History },
  { type: "route", to: "/models", label: "Models", icon: GitCompare },
  { type: "route", to: "/guide", label: "Disposal Guide", icon: BookOpen },
  { type: "route", to: "/about", label: "About", icon: Info },
  { type: "hash", to: "#contact", hash: "contact", label: "Contact", icon: Mail },
];

export function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const drawerRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    const dialog = drawerRef.current;
    if (!dialog) return;
    if (mobileOpen && !dialog.open) {
      dialog.showModal();
    } else if (!mobileOpen && dialog.open) {
      dialog.close();
    }
  }, [mobileOpen]);

  useEffect(() => {
    const dialog = drawerRef.current;
    if (!dialog) return;
    const onClose = () => {
      dialog.returnValue = "";
      setMobileOpen(false);
    };
    dialog.addEventListener("close", onClose);
    return () => dialog.removeEventListener("close", onClose);
  }, []);

  const handleHashNav = (e, item) => {
    e.preventDefault();
    setMobileOpen(false);

    if (item.hash === "contact") {
      const el = document.getElementById("contact");
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      return;
    }

    if (location.pathname !== "/") {
      navigate(`/#${item.hash}`);
      setTimeout(() => {
        document.getElementById(item.hash)?.scrollIntoView({ behavior: "smooth" });
      }, 120);
    } else {
      document.getElementById(item.hash)?.scrollIntoView({ behavior: "smooth" });
    }
  };

  const renderDesktopLinks = () => (
    <ul className="flex items-center gap-1">
      {PRIMARY_NAV.map((item) => {
        if (item.type === "hash") {
          const isActiveHash =
            (item.hash === "how-it-works" &&
              location.pathname === "/" &&
              location.hash === "#how-it-works") ||
            (item.hash === "contact" && location.hash === "#contact");

          return (
            <li key={item.label}>
              <a
                href={item.to}
                onClick={(e) => handleHashNav(e, item)}
                aria-current={isActiveHash ? "page" : undefined}
                className={`inline-flex items-center rounded-lg px-2.5 py-1.5 text-[13px] font-medium whitespace-nowrap transition ${
                  isActiveHash
                    ? "bg-[#D1FAE5] font-semibold text-[#14532D] underline decoration-[#10B981] decoration-2 underline-offset-4"
                    : "text-slate-600 hover:bg-[#EDF7F1] hover:text-[#14532D]"
                }`}
              >
                {item.label}
              </a>
            </li>
          );
        }

        return (
          <li key={item.to}>
            <NavLink
              to={item.to}
              end={item.end}
              className={({ isActive }) => {
                const active = isActive && !(item.to === "/" && location.hash === "#how-it-works");
                return `inline-flex items-center rounded-lg px-2.5 py-1.5 text-[13px] whitespace-nowrap transition ${
                  active
                    ? "bg-gradient-to-r from-[#14532D] to-[#059669] font-semibold text-white shadow-xs"
                    : "font-medium text-slate-600 hover:bg-[#D1FAE5]/55 hover:text-[#14532D]"
                }`;
              }}
            >
              {item.label}
            </NavLink>
          </li>
        );
      })}
    </ul>
  );

  const renderMobileLinks = () => (
    <ul className="space-y-1">
      {PRIMARY_NAV.map((item) => {
        const Icon = item.icon;
        if (item.type === "hash") {
          return (
            <li key={item.label}>
              <a
                href={item.to}
                onClick={(e) => handleHashNav(e, item)}
                className="flex min-h-10 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-[#D1FAE5]/50 hover:text-[#14532D]"
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </a>
            </li>
          );
        }

        return (
          <li key={item.to}>
            <NavLink
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex min-h-10 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? "bg-[#14532D] text-white shadow-xs"
                    : "text-slate-600 hover:bg-[#D1FAE5]/50 hover:text-[#14532D]"
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#F4FAF6] text-[#17251E]">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {/* Sticky Top GreenTech Navigation Bar */}
      <header className="sticky top-0 z-40 border-t-[3px] border-t-[#10B981] border-b border-b-[#D8EAE0] bg-white/92 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <NavLink to="/" aria-label="EcoSort Home" className="shrink-0">
            <EcoLogo />
          </NavLink>

          <nav aria-label="Primary" className="hidden xl:flex xl:items-center">
            {renderDesktopLinks()}
          </nav>

          {/* Compact Desktop / Tablet / Mobile Trigger */}
          <div className="flex items-center xl:hidden">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileOpen}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#D8EAE0] bg-[#F4FAF6] px-3 text-xs font-semibold text-[#17251E] hover:bg-[#D1FAE5]/60"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
              <span>Menu</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile / Tablet Slide-Over Navigation Drawer (<dialog>) */}
      <dialog
        ref={drawerRef}
        closedby="any"
        aria-label="Mobile navigation"
        className="eco-drawer bg-white xl:hidden"
        onClick={(e) => {
          if (e.target === drawerRef.current) setMobileOpen(false);
        }}
      >
        <div className="flex h-full flex-col">
          <div className="flex h-16 items-center justify-between border-b border-[#D8EAE0] px-4">
            <EcoLogo />
            <button
              type="button"
              autoFocus
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <nav aria-label="Mobile" className="flex-1 overflow-y-auto px-3.5 py-4">
            {renderMobileLinks()}
          </nav>
        </div>
      </dialog>

      {/* Main Content */}
      <main id="main-content" tabIndex={-1} className="flex-1 px-4 py-7 sm:px-6 lg:px-8 lg:py-9">
        <div className="mx-auto max-w-6xl eco-enter">
          <Outlet />
        </div>
      </main>

      {/* Polished Forest-Green & Mint Footer */}
      <footer
        id="contact"
        className="border-t border-emerald-900/20 bg-gradient-to-br from-[#0F3F22] via-[#14532D] to-[#065F46] px-4 py-11 text-emerald-50 sm:px-6 lg:px-8"
      >
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 md:grid-cols-12">
          <div className="space-y-3 md:col-span-4">
            <EcoLogo darkBg />
            <p className="max-w-sm text-xs leading-relaxed text-emerald-100/85">
              A smart waste classification and segregation platform helping individuals and
              communities identify waste materials, sort responsibly, and protect the
              environment.
            </p>
          </div>

          <div className="space-y-2.5 md:col-span-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#6EE7B7]">
              Platform Sections
            </h2>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs text-emerald-100/90">
              <li>
                <NavLink to="/" className="hover:text-white hover:underline">
                  Home
                </NavLink>
              </li>
              <li>
                <NavLink to="/classify" className="hover:text-white hover:underline">
                  Classify Waste
                </NavLink>
              </li>
              <li>
                <NavLink to="/dashboard" className="hover:text-white hover:underline">
                  Dashboard
                </NavLink>
              </li>
              <li>
                <NavLink to="/history" className="hover:text-white hover:underline">
                  History
                </NavLink>
              </li>
              <li>
                <NavLink to="/models" className="hover:text-white hover:underline">
                  Models
                </NavLink>
              </li>
              <li>
                <NavLink to="/guide" className="hover:text-white hover:underline">
                  Disposal Guide
                </NavLink>
              </li>
              <li>
                <NavLink to="/about" className="hover:text-white hover:underline">
                  About
                </NavLink>
              </li>
              <li>
                <a
                  href="/#how-it-works"
                  onClick={(e) => handleHashNav(e, { hash: "how-it-works" })}
                  className="hover:text-white hover:underline"
                >
                  How It Works
                </a>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5 md:col-span-5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#6EE7B7]">
              Bengaluru Municipal Waste Contact
            </h2>
            <div className="rounded-xl border border-emerald-400/25 bg-white/10 p-4 text-xs text-emerald-50 space-y-2">
              <p className="flex items-center gap-2 font-bold text-white">
                <Building2 className="h-4 w-4 shrink-0 text-[#6EE7B7]" aria-hidden="true" />
                Bruhat Bengaluru Mahanagara Palike (BBMP)
              </p>
              <p className="text-emerald-100/85">
                Municipal solid waste management and waste-related public services.
              </p>
              <p className="flex items-center gap-2 text-emerald-100/90">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#6EE7B7]" aria-hidden="true" />
                Bengaluru, Karnataka, India
              </p>
              <p className="flex items-center gap-2 text-emerald-100/90">
                <Phone className="h-3.5 w-3.5 shrink-0 text-[#6EE7B7]" aria-hidden="true" />
                <span>Helpline: 1533 / 080-22660000 · SWM WhatsApp: +91 94481 97197</span>
              </p>
              <p className="flex items-center gap-2 text-emerald-100/90">
                <Mail className="h-3.5 w-3.5 shrink-0 text-[#6EE7B7]" aria-hidden="true" />
                <span>comm@bbmp.gov.in</span>
              </p>
              <p className="pt-1">
                <a
                  href="https://bbmp.gov.in/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-semibold text-[#6EE7B7] hover:text-white hover:underline"
                >
                  Official Website: https://bbmp.gov.in/
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </p>
            </div>
          </div>
        </div>

        <div className="mx-auto mt-8 flex max-w-6xl flex-col items-start justify-between gap-2 border-t border-white/15 pt-5 text-[11px] text-emerald-100/75 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} EcoSort. Smart Waste Classification &amp; Segregation Platform.</p>
          <p>Cleaner Cities · Smarter Waste Sorting</p>
        </div>
      </footer>
    </div>
  );
}
