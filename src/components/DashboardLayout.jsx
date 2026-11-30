import { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./DashboardLayout.css";

const DashboardLayout = ({
  role,
  userName,
  navItems,
  activeItem,
  onSelect,
  children,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();
  const isAdmin = role === "Administrador";

  const selectItem = useCallback((id) => {
    onSelect(id);
    setMobileOpen(false);
  }, [onSelect]);

  const handleLogout = () => {
    // El cierre real de sesión se conectará con FastAPI.
    navigate("/login");
  };

  return (
    <div className="de-dashboard-shell">
      {mobileOpen && (
        <button
          type="button"
          aria-label="Cerrar menú lateral"
          className="de-dashboard-backdrop"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside className={`de-dashboard-sidebar ${mobileOpen ? "is-open" : ""}`}>
        <div className="de-dashboard-brand">
          <div className="de-dashboard-brand-icon" aria-hidden="true">🧁</div>
          <div>
            <p className="de-dashboard-brand-name">Dulce Encanto</p>
            <p className="de-dashboard-brand-caption">Panel de gestión</p>
          </div>
        </div>

        <div className="de-dashboard-profile">
          <div className="de-dashboard-profile-avatar">
            {userName?.charAt(0)?.toUpperCase() || "D"}
          </div>
          <div>
            <p className="de-dashboard-profile-name">{userName}</p>
            <span className="de-dashboard-profile-role">{role}</span>
          </div>
        </div>

        <p className="de-dashboard-nav-label">Menú principal</p>
        <nav className="de-dashboard-nav" aria-label="Navegación del panel">
          {navItems.map((item) => {
            const active = activeItem === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectItem(item.id)}
                aria-current={active ? "page" : undefined}
                className={`de-dashboard-nav-item ${active ? "is-active" : ""}`}
              >
                <span className="de-dashboard-nav-icon" aria-hidden="true">{item.icon}</span>
                <span>{item.label}</span>
                {active && <span className="de-dashboard-nav-dot" />}
              </button>
            );
          })}
        </nav>

        <div className="de-dashboard-logout-wrap">
          <button type="button" onClick={handleLogout} className="de-dashboard-logout">
            <span aria-hidden="true">↪</span>
            Cerrar sesión
          </button>
        </div>
      </aside>

      <div className="de-dashboard-main">
        <header className="de-dashboard-topbar">
          <div className="de-dashboard-topbar-left">
            <button
              type="button"
              aria-label="Abrir menú lateral"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen(true)}
              className="de-dashboard-toggle"
            >
              ☰
            </button>
            <div>
              <p className="de-dashboard-top-title">
                {isAdmin ? "Administración" : "Área de empleados"}
              </p>
              <p className="de-dashboard-top-subtitle">
                Gestión interna de Dulce Encanto
              </p>
            </div>
          </div>

          <div className="de-dashboard-top-user">
            <div className="de-dashboard-top-user-copy">
              <p className="de-dashboard-top-user-name">{userName}</p>
              <p className="de-dashboard-top-user-role">{role}</p>
            </div>
            <div className="de-dashboard-top-avatar">
              {userName?.charAt(0)?.toUpperCase() || "D"}
            </div>
          </div>
        </header>

        <main className="de-dashboard-content">
          <div className="de-dashboard-content-inner">{children}</div>
        </main>
      </div>
    </div>
  );
};

export default DashboardLayout;
