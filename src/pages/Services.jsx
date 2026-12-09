
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import "./Services.css";

const API_URL =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api";

const serviceIcons = ["🎂", "🧁", "🍪", "🍰", "🍓", "🎉"];

const formatPrice = (price) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(Number(price) || 0);

const Services = () => {
  const [services, setServices] = useState([]);
  const [search, setSearch] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sort, setSort] = useState("name");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    const loadServices = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await fetch(`${API_URL}/public/services`, {
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error("No fue posible consultar nuestros servicios.");
        }

        const data = await response.json();
        const list = Array.isArray(data)
          ? data
          : data.services || data.items || [];

        setServices(list);
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(err.message || "Ocurrió un error al cargar los servicios.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    loadServices();

    return () => controller.abort();
  }, []);

  const filteredServices = useMemo(() => {
    let result = services.filter((service) => {
      const matchesSearch = `${service.name || ""} ${
        service.description || ""
      }`
        .toLowerCase()
        .includes(search.toLowerCase());

      const price = Number(service.basePrice ?? service.base_price ?? 0);

      const matchesMin =
        minPrice === "" || price >= Number(minPrice);

      const matchesMax =
        maxPrice === "" || price <= Number(maxPrice);

      return matchesSearch && matchesMin && matchesMax;
    });

    result = [...result];

    if (sort === "price-asc") {
      result.sort(
        (a, b) =>
          Number(a.basePrice ?? a.base_price ?? 0) -
          Number(b.basePrice ?? b.base_price ?? 0)
      );
    } else if (sort === "price-desc") {
      result.sort(
        (a, b) =>
          Number(b.basePrice ?? b.base_price ?? 0) -
          Number(a.basePrice ?? a.base_price ?? 0)
      );
    } else {
      result.sort((a, b) =>
        (a.name || "").localeCompare(b.name || "", "es")
      );
    }

    return result;
  }, [services, search, minPrice, maxPrice, sort]);

  const clearFilters = () => {
    setSearch("");
    setMinPrice("");
    setMaxPrice("");
    setSort("name");
  };

  return (
    <main className="services-page">
      <section className="services-hero">
        <div className="services-hero-content">
          <span>EXPERIENCIAS DULCES</span>
          <h1>Servicios hechos con amor</h1>
          <p>
            Creamos momentos especiales con detalles deliciosos,
            personalizados y preparados especialmente para ti.
          </p>
          <a href="#servicios-lista" className="services-hero-button">
            Descubrir servicios
          </a>
        </div>
        <div className="services-hero-decoration" aria-hidden="true">
          🧁
        </div>
      </section>

      <section className="services-intro">
        <span>NUESTROS SERVICIOS</span>
        <h2>Hacemos tus celebraciones más dulces</h2>
        <p>
          Explora nuestras opciones y encuentra el servicio ideal
          para tu celebración o momento especial.
        </p>
      </section>

      <section className="services-catalog" id="servicios-lista">
        <div className="services-toolbar">
          <div className="services-search">
            <span aria-hidden="true">⌕</span>
            <input
              type="search"
              placeholder="Buscar un servicio..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="Buscar servicios"
            />
          </div>

          <div className="services-price-filters">
            <input
              type="number"
              min="0"
              placeholder="Precio mínimo"
              value={minPrice}
              onChange={(event) => setMinPrice(event.target.value)}
              aria-label="Precio mínimo"
            />

            <input
              type="number"
              min="0"
              placeholder="Precio máximo"
              value={maxPrice}
              onChange={(event) => setMaxPrice(event.target.value)}
              aria-label="Precio máximo"
            />
          </div>

          <select
            value={sort}
            onChange={(event) => setSort(event.target.value)}
            aria-label="Ordenar servicios"
          >
            <option value="name">Ordenar por nombre</option>
            <option value="price-asc">Menor precio</option>
            <option value="price-desc">Mayor precio</option>
          </select>

          <button
            type="button"
            className="services-clear-button"
            onClick={clearFilters}
          >
            Limpiar
          </button>
        </div>

        <div className="services-results-heading">
          <h2>Nuestras opciones</h2>
          <span>
            {filteredServices.length}{" "}
            {filteredServices.length === 1 ? "servicio" : "servicios"}
          </span>
        </div>

        {loading ? (
          <div className="services-message">
            <span className="services-spinner" />
            <p>Cargando nuestros servicios...</p>
          </div>
        ) : error ? (
          <div className="services-message services-error">
            <span>⚠️</span>
            <h3>No pudimos cargar los servicios</h3>
            <p>{error}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
            >
              Intentar nuevamente
            </button>
          </div>
        ) : filteredServices.length === 0 ? (
          <div className="services-message">
            <span>🔎</span>
            <h3>No encontramos servicios</h3>
            <p>Prueba con otra búsqueda o modifica los filtros.</p>
            <button type="button" onClick={clearFilters}>
              Limpiar filtros
            </button>
          </div>
        ) : (
          <div className="services-grid">
            {filteredServices.map((service, index) => {
              const price = service.basePrice ?? service.base_price;

              return (
                <article
                  className="service-card"
                  key={service.id ?? service.name}
                >
                  <div className="service-card-icon">
                    {serviceIcons[index % serviceIcons.length]}
                  </div>

                  <div className="service-card-content">
                    <span className="service-card-label">
                      DULCE ENCANTO
                    </span>

                    <h3>{service.name}</h3>

                    <p>
                      {service.description ||
                        "Un servicio especial preparado con dedicación para ti."}
                    </p>

                    <div className="service-card-price">
                      <span>Precio base</span>
                      <strong>{formatPrice(price)}</strong>
                    </div>

                    <p className="service-card-note">
                      El precio final puede variar según la personalización
                      y los detalles solicitados.
                    </p>

                    <Link to="/login" className="service-card-button">
                      Solicitar servicio
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="services-contact">
        <span>¿TIENES UNA IDEA ESPECIAL?</span>
        <h2>¡Nos encantaría hacerla realidad!</h2>
        <p>
          Cuéntanos qué tienes en mente y podremos ayudarte a crear
          algo delicioso para tu ocasión.
        </p>
        <Link to="/contacto">Contáctanos</Link>
      </section>
    </main>
  );
};

export default Services;
