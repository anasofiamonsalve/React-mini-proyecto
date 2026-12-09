import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext.jsx";
import { getStoredSession } from "../utils/session.js";
import "./Checkout.css";

const API_URL =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api";

const formatPrice = (price) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(Number(price || 0));

const Checkout = () => {
  const navigate = useNavigate();

  const { cartItems, totalItems, subtotal, clearCart } = useCart();

  const [customer, setCustomer] = useState(null);

  const [form, setForm] = useState({
    address: "",
    neighborhood: "",
    city: "",
    reference: "",
    notes: "",
  });

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const estimatedTotal = useMemo(
    () => subtotal,
    [subtotal]
  );

  useEffect(() => {
    let active = true;

    const loadCustomer = async () => {
      const { token, user } = getStoredSession();

      if (!token || !user || user.role !== "Cliente") {
        navigate("/login", {
          replace: true,
          state: { from: "/checkout" },
        });
        return;
      }

      try {
        const response = await fetch(`${API_URL}/customer/me`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (response.status === 401 || response.status === 403) {
          navigate("/login", {
            replace: true,
            state: { from: "/checkout" },
          });
          return;
        }

        if (!response.ok) {
          throw new Error("No fue posible cargar tus datos de cliente.");
        }

        const data = await response.json();

        if (!active) return;

        setCustomer(data);

        setForm((current) => ({
          ...current,
          address: data.address || "",
          city: data.city || "",
        }));
      } catch (err) {
        if (active) {
          setError(
            err.message || "No fue posible consultar tu información."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadCustomer();

    return () => {
      active = false;
    };
  }, [navigate]);

  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!cartItems.length) {
      setError("Tu carrito está vacío. Agrega productos antes de continuar.");
      return;
    }

    if (!form.address.trim()) {
      setError("Escribe la dirección donde deseas recibir tu pedido.");
      return;
    }

    if (!form.city.trim()) {
      setError("Escribe la ciudad de entrega.");
      return;
    }

    const { token, user } = getStoredSession();

    if (!token || !user || user.role !== "Cliente") {
      navigate("/login", {
        replace: true,
        state: { from: "/checkout" },
      });
      return;
    }

    const deliveryAddress = [
      `Dirección: ${form.address.trim()}`,
      form.neighborhood.trim()
        ? `Barrio: ${form.neighborhood.trim()}`
        : "",
      `Ciudad: ${form.city.trim()}`,
      form.reference.trim()
        ? `Referencia: ${form.reference.trim()}`
        : "",
    ]
      .filter(Boolean)
      .join("\n");

    const payload = {
      items: cartItems.map((item) => ({
        productId: Number(item.id),
        quantity: Number(item.quantity),
      })),
      deliveryAddress,
      notes: form.notes.trim(),
    };

    setSubmitting(true);

    try {
      const response = await fetch(`${API_URL}/customer/reservations/cart`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.detail ||
            data.message ||
            "No fue posible registrar tu pedido. Inténtalo nuevamente."
        );
      }

      // Solo vaciamos el carrito cuando el backend confirma el pedido.
      clearCart();

      setSuccess(
        `Tu pedido ${data.orderNumber || ""} fue registrado correctamente.`
      );

      navigate("/cliente#solicitudes", {
        replace: true,
        state: {
          checkoutSuccess: true,
          orderNumber: data.orderNumber,
        },
      });
    } catch (err) {
      setError(
        err.message ||
          "Ocurrió un error al enviar tu pedido. Tus productos siguen en el carrito."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <main className="checkout-page">
        <div className="checkout-state">
          <div className="checkout-loader" />
          <h2>Preparando tu checkout...</h2>
          <p>Estamos cargando tus datos.</p>
        </div>
      </main>
    );
  }

  if (!cartItems.length && !success) {
    return (
      <main className="checkout-page">
        <section className="checkout-empty">
          <span>🧁</span>
          <h1>Tu carrito está vacío</h1>
          <p>
            Agrega algunos productos antes de continuar con tu pedido.
          </p>
          <Link to="/productos" className="checkout-primary-button">
            Explorar productos
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="checkout-page">
      <section className="checkout-hero">
        <span>♡ UN PASO MÁS CERCA DE DISFRUTAR</span>
        <h1>Finalizar mi pedido</h1>
        <p>
          Confirma tus datos y dinos dónde quieres recibir tus dulces favoritos.
        </p>
      </section>

      <div className="checkout-container">
        <div className="checkout-heading">
          <div>
            <span className="checkout-eyebrow">DULCE ENCANTO</span>
            <h2>Datos de tu pedido</h2>
          </div>

          <Link to="/carrito" className="checkout-back-link">
            ← Volver al carrito
          </Link>
        </div>

        {error && (
          <div className="checkout-alert checkout-alert-error" role="alert">
            {error}
          </div>
        )}

        {success && (
          <div className="checkout-alert checkout-alert-success" role="status">
            {success}
          </div>
        )}

        <form className="checkout-layout" onSubmit={handleSubmit}>
          <div className="checkout-main">
            <section className="checkout-card">
              <div className="checkout-card-heading">
                <span className="checkout-step">1</span>
                <div>
                  <h3>Información del cliente</h3>
                  <p>Datos asociados a tu cuenta de Dulce Encanto.</p>
                </div>
              </div>

              <div className="checkout-fields-grid">
                <div className="checkout-field">
                  <label>Nombre</label>
                  <input
                    type="text"
                    value={customer?.firstName || ""}
                    readOnly
                  />
                </div>

                <div className="checkout-field">
                  <label>Apellidos</label>
                  <input
                    type="text"
                    value={customer?.lastName || ""}
                    readOnly
                  />
                </div>

                <div className="checkout-field">
                  <label>Correo electrónico</label>
                  <input
                    type="email"
                    value={customer?.email || ""}
                    readOnly
                  />
                </div>

                <div className="checkout-field">
                  <label>Teléfono</label>
                  <input
                    type="tel"
                    value={customer?.phone || ""}
                    readOnly
                  />
                </div>
              </div>

              <p className="checkout-help">
                ¿Necesitas actualizar tus datos personales? Puedes hacerlo
                desde tu cuenta.
              </p>
            </section>

            <section className="checkout-card">
              <div className="checkout-card-heading">
                <span className="checkout-step">2</span>
                <div>
                  <h3>Dirección de entrega</h3>
                  <p>Indícanos dónde deseas recibir tu pedido.</p>
                </div>
              </div>

              <div className="checkout-fields-grid">
                <div className="checkout-field checkout-field-full">
                  <label htmlFor="checkout-address">
                    Dirección completa *
                  </label>
                  <input
                    id="checkout-address"
                    name="address"
                    type="text"
                    maxLength="150"
                    placeholder="Ej. Calle 10 # 20-30, apartamento 301"
                    value={form.address}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="checkout-field">
                  <label htmlFor="checkout-neighborhood">Barrio</label>
                  <input
                    id="checkout-neighborhood"
                    name="neighborhood"
                    type="text"
                    maxLength="100"
                    placeholder="Nombre del barrio"
                    value={form.neighborhood}
                    onChange={handleChange}
                  />
                </div>

                <div className="checkout-field">
                  <label htmlFor="checkout-city">Ciudad *</label>
                  <input
                    id="checkout-city"
                    name="city"
                    type="text"
                    maxLength="100"
                    placeholder="Ciudad de entrega"
                    value={form.city}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="checkout-field checkout-field-full">
                  <label htmlFor="checkout-reference">
                    Indicaciones para llegar
                  </label>
                  <input
                    id="checkout-reference"
                    name="reference"
                    type="text"
                    maxLength="250"
                    placeholder="Apartamento, edificio, punto de referencia..."
                    value={form.reference}
                    onChange={handleChange}
                  />
                </div>

                <div className="checkout-field checkout-field-full">
                  <label htmlFor="checkout-notes">
                    Observaciones adicionales
                  </label>
                  <textarea
                    id="checkout-notes"
                    name="notes"
                    rows="4"
                    maxLength="1000"
                    placeholder="Cuéntanos si tienes alguna indicación especial para tu pedido."
                    value={form.notes}
                    onChange={handleChange}
                  />
                </div>
              </div>
            </section>

            <section className="checkout-card">
              <div className="checkout-card-heading">
                <span className="checkout-step">3</span>
                <div>
                  <h3>Productos de tu pedido</h3>
                  <p>Revisa las cantidades antes de confirmar.</p>
                </div>
              </div>

              <div className="checkout-products-list">
                {cartItems.map((item) => (
                  <article className="checkout-product" key={item.id}>
                    <div className="checkout-product-info">
                      <h4>{item.name}</h4>
                      <span>
                        {item.quantity} × {formatPrice(item.price)}
                      </span>
                    </div>

                    <strong>
                      {formatPrice(item.price * item.quantity)}
                    </strong>
                  </article>
                ))}
              </div>

              <Link to="/carrito" className="checkout-edit-cart">
                Modificar productos o cantidades
              </Link>
            </section>
          </div>

          <aside className="checkout-summary">
            <span className="checkout-eyebrow">RESUMEN</span>
            <h2>Tu compra</h2>

            <div className="checkout-summary-row">
              <span>Productos ({totalItems})</span>
              <strong>{formatPrice(subtotal)}</strong>
            </div>

            <div className="checkout-summary-row">
              <span>Envío</span>
              <strong>Por confirmar</strong>
            </div>

            <div className="checkout-summary-divider" />

            <div className="checkout-summary-total">
              <span>Total estimado</span>
              <strong>{formatPrice(estimatedTotal)}</strong>
            </div>

            <p className="checkout-summary-note">
              Este es un valor estimado de los productos. El envío y el precio
              final serán confirmados por Dulce Encanto antes de preparar el
              pedido.
            </p>

            <button
              type="submit"
              className="checkout-primary-button"
              disabled={submitting || cartItems.length === 0}
            >
              {submitting
                ? "Enviando pedido..."
                : "Confirmar mi pedido"}
            </button>

            <p className="checkout-no-payment">
              ♡ No se realizará ningún cobro en línea. Recibirás la
              confirmación y cotización de tu pedido.
            </p>

            <div className="checkout-trust">
              <span>✓</span>
              <p>Tus datos se utilizarán para gestionar tu pedido.</p>
            </div>
          </aside>
        </form>
      </div>
    </main>
  );
};

export default Checkout;