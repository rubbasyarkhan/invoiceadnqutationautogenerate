"use client";

import React from "react";
import {
  Home,
  FilePlus2,
  History,
  LayoutGrid,
  Building2,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  Sparkles,
  FileStack,
  X,
} from "lucide-react";

export type WorkspaceSection =
  | "home"
  | "editor"
  | "saved"
  | "templates"
  | "companies"
  | "settings";

interface AppSidebarProps {
  activeSection: WorkspaceSection;
  onNavigate: (section: WorkspaceSection) => void;
  savedCount: number;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: {
  id: WorkspaceSection;
  domId: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  showCount?: boolean;
}[] = [
  { id: "home", domId: "nav-home", label: "Home & Templates", icon: Home },
  {
    id: "editor",
    domId: "nav-create-set",
    label: "Create Document",
    icon: FilePlus2,
  },
  {
    id: "saved",
    domId: "nav-saved-sets",
    label: "Saved History",
    icon: History,
    showCount: true,
  },
  {
    id: "settings",
    domId: "nav-settings",
    label: "Settings",
    icon: Settings,
  },
];

export const AppSidebar: React.FC<AppSidebarProps> = ({
  activeSection,
  onNavigate,
  savedCount,
  isCollapsed,
  onToggleCollapse,
  isMobileOpen,
  onCloseMobile,
}) => {
  const handleSelect = (section: WorkspaceSection) => {
    onNavigate(section);
    onCloseMobile();
  };

  const renderSidebarContent = (collapsed: boolean) => (
    <div className="flex flex-col h-full bg-[#073B3A] text-white select-none">
      {/* Brand Header & Desktop Collapse Toggle */}
      <div
        className={`flex items-center border-b border-white/10 ${
          collapsed ? "flex-col gap-2.5 px-2 py-4" : "justify-between px-5 py-4"
        }`}
      >
        <button
          type="button"
          onClick={() => handleSelect("home")}
          className="flex items-center gap-3 text-left focus:outline-none group"
          title="DocSet 3-in-1 Home"
        >
          <div className="w-9 h-9 rounded-xl bg-[#109E78] flex items-center justify-center text-white shadow-md shadow-black/15 shrink-0 transition-transform group-hover:scale-105">
            <FileStack className="w-5 h-5" />
          </div>
          {!collapsed && (
            <div className="leading-tight">
              <span className="block font-outfit font-bold text-lg tracking-tight text-white">
                DocSet
              </span>
              <span className="block text-[11px] font-medium text-teal-200/80 tracking-wide">
                3-in-1 Workspace
              </span>
            </div>
          )}
        </button>

        {/* Desktop Collapse / Expand Toggle */}
        <button
          type="button"
          id="sidebar-collapse-btn"
          onClick={onToggleCollapse}
          title={collapsed ? "Expand Sidebar" : "Collapse Sidebar"}
          className="hidden lg:flex p-1.5 rounded-lg text-teal-200/75 hover:text-white hover:bg-white/10 transition"
        >
          {collapsed ? (
            <PanelLeftOpen className="w-4 h-4" />
          ) : (
            <PanelLeftClose className="w-4 h-4" />
          )}
        </button>

        {!collapsed && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-lg text-teal-200/70 hover:text-white hover:bg-white/10 transition"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Main Navigation Links */}
      <nav
        aria-label="Primary Workspace Navigation"
        className={`flex-1 py-4 space-y-1.5 overflow-y-auto ${
          collapsed ? "px-2.5" : "px-3.5"
        }`}
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;

          return (
            <button
              key={item.id}
              id={item.domId}
              type="button"
              onClick={() => handleSelect(item.id)}
              title={collapsed ? item.label : undefined}
              className={`w-full flex items-center rounded-xl transition-all duration-150 ${
                collapsed
                  ? "justify-center p-3"
                  : "justify-between px-3.5 py-2.5"
              } ${
                isActive
                  ? "bg-[#135D5A] text-white font-semibold shadow-sm"
                  : "text-teal-100/75 hover:text-white hover:bg-white/[0.06] font-medium"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 transition-colors ${
                    isActive ? "text-[#34D399]" : "text-teal-200/75"
                  }`}
                />
                {!collapsed && (
                  <span className="text-[13.5px] truncate">{item.label}</span>
                )}
              </div>

              {!collapsed && item.showCount && savedCount > 0 && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold ${
                    isActive
                      ? "bg-[#109E78] text-white"
                      : "bg-white/10 text-teal-100"
                  }`}
                >
                  {savedCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Footer */}
      {!collapsed && (
        <div className="border-t border-white/10 px-3.5 py-3.5">
          <div className="px-3.5 py-2.5 rounded-xl bg-white/[0.05] flex items-center gap-2.5 text-xs text-teal-100/85">
            <Sparkles className="w-4 h-4 text-[#34D399] shrink-0" />
            <span className="truncate font-medium">Powered by AI Sync</span>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 h-screen sticky top-0 z-30 transition-[width] duration-200 ease-out no-print ${
          isCollapsed ? "w-[74px]" : "w-[236px]"
        }`}
      >
        {renderSidebarContent(isCollapsed)}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px]"
            onClick={onCloseMobile}
          />
          <aside className="relative w-[250px] max-w-[82vw] h-full z-10 shadow-2xl">
            {renderSidebarContent(false)}
          </aside>
        </div>
      )}

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E4E9EE] px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] grid grid-cols-4 gap-1 shadow-[0_-4px_16px_rgba(15,23,42,0.06)] no-print"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          const shortLabel =
            item.id === "home"
              ? "Home"
              : item.id === "editor"
              ? "Create"
              : item.id === "saved"
              ? "Saved"
              : "Settings";

          return (
            <button
              key={`mobile-${item.id}`}
              type="button"
              onClick={() => handleSelect(item.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl transition ${
                isActive
                  ? "bg-[#EAF8F3] text-[#073B3A] font-bold"
                  : "text-slate-500 hover:text-slate-800 font-medium"
              }`}
            >
              <div className="relative">
                <Icon
                  className={`w-5 h-5 ${
                    isActive ? "text-[#0D6E66]" : "text-slate-500"
                  }`}
                />
                {item.showCount && savedCount > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#0D6E66] text-white text-[9.5px] font-mono font-bold flex items-center justify-center">
                    {savedCount > 99 ? "99+" : savedCount}
                  </span>
                )}
              </div>
              <span className="text-[10.5px] leading-tight">{shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
