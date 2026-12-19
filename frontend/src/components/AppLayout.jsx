import { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Activity,
  LayoutDashboard,
  Moon,
  Sun,
  ExternalLink,
  AlertTriangle,
  Bell,
  Menu,
  X,
  LogOut,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";

export default function AppLayout() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    if (!drawerOpen) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  const closeDrawer = () => setDrawerOpen(false);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="app-shell">
      <header className="mobile-header">
        <button
          className="icon-button"
          type="button"
          aria-label="Open navigation menu"
          onClick={() => setDrawerOpen(true)}
        >
          <Menu size={18} />
        </button>
        <NavLink className="brand" to="/dashboard">
          <span className="brand-mark">
            <Activity size={17} />
          </span>
          <span>PulseWatch</span>
        </NavLink>
        <button
          className="icon-button"
          type="button"
          aria-label="Toggle theme"
          onClick={toggleTheme}
        >
          {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
        </button>
      </header>

      {drawerOpen && (
        <button
          className="drawer-backdrop"
          type="button"
          aria-label="Close navigation menu"
          onClick={closeDrawer}
        />
      )}

      <aside className={drawerOpen ? "sidebar open" : "sidebar"}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <NavLink className="brand" to="/dashboard" onClick={closeDrawer}>
            <span className="brand-mark">
              <Activity size={18} />
            </span>
            <span>PulseWatch</span>
          </NavLink>
          {drawerOpen && (
            <button
              className="icon-button"
              type="button"
              aria-label="Close menu"
              onClick={closeDrawer}
            >
              <X size={16} />
            </button>
          )}
        </div>

        <div className="sidebar-section-label">Monitoring</div>
        <nav className="sidebar-nav" aria-label="Main navigation">
          <NavLink to="/dashboard" onClick={closeDrawer}>
            <LayoutDashboard size={17} /> Dashboard
          </NavLink>
          <NavLink to="/incidents" onClick={closeDrawer}>
            <AlertTriangle size={17} /> Incidents
          </NavLink>
          <NavLink to="/alerts" onClick={closeDrawer}>
            <Bell size={17} /> Alerts
          </NavLink>
          <a href="/status" target="_blank" rel="noreferrer" onClick={closeDrawer}>
            <ExternalLink size={17} /> Status page
            <span className="nav-external-badge">Public</span>
          </a>
        </nav>

        <div className="sidebar-footer">
          <button className="theme-button" type="button" onClick={toggleTheme}>
            {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
            <span>{theme === "dark" ? "Light mode" : "Dark mode"}</span>
          </button>
          <button
            className="user-button"
            type="button"
            onClick={handleLogout}
            title="Sign out"
            aria-label="Sign out"
          >
            <span className="avatar">{user?.name?.charAt(0).toUpperCase() || "U"}</span>
            <span className="user-meta">
              <span className="user-name">{user?.name}</span>
              <span className="user-email">{user?.email}</span>
            </span>
            <LogOut size={16} />
          </button>
        </div>
      </aside>

      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}
