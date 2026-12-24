import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { Bell, LogOut, Menu, X } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { Badge } from "./Badge";
import { Button } from "./Button";

const TOP_NAV_ITEMS = [
  { to: "/projects", label: "Projects" },
  { to: "/", label: "Analytics" },
  { to: "/test-cases", label: "Test Cases" },
  { to: "/executions", label: "Executions" },
  { to: "/bugs", label: "Bugs" },
];

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const initials = user
    ? `${user.first_name?.[0] ?? ""}${user.last_name?.[0] ?? ""}`.toUpperCase() || "U"
    : "U";

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white">
      <div className="flex h-14 items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-8">
          <NavLink to="/" className="flex items-center gap-2.5 text-base font-bold text-slate-900">
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              className="text-[#1D4ED8]"
            >
              <path
                d="M4 8.5C8 6 16 6 20 8.5"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <path
                d="M6 15.5C10 13 14 13 18 15.5"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </svg>
            <span>TestOps</span>
          </NavLink>

          <nav aria-label="Primary" className="hidden md:flex md:items-center md:gap-6">
            {TOP_NAV_ITEMS.map(({ to, label }) => (
              <NavLink
                key={to}
                to={to}
                end={to === "/"}
                className={({ isActive }) =>
                  `text-sm transition-colors ${
                    isActive
                      ? "font-semibold text-[#1D4ED8]"
                      : "font-medium text-slate-500 hover:text-slate-900"
                  }`
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="hidden md:flex md:items-center md:gap-4">
          <a
            href="/api/docs/"
            target="_blank"
            rel="noreferrer"
            className="text-xs font-medium text-slate-500 hover:text-slate-800"
          >
            Need help?
          </a>

          <button
            type="button"
            aria-label="Notifications"
            className="relative rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            <Bell className="h-4 w-4" />
            <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-rose-500" />
          </button>

          {user && (
            <div className="flex items-center gap-2.5 border-l border-slate-200 pl-4">
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#EFF4FF] text-xs font-semibold text-[#1D4ED8]">
                {initials}
              </div>
              <span className="text-sm font-medium text-slate-800">{user.full_name}</span>
              <Badge value={user.role_code} tone="brand" />
              <Button variant="ghost" size="sm" onClick={handleLogout} aria-label="Logout">
                <LogOut className="h-4 w-4" />
                <span>Logout</span>
              </Button>
            </div>
          )}
        </div>

        <button
          type="button"
          aria-label="Toggle navigation menu"
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((prev) => !prev)}
          className="inline-flex items-center justify-center rounded-lg p-2 text-slate-600 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A4DF0] md:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
          <nav aria-label="Mobile" className="space-y-1">
            {TOP_NAV_ITEMS.map(({ to, label }) => (
              <NavLink
                key={to}
                to={to}
                end={to === "/"}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `block rounded-lg px-3 py-2 text-sm font-medium ${
                    isActive ? "bg-[#EFF4FF] text-[#1D4ED8]" : "text-slate-700 hover:bg-slate-100"
                  }`
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>
          {user && (
            <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-slate-900">{user.full_name}</span>
                <Badge value={user.role_code} tone="brand" />
              </div>
              <Button variant="ghost" size="sm" onClick={handleLogout}>
                <LogOut className="h-4 w-4" />
                Logout
              </Button>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
