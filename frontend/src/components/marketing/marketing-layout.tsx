import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { ArrowRight, Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/app/logo";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/session";

const NAV = [
  { to: "/features", label: "Product" },
  { to: "/solutions", label: "Solutions" },
  { to: "/how-it-works", label: "How it works" },
  { to: "/pricing", label: "Pricing" },
  { to: "/about", label: "About" },
];

export function MarketingLayout() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const { session } = useAuth();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  return (
    <div className="min-h-screen bg-canvas">
      <header
        className={cn(
          "sticky top-0 z-40 border-b transition-colors duration-200",
          scrolled ? "border-line bg-canvas/85 backdrop-blur-md" : "border-transparent bg-canvas",
        )}
      >
        <div className="mx-auto flex h-[64px] max-w-[1200px] items-center gap-6 px-5 sm:px-8">
          <Link to="/" aria-label="OpportunityOS home">
            <Logo />
          </Link>

          <nav className="hidden flex-1 items-center justify-center gap-1 md:flex" aria-label="Primary">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    "rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors",
                    isActive ? "text-ink" : "text-muted hover:text-ink",
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-2 md:flex">
            {session ? (
              <Link to="/app/dashboard">
                <Button variant="primary" size="sm">
                  Open workspace <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/login" className="px-2 text-[13px] font-medium text-muted transition-colors hover:text-ink">
                  Sign in
                </Link>
                <Link to="/register">
                  <Button variant="primary" size="sm">
                    Get started
                  </Button>
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((open) => !open)}
            className="ml-auto rounded-md p-2 text-muted hover:bg-panel hover:text-ink md:hidden"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileOpen ? (
          <div className="border-t border-line bg-panel md:hidden">
            <nav className="mx-auto flex max-w-[1200px] flex-col px-5 py-3">
              {NAV.map((item) => (
                <Link key={item.to} to={item.to} className="rounded-md px-2 py-2.5 text-[13.5px] font-medium text-ink">
                  {item.label}
                </Link>
              ))}
              <div className="mt-2 flex gap-2 border-t border-line pt-3">
                <Link to="/login" className="flex-1">
                  <Button variant="secondary" className="w-full">Sign in</Button>
                </Link>
                <Link to="/register" className="flex-1">
                  <Button variant="primary" className="w-full">Get started</Button>
                </Link>
              </div>
            </nav>
          </div>
        ) : null}
      </header>

      <main>
        <Outlet />
      </main>

      <Footer />
    </div>
  );
}

function Footer() {
  const columns = [
    {
      title: "Product",
      links: [
        { label: "Features", to: "/features" },
        { label: "How it works", to: "/how-it-works" },
        { label: "Pricing", to: "/pricing" },
        { label: "Sign in", to: "/login" },
      ],
    },
    {
      title: "Solutions",
      links: [
        { label: "Manufacturing", to: "/solutions" },
        { label: "IT services", to: "/solutions" },
        { label: "Consulting firms", to: "/solutions" },
        { label: "Small businesses", to: "/solutions" },
      ],
    },
    {
      title: "Resources",
      links: [
        { label: "Opportunity qualification", to: "/how-it-works" },
        { label: "Integration guide", to: "/features" },
        { label: "API documentation", to: "/contact" },
        { label: "Support", to: "/contact" },
      ],
    },
    {
      title: "Company",
      links: [
        { label: "About", to: "/about" },
        { label: "Contact", to: "/contact" },
        { label: "Privacy policy", to: "/privacy" },
        { label: "Terms of service", to: "/terms" },
      ],
    },
  ];

  return (
    <footer className="border-t border-line bg-panel">
      <div className="mx-auto grid max-w-[1200px] gap-10 px-5 py-12 sm:px-8 md:grid-cols-[1.4fr_repeat(4,1fr)]">
        <div>
          <Logo />
          <p className="mt-3 max-w-[240px] text-[12.5px] leading-5 text-muted">
            The business development workspace for growing companies: discover, qualify and win work in one place.
          </p>
        </div>
        {columns.map((column) => (
          <div key={column.title}>
            <p className="label-caps mb-3">{column.title}</p>
            <ul className="space-y-2">
              {column.links.map((link) => (
                <li key={`${column.title}-${link.label}`}>
                  <Link to={link.to} className="text-[12.5px] text-muted transition-colors hover:text-ink">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-2 px-5 py-5 text-[11.5px] text-muted sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>© {new Date().getFullYear()} OpportunityOS. All rights reserved.</p>
          <p>Built for Indian MSMEs · Data hosted in your workspace</p>
        </div>
      </div>
    </footer>
  );
}
