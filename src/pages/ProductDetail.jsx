import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { getStoredSession } from "../utils/session.js";
import "./ProductDetail.css";

const API_URL =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api";

const imageFiles = import.meta.glob(
  "../assets/images/*.{png,jpg,jpeg,webp}",
  { eager: true, import: "default" }
);

const fallbackImage =
  Object.entries(imageFiles).find(([path]) =>
    path.toLowerCase().includes("inicio1")
  )?.[1] || "";

const getProductImage = (imageKey) => {
  if (!imageKey) return fallbackImage;

  const normalizedKey = String(imageKey)
    .trim()
    .toLowerCase()
    .replace(/\.(png|jpg|jpeg|webp)$/i, "");

  const imageEntry = Object.entries(imageFiles).find(([path]) => {
    const filename = path.split("/").pop().toLowerCase();
    const nameWithoutExtension = filename.replace(
      /\.(png|jpg|jpeg|webp)$/i,
      ""
    );

    return (
      nameWithoutExtension === normalizedKey ||
      nameWithoutExtension ===
        `productos${normalizedKey.replace("fondo", "")}`
    );
  });

  return imageEntry?.[1] || fallbackImage;
};

const formatPrice = (price) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(Number(price) || 0);

const ProductDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const { token, user } = getStoredSession();

  const authenticated = Boolean(token && user);
  const isCustomer = authenticated && user.role === "Cliente";
  const isStaff =
    authenticated &&
    ["Administrador", "Empleado"].includes(user.role);

  useEffect(() => {
    const controller = new AbortController();

    const loadProduct = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await fetch(
          `${API_URL}/public/products/${encodeURIComponent(id)}`,
          { signal: controller.signal }
        );

        if (response.status === 404) {
          throw new Error("El producto que buscas no está disponible.");
        }

        if (!response.ok) {
          throw new Error(
            "No fue posible consultar los detalles del producto."
          );
        }

        const data = await response.json();
        setProduct(data.product || data);
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(
            err.message || "Ocurrió un error al cargar el producto."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    loadProduct();

    return () => controller.abort();
  }, [id]);

  const handleRequestProduct = () => {
    if (!product?.id) {
      setError("No fue posible identificar el producto seleccionado.");
      return;
    }

    navigate("/cliente", {
      state: {
        openProductId: product.id,
      },
    });
  };

  if (loading) {
    return (
      <main className="product-detail-page">
        <div className="product-detail-message">
          <span className="product-detail-spinner" />
          <p>Cargando información del producto...</p>
        </div>
      </main>
    );
  }

  if (error || !product) {
    return (
      <main className="product-detail-page">
        <div className="product-detail-message">
          <span className="product-detail-message-icon">🧁</span>
          <h2>No encontramos este producto</h2>
          <p>{error || "El producto no está disponible."}</p>

          <Link to="/productos" className="product-detail-button">
            Volver al catálogo
          </Link>
        </div>
      </main>
    );
  }

  const availability = product.availability || "available";

  const availabilityLabel =
    product.availabilityLabel ||
    (availability === "out_of_stock"
      ? "Agotado"
      : availability === "low_stock"
        ? "Últimas unidades"
        : "Disponible");

  const isAvailable = availability !== "out_of_stock";

  return (
    <main className="product-detail-page">
      <div className="product-detail-container">
        <nav
          className="product-detail-breadcrumb"
          aria-label="Ruta de navegación"
        >
          <Link to="/">Inicio</Link>
          <span>/</span>
          <Link to="/productos">Productos</Link>
          <span>/</span>
          <span>{product.name}</span>
        </nav>

        <section className="product-detail-card">
          <div className="product-detail-image-wrapper">
            <img
              src={getProductImage(product.imageKey)}
              alt={product.name}
              className="product-detail-image"
            />

            <span
              className={`product-detail-stock ${
                availability === "out_of_stock"
                  ? "stock-unavailable"
                  : availability === "low_stock"
                    ? "stock-low"
                    : "stock-available"
              }`}
            >
              {availabilityLabel}
            </span>
          </div>

          <div className="product-detail-information">
            <span className="product-detail-eyebrow">
              DULCE ENCANTO · PASTELERÍA ARTESANAL
            </span>

            <p className="product-detail-category">
              {product.category || "Producto artesanal"}
            </p>

            <h1>{product.name}</h1>

            <p className="product-detail-description">
              {product.description ||
                "Un delicioso producto elaborado con dedicación y los mejores ingredientes."}
            </p>

            <div className="product-detail-price">
              {formatPrice(product.price)}
            </div>

            <div className="product-detail-data">
              {product.sku && (
                <div>
                  <span>Referencia</span>
                  <strong>{product.sku}</strong>
                </div>
              )}

              {product.quantity !== undefined && (
                <div>
                  <span>Existencias</span>
                  <strong>
                    {Number(product.quantity)}{" "}
                    {product.unit || "unidades"}
                  </strong>
                </div>
              )}

              <div>
                <span>Disponibilidad</span>
                <strong>{availabilityLabel}</strong>
              </div>
            </div>

            {!isAvailable ? (
              <button
                type="button"
                className="product-detail-button product-detail-button-disabled"
                disabled
              >
                Producto agotado
              </button>
            ) : isCustomer ? (
              <button
                type="button"
                className="product-detail-button"
                onClick={handleRequestProduct}
              >
                Solicitar producto
              </button>
            ) : !authenticated ? (
              <Link to="/login" className="product-detail-button">
                Iniciar sesión para solicitar
              </Link>
            ) : isStaff ? (
              <p className="product-detail-description">
                Inicia sesión con una cuenta de cliente para solicitar este
                producto.
              </p>
            ) : (
              <Link to="/login" className="product-detail-button">
                Iniciar sesión para solicitar
              </Link>
            )}

            <Link to="/productos" className="product-detail-back">
              ← Volver al catálogo
            </Link>
          </div>
        </section>

        <section className="product-detail-extra">
          <span>HECHO CON AMOR</span>
          <h2>Un detalle dulce para cada ocasión</h2>
          <p>
            En Dulce Encanto preparamos cada producto pensando en esos
            momentos especiales que merecen un toque de dulzura.
          </p>
        </section>
      </div>
    </main>
  );
};

export default ProductDetail;