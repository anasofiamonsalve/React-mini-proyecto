import { useMemo, useState } from "react";
import DashboardLayout from "../components/DashboardLayout.jsx";

const initialUsers = [
  { id: 1, name: "María Gómez", email: "maria@dulceencanto.com", role: "Empleado", status: "Activo" },
  { id: 2, name: "Laura Pérez", email: "laura@dulceencanto.com", role: "Empleado", status: "Activo" },
  { id: 3, name: "Carlos Ruiz", email: "carlos@correo.com", role: "Cliente", status: "Inactivo" },
  { id: 4, name: "Ana Torres", email: "ana@correo.com", role: "Cliente", status: "Activo" },
];

const menu = [
  { id: "dashboard", label: "Resumen general", icon: "▦" },
  { id: "users", label: "Usuarios", icon: "♙" },
  { id: "roles", label: "Roles y permisos", icon: "♧" },
  { id: "products", label: "Productos", icon: "▣" },
  { id: "orders", label: "Pedidos", icon: "▤" },
  { id: "inventory", label: "Inventario", icon: "▥" },
  { id: "reports", label: "Reportes", icon: "▨" },
];

const StatCard = ({ label, value, detail, icon }) => (
  <article className="de-stat-card">
    <div>
      <p className="de-stat-label">{label}</p>
      <p className="de-stat-value">{value}</p>
      <p className="de-stat-detail">{detail}</p>
    </div>
    <div className="de-stat-icon" aria-hidden="true">{icon}</div>
  </article>
);

const AdminPanel = () => {
  const [activeItem, setActiveItem] = useState("dashboard");
  const [users, setUsers] = useState(initialUsers);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [feedback, setFeedback] = useState("");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("Todos");
  const [statusFilter, setStatusFilter] = useState("Todos");
  const [draft, setDraft] = useState({ name: "", email: "", role: "Empleado", status: "Activo" });

  const activeUsers = useMemo(
    () => users.filter((user) => user.status === "Activo").length,
    [users]
  );

  const filteredUsers = useMemo(() => {
    const term = search.trim().toLowerCase();
    return users.filter((user) => {
      const matchesText = !term ||
        user.name.toLowerCase().includes(term) ||
        user.email.toLowerCase().includes(term);
      const matchesRole = roleFilter === "Todos" || user.role === roleFilter;
      const matchesStatus = statusFilter === "Todos" || user.status === statusFilter;
      return matchesText && matchesRole && matchesStatus;
    });
  }, [users, search, roleFilter, statusFilter]);

  const openCreate = () => {
    setEditingUser(null);
    setDraft({ name: "", email: "", role: "Empleado", status: "Activo" });
    setFeedback("");
    setModalOpen(true);
  };

  const openEdit = (user) => {
    setEditingUser(user.id);
    setDraft({ name: user.name, email: user.email, role: user.role, status: user.status });
    setFeedback("");
    setModalOpen(true);
  };

  const saveUser = (event) => {
    event.preventDefault();
    const email = draft.email.trim().toLowerCase();
    const name = draft.name.trim();

    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setFeedback("Ingresa un nombre y un correo electrónico válido.");
      return;
    }

    const emailExists = users.some((user) =>
      user.email.toLowerCase() === email && user.id !== editingUser
    );
    if (emailExists) {
      setFeedback("Ya existe un usuario registrado con ese correo.");
      return;
    }

    if (editingUser) {
      setUsers((current) => current.map((user) =>
        user.id === editingUser ? { ...user, ...draft, name, email } : user
      ));
      setFeedback("Usuario actualizado en esta demostración.");
    } else {
      setUsers((current) => [...current, { id: Date.now(), ...draft, name, email }]);
      setFeedback("Usuario agregado en esta demostración.");
    }
    setModalOpen(false);
  };

  const toggleStatus = (user) => {
    const nextStatus = user.status === "Activo" ? "Inactivo" : "Activo";
    setUsers((current) => current.map((item) =>
      item.id === user.id ? { ...item, status: nextStatus } : item
    ));
    setFeedback(`Estado de ${user.name} actualizado a ${nextStatus.toLowerCase()}.`);
  };

  const deleteUser = (user) => {
    if (!window.confirm(`¿Deseas eliminar a ${user.name}? Esta acción no se puede deshacer en esta demostración.`)) return;
    setUsers((current) => current.filter((item) => item.id !== user.id));
    setFeedback(`Usuario ${user.name} eliminado de la lista de demostración.`);
  };

  const renderDashboard = () => (
    <>
      <div className="de-page-heading">
        <div>
          <p className="de-eyebrow">Vista general · Administración</p>
          <h1 className="de-page-title">¡Bienvenido, administrador!</h1>
          <p className="de-page-subtitle">Supervisa los módulos y la actividad general de Dulce Encanto desde un solo lugar.</p>
        </div>
        <span className="de-badge de-badge-active">● Sistema de demostración</span>
      </div>

      <div className="de-stats-grid">
        <StatCard label="Usuarios registrados" value={users.length} detail={`${activeUsers} cuentas activas`} icon="♙" />
        <StatCard label="Productos en catálogo" value="24" detail="Información ilustrativa" icon="▣" />
        <StatCard label="Pedidos del día" value="12" detail="Información ilustrativa" icon="▤" />
        <StatCard label="Alertas de inventario" value="3" detail="Requieren revisión" icon="▥" />
      </div>

      <div className="de-dashboard-grid">
        <section className="de-panel-card">
          <div className="de-card-heading">
            <div>
              <h2 className="de-card-title">Actividad reciente</h2>
              <p className="de-card-description">Resumen de los movimientos del negocio</p>
            </div>
            <span className="de-badge de-badge-progress">Hoy</span>
          </div>
          <div className="de-activity-list">
            {[
              ["▤", "Nuevo pedido recibido", "Pedido DE-0104 · Hace 15 minutos"],
              ["▥", "Inventario por revisar", "3 productos necesitan atención"],
              ["♙", "Usuarios activos", `${activeUsers} usuarios activos en la lista local`],
              ["▣", "Catálogo de productos", "24 productos de demostración"],
            ].map(([icon, title, detail]) => (
              <div className="de-activity-item" key={title}>
                <span className="de-activity-icon" aria-hidden="true">{icon}</span>
                <div>
                  <p className="de-activity-title">{title}</p>
                  <p className="de-activity-detail">{detail}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="de-panel-card">
          <h2 className="de-card-title">Accesos rápidos</h2>
          <p className="de-card-description">Selecciona el módulo que deseas administrar</p>
          <div className="de-action-list">
            {menu.filter((item) => item.id !== "dashboard").map((item) => (
              <button key={item.id} type="button" onClick={() => setActiveItem(item.id)} className="de-action-button">
                <span aria-hidden="true">{item.icon}</span>
                {item.label}
                <span className="de-action-arrow">→</span>
              </button>
            ))}
          </div>
        </section>
      </div>
    </>
  );

  const renderUsers = () => (
    <section className="de-panel-card">
      <div className="de-page-heading">
        <div>
          <p className="de-eyebrow">Administración de cuentas</p>
          <h1 className="de-page-title">Gestión de usuarios</h1>
          <p className="de-page-subtitle">Registra, consulta, actualiza y cambia el estado de los usuarios del sistema.</p>
        </div>
        <button type="button" onClick={openCreate} className="de-btn de-btn-primary">＋ Nuevo usuario</button>
      </div>

      {feedback && <p role="status" className="de-feedback">{feedback}</p>}

      <div className="de-toolbar">
        <div className="de-toolbar-left">
          <input className="de-search" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar por nombre o correo…" aria-label="Buscar usuarios" />
          <select className="de-select" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} aria-label="Filtrar por rol">
            <option value="Todos">Todos los roles</option>
            <option value="Administrador">Administrador</option>
            <option value="Empleado">Empleado</option>
            <option value="Cliente">Cliente</option>
          </select>
          <select className="de-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filtrar por estado">
            <option value="Todos">Todos los estados</option>
            <option value="Activo">Activos</option>
            <option value="Inactivo">Inactivos</option>
          </select>
        </div>
        <span className="de-card-description">Mostrando {filteredUsers.length} de {users.length} usuarios</span>
      </div>

      <div className="de-table-wrap">
        <table className="de-table">
          <thead>
            <tr><th>Nombre</th><th>Correo electrónico</th><th>Rol</th><th>Estado</th><th>Acciones</th></tr>
          </thead>
          <tbody>
            {filteredUsers.map((user) => (
              <tr key={user.id}>
                <td className="de-table-primary">{user.name}</td>
                <td>{user.email}</td>
                <td>{user.role}</td>
                <td><span className={`de-badge ${user.status === "Activo" ? "de-badge-active" : "de-badge-inactive"}`}>{user.status}</span></td>
                <td>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => openEdit(user)} className="de-btn de-btn-secondary">Editar</button>
                    <button type="button" onClick={() => toggleStatus(user)} className="de-btn de-btn-secondary">{user.status === "Activo" ? "Desactivar" : "Activar"}</button>
                    <button type="button" onClick={() => deleteUser(user)} className="de-btn de-btn-danger">Eliminar</button>
                  </div>
                </td>
              </tr>
            ))}
            {filteredUsers.length === 0 && (
              <tr><td colSpan="5" className="de-empty">No se encontraron usuarios con esos criterios.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="de-notice">Los usuarios de esta versión son datos de demostración y se mantienen en memoria mientras la página está abierta. La persistencia y la autorización real se conectarán con FastAPI y la base de datos.</p>
    </section>
  );

  const renderRoles = () => (
    <>
      <div className="de-page-heading">
        <div>
          <p className="de-eyebrow">Control de acceso</p>
          <h1 className="de-page-title">Roles y permisos</h1>
          <p className="de-page-subtitle">Distribuye las responsabilidades del sistema según el tipo de usuario.</p>
        </div>
      </div>
      <div className="de-feature-grid">
        {[
          ["♛", "Administrador", "Gestiona usuarios, roles, permisos y todos los módulos administrativos."],
          ["♙", "Empleado", "Atiende pedidos y consulta productos, inventario y clientes según sus permisos."],
          ["♡", "Cliente", "Accede a su cuenta y consulta su información y pedidos."],
        ].map(([icon, title, description]) => (
          <article className="de-panel-card" key={title}>
            <span className="de-stat-icon" aria-hidden="true">{icon}</span>
            <h2 className="de-card-title" style={{ marginTop: 14 }}>{title}</h2>
            <p className="de-card-description" style={{ lineHeight: 1.8 }}>{description}</p>
          </article>
        ))}
      </div>
      <section className="de-panel-card" style={{ marginTop: 18 }}>
        <h2 className="de-card-title">Matriz de permisos de referencia</h2>
        <p className="de-card-description">Esta matriz es ilustrativa; los permisos efectivos se validarán también en el Backend.</p>
        <div className="de-table-wrap" style={{ marginTop: 17 }}>
          <table className="de-table">
            <thead><tr><th>Módulo</th><th>Administrador</th><th>Empleado</th><th>Cliente</th></tr></thead>
            <tbody>
              {[
                ["Usuarios", "Completo", "Sin acceso", "Sin acceso"],
                ["Roles y permisos", "Completo", "Sin acceso", "Sin acceso"],
                ["Productos", "Completo", "Consultar", "Consultar"],
                ["Pedidos", "Completo", "Gestionar", "Propios"],
                ["Inventario", "Completo", "Consultar / reportar", "Sin acceso"],
                ["Reportes", "Completo", "Sin acceso", "Sin acceso"],
              ].map((row) => <tr key={row[0]}>{row.map((cell, index) => <td key={index} className={index === 0 ? "de-table-primary" : ""}>{cell}</td>)}</tr>)}
            </tbody>
          </table>
        </div>
        <p className="de-notice">La asignación real de permisos, su modificación y su comprobación en cada endpoint se desarrollarán junto con la autenticación del Backend.</p>
      </section>
    </>
  );

  const renderPlaceholder = (title, description, features) => (
    <section className="de-panel-card">
      <div className="de-page-heading">
        <div>
          <p className="de-eyebrow">Módulo administrativo</p>
          <h1 className="de-page-title">{title}</h1>
          <p className="de-page-subtitle">{description}</p>
        </div>
      </div>
      <div className="de-feature-grid">
        {features.map((feature) => <div className="de-feature-item" key={feature}>✿ {feature}</div>)}
      </div>
      <p className="de-notice">La estructura visual está preparada. Las operaciones CRUD y la persistencia se implementarán al conectar este módulo con FastAPI y la base de datos.</p>
    </section>
  );

  return (
    <DashboardLayout role="Administrador" userName="Administrador" navItems={menu} activeItem={activeItem} onSelect={setActiveItem}>
      {activeItem === "dashboard" && renderDashboard()}
      {activeItem === "users" && renderUsers()}
      {activeItem === "roles" && renderRoles()}
      {activeItem === "products" && renderPlaceholder("Productos", "Consulta y organiza el catálogo de productos de la pastelería.", ["Crear productos y categorías", "Actualizar precios y descripciones", "Activar o desactivar productos", "Consultar disponibilidad"])}
      {activeItem === "orders" && renderPlaceholder("Pedidos", "Supervisa los pedidos de clientes y su estado de preparación.", ["Consultar pedidos recibidos", "Actualizar estados de preparación", "Consultar datos de entrega", "Revisar historial de pedidos"])}
      {activeItem === "inventory" && renderPlaceholder("Inventario", "Controla las existencias y los insumos necesarios para las preparaciones.", ["Consultar existencias", "Registrar entradas y salidas", "Identificar niveles bajos", "Actualizar cantidades"])}
      {activeItem === "reports" && renderPlaceholder("Reportes", "Consulta indicadores generales para apoyar la administración del negocio.", ["Resumen de ventas", "Pedidos por estado", "Productos más solicitados", "Movimientos de inventario"])}

      {modalOpen && (
        <div className="de-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setModalOpen(false); }}>
          <form onSubmit={saveUser} className="de-modal">
            <div className="de-card-heading">
              <div>
                <p className="de-eyebrow">Usuarios del sistema</p>
                <h2 className="de-card-title">{editingUser ? "Editar usuario" : "Nuevo usuario"}</h2>
              </div>
              <button type="button" onClick={() => setModalOpen(false)} className="de-btn de-btn-secondary" aria-label="Cerrar formulario">×</button>
            </div>
            <div className="de-form-grid">
              <label className="de-form-field" style={{ gridColumn: "1 / -1" }}>Nombre completo
                <input className="de-input" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} required maxLength={80} />
              </label>
              <label className="de-form-field" style={{ gridColumn: "1 / -1" }}>Correo electrónico
                <input className="de-input" type="email" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} required maxLength={254} />
              </label>
              <label className="de-form-field">Rol
                <select className="de-input" value={draft.role} onChange={(e) => setDraft({ ...draft, role: e.target.value })}><option>Empleado</option><option>Cliente</option><option>Administrador</option></select>
              </label>
              <label className="de-form-field">Estado
                <select className="de-input" value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value })}><option>Activo</option><option>Inactivo</option></select>
              </label>
            </div>
            {feedback && <p className="de-feedback">{feedback}</p>}
            <div className="flex justify-end gap-2" style={{ marginTop: 22 }}>
              <button type="button" onClick={() => setModalOpen(false)} className="de-btn de-btn-secondary">Cancelar</button>
              <button type="submit" className="de-btn de-btn-primary">Guardar usuario</button>
            </div>
          </form>
        </div>
      )}
    </DashboardLayout>
  );
};

export default AdminPanel;
