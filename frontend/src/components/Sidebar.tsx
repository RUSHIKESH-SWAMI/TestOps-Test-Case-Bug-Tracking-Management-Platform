import { useState } from "react";
import { NavLink } from "react-router-dom";
import {
  Bug,
  ChevronLeft,
  ChevronRight,
  FolderKanban,
  LayoutDashboard,
  ListChecks,
  PlayCircle,
} from "lucide-react";

const SIDEBAR_ITEMS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/projects", label: "Projects", icon: FolderKanban },
  { to: "/test-cases", label: "Test cases", icon: ListChecks },
  { to: "/executions", label: "Test runs", icon: PlayCircle },
  { to: "/bugs", label: "Defects", icon: Bug },
];

export function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside
      aria-label="Workspace sidebar"
      className={`hidden shrink-0 flex-col justify-between border-r border-slate-200/70 bg-white transition-all duration-200 md:flex ${
        collapsed ? "w-16" : "w-52"
      }`}
    >
      <div className="p-3">
        <nav aria-label="Sidebar" className="space-y-1">
          {SIDEBAR_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              title={collapsed ? label : undefined}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors ${
                  isActive
                    ? "bg-[#EFF4FF] font-medium text-[#1D4ED8]"
                    : "font-normal text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                } ${collapsed ? "justify-center px-2" : ""}`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!collapsed && <span>{label}</span>}
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="border-t border-slate-100 p-3">
        <button
          type="button"
          onClick={() => setCollapsed((prev) => !prev)}
          className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium text-[#1D4ED8] hover:bg-[#EFF4FF] ${
            collapsed ? "justify-center" : ""
          }`}
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <>
              <ChevronLeft className="h-4 w-4" />
              <span>Collapse</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
}
