import { NavLink, Outlet, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { isAdmin, isStaff, useAuth } from "../auth.jsx";
import PixelIcon from "./PixelIcon.jsx";
import { StatusPill } from "./ui.jsx";

export default function Layout() {
  const { user, logout } = useAuth();
  const location = useLocation();

  const links = [
    isStaff(user) && { to: "/dashboard", label: "Dashboard", icon: "grid" },
    { to: "/catalog", label: "Catalog", icon: "shelf" },
    { to: "/loans", label: isStaff(user) ? "Loan requests" : "My loans", icon: "clock" },
    isAdmin(user) && { to: "/users", label: "Users", icon: "person" },
    isAdmin(user) && { to: "/audit", label: "Audit log", icon: "shield" },
  ].filter(Boolean);

  return (
    <div className="min-h-screen md:flex">
      <aside className="bg-navy text-white md:w-64 md:min-h-screen md:sticky md:top-0 md:h-screen flex md:flex-col shrink-0">
        <div className="flex items-center gap-3 px-5 py-4 md:py-6">
          <PixelIcon name="crate" size={4} className="text-lime px-bob" />
          <div className="leading-tight">
            <div className="pixel-title text-sm">Lending Desk</div>
            <div className="text-xs text-white/60">Campus gear and rooms</div>
          </div>
        </div>

        <nav className="flex md:flex-col gap-1 px-2 md:px-3 md:mt-2 overflow-x-auto flex-1" aria-label="Main">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 text-sm font-bold whitespace-nowrap border-l-4 ${
                  isActive ? "bg-white/10 border-lime text-white" : "border-transparent text-white/70 hover:text-white hover:bg-white/5"
                }`
              }
            >
              <PixelIcon name={l.icon} size={2} />
              {l.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden md:block p-4 border-t border-white/10">
          <div className="text-sm font-bold truncate">{user.full_name}</div>
          <div className="text-xs text-white/60 truncate mb-3">{user.email}</div>
          <div className="flex items-center justify-between">
            <StatusPill value={user.role} />
            <button
              type="button"
              onClick={logout}
              className="flex items-center gap-2 text-sm text-white/80 hover:text-white p-1"
            >
              <PixelIcon name="door" size={2} /> Sign out
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={logout}
          className="md:hidden px-4 text-white/80 hover:text-white"
          aria-label="Sign out"
        >
          <PixelIcon name="door" size={2} />
        </button>
      </aside>

      <main className="flex-1 min-w-0 p-4 sm:p-8">
        <motion.div key={location.pathname} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.15 }}>
          <Outlet />
        </motion.div>
      </main>
    </div>
  );
}
