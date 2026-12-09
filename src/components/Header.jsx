
import { useEffect, useState } from "react";
import {
  Link,
  NavLink,
  useLocation,
  useNavigate,
} from "react-router-dom";

import { clearStoredSession, getStoredSession } from "../utils/session.js";
import { useCart } from "../context/CartContext.jsx";

const Header = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const { totalItems } = useCart();

  const { token, user } = getStoredSession();
  const authenticated = Boolean(token && user);
  const isCustomer = authenticated && user.role === "Cliente";
  const isAdmin = authenticated && user.role === "Administrador";
  const isEmployee = authenticated && user.role === "Empleado";

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  if (location.pathname.startsWith("/panel/")) return null;

  const navLinkClass = ({ isActive }) =>
    `whitespace-nowrap rounded-full px-3 lg:px-4 py-2 text-sm font-semibold no-underline transition-colors ${
      isActive
        ? "bg-[#f8e5e8] text-[#80515b]"
        : "text-[#68434a] hover:bg-[#fff0f1] hover:text-[#a96776]"
    }`;

  const simpleLinkClass =
    "whitespace-nowrap rounded-full px-3 lg:px-4 py-2 text-sm font-semibold text-[#68434a] no-underline transition-colors hover:bg-[#fff0f1] hover:text-[#a96776]";

  const handleLogout = () => {
    clearStoredSession();
    setMobileOpen(false);
    navigate("/", { replace: true });
  };

  const cartLink = isCustomer ? (
    <NavLink
      to="/carrito"
      className={({ isActive }) =>
        `relative inline-flex shrink-0 items-center gap-2 rounded-full px-3 lg:px-4 py-2 text-sm font-bold no-underline transition-colors ${
          isActive
            ? "bg-[#f8e5e8] text-[#80515b]"
            : "bg-[#fff0f1] text-[#80515b] hover:bg-[#f8e5e8]"
        }`
      }
      aria-label={`Mi carrito, ${totalItems} productos`}
    >
      <span aria-hidden="true">🛒</span>
      <span>Carrito</span>
      <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-[#a96776] px-1.5 text-xs font-extrabold text-white">
        {totalItems}
      </span>
    </NavLink>
  ) : null;

  const publicLinks = (
    <>
      <NavLink to="/" end className={navLinkClass}>
        Inicio
      </NavLink>
      <NavLink to="/productos" className={navLinkClass}>
        Productos
      </NavLink>
      <NavLink to="/servicios" className={navLinkClass}>
        Servicios
      </NavLink>
      <NavLink to="/nosotros" className={navLinkClass}>
        Nosotros
      </NavLink>
      <NavLink to="/contacto" className={navLinkClass}>
        Contacto
      </NavLink>
      <NavLink to="/login" className={navLinkClass}>
        Iniciar sesión
      </NavLink>
    </>
  );

  const customerLinks = (
    <>
      <NavLink to="/cliente" end className={navLinkClass}>
        Mi espacio
      </NavLink>
      <NavLink to="/productos" className={navLinkClass}>
        Productos
      </NavLink>
      <NavLink to="/servicios" className={navLinkClass}>
        Servicios
      </NavLink>

      {cartLink}

      <NavLink to="/nosotros" className={navLinkClass}>
        Nosotros
      </NavLink>
      <NavLink to="/contacto" className={navLinkClass}>
        Contacto
      </NavLink>
      <Link to="/cliente#solicitudes" className={simpleLinkClass}>
        Mis solicitudes
      </Link>

      <span className="whitespace-nowrap px-2 py-2 text-sm font-semibold text-[#80515b]">
        Hola, {user?.first_name || user?.firstName || "cliente"}
      </span>

      <button
        type="button"
        onClick={handleLogout}
        className="whitespace-nowrap rounded-full bg-[#a96776] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#80515b]"
      >
        Cerrar sesión
      </button>
    </>
  );

  const staffLinks = (
    <>
      {isAdmin && (
        <Link to="/panel/admin" className={simpleLinkClass}>
          Panel de administración
        </Link>
      )}

      {isEmployee && (
        <Link to="/panel/empleado" className={simpleLinkClass}>
          Panel de empleado
        </Link>
      )}

      <button
        type="button"
        onClick={handleLogout}
        className="whitespace-nowrap rounded-full bg-[#a96776] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#80515b]"
      >
        Cerrar sesión
      </button>
    </>
  );

  const links = !authenticated
    ? publicLinks
    : isCustomer
      ? customerLinks
      : staffLinks;

  return (
    <header className="sticky top-0 z-[100] w-full border-b border-[#f0dce0] bg-[#fffaf6]/95 shadow-sm backdrop-blur">
      <nav
        aria-label="Navegación principal"
        className="mx-auto grid min-h-[72px] w-full max-w-[1440px] grid-cols-[auto_1fr] items-center gap-4 px-5 sm:px-7 lg:px-10"
      >
        {/* Logo */}
        <Link
          to={isCustomer ? "/cliente" : "/"}
          className="flex shrink-0 items-center gap-2 text-lg font-bold text-[#80515b] no-underline transition hover:text-[#a96776]"
        >
          <span aria-hidden="true" className="text-xl">
            🧁
          </span>
          <span className="whitespace-nowrap">
            Dulce <strong className="font-extrabold">Encanto</strong>
          </span>
        </Link>

        {/* Menú centrado */}
        <div className="hidden min-w-0 items-center justify-center gap-1 lg:flex">
          {links}
        </div>

        {/* Botón móvil y tablet */}
        <div className="flex items-center justify-end lg:hidden">
          <button
            type="button"
            aria-label={mobileOpen ? "Cerrar menú" : "Abrir menú"}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((open) => !open)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#efdde1] bg-white text-xl text-[#80515b] transition hover:bg-[#fff0f1]"
          >
            {mobileOpen ? "×" : "☰"}
          </button>
        </div>
      </nav>

      {/* Menú desplegable */}
      {mobileOpen && (
        <div className="flex flex-col items-stretch gap-2 border-t border-[#f0dce0] bg-[#fffaf6] px-5 py-4 lg:hidden">
          {links}
        </div>
      )}
    </header>
  );
};

export default Header;