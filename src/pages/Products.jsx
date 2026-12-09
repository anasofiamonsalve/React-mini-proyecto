import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useCart } from "../context/CartContext.jsx";
import { getStoredSession } from "../utils/session.js";
import "./Products.css";

const API_URL =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api";

const imageFiles = import.meta.glob(
  "../assets/images/*.{png,jpg,jpeg,webp}",
  {
    eager: true,
    import: "default",
  }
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

const Products = () => {
  const { addToCart, totalItems } = useCart();

  // Solo los usuarios autenticados con rol Cliente pueden usar el carrito.
  const { token, user } = getStoredSession();
  const isCustomer = Boolean(token && user && user.role === "Cliente");

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [availability, setAvailability] = useState("all");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sort, setSort] = useState("name");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cartMessage, setCartMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    const loadCatalog = async () => {
      setLoading(true);
      setError("");

      try {
        const [productsResponse, categoriesResponse] = await Promise.all([
          fetch(`${API_URL}/public/products`, {
            signal: controller.signal,
          }),
          fetch(`${API_URL}/public/categories`, {
            signal: controller.signal,
          }),
        ]);

        if (!productsResponse.ok || !categoriesResponse.ok) {
          throw new Error("No fue posible consultar el catálogo.");
        }

        const productsData = await productsResponse.json();
        const categoriesData = await categoriesResponse.json();

        setProducts(Array.isArray(productsData) ? productsData : []);
        setCategories(Array.isArray(categoriesData) ? categoriesData : []);
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(
            err.message ||
              "No fue posible conectar con el catálogo de Dulce Encanto."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    loadCatalog();

    return () => controller.abort();
  }, []);

  const filteredProducts = useMemo(() => {
    let result = [...products];

    const normalizedSearch = search.trim().toLowerCase();

    if (normalizedSearch) {
      result = result.filter((product) => {
        const searchableText = [
          product.name,
          product.description,
          product.sku,
          product.category,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();

        return searchableText.includes(normalizedSearch);
      });
    }

    if (category !== "all") {
      result = result.filter(
        (product) => String(product.categoryId) === category
      );
    }

    if (availability !== "all") {
      result = result.filter(
        (product) => product.availability === availability
      );
    }

    if (minPrice !== "") {
      result = result.filter(
        (product) => Number(product.price) >= Number(minPrice)
      );
    }

    if (maxPrice !== "") {
      result = result.filter(
        (product) => Number(product.price) <= Number(maxPrice)
      );
    }

    if (sort === "price-asc") {
      result.sort((a, b) => Number(a.price) - Number(b.price));
    } else if (sort === "price-desc") {
      result.sort((a, b) => Number(b.price) - Number(a.price));
    } else {
      result.sort((a, b) =>
        String(a.name).localeCompare(String(b.name), "es")
      );
    }

    return result;
  }, [
    products,
    search,
    category,
    availability,
    minPrice,
    maxPrice,
    sort,
  ]);

  const clearFilters = () => {
    setSearch("");
    setCategory("all");
    setAvailability("all");
    setMinPrice("");
    setMaxPrice("");
    setSort("name");
  };

  const handleAddToCart = (product) => {
    // Protección adicional: solamente los clientes pueden agregar productos.
    if (!isCustomer) {
      return;
    }

    const result = addToCart(product);
    setCartMessage(result.message);

    window.setTimeout(() => {
      setCartMessage("");
    }, 3000);
  };

  return (
    <main className="products-page">
      <section className="products-hero">
        <div className="products-hero-content">
          <span className="products-eyebrow">
            🧁 NUESTRAS CREACIONES
          </span>

          <h1>
            Un catálogo lleno de
            <span> dulzura</span>
          </h1>

          <p>
            Descubre nuestras preparaciones artesanales.
            Cada creación está elaborada con dedicación,
            creatividad y mucho amor.
          </p>

          <a href="#catalogo" className="products-hero-button">
            Explorar productos ↓
          </a>
        </div>

        <div className="products-hero-decoration">
          <span>♡</span>
          <span>✿</span>
          <span>🧁</span>
        </div>
      </section>

      <section className="products-catalog" id="catalogo">
        <div className="products-heading">
          <div>
            <span className="products-section-label">
              HECHOS CON AMOR
            </span>

            <h2>Nuestro catálogo</h2>

            <p>
              Encuentra ese dulce especial para cada ocasión.
            </p>
          </div>

          <div className="products-heading-actions">
            {!loading && (
              <div className="products-count">
                {filteredProducts.length}{" "}
                {filteredProducts.length === 1
                  ? "producto encontrado"
                  : "productos encontrados"}
              </div>
            )}

            {isCustomer && (
              <Link to="/carrito" className="products-cart-link">
                🛒 Mi carrito
                <span>{totalItems}</span>
              </Link>
            )}
          </div>
        </div>

        {isCustomer && cartMessage && (
          <div className="products-cart-message" role="status">
            {cartMessage}
            <Link to="/carrito"> Ver carrito</Link>
          </div>
        )}

        <div className="products-layout">
          <aside className="products-filters">
            <div className="products-filter-heading">
              <h3>Filtrar productos</h3>
              <button type="button" onClick={clearFilters}>
                Limpiar
              </button>
            </div>

            <div className="products-filter-group">
              <label htmlFor="product-search">Buscar</label>

              <div className="products-search-box">
                <span>⌕</span>
                <input
                  id="product-search"
                  type="search"
                  placeholder="¿Qué se te antoja?"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>
            </div>

            <div className="products-filter-group">
              <label htmlFor="product-category">Categoría</label>

              <select
                id="product-category"
                value={category}
                onChange={(event) => setCategory(event.target.value)}
              >
                <option value="all">Todas las categorías</option>

                {categories.map((item) => (
                  <option key={item.id} value={String(item.id)}>
                    {item.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="products-filter-group">
              <label htmlFor="product-availability">
                Disponibilidad
              </label>

              <select
                id="product-availability"
                value={availability}
                onChange={(event) =>
                  setAvailability(event.target.value)
                }
              >
                <option value="all">Todas</option>
                <option value="available">Disponible</option>
                <option value="low_stock">Últimas unidades</option>
                <option value="out_of_stock">Agotado</option>
              </select>
            </div>

            <div className="products-filter-group">
              <label>Rango de precios</label>

              <div className="products-price-inputs">
                <input
                  type="number"
                  min="0"
                  placeholder="Mínimo"
                  aria-label="Precio mínimo"
                  value={minPrice}
                  onChange={(event) => setMinPrice(event.target.value)}
                />

                <span>—</span>

                <input
                  type="number"
                  min="0"
                  placeholder="Máximo"
                  aria-label="Precio máximo"
                  value={maxPrice}
                  onChange={(event) => setMaxPrice(event.target.value)}
                />
              </div>

              {minPrice !== "" &&
                maxPrice !== "" &&
                Number(minPrice) > Number(maxPrice) && (
                  <p className="products-filter-error">
                    El precio mínimo supera el máximo.
                  </p>
                )}
            </div>

            <div className="products-filter-note">
              <span>♡</span>
              <p>
                Cada preparación de Dulce Encanto está hecha
                para crear momentos especiales.
              </p>
            </div>
          </aside>

          <div className="products-results">
            <div className="products-toolbar">
              <span>Explora nuestras delicias</span>

              <select
                aria-label="Ordenar productos"
                value={sort}
                onChange={(event) => setSort(event.target.value)}
              >
                <option value="name">Ordenar: Nombre</option>
                <option value="price-asc">Precio: menor a mayor</option>
                <option value="price-desc">Precio: mayor a menor</option>
              </select>
            </div>

            {loading && (
              <div className="products-message">
                <div className="products-loader" />
                <h3>Preparando nuestro catálogo...</h3>
                <p>Estamos buscando nuestras delicias para ti.</p>
              </div>
            )}

            {!loading && error && (
              <div className="products-message products-error">
                <span>♡</span>
                <h3>No pudimos cargar los productos</h3>
                <p>{error}</p>

                <button
                  type="button"
                  onClick={() => window.location.reload()}
                >
                  Intentar nuevamente
                </button>
              </div>
            )}

            {!loading && !error && filteredProducts.length === 0 && (
              <div className="products-message">
                <span>🧁</span>
                <h3>No encontramos productos</h3>
                <p>
                  Prueba cambiando los filtros o utilizando otra búsqueda.
                </p>

                <button type="button" onClick={clearFilters}>
                  Ver todos los productos
                </button>
              </div>
            )}

            {!loading && !error && filteredProducts.length > 0 && (
              <div className="products-grid">
                {filteredProducts.map((product) => {
                  const image = getProductImage(product.imageKey);
                  const isOutOfStock =
                    product.availability === "out_of_stock";

                  return (
                    <article
                      className="product-card"
                      key={product.id}
                    >
                      <Link
                        to={`/productos/${product.id}`}
                        className="product-card-image"
                      >
                        {image ? (
                          <img
                            src={image}
                            alt={product.name}
                            loading="lazy"
                          />
                        ) : (
                          <div className="product-no-image">
                            🧁
                          </div>
                        )}

                        <span
                          className={`product-availability ${product.availability}`}
                        >
                          {product.availabilityLabel}
                        </span>
                      </Link>

                      <div className="product-card-content">
                        <span className="product-category">
                          {product.category}
                        </span>

                        <h3>{product.name}</h3>

                        <p className="product-description">
                          {product.description ||
                            "Una deliciosa creación artesanal de Dulce Encanto."}
                        </p>

                        <div className="product-card-bottom">
                          <div>
                            <span className="product-price-label">
                              Precio
                            </span>
                            <strong>
                              {formatPrice(product.price)}
                            </strong>
                          </div>

                          <Link
                            to={`/productos/${product.id}`}
                            className="product-detail-button"
                            aria-label={`Ver detalles de ${product.name}`}
                          >
                            Ver detalle →
                          </Link>
                        </div>

                        {isCustomer ? (
                          <button
                            type="button"
                            className="product-add-cart-button"
                            onClick={() => handleAddToCart(product)}
                            disabled={isOutOfStock}
                          >
                            {isOutOfStock
                              ? "Producto agotado"
                              : "＋ Agregar al carrito"}
                          </button>
                        ) : (
                          <Link
                            to="/login"
                            className="product-add-cart-button"
                            style={{
                              display: "block",
                              textAlign: "center",
                              textDecoration: "none",
                            }}
                          >
                            Inicia sesión para solicitar
                          </Link>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="products-bottom-banner">
        <span>♡</span>
        <div>
          <h2>Un detalle dulce puede cambiar tu día</h2>
          <p>
            En Dulce Encanto tenemos una creación especial para ti.
          </p>
        </div>
        <Link to="/servicios">Conoce nuestros servicios →</Link>
      </section>
    </main>
  );
};

export default Products;