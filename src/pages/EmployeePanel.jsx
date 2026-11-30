import { useMemo, useState } from "react";
import DashboardLayout from "../components/DashboardLayout.jsx";

const menu = [
  { id: "dashboard", label: "Mi resumen", icon: "▦" },
  { id: "orders", label: "Pedidos", icon: "▤" },
  { id: "products", label: "Productos", icon: "▣" },
  { id: "inventory", label: "Inventario", icon: "▥" },
  { id: "customers", label: "Clientes", icon: "♙" },
];

const initialOrders = [
  { id: "DE-0104", customer: "Sofía Martínez", product: "Torta de fresas", date: "29 nov. 2026", status: "Pendiente" },
  { id: "DE-0103", customer: "Andrés López", product: "Caja de cupcakes", date: "29 nov. 2026", status: "En preparación" },
  { id: "DE-0102", customer: "Valentina Ríos", product: "Tartaletas de frutas", date: "28 nov. 2026", status: "Listo" },
  { id: "DE-0101", customer: "Camila Rojas", product: "Galletas decoradas", date: "28 nov. 2026", status: "Entregado" },
];

const statusClass = (status) => {
  if (status === "Pendiente") return "de-badge de-badge-pending";
  if (status === "En preparación") return "de-badge de-badge-progress";
  return "de-badge de-badge-ready";
};

const EmployeePanel = () => {
  const [activeItem, setActiveItem] = useState("dashboard");
  const [orders, setOrders] = useState(initialOrders);
  const [feedback, setFeedback] = useState("");
  const [search, setSearch] = useState("");

  const updateOrder = (id, status) => {
    setOrders((current) => current.map((order) =>
      order.id === id ? { ...order, status } : order
    ));
    setFeedback(`El pedido ${id} se actualizó a: ${status}.`);
  };

  const counts = useMemo(() => ({
    pending: orders.filter((order) => order.status === "Pendiente").length,
    preparing: orders.filter((order) => order.status === "En preparación").length,
    ready: orders.filter((order) => order.status === "Listo").length,
  }), [orders]);

  const filteredOrders = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return orders;
    return orders.filter((order) =>
      [order.id, order.customer, order.product, order.status]
        .some((value) => value.toLowerCase().includes(term))
    );
  }, [orders, search]);

  const renderDashboard = () => (
    <>
      <div className="de-page-heading">
        <div>
          <p className="de-eyebrow">Tu espacio de trabajo</p>
          <h1 className="de-page-title">¡Hola, equipo!</h1>
          <p className="de-page-subtitle">Aquí tienes un resumen de los pedidos y las tareas operativas de Dulce Encanto.</p>
        </div>
        <span className="de-badge de-badge-active">● Turno de trabajo</span>
      </div>

      <div className="de-stats-grid" style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
        <article className="de-stat-card">
          <div><p className="de-stat-label">Pedidos pendientes</p><p className="de-stat-value">{counts.pending}</p><p className="de-stat-detail">Esperan revisión</p></div>
          <span className="de-stat-icon">▤</span>
        </article>
        <article className="de-stat-card">
          <div><p className="de-stat-label">En preparación</p><p className="de-stat-value">{counts.preparing}</p><p className="de-stat-detail">En proceso</p></div>
          <span className="de-stat-icon">◷</span>
        </article>
        <article className="de-stat-card">
          <div><p className="de-stat-label">Pedidos listos</p><p className="de-stat-value">{counts.ready}</p><p className="de-stat-detail">Listos para entregar</p></div>
          <span className="de-stat-icon">✓</span>
        </article>
      </div>

      <div className="de-dashboard-grid">
        <section className="de-panel-card">
          <div className="de-card-heading">
            <div>
              <h2 className="de-card-title">Pedidos recientes</h2>
              <p className="de-card-description">Últimos pedidos registrados en el área de trabajo</p>
            </div>
            <button type="button" onClick={() => setActiveItem("orders")} className="de-btn de-btn-primary">Ver pedidos →</button>
          </div>
          <div className="de-activity-list">
            {orders.slice(0, 3).map((order) => (
              <div className="de-activity-item" key={order.id}>
                <span className="de-activity-icon" aria-hidden="true">▤</span>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <p className="de-activity-title">{order.id} · {order.product}</p>
                  <p className="de-activity-detail">{order.customer} · {order.date}</p>
                </div>
                <span className={statusClass(order.status)}>{order.status}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="de-panel-card">
          <h2 className="de-card-title">Accesos de trabajo</h2>
          <p className="de-card-description">Herramientas disponibles para tu rol</p>
          <div className="de-action-list">
            {menu.filter((item) => item.id !== "dashboard").map((item) => (
              <button key={item.id} type="button" onClick={() => setActiveItem(item.id)} className="de-action-button">
                <span aria-hidden="true">{item.icon}</span>{item.label}<span className="de-action-arrow">→</span>
              </button>
            ))}
          </div>
        </section>
      </div>
      <p className="de-notice">Esta vista utiliza información de demostración. La asignación de pedidos y la consulta de datos reales se habilitarán al conectar FastAPI y la base de datos.</p>
    </>
  );

  const renderOrders = () => (
    <section className="de-panel-card">
      <div className="de-page-heading">
        <div>
          <p className="de-eyebrow">Operación diaria</p>
          <h1 className="de-page-title">Pedidos asignados</h1>
          <p className="de-page-subtitle">Consulta los pedidos y actualiza su estado de preparación.</p>
        </div>
      </div>
      {feedback && <p role="status" className="de-feedback">{feedback}</p>}
      <div className="de-toolbar">
        <input className="de-search" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar pedido, cliente o producto…" aria-label="Buscar pedidos" />
        <span className="de-card-description">{filteredOrders.length} pedidos</span>
      </div>
      <div className="de-table-wrap">
        <table className="de-table">
          <thead><tr><th>Pedido</th><th>Cliente</th><th>Producto</th><th>Fecha</th><th>Estado</th></tr></thead>
          <tbody>
            {filteredOrders.map((order) => (
              <tr key={order.id}>
                <td className="de-table-primary">{order.id}</td>
                <td>{order.customer}</td>
                <td>{order.product}</td>
                <td>{order.date}</td>
                <td>
                  <select
                    aria-label={`Estado del pedido ${order.id}`}
                    value={order.status}
                    onChange={(e) => updateOrder(order.id, e.target.value)}
                    className="de-select"
                    style={{ minWidth: 145 }}
                  >
                    <option>Pendiente</option>
                    <option>En preparación</option>
                    <option>Listo</option>
                    <option>Entregado</option>
                  </select>
                </td>
              </tr>
            ))}
            {filteredOrders.length === 0 && <tr><td colSpan="5" className="de-empty">No se encontraron pedidos.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="de-notice">Los cambios de estado son temporales en esta demostración y se perderán al recargar la página. La actualización real se realizará mediante el Backend.</p>
    </section>
  );

  const renderPlaceholder = (title, description, features) => (
    <section className="de-panel-card">
      <div className="de-page-heading">
        <div>
          <p className="de-eyebrow">Área de empleados</p>
          <h1 className="de-page-title">{title}</h1>
          <p className="de-page-subtitle">{description}</p>
        </div>
      </div>
      <div className="de-feature-grid">
        {features.map((feature) => <div className="de-feature-item" key={feature}>✿ {feature}</div>)}
      </div>
      <p className="de-notice">Las opciones disponibles dependen de los permisos del empleado. La consulta de información real se conectará con FastAPI.</p>
    </section>
  );

  return (
    <DashboardLayout role="Empleado" userName="Empleado" navItems={menu} activeItem={activeItem} onSelect={setActiveItem}>
      {activeItem === "dashboard" && renderDashboard()}
      {activeItem === "orders" && renderOrders()}
      {activeItem === "products" && renderPlaceholder("Consulta de productos", "Revisa el catálogo y la disponibilidad de los productos.", ["Consultar nombres y descripciones", "Ver precios y disponibilidad", "Consultar categorías", "Identificar productos no disponibles"])}
      {activeItem === "inventory" && renderPlaceholder("Inventario", "Consulta las existencias e informa cuando un insumo necesite reposición.", ["Consultar existencias", "Revisar alertas de stock", "Registrar novedades para el administrador", "Consultar movimientos autorizados"])}
      {activeItem === "customers" && renderPlaceholder("Atención a clientes", "Consulta la información necesaria para atender los pedidos.", ["Consultar datos básicos de clientes", "Revisar pedidos asociados", "Atender solicitudes", "Proteger la información personal"])}
    </DashboardLayout>
  );
};

export default EmployeePanel;
