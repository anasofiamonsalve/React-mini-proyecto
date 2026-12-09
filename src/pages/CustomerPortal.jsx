import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { useLocation, useNavigate } from "react-router-dom";

import { clearStoredSession, getStoredSession } from "../utils/session.js";
import { useCart } from "../context/CartContext.jsx";
import "./CustomerPortal.css";

const API_URL =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api";

const initialForm = {
  quantity: 1,
  expectedDate: "",
  cakeSize: "Mediana",
  flavor: "Por definir",
  filling: "Por definir",
  decoration: "Por definir",
  notes: "",
};

const initialPaymentForm = {
  method: "transferencia",
  amount: "",
  reference: "",
  notes: "",
};

const allowedViews = ["inicio", "solicitudes"];

const money = (value) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(Number(value || 0));

const formatDate = (value) => {
  if (!value) return "Por definir";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Por definir";
  }

  return date.toLocaleDateString("es-CO", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
};

const formatDateTime = (value) => {
  if (!value) return "Fecha pendiente";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Fecha pendiente";
  }

  return date.toLocaleString("es-CO", {
    dateStyle: "medium",
    timeStyle: "short",
  });
};

const getStatusClass = (status) => {
  const normalized = String(status || "pending").toLowerCase();

  if (normalized === "confirmed") return "status-confirmed";
  if (normalized === "preparing") return "status-preparing";

  if (["ready", "delivered"].includes(normalized)) {
    return "status-ready";
  }

  if (normalized === "cancelled") {
    return "status-cancelled";
  }

  return "status-pending";
};

const getPaymentStatusClass = (status) => {
  if (status === "confirmed") return "status-confirmed";
  if (status === "rejected") return "status-cancelled";
  return "status-pending";
};

const getQuoteStatus = (reservation) =>
  String(
    reservation?.quoteStatus ??
      reservation?.quote_status ??
      ""
  ).toLowerCase();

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
      const error = new Error(
        "Tu sesión venció. Inicia sesión nuevamente."
      );
      error.status = 401;
      throw error;
    }

    const detail = Array.isArray(data.detail)
      ? data.detail.map((item) => item.msg).join(" ")
      : data.detail;

    throw new Error(
      detail || "No fue posible completar la solicitud."
    );
  }

  return data;
}

const CustomerPortal = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const { cartItems, clearCart } = useCart();

  const [token, setToken] = useState(null);
  const [customer, setCustomer] = useState(null);
  const [reservations, setReservations] = useState([]);

  const [paymentDetails, setPaymentDetails] = useState({});
  const [loadingPayments, setLoadingPayments] = useState({});

  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");
  const [notice, setNotice] = useState(null);

  const [selectedProduct, setSelectedProduct] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [submitting, setSubmitting] = useState(false);
  const [cartSubmitting, setCartSubmitting] = useState(false);

  const [loadingRequestedProduct, setLoadingRequestedProduct] =
    useState(false);

  const [reservationFilter, setReservationFilter] = useState("Todas");

  const [selectedPaymentOrder, setSelectedPaymentOrder] = useState(null);
  const [paymentForm, setPaymentForm] = useState(initialPaymentForm);
  const [paymentSubmitting, setPaymentSubmitting] = useState(false);

  const processedProductRequest = useRef(null);
  const processedCartCheckout = useRef(false);

  const requestedProductId = location.state?.openProductId;
  const checkoutCart = location.state?.checkoutCart === true;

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

  const goTo = (view) => {
    if (view === "inicio") {
      navigate("/cliente");
    } else {
      navigate(`/cliente#${view}`);
    }
  };

  const goToProducts = () => {
    navigate("/productos");
  };

  // Carga el historial de pagos de cada pedido.
  const loadPaymentDetails = useCallback(async (activeToken, orders) => {
    const validOrders = (orders || []).filter((order) => order.id);

    if (!validOrders.length) {
      setPaymentDetails({});
      return;
    }

    const results = await Promise.all(
      validOrders.map(async (order) => {
        try {
          const data = await apiRequest(
            `/customer/reservations/${order.id}/payments`,
            activeToken
          );

          return [order.id, data];
        } catch (error) {
          if (error.status === 401) {
            throw error;
          }

          return [
            order.id,
            {
              error: error.message || "No fue posible consultar los pagos.",
              payments: [],
              orderTotal: Number(order.total || 0),
              confirmedTotal: 0,
              pendingTotal: 0,
              remainingBalance: Number(order.total || 0),
            },
          ];
        }
      })
    );

    setPaymentDetails(Object.fromEntries(results));
  }, []);

  const loadReservations = useCallback(
    async (activeToken) => {
      const data = await apiRequest(
        "/customer/reservations",
        activeToken
      );

      const orders = Array.isArray(data) ? data : [];

      setReservations(orders);

      await loadPaymentDetails(activeToken, orders);

      return orders;
    },
    [loadPaymentDetails]
  );

  const refreshOnePayment = useCallback(
    async (orderId, activeToken = token) => {
      if (!activeToken || !orderId) return;

      setLoadingPayments((current) => ({
        ...current,
        [orderId]: true,
      }));

      try {
        const data = await apiRequest(
          `/customer/reservations/${orderId}/payments`,
          activeToken
        );

        setPaymentDetails((current) => ({
          ...current,
          [orderId]: data,
        }));
      } finally {
        setLoadingPayments((current) => ({
          ...current,
          [orderId]: false,
        }));
      }
    },
    [token]
  );

  // Carga el perfil y las solicitudes del cliente.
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
        const profile = await apiRequest(
          "/customer/me",
          session.token
        );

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

        const customerOrders = await apiRequest(
          "/customer/reservations",
          session.token
        );

        const orders = Array.isArray(customerOrders)
          ? customerOrders
          : [];

        if (!cancelled) {
          setCustomer(profile);
          setReservations(orders);
        }

        await loadPaymentDetails(session.token, orders);
      } catch (error) {
        if (error.status === 401) {
          clearStoredSession();
          navigate("/login", { replace: true });
        } else if (!cancelled) {
          setPageError(error.message);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    initialize();

    return () => {
      cancelled = true;
    };
  }, [navigate, loadPaymentDetails]);

  // El catálogo público es el único catálogo del proyecto.
  useEffect(() => {
    if (location.hash === "#catalogo") {
      navigate("/productos", { replace: true });
    }
  }, [location.hash, navigate]);

  // Recibe el producto seleccionado desde ProductDetail.jsx.
  useEffect(() => {
    if (
      !requestedProductId ||
      !token ||
      !customer ||
      processedProductRequest.current === String(requestedProductId)
    ) {
      return;
    }

    const productId = String(requestedProductId);

    processedProductRequest.current = productId;
    setLoadingRequestedProduct(true);
    setNotice(null);

    const loadRequestedProduct = async () => {
      try {
        const response = await fetch(
          `${API_URL}/public/products/${encodeURIComponent(productId)}`
        );

        if (response.status === 404) {
          throw new Error(
            "El producto seleccionado ya no está disponible."
          );
        }

        if (!response.ok) {
          throw new Error(
            "No fue posible cargar el producto seleccionado."
          );
        }

        const data = await response.json();
        const product = data.product || data;

        if (!product?.id) {
          throw new Error(
            "No fue posible identificar el producto seleccionado."
          );
        }

        if (product.availability === "out_of_stock") {
          throw new Error(
            "Este producto está agotado y no se puede solicitar por ahora."
          );
        }

        setSelectedProduct(product);
        setForm(initialForm);
      } catch (error) {
        setNotice({
          type: "error",
          text: error.message,
        });
      } finally {
        setLoadingRequestedProduct(false);

        navigate("/cliente", {
          replace: true,
          state: null,
        });
      }
    };

    loadRequestedProduct();
  }, [requestedProductId, token, customer, navigate]);

  // Registra todos los productos del carrito como un único pedido.
  useEffect(() => {
    if (
      !checkoutCart ||
      !token ||
      !customer ||
      loading ||
      processedCartCheckout.current
    ) {
      return;
    }

    processedCartCheckout.current = true;

    const sendCartReservation = async () => {
      if (!cartItems.length) {
        setNotice({
          type: "error",
          text: "Tu carrito está vacío. Agrega productos antes de enviar la solicitud.",
        });

        navigate("/cliente", {
          replace: true,
          state: null,
        });

        return;
      }

      setCartSubmitting(true);
      setNotice(null);

      try {
        const items = cartItems.map((item) => ({
          productId: Number(item.id),
          quantity: Number(item.quantity),
        }));

        const result = await apiRequest(
          "/customer/reservations/cart",
          token,
          {
            method: "POST",
            body: JSON.stringify({
              items,
              notes: "Pedido enviado desde el carrito de compras.",
            }),
          }
        );

        clearCart();

        await loadReservations(token);

        setNotice({
          type: "success",
          text: `${result.message || "Tu pedido fue recibido correctamente."} Número de solicitud: ${result.orderNumber || "Registrada"}.`,
        });

        navigate("/cliente#solicitudes", {
          replace: true,
          state: null,
        });
      } catch (error) {
        if (error.status === 401) {
          clearStoredSession();

          navigate("/login", {
            replace: true,
            state: null,
          });
        } else {
          setNotice({
            type: "error",
            text:
              error.message ||
              "No fue posible enviar tu pedido. Tus productos siguen en el carrito.",
          });

          navigate("/cliente", {
            replace: true,
            state: null,
          });
        }
      } finally {
        setCartSubmitting(false);
      }
    };

    sendCartReservation();
  }, [
    checkoutCart,
    token,
    customer,
    loading,
    cartItems,
    clearCart,
    loadReservations,
    navigate,
  ]);

  useEffect(() => {
    if (!loading) {
      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    }
  }, [activeView, loading]);

  useEffect(() => {
    if (!selectedProduct && !selectedPaymentOrder) {
      return undefined;
    }

    const handleEscape = (event) => {
      if (event.key === "Escape" && !submitting && !paymentSubmitting) {
        setSelectedProduct(null);
        setSelectedPaymentOrder(null);
      }
    };

    window.addEventListener("keydown", handleEscape);

    return () => {
      window.removeEventListener("keydown", handleEscape);
    };
  }, [
    selectedProduct,
    selectedPaymentOrder,
    submitting,
    paymentSubmitting,
  ]);

  const filteredReservations = useMemo(() => {
    if (reservationFilter === "Todas") {
      return reservations;
    }

    return reservations.filter((reservation) => {
      if (reservationFilter === "Pendientes") {
        return reservation.status === "pending";
      }

      if (reservationFilter === "En proceso") {
        return ["confirmed", "preparing"].includes(
          reservation.status
        );
      }

      if (reservationFilter === "Finalizadas") {
        return ["ready", "delivered"].includes(
          reservation.status
        );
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

      pending: reservations.filter(
        (item) => item.status === "pending"
      ).length,

      inProgress: reservations.filter((item) =>
        ["confirmed", "preparing"].includes(item.status)
      ).length,

      completed: reservations.filter((item) =>
        ["ready", "delivered"].includes(item.status)
      ).length,
    }),
    [reservations]
  );

  const closeReservation = () => {
    if (submitting) return;
    setSelectedProduct(null);
  };

  const closePayment = () => {
    if (paymentSubmitting) return;

    setSelectedPaymentOrder(null);
    setPaymentForm(initialPaymentForm);
  };

  const handleReservationChange = (event) => {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  };

  const handlePaymentChange = (event) => {
    const { name, value } = event.target;

    setPaymentForm((current) => ({
      ...current,
      [name]: value,
    }));
  };

  const submitReservation = async (event) => {
    event.preventDefault();

    if (!selectedProduct || !token) return;

    if (Number(form.quantity) < 1 || Number(form.quantity) > 20) {
      setNotice({
        type: "error",
        text: "La cantidad debe estar entre 1 y 20 unidades.",
      });
      return;
    }

    setSubmitting(true);
    setNotice(null);

    try {
      const result = await apiRequest(
        "/customer/reservations",
        token,
        {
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
        }
      );

      setSelectedProduct(null);

      await loadReservations(token);

      setNotice({
        type: "success",
        text: `${result.message || "Tu solicitud fue enviada correctamente."} Número de solicitud: ${result.orderNumber || "Registrada"}.`,
      });

      navigate("/cliente#solicitudes");
    } catch (error) {
      if (error.status === 401) {
        clearStoredSession();
        navigate("/login", { replace: true });
      } else {
        setNotice({
          type: "error",
          text: error.message,
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Abre el formulario de pago para un pedido con cotización enviada.
  const openPayment = async (reservation) => {
    setNotice(null);
    setSelectedPaymentOrder(reservation);
    setPaymentForm(initialPaymentForm);

    try {
      await refreshOnePayment(reservation.id, token);
    } catch (error) {
      if (error.status === 401) {
        clearStoredSession();
        navigate("/login", { replace: true });
      } else {
        setNotice({
          type: "error",
          text: error.message,
        });
      }
    }
  };

  // Registra el abono del cliente.
  const submitPayment = async (event) => {
    event.preventDefault();

    if (!selectedPaymentOrder || !token) return;

    const details = paymentDetails[selectedPaymentOrder.id];

    const orderTotal = Number(
      details?.orderTotal ?? selectedPaymentOrder.total ?? 0
    );

    const confirmedTotal = Number(details?.confirmedTotal || 0);
    const pendingTotal = Number(details?.pendingTotal || 0);

    const availableAmount = Math.max(
      0,
      orderTotal - confirmedTotal - pendingTotal
    );

    const amount = Number(paymentForm.amount);

    if (!Number.isFinite(amount) || amount <= 0) {
      setNotice({
        type: "error",
        text: "Ingresa un valor de pago válido.",
      });
      return;
    }

    if (amount > availableAmount) {
      setNotice({
        type: "error",
        text: `El valor supera el saldo disponible para registrar: ${money(availableAmount)}.`,
      });
      return;
    }

    if (
      paymentForm.method === "transferencia" &&
      !paymentForm.reference.trim()
    ) {
      setNotice({
        type: "error",
        text: "Para una transferencia debes ingresar el número de referencia.",
      });
      return;
    }

    setPaymentSubmitting(true);
    setNotice(null);

    try {
      const result = await apiRequest(
        "/customer/payments",
        token,
        {
          method: "POST",
          body: JSON.stringify({
            order_id: selectedPaymentOrder.id,
            method: paymentForm.method,
            amount,
            reference: paymentForm.reference.trim() || null,
            notes: paymentForm.notes.trim() || null,
          }),
        }
      );

      await refreshOnePayment(selectedPaymentOrder.id, token);

      setPaymentForm(initialPaymentForm);
      setSelectedPaymentOrder(null);

      setNotice({
        type: "success",
        text:
          result.message ||
          "Tu pago fue registrado y está pendiente de revisión.",
      });
    } catch (error) {
      if (error.status === 401) {
        clearStoredSession();
        navigate("/login", { replace: true });
      } else {
        setNotice({
          type: "error",
          text: error.message,
        });
      }
    } finally {
      setPaymentSubmitting(false);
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
            type="button"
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

  const initials = (
    `${customer?.firstName?.[0] || "D"}${
      customer?.lastName?.[0] || "E"
    }`
  ).toUpperCase();

  const latestReservations = reservations.slice(0, 3);

  return (
    <main className={`customer-page customer-view-${activeView}`}>
      <div
        className="customer-page-glow customer-page-glow-one"
        aria-hidden="true"
      />

      <div
        className="customer-page-glow customer-page-glow-two"
        aria-hidden="true"
      />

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

        {loadingRequestedProduct && (
          <div className="customer-notice customer-animate-in" role="status">
            <span>🧁</span>
            <p>
              Estamos preparando el formulario del producto que elegiste...
            </p>
          </div>
        )}

        {cartSubmitting && (
          <div className="customer-notice customer-animate-in" role="status">
            <span>🧁</span>
            <p>
              Estamos registrando tu pedido con todos los productos del carrito...
            </p>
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
                  Este espacio es tuyo. Aquí puedes consultar tus datos,
                  revisar tus solicitudes y seguir cada pedido sin perder
                  ningún detalle.
                </p>

                <div className="customer-welcome-actions">
                  <button
                    type="button"
                    className="customer-btn customer-btn-light"
                    onClick={goToProducts}
                  >
                    Descubrir productos <span>→</span>
                  </button>

                  <button
                    type="button"
                    className="customer-text-link"
                    onClick={() => goTo("solicitudes")}
                  >
                    Revisar mis solicitudes ↗
                  </button>
                </div>

                <div className="customer-welcome-signoff">
                  <span>✦</span> Preparado con cariño, especialmente para ti
                </div>
              </div>

              <div className="customer-profile-card">
                <div className="customer-profile-avatar">{initials}</div>

                <span className="customer-eyebrow">
                  TU CUENTA PERSONAL
                </span>

                <h2>
                  {customer?.firstName} {customer?.lastName}
                </h2>

                <p>{customer?.email}</p>

                {customer?.phone && (
                  <p className="customer-profile-phone">
                    {customer.phone}
                  </p>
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

              <span
                className="customer-hero-flower flower-one"
                aria-hidden="true"
              >
                ✿
              </span>

              <span
                className="customer-hero-flower flower-two"
                aria-hidden="true"
              >
                ✽
              </span>
            </section>

            <section
              className="customer-stats-grid"
              aria-label="Resumen de solicitudes"
            >
              <article
                className="customer-stat-card"
                style={{ "--card-delay": "40ms" }}
              >
                <span className="customer-stat-icon">✉</span>
                <div>
                  <small>Tus solicitudes</small>
                  <strong>{reservationStats.total}</strong>
                  <p>En total</p>
                </div>
              </article>

              <article
                className="customer-stat-card"
                style={{ "--card-delay": "100ms" }}
              >
                <span className="customer-stat-icon">◷</span>
                <div>
                  <small>Por cotizar</small>
                  <strong>{reservationStats.pending}</strong>
                  <p>Esperando respuesta</p>
                </div>
              </article>

              <article
                className="customer-stat-card"
                style={{ "--card-delay": "160ms" }}
              >
                <span className="customer-stat-icon">♡</span>
                <div>
                  <small>En proceso</small>
                  <strong>{reservationStats.inProgress}</strong>
                  <p>Si ya acordamos detalles</p>
                </div>
              </article>

              <article
                className="customer-stat-card"
                style={{ "--card-delay": "220ms" }}
              >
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
                      <p>
                        Cuando pidas una creación, podrás seguirla desde aquí.
                      </p>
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
                            {reservation.orderNumber} ·{" "}
                            {formatDate(reservation.orderedAt)}
                          </small>
                        </div>

                        <span
                          className={`customer-status-pill ${getStatusClass(
                            reservation.status
                          )}`}
                        >
                          {reservation.statusLabel}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </article>

              <article className="customer-panel customer-help-panel">
                <div className="customer-help-illustration">🌷</div>

                <span className="customer-eyebrow">
                  ESTAMOS PARA AYUDARTE
                </span>

                <h2>¿Tienes una idea especial?</h2>

                <p>
                  Cuéntanos qué imaginas. Podemos conversar sobre sabores,
                  tamaños, colores y decoración antes de definir el precio.
                </p>

                <button
                  type="button"
                  className="customer-btn customer-btn-primary"
                  onClick={goToProducts}
                >
                  Explorar productos →
                </button>
              </article>
            </section>

            <section className="customer-how-it-works customer-animate-in">
              <div className="customer-section-heading">
                <div>
                  <span className="customer-eyebrow">
                    FÁCIL Y PERSONALIZADO
                  </span>

                  <h2>Así hacemos realidad tu idea</h2>

                  <p>
                    Te acompañamos desde la primera solicitud hasta la entrega.
                  </p>
                </div>
              </div>

              <div className="customer-steps-grid">
                <article className="customer-step-card">
                  <span>01</span>
                  <div>🍰</div>
                  <h3>Elige tu creación</h3>
                  <p>
                    Explora nuestro catálogo y encuentra algo que te encante.
                  </p>
                </article>

                <article className="customer-step-card">
                  <span>02</span>
                  <div>✍️</div>
                  <h3>Cuéntanos tu idea</h3>
                  <p>
                    Indica sabores, tamaño, decoración y fecha deseada.
                  </p>
                </article>

                <article className="customer-step-card">
                  <span>03</span>
                  <div>💌</div>
                  <h3>Recibe tu cotización</h3>
                  <p>
                    Nos comunicaremos contigo para acordar el precio y los
                    detalles.
                  </p>
                </article>

                <article className="customer-step-card">
                  <span>04</span>
                  <div>🎀</div>
                  <h3>Confirma tu pedido</h3>
                  <p>
                    Cuando estés de acuerdo, coordinaremos la preparación.
                  </p>
                </article>
              </div>
            </section>
          </div>
        )}

        {activeView === "solicitudes" && (
          <div className="customer-view customer-reservations-view">
            <section className="customer-page-heading customer-animate-in">
              <div>
                <span className="customer-eyebrow">
                  TU HISTORIAL PERSONAL
                </span>

                <h1>Mis solicitudes</h1>

                <p>
                  Aquí puedes consultar cada pedido, su estado, la cotización
                  y los pagos realizados.
                </p>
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

              <div
                className="customer-filter-pills"
                role="group"
                aria-label="Filtrar solicitudes"
              >
                {[
                  "Todas",
                  "Pendientes",
                  "En proceso",
                  "Finalizadas",
                  "Canceladas",
                ].map((filter) => (
                  <button
                    type="button"
                    key={filter}
                    className={
                      reservationFilter === filter ? "active" : ""
                    }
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
                    onClick={goToProducts}
                  >
                    Explorar productos →
                  </button>
                )}
              </div>
            ) : (
              <div className="customer-reservation-list">
                {filteredReservations.map((reservation, index) => {
                  const paymentInfo = paymentDetails[reservation.id];

                  const orderTotal = Number(
                    paymentInfo?.orderTotal ?? reservation.total ?? 0
                  );

                  const confirmedTotal = Number(
                    paymentInfo?.confirmedTotal || 0
                  );

                  const pendingTotal = Number(
                    paymentInfo?.pendingTotal || 0
                  );

                  const remainingBalance = Math.max(
                    0,
                    orderTotal - confirmedTotal
                  );

                  const availableToRegister = Math.max(
                    0,
                    orderTotal - confirmedTotal - pendingTotal
                  );

                  // IMPORTANTE:
                  // El botón depende de la cotización enviada,
                  // no del estado general del pedido.
                  const quoteStatus = getQuoteStatus(reservation);

                  const canPay =
                    orderTotal > 0 &&
                    quoteStatus === "sent" &&
                    reservation.status !== "cancelled" &&
                    availableToRegister > 0;

                  return (
                    <article
                      className="customer-reservation-card"
                      key={reservation.id}
                      style={{
                        "--card-delay": `${Math.min(index * 65, 390)}ms`,
                      }}
                    >
                      <div className="customer-reservation-main">
                        <div className="customer-order-icon">🎂</div>

                        <div className="customer-reservation-copy">
                          <span className="customer-order-number">
                            {reservation.orderNumber}
                          </span>

                          <h3>{reservation.productName}</h3>

                          <p>
                            Cantidad: {reservation.quantity} · Solicitado:{" "}
                            {formatDate(reservation.orderedAt)}
                          </p>

                          {reservation.items?.length > 1 && (
                            <ul className="customer-order-items">
                              {reservation.items.map((item) => (
                                <li key={item.productId}>
                                  {item.productName} × {item.quantity}
                                </li>
                              ))}
                            </ul>
                          )}

                          {reservation.expectedAt && (
                            <p>
                              Fecha deseada:{" "}
                              {formatDate(reservation.expectedAt)}
                            </p>
                          )}

                          {reservation.notes && (
                            <details className="customer-reservation-details">
                              <summary>
                                Ver detalles de mi solicitud
                              </summary>
                              <p>{reservation.notes}</p>
                            </details>
                          )}
                        </div>
                      </div>

                      <div className="customer-reservation-status">
                        <span
                          className={`customer-status-pill ${getStatusClass(
                            reservation.status
                          )}`}
                        >
                          {reservation.statusLabel}
                        </span>

                        {orderTotal > 0 ? (
                          <strong>{money(orderTotal)}</strong>
                        ) : (
                          <small>Precio por confirmar</small>
                        )}

                        {orderTotal > 0 && (
                          <div className="customer-payment-summary">
                            <p>
                              Pagado y confirmado:{" "}
                              <strong>{money(confirmedTotal)}</strong>
                            </p>

                            {pendingTotal > 0 && (
                              <p>
                                En revisión:{" "}
                                <strong>{money(pendingTotal)}</strong>
                              </p>
                            )}

                            <p>
                              Saldo pendiente:{" "}
                              <strong>{money(remainingBalance)}</strong>
                            </p>
                          </div>
                        )}

                        {canPay && (
                          <button
                            type="button"
                            className="customer-btn customer-btn-primary"
                            onClick={() => openPayment(reservation)}
                          >
                            Registrar abono
                          </button>
                        )}

                        {orderTotal > 0 &&
                          remainingBalance <= 0 && (
                            <span className="customer-status-pill status-confirmed">
                              Pedido pagado
                            </span>
                          )}

                        {quoteStatus === "sent" &&
                          availableToRegister <= 0 &&
                          remainingBalance > 0 && (
                            <small>
                              Tienes abonos pendientes de revisión o no hay
                              saldo disponible para registrar otro pago.
                            </small>
                          )}

                        {loadingPayments[reservation.id] && (
                          <small>Actualizando pagos...</small>
                        )}
                      </div>

                      {paymentInfo?.payments?.length > 0 && (
                        <div className="customer-payment-history">
                          <details>
                            <summary>
                              Ver historial de pagos (
                              {paymentInfo.payments.length})
                            </summary>

                            <div className="customer-payment-history-list">
                              {paymentInfo.payments.map((payment) => (
                                <div
                                  className="customer-payment-history-item"
                                  key={payment.id}
                                >
                                  <div>
                                    <strong>
                                      {money(payment.amount)}
                                    </strong>

                                    <p>
                                      {payment.method === "transferencia"
                                        ? "Transferencia"
                                        : "Efectivo"}{" "}
                                      · {payment.paymentNumber || `Abono #${payment.id}`}
                                    </p>

                                    {payment.reference && (
                                      <small>
                                        Referencia: {payment.reference}
                                      </small>
                                    )}

                                    <small>
                                      Registrado:{" "}
                                      {formatDateTime(payment.createdAt)}
                                    </small>
                                  </div>

                                  <span
                                    className={`customer-status-pill ${getPaymentStatusClass(
                                      payment.status
                                    )}`}
                                  >
                                    {payment.statusLabel}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </details>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}

            <div className="customer-quote-note">
              ¿Tienes dudas sobre una solicitud? Comunícate con Dulce Encanto
              indicando el número de referencia de tu pedido.
            </div>
          </div>
        )}

        <section className="customer-contact-strip customer-animate-in">
          <div>
            <span className="customer-eyebrow">
              UNA ATENCIÓN ESPECIAL
            </span>

            <h2>Tu idea merece un pastel único.</h2>

            <p>
              Después de recibir tu solicitud, nos comunicaremos contigo al
              teléfono o correo registrado para conversar sobre los detalles
              y entregarte la cotización.
            </p>
          </div>

          <div
            className="customer-contact-decoration"
            aria-hidden="true"
          >
            🌸
          </div>
        </section>
      </div>

      {/* FORMULARIO DE SOLICITUD DE PRODUCTO */}
      {selectedProduct && (
        <div
          className="customer-modal-backdrop"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !submitting
            ) {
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
                <span className="customer-eyebrow">
                  SOLICITUD PERSONALIZADA
                </span>

                <h2 id="reservation-title">Reserva tu delicia</h2>

                <p>{selectedProduct.name}</p>
              </div>

              <button
                type="button"
                className="customer-modal-close"
                onClick={closeReservation}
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
                  Esta acción envía una solicitud, no confirma una compra ni
                  realiza un pago. Revisaremos tu pedido y te contactaremos
                  para acordar el precio total y la disponibilidad.
                </p>
              </div>

              <div className="customer-modal-actions">
                <button
                  type="button"
                  className="customer-btn customer-btn-outline"
                  onClick={closeReservation}
                  disabled={submitting}
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  className="customer-btn customer-btn-primary"
                  disabled={submitting}
                >
                  {submitting
                    ? "Enviando solicitud..."
                    : "Enviar solicitud"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* FORMULARIO PARA REGISTRAR UN ABONO */}
      {selectedPaymentOrder && (
        <div
          className="customer-modal-backdrop"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !paymentSubmitting
            ) {
              closePayment();
            }
          }}
        >
          <section
            className="customer-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="payment-title"
          >
            <div className="customer-modal-heading">
              <div>
                <span className="customer-eyebrow">
                  PAGOS DE TU PEDIDO
                </span>

                <h2 id="payment-title">Registrar un abono</h2>

                <p>{selectedPaymentOrder.orderNumber}</p>
              </div>

              <button
                type="button"
                className="customer-modal-close"
                onClick={closePayment}
                disabled={paymentSubmitting}
                aria-label="Cerrar"
              >
                ×
              </button>
            </div>

            {(() => {
              const info = paymentDetails[selectedPaymentOrder.id];

              const total = Number(
                info?.orderTotal ?? selectedPaymentOrder.total ?? 0
              );

              const confirmed = Number(info?.confirmedTotal || 0);
              const pending = Number(info?.pendingTotal || 0);

              const available = Math.max(
                0,
                total - confirmed - pending
              );

              return (
                <form onSubmit={submitPayment}>
                  <div className="customer-modal-info">
                    <p>
                      <strong>Valor del pedido:</strong> {money(total)}
                    </p>

                    <p>
                      <strong>Pagos confirmados:</strong>{" "}
                      {money(confirmed)}
                    </p>

                    <p>
                      <strong>Abonos pendientes de revisión:</strong>{" "}
                      {money(pending)}
                    </p>

                    <p>
                      <strong>Disponible para registrar:</strong>{" "}
                      {money(available)}
                    </p>
                  </div>

                  <div className="customer-form-grid">
                    <label className="customer-form-wide">
                      Método de pago
                      <select
                        name="method"
                        value={paymentForm.method}
                        onChange={handlePaymentChange}
                        required
                      >
                        <option value="transferencia">
                          Transferencia bancaria
                        </option>
                        <option value="efectivo">Efectivo</option>
                      </select>
                    </label>

                    <label className="customer-form-wide">
                      Valor del abono
                      <input
                        name="amount"
                        type="number"
                        min="1"
                        max={available}
                        step="0.01"
                        value={paymentForm.amount}
                        onChange={handlePaymentChange}
                        placeholder="Ej. 50000"
                        required
                      />
                      <small>
                        No puedes registrar más de {money(available)} en
                        este momento.
                      </small>
                    </label>

                    {paymentForm.method === "transferencia" && (
                      <label className="customer-form-wide">
                        Número de referencia de la transferencia
                        <input
                          name="reference"
                          value={paymentForm.reference}
                          onChange={handlePaymentChange}
                          maxLength="100"
                          placeholder="Escribe el número de comprobante"
                          required
                        />
                      </label>
                    )}

                    <label className="customer-form-wide">
                      Observaciones (opcional)
                      <textarea
                        name="notes"
                        rows="3"
                        maxLength="1000"
                        value={paymentForm.notes}
                        onChange={handlePaymentChange}
                        placeholder="Información adicional sobre el pago."
                      />
                    </label>
                  </div>

                  <div className="customer-modal-info">
                    <strong>Importante</strong>

                    <p>
                      Este formulario registra tu pago para que Dulce Encanto
                      lo revise. No se realiza una transferencia automática.
                      El abono solo se considerará confirmado cuando la
                      pastelería verifique y apruebe el pago.
                    </p>
                  </div>

                  <div className="customer-modal-actions">
                    <button
                      type="button"
                      className="customer-btn customer-btn-outline"
                      onClick={closePayment}
                      disabled={paymentSubmitting}
                    >
                      Cancelar
                    </button>

                    <button
                      type="submit"
                      className="customer-btn customer-btn-primary"
                      disabled={
                        paymentSubmitting ||
                        available <= 0 ||
                        !info
                      }
                    >
                      {paymentSubmitting
                        ? "Registrando abono..."
                        : "Enviar pago para revisión"}
                    </button>
                  </div>
                </form>
              );
            })()}
          </section>
        </div>
      )}
    </main>
  );
};

export default CustomerPortal;