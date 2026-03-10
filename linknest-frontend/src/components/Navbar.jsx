import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import useAuth from "../hooks/useAuth";
import { useTheme } from "../context/ThemeContext";
import Dropdown from "./Dropdown";
import Button from "./common/Button";

const dropdownSections = [
  {
    key: "platform",
    label: "Platform",
    panel: {
      eyebrow: "Products",
      summary: "Everything you need to create, track, and scale links from one workspace.",
      columns: [
        {
          title: "Core Tools",
          items: [
            {
              label: "Smart Link Creation",
              description: "Create clean short links with custom aliases and optional expiry.",
              to: "/platform/smart-link-creation",
              badge: "SL",
            },
            {
              label: "Link in Bio",
              description: "Build a beautiful custom profile with all your important links.",
              to: "/platform/link-in-bio",
              badge: "LB",
            },
            {
              label: "QR Code Generator",
              description: "Generate scannable QR codes for campaigns, events, and packaging.",
              to: "/platform/qr-generator",
              badge: "QR",
            },
            {
              label: "Analytics Hub",
              description: "Track clicks, trends, and performance in one reporting view.",
              to: "/platform/analytics",
              badge: "AN",
            },
          ],
        },
        {
          title: "Automation and Control",
          items: [
            {
              label: "Developer API",
              description: "Automate link creation and management from your own apps.",
              to: "/platform/api",
              badge: "API",
            },
            {
              label: "Bulk Links",
              description: "Create many links at once from JSON payloads or CSV files.",
              to: "/platform/bulk",
              badge: "BK",
            },
            {
              label: "Workflow Automation",
              description: "Define auto-expiry, click-limit, geo, and UTM rules.",
              to: "/platform/automation",
              badge: "WF",
            },
            {
              label: "Admin and Security",
              description: "Control access, monitor usage, and secure critical links.",
              to: "/platform/security",
              badge: "SC",
            },
          ],
        },
      ],
      side: {
        title: "Discover More",
        cards: [
          {
            label: "Support Center",
            description: "Setup tips and troubleshooting guides.",
            to: "/resources/support",
            badge: "SP",
          },
          {
            label: "API Documentation",
            description: "Reference docs and implementation examples.",
            to: "/resources/documentation",
            badge: "DOC",
          },
        ],
        links: [
          { label: "Platform Updates", to: "/resources/updates" },
          { label: "Go to Dashboard", to: "/dashboard" },
        ],
      },
    },
  },
  {
    key: "solutions",
    label: "Solutions",
    panel: {
      eyebrow: "Use Cases",
      summary: "Pick the workflow that matches your team and scale it without extra tools.",
      columns: [
        {
          title: "By Team",
          items: [
            {
              label: "Marketing and Campaigns",
              description: "Run channel-ready links with attribution and conversion tracking.",
              to: "/solutions/marketing",
              badge: "MK",
            },
            {
              label: "Enterprise and Teams",
              description: "Govern link operations across large teams with shared standards.",
              to: "/solutions/enterprise",
              badge: "ET",
            },
            {
              label: "Developers and Integrations",
              description: "Embed LinkNest into product workflows and internal systems.",
              to: "/solutions/developers",
              badge: "DV",
            },
          ],
        },
        {
          title: "Outcomes",
          items: [
            {
              label: "Campaign Visibility",
              description: "Measure what works with click and traffic insights.",
              to: "/platform/analytics",
              badge: "CV",
            },
            {
              label: "Faster Link Operations",
              description: "Reduce manual work using API and batch creation flows.",
              to: "/platform/bulk",
              badge: "OP",
            },
            {
              label: "Brand and Trust",
              description: "Use branded links and safer redirects for customer confidence.",
              to: "/platform/security",
              badge: "BT",
            },
          ],
        },
      ],
      side: {
        title: "Recommended Paths",
        cards: [
          {
            label: "Free Plan Starter",
            description: "Try core features before upgrading.",
            to: "/plans/free",
            badge: "FR",
          },
          {
            label: "Business Rollout",
            description: "Scale controls and analytics for teams.",
            to: "/plans/business",
            badge: "BS",
          },
        ],
        links: [
          { label: "See Pricing Options", to: "/plans/pro" },
          { label: "Contact Sales Team", to: "/plans/contact-sales" },
        ],
      },
    },
  },
  {
    key: "pricing",
    label: "Pricing",
    panel: {
      eyebrow: "Plans",
      summary: "Transparent pricing for solo creators, growth teams, and large organizations.",
      columns: [
        {
          title: "Self-Serve Plans",
          items: [
            {
              label: "Free",
              description: "Start creating trackable links at no cost.",
              to: "/plans/free",
              badge: "F0",
            },
            {
              label: "Starter",
              description: "Essential analytics and controls for early teams.",
              to: "/plans/starter",
              badge: "ST",
            },
            {
              label: "Pro",
              description: "Advanced capabilities for high-performing campaigns.",
              to: "/plans/pro",
              badge: "PR",
            },
          ],
        },
        {
          title: "Scale and Enterprise",
          items: [
            {
              label: "Business",
              description: "More seats, higher limits, and richer governance tools.",
              to: "/plans/business",
              badge: "BU",
            },
            {
              label: "Enterprise",
              description: "Custom controls, support, and rollout assistance.",
              to: "/plans/enterprise",
              badge: "EN",
            },
            {
              label: "Contact Sales",
              description: "Design a tailored package for your organization.",
              to: "/plans/contact-sales",
              badge: "CS",
            },
          ],
        },
      ],
      side: {
        title: "Need Help Choosing?",
        cards: [
          {
            label: "Feature Deep Dive",
            description: "Explore core platform capabilities.",
            to: "/platform/smart-link-creation",
            badge: "FD",
          },
          {
            label: "Team Solutions",
            description: "Match features to your company goals.",
            to: "/solutions/enterprise",
            badge: "TS",
          },
        ],
        links: [
          { label: "Read Documentation", to: "/resources/documentation" },
          { label: "Visit Support Center", to: "/resources/support" },
        ],
      },
    },
  },
  {
    key: "resources",
    label: "Resources",
    panel: {
      eyebrow: "Resources",
      summary: "Documentation, support, and updates to help your team ship confidently.",
      columns: [
        {
          title: "Learn",
          items: [
            {
              label: "Documentation",
              description: "API references, setup guides, and practical examples.",
              to: "/resources/documentation",
              badge: "DO",
            },
            {
              label: "Developer API",
              description: "Implementation details for custom integrations.",
              to: "/platform/api",
              badge: "API",
            },
            {
              label: "Product Updates",
              description: "Track releases, fixes, and reliability improvements.",
              to: "/resources/updates",
              badge: "UP",
            },
          ],
        },
        {
          title: "Get Support",
          items: [
            {
              label: "Support Center",
              description: "Answers for account, billing, and technical questions.",
              to: "/resources/support",
              badge: "SP",
            },
            {
              label: "Security and Trust",
              description: "Learn how LinkNest handles access, safety, and governance.",
              to: "/platform/security",
              badge: "TR",
            },
            {
              label: "Contact Sales",
              description: "Talk to our team for implementation planning.",
              to: "/plans/contact-sales",
              badge: "SA",
            },
          ],
        },
      ],
      side: {
        title: "Quick Start",
        cards: [
          {
            label: "Create Your First Link",
            description: "Start from the main dashboard workflow.",
            to: "/platform/smart-link-creation",
            badge: "01",
          },
          {
            label: "Analyze Campaign Results",
            description: "Review click performance trends.",
            to: "/platform/analytics",
            badge: "02",
          },
        ],
        links: [
          { label: "View All Plans", to: "/plans/free" },
          { label: "Explore Solutions", to: "/solutions/marketing" },
        ],
      },
    },
  },
];

export default function Navbar() {
  const { isAuthenticated, logout, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [openMobileDropdown, setOpenMobileDropdown] = useState(null);

  useEffect(() => {
    setIsMobileMenuOpen(false);
    setOpenMobileDropdown(null);
  }, [location.pathname]);

  const onLogout = () => {
    logout();
    navigate("/");
  };

  const { theme, toggleTheme } = useTheme();

  return (
    <header className="sticky top-0 z-40 border-b backdrop-blur-lg transition-all" style={{ background: 'var(--nav-bg)', borderColor: 'var(--border)', color: 'var(--text-main)' }}>
      <nav className="mx-auto flex max-w-[1400px] items-center justify-between gap-3 px-2 py-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Link to="/" className="font-display text-2xl font-black tracking-tight text-brandOrange">
            LINKNEST
          </Link>
        </div>

        <div className="hidden items-center gap-7 md:flex">
          {dropdownSections.map((section) => (
            <Dropdown key={section.key} label={section.label} panel={section.panel} />
          ))}
        </div>

        <div className="flex items-center gap-3">
          <button type="button" style={{ color: 'var(--text-main)', borderColor: 'var(--border)' }} className="rounded-full border px-3 py-1 text-sm font-bold hover:opacity-70 transition-opacity">
            EN
          </button>
          {isAuthenticated ? (
            <>
              <Link to="/dashboard" style={{ color: 'var(--text-main)' }} className="hidden text-sm font-bold hover:opacity-80 transition-opacity sm:block">
                Dashboard
              </Link>
              <Button variant="outline" className="rounded-full border px-4 py-1 text-sm font-bold transition-all hover:scale-105 active:scale-95" style={{ borderColor: 'var(--text-main)', color: 'var(--text-main)' }} onClick={onLogout}>
                Logout
              </Button>
            </>
          ) : (
            <>
              <Link to="/plans/contact-sales" className="hidden md:block">
                <Button variant="outline" className="rounded-xl px-4 py-2 text-sm font-bold transition-all hover:scale-105 active:scale-95" style={{ borderColor: 'var(--border)', color: 'var(--text-main)' }}>
                  Get a Quote
                </Button>
              </Link>
              <Link to="/login">
                <Button className="rounded-xl px-4 py-2 text-sm font-bold hover:scale-105 active:scale-95 transition-all shadow-glow">
                  Log in / Sign up
                </Button>
              </Link>
            </>
          )}
          {/* Theme toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            title={theme === "dark" ? "Light mode" : "Dark mode"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border text-lg transition-all hover:opacity-70 hover:scale-110 active:scale-95"
            style={{ borderColor: 'var(--border)' }}
          >
            {theme === "dark" ? "☀️" : "🌙"}
          </button>
          {/* Mobile hamburger */}
          <button
            type="button"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border text-xl md:hidden hover:opacity-70 transition-opacity"
            style={{ borderColor: 'var(--border)', color: 'var(--text-main)' }}
            onClick={() => setIsMobileMenuOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            aria-expanded={isMobileMenuOpen}
          >
            {isMobileMenuOpen ? "✕" : "☰"}
          </button>
        </div>
      </nav>
      <div
        className={`border-t px-4 transition-all duration-300 ease-in-out md:hidden sm:px-6 ${isMobileMenuOpen ? "max-h-[48rem] py-3 opacity-100" : "max-h-0 overflow-hidden py-0 opacity-0"}`}
        style={{ background: 'var(--bg-card)', borderColor: 'var(--border)', color: 'var(--text-main)' }}
      >
        <div className="space-y-1">
          {dropdownSections.map((section) => (
            <div key={section.key} className="text-white">
              <Dropdown
                mobile
                label={section.label}
                panel={section.panel}
                isOpen={openMobileDropdown === section.key}
                onToggle={() => setOpenMobileDropdown((prev) => (prev === section.key ? null : section.key))}
                onNavigate={() => setIsMobileMenuOpen(false)}
              />
            </div>
          ))}
          {isAuthenticated ? (
            <Link to="/dashboard" className="block rounded-lg border px-3 py-2 text-sm font-semibold hover:opacity-80 transition-opacity" style={{ borderColor: 'var(--border)', color: 'var(--text-main)' }}>
              Dashboard
            </Link>
          ) : (
            <div className="pt-2">
              <Link to="/login" className="block rounded-lg bg-brandOrange px-3 py-2 text-center text-sm font-semibold text-black hover:scale-[1.02] active:scale-95 transition-all shadow-glow">
                Log in / Sign up
              </Link>
            </div>
          )}
        </div>
      </div>
      {user?.email ? (
        <div className="mx-auto hidden max-w-7xl px-4 pb-2 text-xs text-white/50 sm:block">Signed in as <span className="text-white/80">{user.email}</span></div>
      ) : null}
    </header>
  );
}
