
import { Link } from "react-router-dom";
import { useCart } from "../context/CartContext.jsx";
import "./Cart.css";

const API_URL =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api";

const imageFiles = import.meta.glob(
  "../assets/images/*.{png,jpg,jpeg,webp}",
  { eager: true, import: "default" }
);

const fallbackImage = Object.entries(imageFiles).find(([path]) =>
  path.toLowerCase().includes("inicio1")
)?.[1];

const getProductImage = (imageKey) => {
  if (!imageKey) return fallbackImage;

  const normalizedKey = String(imageKey)
    .trim()
    .toLowerCase()
    .replace(/\.(png|jpg|jpeg|webp)$/i, "");

  const matchingImage = Object.entries(imageFiles).find(([path]) => {
    const fileName = path
      .split("/")
      .pop()
      .replace(/\.(png|jpg|jpeg|webp)$/i, "")
      .toLowerCase();

    return (
      fileName === normalizedKey ||
      fileName === `productos${normalizedKey.replace("fondo", "")}`
    );
  });

  return matchingImage?.[1] || fallbackImage;
};

const formatPrice = (price) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(Number(price || 0));

const Cart = () => {
  const {
    cartItems,
    updateQuantity,
    removeFromCart,
    clearCart,
    totalItems,
    subtotal,
    total,
  } = useCart();

  return (
    <main className="cart-page">
      <section className="cart-hero">
        <span>♡ TU SELECCIÓN ESPECIAL</span>
        <h1>Mi carrito de compras</h1>
        <p>
          Revisa tus dulces favoritos y prepara tu pedido con Dulce Encanto.
        </p>
      </section>

      <section className="cart-container">
        <div className="cart-heading">
          <div>
            <span className="cart-section-label">TUS ELECCIONES</span>
            <h2>Productos seleccionados</h2>
          </div>

          <span className="cart-items-count">
            {totalItems} {totalItems === 1 ? "producto" : "productos"}
          </span>
        </div>

        {cartItems.length === 0 ? (
          <div className="cart-empty">
            <span className="cart-empty-icon">🧁</span>
            <h2>Tu carrito está esperando dulzura</h2>
            <p>
              Todavía no has agregado productos. Explora nuestro catálogo y
              encuentra algo delicioso.
            </p>
            <Link to="/productos" className="cart-primary-button">
              Explorar productos
            </Link>
          </div>
        ) : (
          <div className="cart-layout">
            <div className="cart-products">
              {cartItems.map((item) => {
                const image = getProductImage(item.imageKey);

                return (
                  <article className="cart-product" key={item.id}>
                    <Link
                      to={`/productos/${item.id}`}
                      className="cart-product-image"
                    >
                      {image ? (
                        <img src={image} alt={item.name} />
                      ) : (
                        <span>🧁</span>
                      )}
                    </Link>

                    <div className="cart-product-info">
                      <span>{item.category || "Dulce Encanto"}</span>
                      <h3>{item.name}</h3>
                      <p className="cart-unit-price">
                        {formatPrice(item.price)} por unidad
                      </p>

                      <div className="cart-product-actions">
                        <div className="cart-quantity">
                          <button
                            type="button"
                            aria-label={`Disminuir cantidad de ${item.name}`}
                            onClick={() =>
                              updateQuantity(item.id, item.quantity - 1)
                            }
                            disabled={item.quantity <= 1}
                          >
                            −
                          </button>

                          <span>{item.quantity}</span>

                          <button
                            type="button"
                            aria-label={`Aumentar cantidad de ${item.name}`}
                            onClick={() =>
                              updateQuantity(item.id, item.quantity + 1)
                            }
                          >
                            +
                          </button>
                        </div>

                        <button
                          type="button"
                          className="cart-remove-button"
                          onClick={() => removeFromCart(item.id)}
                        >
                          Eliminar
                        </button>
                      </div>
                    </div>

                    <strong className="cart-line-total">
                      {formatPrice(item.price * item.quantity)}
                    </strong>
                  </article>
                );
              })}

              <div className="cart-list-footer">
                <Link to="/productos">← Seguir explorando</Link>
                <button type="button" onClick={clearCart}>
                  Vaciar carrito
                </button>
              </div>
            </div>

            <aside className="cart-summary">
              <span className="cart-section-label">RESUMEN</span>
              <h2>Tu pedido</h2>

              <div className="cart-summary-row">
                <span>Productos ({totalItems})</span>
                <strong>{formatPrice(subtotal)}</strong>
              </div>

              <div className="cart-summary-row">
                <span>Envío</span>
                <strong>Por confirmar</strong>
              </div>

              <div className="cart-summary-divider" />

              <div className="cart-total-row">
                <span>Total de productos</span>
                <strong>{formatPrice(total)}</strong>
              </div>

              <p className="cart-summary-note">
                El valor del envío y cualquier costo adicional se confirmarán
                al gestionar tu pedido.
              </p>

              <Link
                to="/cliente"
                className="cart-primary-button cart-request-button"
              >
                Continuar con mi solicitud
              </Link>

              <p className="cart-secure-note">
                ♡ Gracias por elegir Dulce Encanto.
              </p>
            </aside>
          </div>
        )}
      </section>
    </main>
  );
};

export default Cart;
