import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import imagen1 from "../assets/images/productos1.png";
import imagen2 from "../assets/images/productos2.png";
import imagen3 from "../assets/images/productos3.png";
import imagen4 from "../assets/images/productos4.png";
import imagen5 from "../assets/images/productos5.png";
import imagen6 from "../assets/images/productos6.png";
import imagen7 from "../assets/images/productos7.png";
import imagen8 from "../assets/images/productos8.png";
import imagen9 from "../assets/images/productos9.png";
import imagen10 from "../assets/images/productos10.png";
import { clearStoredSession, getStoredSession } from "../utils/session.js";
import "./CustomerPortal.css";

const API_URL = "http://127.0.0.1:8000/api";

// Se admiten tanto las claves antiguas de Neon (fondo1...fondo10)
// como las nuevas claves (productos1...productos10).
const productImages = {
  fondo1: imagen1,
  fondo2: imagen2,
  fondo3: imagen3,
  fondo4: imagen4,
  fondo5: imagen5,
  fondo6: imagen6,
  fondo7: imagen7,
  fondo8: imagen8,
  fondo9: imagen9,
  fondo10: imagen10, 
  productos1: imagen1,
  productos2: imagen2,
  productos3: imagen3,
  productos4: imagen4,
  productos5: imagen5,
  productos6: imagen6,
  productos7: imagen7,
  productos8: imagen8,
  productos9: imagen9,
  productos10: imagen10,
};

// Normaliza claves como "fondo1", "productos1" o "productos1.png".
const getProductImage = (imageKey) => {
  const normalizedKey = String(imageKey || "")
    .trim()
    .toLowerCase()
    .replace(/\.(png|jpe?g|webp)$/i, "");

  return productImages[normalizedKey] || imagen1;
};

const initialForm = {
  quantity: 1,
  expectedDate: "",
  cakeSize: "Mediana",
  flavor: "Por definir",
  filling: "Por definir",
  decoration: "Por definir",
  notes: "",
};

const allowedViews = ["inicio", "catalogo", "solicitudes"];

const money = (value) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(Number(value || 0));

const formatDate = (value) => {
  if (!value) return "Por definir";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Por definir";

  return date.toLocaleDateString("es-CO", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
};

const getStatusClass = (status) => {
  const normalized = String(status || "pending").toLowerCase();

  if (["confirmed"].includes(normalized)) return "status-confirmed";
  if (["preparing"].includes(normalized)) return "status-preparing";
  if (["ready", "delivered"].includes(normalized)) return "status-ready";
  if (["cancelled"].includes(normalized)) return "status-cancelled";

  return "status-pending";
};

async function apiRequest(path, token, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      Accept: "application/json",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401) {
      const error = new Error("Tu sesión venció. Inicia sesión nuevamente.");
      error.status = 401;
      throw error;
    }

    const detail = Array.isArray(data.detail)
      ? data.detail.map((item) => item.msg).join(" ")
      : data.detail;

    throw new Error(detail || "No fue posible completar la solicitud.");
  }

  return data;
}

const CustomerPortal = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const [token, setToken] = useState(null);
  const [customer, setCustomer] = useState(null);
  const [products, setProducts] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");
  const [notice, setNotice] = useState(null);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("Todas");
  const [reservationFilter, setReservationFilter] = useState("Todas");

  // Favoritos guardados por cuenta en este navegador.
  const [favoriteIds, setFavoriteIds] = useState(() => {
    const { user } = getStoredSession();
    const identity = user?.id ?? user?.email?.toLowerCase();

    if (!identity) return [];

    try {
      const saved = JSON.parse(
        localStorage.getItem(`de_favorites_${identity}`) || "[]"
      );

      return Array.isArray(saved) ? saved.map(String) : [];
    } catch {
      return [];
    }
  });

  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);

  const activeView = useMemo(() => {
    const candidate = location.hash.replace("#", "");
    return allowedViews.includes(candidate) ? candidate : "inicio";
  }, [location.hash]);

  const today = useMemo(() => {
    const now = new Date();
    const localDate = new Date(
      now.getTime() - now.getTimezoneOffset() * 60000
    );

    return localDate.toISOString().slice(0, 10);
  }, []);

  const favoritesStorageKey = customer?.id != null
    ? `de_favorites_${customer.id}`
    : customer?.email
      ? `de_favorites_${customer.email.toLowerCase()}`
      : null;

  useEffect(() => {
    if (!favoritesStorageKey) return;

    try {
      localStorage.setItem(
        favoritesStorageKey,
        JSON.stringify(favoriteIds)
      );
    } catch (error) {
      console.warn(
        "No se pudieron guardar los favoritos en este navegador.",
        error
      );
    }
  }, [favoritesStorageKey, favoriteIds]);

  const toggleFavorite = (productId) => {
    const id = String(productId);

    setFavoriteIds((current) =>
      current.includes(id)
        ? current.filter((savedId) => savedId !== id)
        : [...current, id]
    );
  };

  const goTo = (view) => {
    navigate(view === "inicio" ? "/cliente" : `/cliente#${view}`);
  };

  const goToFavorites = () => {
    setShowFavoritesOnly(true);
    goTo("catalogo");
  };

  const categories = useMemo(() => {
    const unique = [
      ...new Set(products.map((product) => product.category).filter(Boolean)),
    ];

    return ["Todas", ...unique];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("es");

    return products.filter((product) => {
      const matchesCategory =
        categoryFilter === "Todas" || product.category === categoryFilter;

      const matchesSearch =
        !query ||
        `${product.name} ${product.description || ""} ${product.category || ""}`
          .toLocaleLowerCase("es")
          .includes(query);

      const matchesFavorites =
        !showFavoritesOnly || favoriteIds.includes(String(product.id));

      return matchesCategory && matchesSearch && matchesFavorites;
    });
  }, [products, search, categoryFilter, showFavoritesOnly, favoriteIds]);

  const filteredReservations = useMemo(() => {
    if (reservationFilter === "Todas") return reservations;

    return reservations.filter((reservation) => {
      if (reservationFilter === "Pendientes") {
        return reservation.status === "pending";
      }

      if (reservationFilter === "En proceso") {
        return ["confirmed", "preparing"].includes(reservation.status);
      }

      if (reservationFilter === "Finalizadas") {
        return ["ready", "delivered"].includes(reservation.status);
      }

      if (reservationFilter === "Canceladas") {
        return reservation.status === "cancelled";
      }

      return true;
    });
  }, [reservations, reservationFilter]);

  const reservationStats = useMemo(
    () => ({
      total: reservations.length,
      pending: reservations.filter((item) => item.status === "pending").length,
      inProgress: reservations.filter((item) =>
        ["confirmed", "preparing"].includes(item.status)
      ).length,
      completed: reservations.filter((item) =>
        ["ready", "delivered"].includes(item.status)
      ).length,
    }),
    [reservations]
  );

  const loadReservations = useCallback(async (activeToken) => {
    const data = await apiRequest("/customer/reservations", activeToken);
    setReservations(Array.isArray(data) ? data : []);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const initialize = async () => {
      const session = getStoredSession();

      if (!session.token) {
        navigate("/login", { replace: true });
        return;
      }

      setToken(session.token);
      setLoading(true);
      setPageError("");

      try {
        const profile = await apiRequest("/customer/me", session.token);

        if (profile.role !== "Cliente") {
          const target =
            profile.role === "Administrador"
              ? "/panel/admin"
              : profile.role === "Empleado"
                ? "/panel/empleado"
                : "/login";

          navigate(target, { replace: true });
          return;
        }

        const [catalog, customerOrders] = await Promise.all([
          apiRequest("/customer/products", session.token),
          apiRequest("/customer/reservations", session.token),
        ]);

        if (!cancelled) {
          setCustomer(profile);
          setProducts(Array.isArray(catalog) ? catalog : []);
          setReservations(Array.isArray(customerOrders) ? customerOrders : []);
        }
      } catch (error) {
        if (error.status === 401) {
          clearStoredSession();
          navigate("/login", { replace: true });
        } else if (!cancelled) {
          setPageError(error.message);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    initialize();

    return () => {
      cancelled = true;
    };
  }, [navigate]);

  useEffect(() => {
    if (!loading) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [activeView, loading]);

  useEffect(() => {
    if (!selectedProduct) return undefined;

    const handleEscape = (event) => {
      if (event.key === "Escape" && !submitting) {
        setSelectedProduct(null);
      }
    };

    window.addEventListener("keydown", handleEscape);

    return () => window.removeEventListener("keydown", handleEscape);
  }, [selectedProduct, submitting]);

  const openReservation = (product) => {
    setSelectedProduct(product);
    setForm(initialForm);
    setNotice(null);
  };

  const handleReservationChange = (event) => {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  };

  const submitReservation = async (event) => {
    event.preventDefault();

    if (!selectedProduct || !token) return;

    setSubmitting(true);
    setNotice(null);

    try {
      const result = await apiRequest("/customer/reservations", token, {
        method: "POST",
        body: JSON.stringify({
          productId: selectedProduct.id,
          quantity: Number(form.quantity),
          expectedDate: form.expectedDate || null,
          cakeSize: form.cakeSize,
          flavor: form.flavor,
          filling: form.filling,
          decoration: form.decoration,
          notes: form.notes,
        }),
      });

      setSelectedProduct(null);
      await loadReservations(token);

      setNotice({
        type: "success",
        text: `${result.message} Número de solicitud: ${result.orderNumber}.`,
      });

      navigate("/cliente#solicitudes");
    } catch (error) {
      if (error.status === 401) {
        clearStoredSession();
        navigate("/login", { replace: true });
      } else {
        setNotice({ type: "error", text: error.message });
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <main className="customer-loading">
        <div className="customer-spinner" />
        <p>Estamos preparando tu espacio dulce...</p>
      </main>
    );
  }

  if (pageError) {
    return (
      <main className="customer-loading">
        <div className="customer-error-card">
          <span className="customer-error-emoji">🌷</span>
          <h1>No pudimos cargar tu espacio</h1>
          <p>{pageError}</p>
          <button
            className="customer-btn customer-btn-primary"
            onClick={() => window.location.reload()}
          >
            Volver a intentar
          </button>
        </div>
      </main>
    );
  }

  const firstName = customer?.firstName || "cliente";
  const initials = `${customer?.firstName?.[0] || "D"}${customer?.lastName?.[0] || "E"}`.toUpperCase();
  const latestReservations = reservations.slice(0, 3);

  return (
    <main className={`customer-page customer-view-${activeView}`}>
      <div className="customer-page-glow customer-page-glow-one" aria-hidden="true" />
      <div className="customer-page-glow customer-page-glow-two" aria-hidden="true" />

      <div className="customer-page-inner">
        <nav
          className="customer-subnav"
          aria-label="Navegación del espacio del cliente"
        >
          <button
            type="button"
            className={activeView === "inicio" ? "active" : ""}
            onClick={() => goTo("inicio")}
          >
            Mi espacio
          </button>

          <button
            type="button"
            className={activeView === "catalogo" ? "active" : ""}
            onClick={() => goTo("catalogo")}
          >
            Productos
          </button>

          <button
            type="button"
            className={activeView === "solicitudes" ? "active" : ""}
            onClick={() => goTo("solicitudes")}
          >
            Mis solicitudes <span>{reservationStats.total}</span>
          </button>
        </nav>

        {notice && (
          <div
            className={`customer-notice ${notice.type} customer-animate-in`}
            role="status"
          >
            <span>{notice.type === "success" ? "✓" : "⚠"}</span>
            <p>{notice.text}</p>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Cerrar aviso"
            >
              ×
            </button>
          </div>
        )}

        {activeView === "inicio" && (
          <div className="customer-view customer-dashboard-view">
            <section className="customer-welcome customer-animate-in">
              <div className="customer-welcome-copy">
                <span className="customer-eyebrow">
                  TU RINCÓN DULCE · BIENVENIDA PERSONAL
                </span>

                <h1>¡Qué alegría verte, {firstName}!</h1>

                <p>
                  Este espacio es tuyo. Aquí puedes descubrir nuestras preparaciones,
                  pedir algo especial y seguir cada solicitud sin perder ningún detalle.
                </p>

                <div className="customer-welcome-actions">
                  <button
                    className="customer-btn customer-btn-light"
                    type="button"
                    onClick={() => goTo("catalogo")}
                  >
                    Descubrir productos <span>→</span>
                  </button>

                  <button
                    className="customer-text-link"
                    type="button"
                    onClick={() => goTo("solicitudes")}
                  >
                    Revisar mis solicitudes ↗
                  </button>

                  <button
                    className="customer-text-link"
                    type="button"
                    onClick={goToFavorites}
                  >
                    ♡ Mis favoritos ({favoriteIds.length})
                  </button>
                </div>

                <div className="customer-welcome-signoff">
                  <span>✦</span> Preparado con cariño, especialmente para ti
                </div>
              </div>

              <div className="customer-profile-card">
                <div className="customer-profile-avatar">{initials}</div>
                <span className="customer-eyebrow">TU CUENTA PERSONAL</span>
                <h2>{customer?.firstName} {customer?.lastName}</h2>
                <p>{customer?.email}</p>
                {customer?.phone && (
                  <p className="customer-profile-phone">{customer.phone}</p>
                )}
                <span className="customer-account-status">
                  <i /> Cuenta activa
                </span>
                <div className="customer-profile-divider" />
                <div className="customer-profile-foot">
                  <span>Miembro de Dulce Encanto</span>
                  <span>🧁</span>
                </div>
              </div>

              <span className="customer-hero-flower flower-one" aria-hidden="true">✿</span>
              <span className="customer-hero-flower flower-two" aria-hidden="true">✽</span>
            </section>

            <section className="customer-stats-grid" aria-label="Resumen de solicitudes">
              <article className="customer-stat-card" style={{ "--card-delay": "40ms" }}>
                <span className="customer-stat-icon">✉</span>
                <div>
                  <small>Tus solicitudes</small>
                  <strong>{reservationStats.total}</strong>
                  <p>En total</p>
                </div>
              </article>

              <article className="customer-stat-card" style={{ "--card-delay": "100ms" }}>
                <span className="customer-stat-icon">◷</span>
                <div>
                  <small>Por cotizar</small>
                  <strong>{reservationStats.pending}</strong>
                  <p>Esperando respuesta</p>
                </div>
              </article>

              <article className="customer-stat-card" style={{ "--card-delay": "160ms" }}>
                <span className="customer-stat-icon">♡</span>
                <div>
                  <small>En proceso</small>
                  <strong>{reservationStats.inProgress}</strong>
                  <p>Si ya acordamos detalles</p>
                </div>
              </article>

              <article className="customer-stat-card" style={{ "--card-delay": "220ms" }}>
                <span className="customer-stat-icon">✓</span>
                <div>
                  <small>Finalizadas</small>
                  <strong>{reservationStats.completed}</strong>
                  <p>Listas o entregadas</p>
                </div>
              </article>
            </section>

            <section className="customer-dashboard-grid">
              <article className="customer-panel customer-activity-panel">
                <div className="customer-panel-heading">
                  <div>
                    <span className="customer-eyebrow">TU HISTORIAL</span>
                    <h2>Actividad reciente</h2>
                  </div>
                  <button
                    type="button"
                    className="customer-small-link"
                    onClick={() => goTo("solicitudes")}
                  >
                    Ver todas ↗
                  </button>
                </div>

                {latestReservations.length === 0 ? (
                  <div className="customer-dashboard-empty">
                    <span>💌</span>
                    <div>
                      <strong>Aún no tienes solicitudes</strong>
                      <p>Cuando pidas una creación, podrás seguirla desde aquí.</p>
                    </div>
                  </div>
                ) : (
                  <div className="customer-mini-reservations">
                    {latestReservations.map((reservation, index) => (
                      <div
                        className="customer-mini-reservation"
                        key={reservation.id}
                        style={{ "--card-delay": `${index * 70}ms` }}
                      >
                        <span className="customer-mini-icon">🎂</span>
                        <div className="customer-mini-copy">
                          <strong>{reservation.productName}</strong>
                          <small>
                            {reservation.orderNumber} · {formatDate(reservation.orderedAt)}
                          </small>
                        </div>
                        <span className={`customer-status-pill ${getStatusClass(reservation.status)}`}>
                          {reservation.statusLabel}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </article>

              <article className="customer-panel customer-help-panel">
                <div className="customer-help-illustration">🌷</div>
                <span className="customer-eyebrow">ESTAMOS PARA AYUDARTE</span>
                <h2>¿Tienes una idea especial?</h2>
                <p>
                  Cuéntanos qué imaginas. Podemos conversar sobre sabores, tamaños,
                  colores y decoración antes de definir el precio.
                </p>
                <button
                  type="button"
                  className="customer-btn customer-btn-primary"
                  onClick={() => goTo("catalogo")}
                >
                  Empezar mi solicitud →
                </button>
              </article>
            </section>

            <section className="customer-how-it-works customer-animate-in">
              <div className="customer-section-heading">
                <div>
                  <span className="customer-eyebrow">FÁCIL Y PERSONALIZADO</span>
                  <h2>Así hacemos realidad tu idea</h2>
                  <p>Te acompañamos desde la primera solicitud hasta la entrega.</p>
                </div>
              </div>

              <div className="customer-steps-grid">
                <article className="customer-step-card">
                  <span>01</span>
                  <div>🍰</div>
                  <h3>Elige tu creación</h3>
                  <p>Explora el catálogo y encuentra algo que te encante.</p>
                </article>
                <article className="customer-step-card">
                  <span>02</span>
                  <div>✍️</div>
                  <h3>Cuéntanos tu idea</h3>
                  <p>Indica sabores, tamaño, decoración y fecha deseada.</p>
                </article>
                <article className="customer-step-card">
                  <span>03</span>
                  <div>💌</div>
                  <h3>Recibe tu cotización</h3>
                  <p>Nos comunicaremos contigo para acordar el precio y los detalles.</p>
                </article>
                <article className="customer-step-card">
                  <span>04</span>
                  <div>🎀</div>
                  <h3>Confirma tu pedido</h3>
                  <p>Cuando estés de acuerdo, coordinaremos la preparación.</p>
                </article>
              </div>
            </section>
          </div>
        )}

        {activeView === "catalogo" && (
          <div className="customer-view customer-catalog-view">
            <section className="customer-page-heading customer-animate-in">
              <div>
                <span className="customer-eyebrow">UN DETALLE PARA CADA MOMENTO</span>
                <h1>Nuestras delicias</h1>
                <p>Explora el catálogo y encuentra la creación perfecta para tu ocasión.</p>
              </div>
              <div className="customer-catalog-heading-badge">
                <span>🧁</span>
                <strong>{products.length}</strong>
                <small>creaciones</small>
              </div>
            </section>

            <section className="customer-catalog-toolbar customer-animate-in">
              <label className="customer-search-box">
                <span>⌕</span>
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Buscar tortas, cupcakes, postres..."
                  aria-label="Buscar productos"
                />
              </label>

              <label className="customer-category-select">
                <span>Categoría</span>
                <select
                  value={categoryFilter}
                  onChange={(event) => setCategoryFilter(event.target.value)}
                >
                  {categories.map((category) => (
                    <option key={category}>{category}</option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                className={`customer-favorites-filter ${showFavoritesOnly ? "active" : ""}`}
                onClick={() => setShowFavoritesOnly((current) => !current)}
                aria-pressed={showFavoritesOnly}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78Z" />
                </svg>
                {showFavoritesOnly ? "Ver todos" : "Mis favoritos"}
                <span>{favoriteIds.length}</span>
              </button>

              <span className="customer-count">
                {filteredProducts.length} de {products.length} productos
              </span>
            </section>

            {filteredProducts.length === 0 ? (
              <div className="customer-empty customer-animate-in">
                <span>{showFavoritesOnly ? "♡" : "🍰"}</span>
                <h3>
                  {showFavoritesOnly
                    ? "Todavía no tienes favoritos"
                    : products.length
                      ? "No encontramos coincidencias"
                      : "Estamos preparando nuestro catálogo"}
                </h3>
                <p>
                  {showFavoritesOnly
                    ? "Pulsa el corazón de cualquier producto para guardarlo aquí. Tus favoritos se conservarán en este dispositivo."
                    : products.length
                      ? "Prueba con otro nombre o categoría."
                      : "Pronto encontrarás aquí todas las delicias de Dulce Encanto."}
                </p>

                {showFavoritesOnly ? (
                  <button
                    type="button"
                    className="customer-btn customer-btn-outline"
                    onClick={() => setShowFavoritesOnly(false)}
                  >
                    Ver todos los productos
                  </button>
                ) : products.length > 0 ? (
                  <button
                    type="button"
                    className="customer-btn customer-btn-outline"
                    onClick={() => {
                      setSearch("");
                      setCategoryFilter("Todas");
                    }}
                  >
                    Limpiar búsqueda
                  </button>
                ) : null}
              </div>
            ) : (
              <div className="customer-product-grid">
                {filteredProducts.map((product, index) => {
                  const isFavorite = favoriteIds.includes(String(product.id));

                  return (
                    <article
                      className="customer-product-card"
                      key={product.id}
                      style={{ "--card-delay": `${Math.min(index * 55, 440)}ms` }}
                    >
                      <div className="customer-product-image-wrap">
                        <img
                          src={getProductImage(product.imageKey)}
                          alt={product.name}
                          className="customer-product-image"
                          loading="lazy"
                        />

                        <span className="customer-product-category">
                          {product.category || "Delicias"}
                        </span>

                        <button
                          type="button"
                          className={`customer-product-heart ${isFavorite ? "is-favorite" : ""}`}
                          onClick={() => toggleFavorite(product.id)}
                          aria-label={
                            isFavorite
                              ? `Quitar ${product.name} de favoritos`
                              : `Agregar ${product.name} a favoritos`
                          }
                          aria-pressed={isFavorite}
                          title={isFavorite ? "Quitar de favoritos" : "Agregar a favoritos"}
                        >
                          <svg
                            viewBox="0 0 24 24"
                            width="16"
                            height="16"
                            aria-hidden="true"
                            focusable="false"
                            fill={isFavorite ? "#d94f78" : "none"}
                            stroke={isFavorite ? "#d94f78" : "#bd7888"}
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78Z" />
                          </svg>
                        </button>
                      </div>

                      <div className="customer-product-body">
                        <h3>{product.name}</h3>
                        <p>
                          {product.description || "Una creación artesanal preparada con amor."}
                        </p>
                        <div className="customer-product-bottom">
                          <strong>
                            {Number(product.price) > 0
                              ? `Desde ${money(product.price)}`
                              : "Cotización personalizada"}
                          </strong>
                          <button
                            type="button"
                            className="customer-btn customer-btn-primary"
                            onClick={() => openReservation(product)}
                          >
                            Personalizar <span>→</span>
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            <div className="customer-quote-note">
              Cada solicitud se revisa para confirmar disponibilidad, detalles y precio final antes de aceptar el pedido.
            </div>
          </div>
        )}

        {activeView === "solicitudes" && (
          <div className="customer-view customer-reservations-view">
            <section className="customer-page-heading customer-animate-in">
              <div>
                <span className="customer-eyebrow">TU HISTORIAL PERSONAL</span>
                <h1>Mis solicitudes</h1>
                <p>Aquí puedes consultar cada pedido, su estado y la cotización acordada.</p>
              </div>
              <div className="customer-catalog-heading-badge">
                <span>💌</span>
                <strong>{reservations.length}</strong>
                <small>solicitudes</small>
              </div>
            </section>

            <section className="customer-reservation-summary customer-animate-in">
              <div>
                <span>Por cotizar</span>
                <strong>{reservationStats.pending}</strong>
              </div>
              <div>
                <span>En proceso</span>
                <strong>{reservationStats.inProgress}</strong>
              </div>
              <div>
                <span>Finalizadas</span>
                <strong>{reservationStats.completed}</strong>
              </div>
            </section>

            <div className="customer-reservation-toolbar customer-animate-in">
              <div>
                <h2>Tu actividad</h2>
                <p>Elige un estado para filtrar tus solicitudes.</p>
              </div>

              <div className="customer-filter-pills" role="group" aria-label="Filtrar solicitudes">
                {["Todas", "Pendientes", "En proceso", "Finalizadas", "Canceladas"].map((filter) => (
                  <button
                    type="button"
                    key={filter}
                    className={reservationFilter === filter ? "active" : ""}
                    onClick={() => setReservationFilter(filter)}
                  >
                    {filter}
                  </button>
                ))}
              </div>
            </div>

            {filteredReservations.length === 0 ? (
              <div className="customer-empty customer-animate-in">
                <span>💌</span>
                <h3>
                  {reservations.length
                    ? "No tienes solicitudes en esta categoría"
                    : "Tu próxima delicia comienza aquí"}
                </h3>
                <p>
                  {reservations.length
                    ? "Prueba otro filtro para consultar tus pedidos."
                    : "Cuando envíes una solicitud, aparecerá en este espacio para que puedas seguirla."}
                </p>
                {reservations.length === 0 && (
                  <button
                    type="button"
                    className="customer-btn customer-btn-primary"
                    onClick={() => goTo("catalogo")}
                  >
                    Explorar productos →
                  </button>
                )}
              </div>
            ) : (
              <div className="customer-reservation-list">
                {filteredReservations.map((reservation, index) => (
                  <article
                    className="customer-reservation-card"
                    key={reservation.id}
                    style={{ "--card-delay": `${Math.min(index * 65, 390)}ms` }}
                  >
                    <div className="customer-reservation-main">
                      <div className="customer-order-icon">🎂</div>
                      <div className="customer-reservation-copy">
                        <span className="customer-order-number">
                          {reservation.orderNumber}
                        </span>
                        <h3>{reservation.productName}</h3>
                        <p>
                          Cantidad: {reservation.quantity} · Solicitado: {formatDate(reservation.orderedAt)}
                        </p>
                        {reservation.expectedAt && (
                          <p>Fecha deseada: {formatDate(reservation.expectedAt)}</p>
                        )}
                        {reservation.notes && (
                          <details className="customer-reservation-details">
                            <summary>Ver detalles de mi solicitud</summary>
                            <p>{reservation.notes}</p>
                          </details>
                        )}
                      </div>
                    </div>

                    <div className="customer-reservation-status">
                      <span className={`customer-status-pill ${getStatusClass(reservation.status)}`}>
                        {reservation.statusLabel}
                      </span>
                      {Number(reservation.total) > 0 ? (
                        <strong>{money(reservation.total)}</strong>
                      ) : (
                        <small>Precio por confirmar</small>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}

            <div className="customer-quote-note">
              ¿Tienes dudas sobre una solicitud? Comunícate con Dulce Encanto indicando el número de referencia de tu pedido.
            </div>
          </div>
        )}

        <section className="customer-contact-strip customer-animate-in">
          <div>
            <span className="customer-eyebrow">UNA ATENCIÓN ESPECIAL</span>
            <h2>Tu idea merece un pastel único.</h2>
            <p>
              Después de recibir tu solicitud, nos comunicaremos contigo al teléfono
              o correo registrado para conversar sobre los detalles y entregarte la cotización.
            </p>
          </div>
          <div className="customer-contact-decoration" aria-hidden="true">🌸</div>
        </section>
      </div>

      {selectedProduct && (
        <div
          className="customer-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !submitting) {
              setSelectedProduct(null);
            }
          }}
        >
          <section
            className="customer-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="reservation-title"
          >
            <div className="customer-modal-heading">
              <div>
                <span className="customer-eyebrow">SOLICITUD PERSONALIZADA</span>
                <h2 id="reservation-title">Reserva tu delicia</h2>
                <p>{selectedProduct.name}</p>
              </div>
              <button
                type="button"
                className="customer-modal-close"
                onClick={() => setSelectedProduct(null)}
                disabled={submitting}
                aria-label="Cerrar"
              >
                ×
              </button>
            </div>

            <form onSubmit={submitReservation}>
              <div className="customer-form-grid">
                <label>
                  Cantidad
                  <input
                    name="quantity"
                    type="number"
                    min="1"
                    max="20"
                    value={form.quantity}
                    onChange={handleReservationChange}
                    required
                  />
                </label>

                <label>
                  Fecha deseada
                  <input
                    name="expectedDate"
                    type="date"
                    min={today}
                    value={form.expectedDate}
                    onChange={handleReservationChange}
                  />
                </label>

                <label>
                  Tamaño
                  <select
                    name="cakeSize"
                    value={form.cakeSize}
                    onChange={handleReservationChange}
                  >
                    <option>Pequeña</option>
                    <option>Mediana</option>
                    <option>Grande</option>
                    <option>Personalizada</option>
                    <option>Por definir</option>
                  </select>
                </label>

                <label>
                  Sabor
                  <input
                    name="flavor"
                    value={form.flavor}
                    onChange={handleReservationChange}
                    maxLength="80"
                    placeholder="Ej. vainilla, chocolate..."
                  />
                </label>

                <label>
                  Relleno
                  <input
                    name="filling"
                    value={form.filling}
                    onChange={handleReservationChange}
                    maxLength="80"
                    placeholder="Ej. arequipe, frutos rojos..."
                  />
                </label>

                <label>
                  Decoración
                  <input
                    name="decoration"
                    value={form.decoration}
                    onChange={handleReservationChange}
                    maxLength="180"
                    placeholder="Colores, temática, mensaje..."
                  />
                </label>

                <label className="customer-form-wide">
                  Cuéntanos más detalles
                  <textarea
                    name="notes"
                    rows="3"
                    maxLength="1000"
                    value={form.notes}
                    onChange={handleReservationChange}
                    placeholder="Describe cómo imaginas tu pedido, para qué ocasión es o cualquier detalle especial."
                  />
                </label>
              </div>

              <div className="customer-modal-info">
                <strong>¿Cómo funciona?</strong>
                <p>
                  Esta acción envía una solicitud, no confirma una compra ni realiza un pago.
                  Revisaremos tu pedido y te contactaremos para acordar el precio total y la disponibilidad.
                </p>
              </div>

              <div className="customer-modal-actions">
                <button
                  type="button"
                  className="customer-btn customer-btn-outline"
                  onClick={() => setSelectedProduct(null)}
                  disabled={submitting}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="customer-btn customer-btn-primary"
                  disabled={submitting}
                >
                  {submitting ? "Enviando solicitud..." : "Enviar solicitud"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
};

export default CustomerPortal;
