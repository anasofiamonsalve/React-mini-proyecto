import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import DashboardLayout from "../components/DashboardLayout.jsx";
import { clearStoredSession, getStoredSession } from "../utils/session.js";

import productImage1 from "../assets/images/productos1.png";
import productImage2 from "../assets/images/productos2.png";
import productImage3 from "../assets/images/productos3.png";
import productImage4 from "../assets/images/productos4.png";
import productImage5 from "../assets/images/productos5.png";
import productImage6 from "../assets/images/productos6.png";
import productImage7 from "../assets/images/productos7.png";
import productImage8 from "../assets/images/productos8.png";
import productImage9 from "../assets/images/productos9.png";
import productImage10 from "../assets/images/productos10.png";

const productImageMap = {
  fondo1: productImage1, fondo2: productImage2, fondo3: productImage3,
  fondo4: productImage4, fondo5: productImage5, fondo6: productImage6,
  fondo7: productImage7, fondo8: productImage8, fondo9: productImage9,
  fondo10: productImage10,
  productos1: productImage1, productos2: productImage2, productos3: productImage3,
  productos4: productImage4, productos5: productImage5, productos6: productImage6,
  productos7: productImage7, productos8: productImage8, productos9: productImage9,
  productos10: productImage10,
};

const API_URL = "http://127.0.0.1:8000/api";

const menu = [
  { id: "dashboard", label: "Resumen general", icon: "▦" },
  { id: "users", label: "Usuarios", icon: "♙" },
  { id: "roles", label: "Roles y permisos", icon: "♧" },
  { id: "products", label: "Productos", icon: "▣" },
  { id: "orders", label: "Pedidos", icon: "▤" },
  { id: "inventory", label: "Inventario", icon: "▥" },
  { id: "reports", label: "Reportes", icon: "▨" },
];

const emptyUserDraft = {
  firstName: "", lastName: "", documentType: "CC", documentNumber: "",
  address: "", phone: "", email: "", password: "", role: "Empleado",
  status: "active", employeeCode: "", position: "", hireDate: "", acceptTerms: false,
};

const emptyProductDraft = {
  name: "", sku: "", description: "", price: "0", categoryId: "",
  imageKey: "fondo1", status: "active", quantity: "0", minimumQuantity: "0", unit: "unidad",
};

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

const normalizeForPasswordCheck = (value = "") =>
  value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function validateUserDraft(draft, editingUser) {
  const errors = {};
  const firstName = draft.firstName.trim();
  const lastName = draft.lastName.trim();
  const digits = draft.phone.replace(/\D/g, "");

  if (firstName.length < 2 || firstName.length > 50 || !/^[\p{L}][\p{L}\s'-]*$/u.test(firstName)) errors.firstName = "Escribe un nombre válido de 2 a 50 caracteres.";
  if (lastName.length < 2 || lastName.length > 50 || !/^[\p{L}][\p{L}\s'-]*$/u.test(lastName)) errors.lastName = "Escribe un apellido válido de 2 a 50 caracteres.";
  if (!/^[A-Za-z0-9-]{5,30}$/.test(draft.documentNumber.trim())) errors.documentNumber = "El documento debe tener entre 5 y 30 caracteres alfanuméricos.";
  if (draft.address.trim().length < 5 || draft.address.trim().length > 150) errors.address = "La dirección debe tener entre 5 y 150 caracteres.";
  if (!/^[0-9+()\s-]+$/.test(draft.phone.trim()) || digits.length < 7 || digits.length > 15) errors.phone = "Ingresa un teléfono válido de 7 a 15 dígitos.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim()) || draft.email.trim().length > 254) errors.email = "Ingresa un correo electrónico válido.";

  if (!editingUser || draft.password) {
    const password = draft.password;
    if (password.length < 10 || password.length > 64) errors.password = "La contraseña debe tener entre 10 y 64 caracteres.";
    else if (!/[A-Z]/.test(password)) errors.password = "Agrega al menos una mayúscula.";
    else if (!/[a-z]/.test(password)) errors.password = "Agrega al menos una minúscula.";
    else if (!/[0-9]/.test(password)) errors.password = "Agrega al menos un número.";
    else if (!/[^A-Za-z0-9\s]/.test(password)) errors.password = "Agrega un carácter especial.";
    else {
      const normalized = normalizeForPasswordCheck(password);
      const parts = `${firstName} ${lastName}`.split(/\s+/).map(normalizeForPasswordCheck).filter((part) => part.length >= 3);
      if (parts.some((part) => normalized.includes(part))) errors.password = "La contraseña no debe incluir el nombre ni el apellido.";
    }
  }
  if (draft.role === "Empleado" && !draft.position.trim()) errors.position = "El cargo del empleado es obligatorio.";
  if (draft.role === "Empleado" && draft.position.trim().length > 80) errors.position = "El cargo no puede superar 80 caracteres.";
  if (draft.role === "Cliente" && !draft.acceptTerms) errors.acceptTerms = "Confirma la aceptación del tratamiento de datos.";
  return errors;
}

function validateProductDraft(draft) {
  const errors = {};
  if (draft.name.trim().length < 2 || draft.name.trim().length > 120) errors.name = "El nombre debe tener entre 2 y 120 caracteres.";
  if (draft.sku.trim().length > 40) errors.sku = "El SKU no puede superar 40 caracteres.";
  if (draft.description.length > 5000) errors.description = "La descripción no puede superar 5000 caracteres.";
  if (draft.price === "" || !Number.isFinite(Number(draft.price)) || Number(draft.price) < 0) errors.price = "Ingresa un precio válido mayor o igual a cero.";
  if (draft.quantity === "" || !Number.isFinite(Number(draft.quantity)) || Number(draft.quantity) < 0) errors.quantity = "La cantidad debe ser un número igual o mayor a cero.";
  if (draft.minimumQuantity === "" || !Number.isFinite(Number(draft.minimumQuantity)) || Number(draft.minimumQuantity) < 0) errors.minimumQuantity = "La cantidad mínima debe ser igual o mayor a cero.";
  if (!draft.unit.trim() || draft.unit.trim().length > 20) errors.unit = "Indica una unidad de máximo 20 caracteres.";
  return errors;
}

async function adminRequest(path, token, options = {}) {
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
    const detail = Array.isArray(data.detail)
      ? data.detail.map((item) => item.msg || "Dato inválido.").join(" ")
      : data.detail;
    const error = new Error(detail || `No fue posible completar la operación (${response.status}).`);
    error.status = response.status;
    throw error;
  }
  return data;
}

const AdminPanel = () => {
  const navigate = useNavigate();
  const [activeItem, setActiveItem] = useState("dashboard");
  const [token, setToken] = useState("");

  const [users, setUsers] = useState([]);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [pageError, setPageError] = useState("");
  const [productError, setProductError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [saving, setSaving] = useState(false);
  const [rowBusyId, setRowBusyId] = useState(null);

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("Todos");
  const [statusFilter, setStatusFilter] = useState("Todos");
  const [productSearch, setProductSearch] = useState("");
  const [productStatusFilter, setProductStatusFilter] = useState("Todos");

  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [userDraft, setUserDraft] = useState(emptyUserDraft);
  const [userTouched, setUserTouched] = useState({});
  const [userSubmitted, setUserSubmitted] = useState(false);
  const [userModalFeedback, setUserModalFeedback] = useState("");

  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [productDraft, setProductDraft] = useState(emptyProductDraft);
  const [productTouched, setProductTouched] = useState({});
  const [productSubmitted, setProductSubmitted] = useState(false);
  const [productModalFeedback, setProductModalFeedback] = useState("");
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [categoryDraft, setCategoryDraft] = useState({ name: "", description: "" });
  const [categoryFeedback, setCategoryFeedback] = useState("");

  const userValidationErrors = useMemo(() => validateUserDraft(userDraft, editingUser), [userDraft, editingUser]);
  const productValidationErrors = useMemo(() => validateProductDraft(productDraft), [productDraft]);
  const userFieldError = (field) => (userTouched[field] || userSubmitted ? userValidationErrors[field] : "");
  const productFieldError = (field) => (productTouched[field] || productSubmitted ? productValidationErrors[field] : "");
  const inputClass = (error) => `de-input${error ? " border-red-400 ring-1 ring-red-200" : ""}`;

  const handleAuthError = (error, setMessage) => {
    if (error.status === 401) {
      clearStoredSession();
      setToken("");
      setMessage("La sesión fue rechazada o expiró. Inicia sesión nuevamente con tu cuenta administradora.");
      return true;
    }
    if (error.status === 403) {
      setMessage("Tu cuenta no tiene permisos de Administrador para realizar esta operación.");
      return true;
    }
    setMessage(error.message || "Ocurrió un error al comunicarse con el servidor.");
    return false;
  };

  const loadUsers = useCallback(async (activeToken) => {
    setLoadingUsers(true);
    try {
      const data = await adminRequest("/admin/users", activeToken);
      setUsers(Array.isArray(data) ? data : []);
      setPageError("");
    } catch (error) {
      handleAuthError(error, setPageError);
    } finally {
      setLoadingUsers(false);
    }
  }, []);

  const loadProducts = useCallback(async (activeToken) => {
    setLoadingProducts(true);
    setProductError("");
    try {
      const [productData, categoryData] = await Promise.all([
        adminRequest("/admin/products", activeToken),
        adminRequest("/admin/categories", activeToken),
      ]);
      setProducts(Array.isArray(productData) ? productData : []);
      setCategories(Array.isArray(categoryData) ? categoryData : []);
    } catch (error) {
      handleAuthError(error, setProductError);
    } finally {
      setLoadingProducts(false);
    }
  }, []);

  useEffect(() => {
    const session = getStoredSession();
    if (!session?.token) {
      setPageError("No encontramos una sesión activa. Inicia sesión con una cuenta administradora.");
      setProductError("No encontramos una sesión activa. Inicia sesión con una cuenta administradora.");
      setLoadingUsers(false);
      setLoadingProducts(false);
      return;
    }
    setToken(session.token);
    loadUsers(session.token);
    loadProducts(session.token);
  }, [loadUsers, loadProducts]);

  const activeUsers = useMemo(() => users.filter((user) => user.status === "active").length, [users]);
  const activeProducts = useMemo(() => products.filter((product) => product.status === "active").length, [products]);

  const filteredUsers = useMemo(() => {
    const term = search.trim().toLowerCase();
    return users.filter((user) => {
      const fullName = `${user.firstName || ""} ${user.lastName || ""}`.toLowerCase();
      const textMatch = !term || fullName.includes(term) || String(user.email || "").toLowerCase().includes(term) || String(user.documentNumber || "").toLowerCase().includes(term);
      return textMatch && (roleFilter === "Todos" || user.role === roleFilter) && (statusFilter === "Todos" || user.status === statusFilter);
    });
  }, [users, search, roleFilter, statusFilter]);

  const filteredProducts = useMemo(() => {
    const term = productSearch.trim().toLowerCase();
    return products.filter((product) => {
      const textMatch = !term || `${product.name} ${product.sku || ""} ${product.category || ""}`.toLowerCase().includes(term);
      const statusMatch = productStatusFilter === "Todos" || product.status === productStatusFilter;
      return textMatch && statusMatch;
    });
  }, [products, productSearch, productStatusFilter]);

  const openCreateUser = () => {
    setEditingUser(null);
    setUserDraft({ ...emptyUserDraft });
    setUserTouched({});
    setUserSubmitted(false);
    setUserModalFeedback("");
    setUserModalOpen(true);
  };

  const openEditUser = (user) => {
    setEditingUser(user.id);
    setUserDraft({
      ...emptyUserDraft,
      firstName: user.firstName || "", lastName: user.lastName || "",
      documentType: user.documentType || "CC", documentNumber: user.documentNumber || "",
      address: user.address || "", phone: user.phone || "", email: user.email || "",
      role: user.role || "Cliente", status: user.status || "active",
      employeeCode: user.employeeCode || "", position: user.position || "",
      hireDate: user.hireDate || "", acceptTerms: Boolean(user.dataTreatmentAccepted),
      password: "",
    });
    setUserTouched({});
    setUserSubmitted(false);
    setUserModalFeedback("");
    setUserModalOpen(true);
  };

  const updateUserDraft = (field, value) => {
    setUserDraft((current) => ({ ...current, [field]: value }));
    setUserTouched((current) => ({ ...current, [field]: true }));
    setUserModalFeedback("");
  };

  const saveUser = async (event) => {
    event.preventDefault();
    setUserSubmitted(true);
    setUserTouched(Object.fromEntries(Object.keys(userDraft).map((field) => [field, true])));
    const errors = validateUserDraft(userDraft, editingUser);
    if (Object.keys(errors).length) {
      setUserModalFeedback("Revisa los campos señalados antes de continuar.");
      return;
    }

    const payload = {
      firstName: userDraft.firstName.trim(), lastName: userDraft.lastName.trim(),
      documentType: userDraft.documentType, documentNumber: userDraft.documentNumber.trim(),
      address: userDraft.address.trim(), phone: userDraft.phone.trim(),
      email: userDraft.email.trim().toLowerCase(), role: userDraft.role, status: userDraft.status,
    };
    if (!editingUser || userDraft.password) payload.password = userDraft.password;
    if (userDraft.role === "Empleado") {
      payload.employeeCode = userDraft.employeeCode.trim() || null;
      payload.position = userDraft.position.trim();
      payload.hireDate = userDraft.hireDate || null;
    }
    if (userDraft.role === "Cliente") payload.acceptTerms = Boolean(userDraft.acceptTerms);

    setSaving(true);
    try {
      const saved = editingUser
        ? await adminRequest(`/admin/users/${editingUser}`, token, { method: "PATCH", body: JSON.stringify(payload) })
        : await adminRequest("/admin/users", token, { method: "POST", body: JSON.stringify(payload) });
      setUsers((current) => editingUser ? current.map((item) => item.id === saved.id ? saved : item) : [saved, ...current]);
      setFeedback(editingUser ? "Usuario actualizado y guardado en Neon." : "Usuario creado correctamente en Neon.");
      setUserModalOpen(false);
    } catch (error) {
      handleAuthError(error, setUserModalFeedback);
    } finally {
      setSaving(false);
    }
  };

  const toggleUserStatus = async (user) => {
    const nextStatus = user.status === "active" ? "inactive" : "active";
    setRowBusyId(user.id);
    setFeedback("");
    try {
      const updated = await adminRequest(`/admin/users/${user.id}`, token, { method: "PATCH", body: JSON.stringify({ status: nextStatus }) });
      setUsers((current) => current.map((item) => item.id === user.id ? updated : item));
      setFeedback("Estado del usuario actualizado en Neon.");
    } catch (error) {
      handleAuthError(error, setFeedback);
    } finally {
      setRowBusyId(null);
    }
  };

  const archiveUser = async (user) => {
    if (!window.confirm(`¿Deseas desactivar a ${user.firstName} ${user.lastName}? Se conservará su historial.`)) return;
    setRowBusyId(user.id);
    try {
      const result = await adminRequest(`/admin/users/${user.id}`, token, { method: "DELETE" });
      setUsers((current) => current.map((item) => item.id === user.id ? { ...item, status: result.status || "inactive" } : item));
      setFeedback(result.message || "Usuario desactivado.");
    } catch (error) {
      handleAuthError(error, setFeedback);
    } finally {
      setRowBusyId(null);
    }
  };

  const openCreateProduct = () => {
    setEditingProduct(null);
    setProductDraft({ ...emptyProductDraft });
    setProductTouched({});
    setProductSubmitted(false);
    setProductModalFeedback("");
    setProductModalOpen(true);
  };

  const openEditProduct = (product) => {
    setEditingProduct(product.id);
    setProductDraft({
      name: product.name || "", sku: product.sku || "", description: product.description || "",
      price: String(product.price ?? 0), categoryId: product.categoryId ? String(product.categoryId) : "",
      imageKey: product.imageKey || "fondo1", status: product.status || "active",
      quantity: String(product.quantity ?? 0), minimumQuantity: String(product.minimumQuantity ?? 0),
      unit: product.unit || "unidad",
    });
    setProductTouched({});
    setProductSubmitted(false);
    setProductModalFeedback("");
    setProductModalOpen(true);
  };

  const updateProductDraft = (field, value) => {
    setProductDraft((current) => ({ ...current, [field]: value }));
    setProductTouched((current) => ({ ...current, [field]: true }));
    setProductModalFeedback("");
  };

  const saveProduct = async (event) => {
    event.preventDefault();
    setProductSubmitted(true);
    setProductTouched(Object.fromEntries(Object.keys(productDraft).map((field) => [field, true])));
    const errors = validateProductDraft(productDraft);
    if (Object.keys(errors).length) {
      setProductModalFeedback("Revisa los campos señalados antes de guardar el producto.");
      return;
    }

    const payload = {
      name: productDraft.name.trim(),
      sku: productDraft.sku.trim() || null,
      description: productDraft.description.trim() || null,
      price: Number(productDraft.price),
      categoryId: productDraft.categoryId ? Number(productDraft.categoryId) : null,
      imageKey: productDraft.imageKey || null,
      status: productDraft.status,
      quantity: Number(productDraft.quantity),
      minimumQuantity: Number(productDraft.minimumQuantity),
      unit: productDraft.unit.trim(),
    };

    setSaving(true);
    try {
      const saved = editingProduct
        ? await adminRequest(`/admin/products/${editingProduct}`, token, { method: "PATCH", body: JSON.stringify(payload) })
        : await adminRequest("/admin/products", token, { method: "POST", body: JSON.stringify(payload) });
      setProducts((current) => editingProduct ? current.map((item) => item.id === saved.id ? saved : item) : [saved, ...current]);
      setFeedback(editingProduct ? `Producto “${saved.name}” actualizado y guardado en Neon.` : `Producto “${saved.name}” creado correctamente en Neon.`);
      setProductModalOpen(false);
    } catch (error) {
      handleAuthError(error, setProductModalFeedback);
    } finally {
      setSaving(false);
    }
  };

  const toggleProductStatus = async (product) => {
    const nextStatus = product.status === "active" ? "inactive" : "active";
    setRowBusyId(product.id);
    try {
      const updated = await adminRequest(`/admin/products/${product.id}`, token, { method: "PATCH", body: JSON.stringify({ status: nextStatus }) });
      setProducts((current) => current.map((item) => item.id === product.id ? updated : item));
      setFeedback(`Estado de “${product.name}” actualizado en Neon.`);
    } catch (error) {
      handleAuthError(error, setFeedback);
    } finally {
      setRowBusyId(null);
    }
  };

  const archiveProduct = async (product) => {
    if (!window.confirm(`¿Deseas desactivar “${product.name}”? El producto se conservará en el historial de pedidos.`)) return;
    setRowBusyId(product.id);
    try {
      const result = await adminRequest(`/admin/products/${product.id}`, token, { method: "DELETE" });
      setProducts((current) => current.map((item) => item.id === product.id ? { ...item, status: result.status || "inactive" } : item));
      setFeedback(result.message || "Producto desactivado.");
    } catch (error) {
      handleAuthError(error, setFeedback);
    } finally {
      setRowBusyId(null);
    }
  };

  const saveCategory = async (event) => {
    event.preventDefault();
    setCategoryFeedback("");
    if (categoryDraft.name.trim().length < 2) {
      setCategoryFeedback("El nombre de la categoría debe tener al menos 2 caracteres.");
      return;
    }
    setSaving(true);
    try {
      const created = await adminRequest("/admin/categories", token, {
        method: "POST",
        body: JSON.stringify({ name: categoryDraft.name.trim(), description: categoryDraft.description.trim() || null }),
      });
      setCategories((current) => [...current, created].sort((a, b) => a.name.localeCompare(b.name, "es")));
      setProductDraft((current) => ({ ...current, categoryId: String(created.id) }));
      setCategoryModalOpen(false);
      setCategoryDraft({ name: "", description: "" });
      setFeedback(`Categoría “${created.name}” creada en Neon.`);
    } catch (error) {
      handleAuthError(error, setCategoryFeedback);
    } finally {
      setSaving(false);
    }
  };

  const renderDashboard = () => (
    <>
      <div className="de-page-heading">
        <div>
          <p className="de-eyebrow">Vista general · Administración</p>
          <h1 className="de-page-title">¡Bienvenido, administrador!</h1>
          <p className="de-page-subtitle">Supervisa los módulos y la actividad general de Dulce Encanto desde un solo lugar.</p>
        </div>
        <span className="de-badge de-badge-active">● Conectado a Neon</span>
      </div>
      <div className="de-stats-grid">
        <StatCard label="Usuarios registrados" value={users.length} detail={`${activeUsers} cuentas activas`} icon="♙" />
        <StatCard label="Productos registrados" value={products.length} detail={`${activeProducts} productos activos`} icon="▣" />
        <StatCard label="Categorías" value={categories.length} detail="Categorías activas" icon="▧" />
        <StatCard label="Estado de la conexión" value="Activa" detail="Datos consultados desde Neon" icon="✓" />
      </div>
      <div className="de-dashboard-grid">
        <section className="de-panel-card">
          <div className="de-card-heading">
            <div><h2 className="de-card-title">Resumen de Neon</h2><p className="de-card-description">Datos reales consultados desde PostgreSQL</p></div>
            <span className="de-badge de-badge-progress">En línea</span>
          </div>
          <div className="de-activity-list">
            {[["♙", "Usuarios", `${users.length} cuentas registradas`], ["▣", "Productos", `${products.length} productos en catálogo`], ["▧", "Categorías", `${categories.length} categorías activas`], ["✓", "Productos activos", `${activeProducts} disponibles para clientes`]].map(([icon, title, detail]) => (
              <div className="de-activity-item" key={title}><span className="de-activity-icon" aria-hidden="true">{icon}</span><div><p className="de-activity-title">{title}</p><p className="de-activity-detail">{detail}</p></div></div>
            ))}
          </div>
        </section>
        <section className="de-panel-card">
          <h2 className="de-card-title">Accesos rápidos</h2>
          <p className="de-card-description">Selecciona el módulo que deseas administrar</p>
          <div className="de-action-list">
            {menu.filter((item) => item.id !== "dashboard").map((item) => <button key={item.id} type="button" onClick={() => setActiveItem(item.id)} className="de-action-button"><span aria-hidden="true">{item.icon}</span>{item.label}<span className="de-action-arrow">→</span></button>)}
          </div>
        </section>
      </div>
    </>
  );

  const renderUsers = () => (
    <section className="de-panel-card">
      <div className="de-page-heading">
        <div><p className="de-eyebrow">Administración de cuentas</p><h1 className="de-page-title">Gestión de usuarios</h1><p className="de-page-subtitle">Consulta y administra las cuentas almacenadas en Neon.</p></div>
        <button type="button" onClick={openCreateUser} className="de-btn de-btn-primary">＋ Nuevo usuario</button>
      </div>
      {feedback && <p role="status" className="de-feedback">{feedback}</p>}
      {pageError && <p role="alert" className="de-feedback">{pageError} {!token && <button type="button" onClick={() => navigate("/login", { replace: true })}>Iniciar sesión</button>}</p>}
      <div className="de-toolbar">
        <div className="de-toolbar-left">
          <input className="de-search" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar por nombre, correo o documento…" aria-label="Buscar usuarios" />
          <select className="de-select" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} aria-label="Filtrar por rol"><option value="Todos">Todos los roles</option><option value="Administrador">Administrador</option><option value="Empleado">Empleado</option><option value="Cliente">Cliente</option></select>
          <select className="de-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filtrar por estado"><option value="Todos">Todos los estados</option><option value="active">Activos</option><option value="inactive">Inactivos</option></select>
        </div>
        <span className="de-card-description">Mostrando {filteredUsers.length} de {users.length} usuarios</span>
      </div>
      {loadingUsers ? <p className="de-empty">Cargando usuarios desde Neon...</p> : (
        <div className="de-table-wrap">
          <table className="de-table"><thead><tr><th>Nombre</th><th>Correo</th><th>Rol</th><th>Estado</th><th>Acciones</th></tr></thead>
            <tbody>
              {filteredUsers.map((user) => <tr key={user.id}>
                <td className="de-table-primary">{user.firstName} {user.lastName}</td><td>{user.email}</td><td>{user.role}</td>
                <td><span className={`de-badge ${user.status === "active" ? "de-badge-active" : "de-badge-inactive"}`}>{user.status === "active" ? "Activo" : "Inactivo"}</span></td>
                <td><div className="flex flex-wrap gap-2"><button type="button" onClick={() => openEditUser(user)} className="de-btn de-btn-secondary">Editar</button><button type="button" onClick={() => toggleUserStatus(user)} className="de-btn de-btn-secondary" disabled={rowBusyId === user.id}>{user.status === "active" ? "Desactivar" : "Activar"}</button>{user.status === "active" && <button type="button" onClick={() => archiveUser(user)} className="de-btn de-btn-danger" disabled={rowBusyId === user.id}>Archivar</button>}</div></td>
              </tr>)}
              {!filteredUsers.length && <tr><td colSpan="5" className="de-empty">No se encontraron usuarios.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      <p className="de-notice">Los usuarios mostrados provienen de Neon. Los cambios se guardan mediante FastAPI.</p>
      <button type="button" onClick={() => loadUsers(token)} className="de-btn de-btn-secondary" disabled={loadingUsers || !token}>↻ Actualizar lista</button>
    </section>
  );

  const renderProducts = () => (
    <section className="de-panel-card">
      <div className="de-page-heading">
        <div><p className="de-eyebrow">Catálogo de Dulce Encanto</p><h1 className="de-page-title">Gestión de productos</h1><p className="de-page-subtitle">Consulta, crea y actualiza los productos almacenados en Neon.</p></div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => { setCategoryDraft({ name: "", description: "" }); setCategoryFeedback(""); setCategoryModalOpen(true); }} className="de-btn de-btn-secondary">＋ Nueva categoría</button>
          <button type="button" onClick={openCreateProduct} className="de-btn de-btn-primary">＋ Nuevo producto</button>
        </div>
      </div>

      {feedback && <p role="status" className="de-feedback">{feedback}</p>}
      {productError && <p role="alert" className="de-feedback">{productError} {!token && <button type="button" onClick={() => navigate("/login", { replace: true })}>Iniciar sesión</button>}</p>}

      <div className="de-stats-grid" style={{ marginBottom: 20 }}>
        <StatCard label="Productos" value={products.length} detail="Registros en Neon" icon="▣" />
        <StatCard label="Activos" value={activeProducts} detail="Disponibles en el catálogo" icon="✓" />
        <StatCard label="Inactivos" value={products.length - activeProducts} detail="No visibles para clientes" icon="◷" />
        <StatCard label="Categorías" value={categories.length} detail="Categorías activas" icon="▧" />
      </div>

      <div className="de-toolbar">
        <div className="de-toolbar-left">
          <input className="de-search" type="search" value={productSearch} onChange={(event) => setProductSearch(event.target.value)} placeholder="Buscar por producto, SKU o categoría…" aria-label="Buscar productos" />
          <select className="de-select" value={productStatusFilter} onChange={(event) => setProductStatusFilter(event.target.value)} aria-label="Filtrar productos por estado"><option value="Todos">Todos los estados</option><option value="active">Activos</option><option value="inactive">Inactivos</option></select>
        </div>
        <span className="de-card-description">Mostrando {filteredProducts.length} de {products.length} productos</span>
      </div>

      {loadingProducts ? <p className="de-empty">Cargando productos desde Neon...</p> : productError ? <p className="de-empty">No fue posible consultar los productos. Revisa el mensaje anterior.</p> : (
        <div className="de-table-wrap">
          <table className="de-table">
            <thead><tr><th>Producto</th><th>SKU</th><th>Categoría</th><th>Precio base</th><th>Existencias</th><th>Estado</th><th>Acciones</th></tr></thead>
            <tbody>
              {filteredProducts.map((product) => <tr key={product.id}>
                <td className="de-table-primary">
                  <div style={{ display: "flex", alignItems: "center", gap: 11, minWidth: 190 }}>
                    <img
                      src={productImageMap[String(product.imageKey || "").trim().toLowerCase()] || productImage1}
                      alt={product.name}
                      loading="lazy"
                      style={{ width: 54, height: 54, objectFit: "cover", borderRadius: 12, border: "1px solid #f0dce0", flexShrink: 0 }}
                    />
                    <div>
                      <strong>{product.name}</strong>
                      <small style={{ display: "block", fontWeight: 400, opacity: .7, maxWidth: 220 }}>{product.description}</small>
                    </div>
                  </div>
                </td>
                <td>{product.sku || "—"}</td><td>{product.category}</td>
                <td>{new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(product.price || 0)}</td>
                <td>{product.quantity} {product.unit}<small style={{ display: "block", opacity: .7 }}>Mínimo: {product.minimumQuantity}</small></td>
                <td><span className={`de-badge ${product.status === "active" ? "de-badge-active" : "de-badge-inactive"}`}>{product.status === "active" ? "Activo" : "Inactivo"}</span></td>
                <td><div className="flex flex-wrap gap-2"><button type="button" onClick={() => openEditProduct(product)} className="de-btn de-btn-secondary">Editar</button><button type="button" onClick={() => toggleProductStatus(product)} className="de-btn de-btn-secondary" disabled={rowBusyId === product.id}>{rowBusyId === product.id ? "Guardando..." : product.status === "active" ? "Desactivar" : "Activar"}</button>{product.status === "active" && <button type="button" onClick={() => archiveProduct(product)} className="de-btn de-btn-danger" disabled={rowBusyId === product.id}>Archivar</button>}</div></td>
              </tr>)}
              {!filteredProducts.length && <tr><td colSpan="7" className="de-empty">{products.length ? "No hay productos con esos criterios." : "Todavía no hay productos registrados en la base de datos."}</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3" style={{ marginTop: 18 }}>
        <p className="de-notice" style={{ margin: 0 }}>La lista se consulta desde PostgreSQL en Neon. Los productos inactivos se conservan para no romper el historial de pedidos.</p>
        <button type="button" onClick={() => loadProducts(token)} className="de-btn de-btn-secondary" disabled={loadingProducts || !token}>{loadingProducts ? "Actualizando..." : "↻ Actualizar productos"}</button>
      </div>
    </section>
  );

  const renderRoles = () => (
    <>
      <div className="de-page-heading"><div><p className="de-eyebrow">Control de acceso</p><h1 className="de-page-title">Roles y permisos</h1><p className="de-page-subtitle">Distribuye las responsabilidades del sistema según el tipo de usuario.</p></div></div>
      <div className="de-feature-grid">
        {[["♛", "Administrador", "Gestiona usuarios, roles, permisos y módulos administrativos."], ["♙", "Empleado", "Atiende pedidos y consulta productos e inventario."], ["♡", "Cliente", "Accede a su cuenta y consulta sus pedidos."]].map(([icon, title, description]) => <article className="de-panel-card" key={title}><span className="de-stat-icon">{icon}</span><h2 className="de-card-title" style={{ marginTop: 14 }}>{title}</h2><p className="de-card-description" style={{ lineHeight: 1.8 }}>{description}</p></article>)}
      </div>
    </>
  );

  const renderPlaceholder = (title, description, features) => (
    <section className="de-panel-card"><div className="de-page-heading"><div><p className="de-eyebrow">Módulo administrativo</p><h1 className="de-page-title">{title}</h1><p className="de-page-subtitle">{description}</p></div></div><div className="de-feature-grid">{features.map((feature) => <div className="de-feature-item" key={feature}>✿ {feature}</div>)}</div><p className="de-notice">Este módulo se conectará con FastAPI en una siguiente etapa.</p></section>
  );

  const renderUserField = (label, field, props = {}) => (
    <label className="de-form-field">{label}
      <input {...props} className={inputClass(userFieldError(field))} value={userDraft[field]} onChange={(event) => updateUserDraft(field, event.target.value)} disabled={saving} />
      {userFieldError(field) && <small style={{ color: "#b42318" }}>{userFieldError(field)}</small>}
    </label>
  );

  const renderProductField = (label, field, props = {}) => (
    <label className="de-form-field">{label}
      <input {...props} className={inputClass(productFieldError(field))} value={productDraft[field]} onChange={(event) => updateProductDraft(field, event.target.value)} disabled={saving} />
      {productFieldError(field) && <small style={{ color: "#b42318" }}>{productFieldError(field)}</small>}
    </label>
  );

  return (
    <DashboardLayout role="Administrador" userName="Administrador" navItems={menu} activeItem={activeItem} onSelect={setActiveItem}>
      {activeItem === "dashboard" && renderDashboard()}
      {activeItem === "users" && renderUsers()}
      {activeItem === "products" && renderProducts()}
      {activeItem === "roles" && renderRoles()}
      {activeItem === "orders" && renderPlaceholder("Pedidos", "Supervisa los pedidos de clientes y su estado de preparación.", ["Consultar pedidos recibidos", "Actualizar estados de preparación", "Consultar datos de entrega", "Revisar historial de pedidos"])}
      {activeItem === "inventory" && renderPlaceholder("Inventario", "Controla las existencias y los insumos necesarios para las preparaciones.", ["Consultar existencias", "Registrar entradas y salidas", "Identificar niveles bajos", "Actualizar cantidades"])}
      {activeItem === "reports" && renderPlaceholder("Reportes", "Consulta indicadores generales para apoyar la administración del negocio.", ["Resumen de ventas", "Pedidos por estado", "Productos más solicitados", "Movimientos de inventario"])}

      {userModalOpen && (
        <div className="de-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setUserModalOpen(false); }}>
          <form onSubmit={saveUser} noValidate className="de-modal" style={{ maxHeight: "92vh", overflowY: "auto" }}>
            <div className="de-card-heading"><div><p className="de-eyebrow">Usuarios de Neon</p><h2 className="de-card-title">{editingUser ? "Editar usuario" : "Nuevo usuario"}</h2></div><button type="button" onClick={() => setUserModalOpen(false)} className="de-btn de-btn-secondary" disabled={saving}>×</button></div>
            <div className="de-form-grid">
              {renderUserField("Nombre", "firstName", { maxLength: 50 })}
              {renderUserField("Apellido", "lastName", { maxLength: 50 })}
              <label className="de-form-field">Tipo de documento<select className="de-input" value={userDraft.documentType} onChange={(e) => updateUserDraft("documentType", e.target.value)} disabled={saving}><option value="CC">Cédula de ciudadanía</option><option value="TI">Tarjeta de identidad</option><option value="CE">Cédula de extranjería</option><option value="PASAPORTE">Pasaporte</option><option value="PPT">PPT</option></select></label>
              {renderUserField("Número de documento", "documentNumber", { maxLength: 30 })}
              <div style={{ gridColumn: "1 / -1" }}>{renderUserField("Dirección", "address", { maxLength: 150 })}</div>
              {renderUserField("Teléfono", "phone", { type: "tel", maxLength: 20 })}
              {renderUserField("Correo electrónico", "email", { type: "email", maxLength: 254 })}
              <div style={{ gridColumn: "1 / -1" }}>{renderUserField(editingUser ? "Nueva contraseña (opcional)" : "Contraseña inicial", "password", { type: "password", minLength: 10, maxLength: 64, placeholder: editingUser ? "Vacío para conservar la actual" : "Mínimo 10 caracteres con mayúscula, minúscula, número y símbolo" })}</div>
              <label className="de-form-field">Rol<select className="de-input" value={userDraft.role} onChange={(e) => updateUserDraft("role", e.target.value)} disabled={saving}><option>Empleado</option><option>Cliente</option><option>Administrador</option></select></label>
              <label className="de-form-field">Estado<select className="de-input" value={userDraft.status} onChange={(e) => updateUserDraft("status", e.target.value)} disabled={saving}><option value="active">Activo</option><option value="inactive">Inactivo</option></select></label>
              {userDraft.role === "Empleado" && <>
                <label className="de-form-field">Código de empleado<input className="de-input" value={userDraft.employeeCode} onChange={(e) => updateUserDraft("employeeCode", e.target.value)} placeholder="Automático si queda vacío" disabled={saving}/></label>
                <label className="de-form-field">Cargo / posición<input className={inputClass(userFieldError("position"))} value={userDraft.position} onChange={(e) => updateUserDraft("position", e.target.value)} maxLength={80} disabled={saving}/>{userFieldError("position") && <small style={{ color: "#b42318" }}>{userFieldError("position")}</small>}</label>
                <label className="de-form-field">Fecha de ingreso<input className="de-input" type="date" value={userDraft.hireDate} onChange={(e) => updateUserDraft("hireDate", e.target.value)} disabled={saving}/></label>
              </>}
              {userDraft.role === "Cliente" && <label className="de-form-field" style={{ gridColumn: "1 / -1", display: "flex", gap: 10 }}><input type="checkbox" checked={userDraft.acceptTerms} onChange={(e) => updateUserDraft("acceptTerms", e.target.checked)} disabled={saving}/><span>Confirmo que el cliente aceptó la política de tratamiento de datos personales.{userFieldError("acceptTerms") && <small style={{ display: "block", color: "#b42318" }}>{userFieldError("acceptTerms")}</small>}</span></label>}
            </div>
            {userModalFeedback && <p role="alert" className="de-feedback">{userModalFeedback}</p>}
            <div className="flex justify-end gap-2" style={{ marginTop: 22 }}><button type="button" onClick={() => setUserModalOpen(false)} className="de-btn de-btn-secondary" disabled={saving}>Cancelar</button><button type="submit" className="de-btn de-btn-primary" disabled={saving}>{saving ? "Guardando..." : "Guardar usuario"}</button></div>
          </form>
        </div>
      )}

      {productModalOpen && (
        <div className="de-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setProductModalOpen(false); }}>
          <form onSubmit={saveProduct} noValidate className="de-modal" style={{ maxHeight: "92vh", overflowY: "auto" }}>
            <div className="de-card-heading"><div><p className="de-eyebrow">Catálogo de Neon</p><h2 className="de-card-title">{editingProduct ? "Editar producto" : "Crear producto"}</h2></div><button type="button" onClick={() => setProductModalOpen(false)} className="de-btn de-btn-secondary" disabled={saving}>×</button></div>
            <div className="de-form-grid">
              <div style={{ gridColumn: "1 / -1" }}>{renderProductField("Nombre del producto", "name", { maxLength: 120, placeholder: "Ej. Torta de chocolate" })}</div>
              {renderProductField("SKU (opcional)", "sku", { maxLength: 40, placeholder: "Código interno" })}
              {renderProductField("Precio base (COP)", "price", { type: "number", min: "0", step: "0.01" })}
              <label className="de-form-field">Categoría
                <select className="de-input" value={productDraft.categoryId} onChange={(e) => updateProductDraft("categoryId", e.target.value)} disabled={saving}>
                  <option value="">Sin categoría</option>
                  {categories.map((category) => <option key={category.id} value={String(category.id)}>{category.name}</option>)}
                </select>
              </label>
              <label className="de-form-field">Imagen del catálogo
                <select className="de-input" value={productDraft.imageKey} onChange={(e) => updateProductDraft("imageKey", e.target.value)} disabled={saving}>
                  {Array.from({ length: 10 }, (_, index) => <option key={index + 1} value={`fondo${index + 1}`}>Fotografía {index + 1}</option>)}
                </select>
                <small style={{ opacity: .7 }}>Se relaciona con la imagen configurada para el catálogo de clientes.</small>
              </label>
              <div style={{ gridColumn: "1 / -1" }}>
                <label className="de-form-field">Descripción<textarea className="de-input" rows="3" value={productDraft.description} onChange={(e) => updateProductDraft("description", e.target.value)} maxLength={5000} placeholder="Describe el producto, sabores o características..." disabled={saving}/></label>
                {productFieldError("description") && <small style={{ color: "#b42318" }}>{productFieldError("description")}</small>}
              </div>
              {renderProductField("Existencias iniciales", "quantity", { type: "number", min: "0", step: "0.01" })}
              {renderProductField("Cantidad mínima", "minimumQuantity", { type: "number", min: "0", step: "0.01" })}
              {renderProductField("Unidad", "unit", { maxLength: 20, placeholder: "unidad, kg, porción..." })}
              <label className="de-form-field">Estado<select className="de-input" value={productDraft.status} onChange={(e) => updateProductDraft("status", e.target.value)} disabled={saving}><option value="active">Activo</option><option value="inactive">Inactivo</option></select></label>
            </div>
            {productModalFeedback && <p role="alert" className="de-feedback">{productModalFeedback}</p>}
            <div className="flex justify-end gap-2" style={{ marginTop: 22 }}><button type="button" onClick={() => setProductModalOpen(false)} className="de-btn de-btn-secondary" disabled={saving}>Cancelar</button><button type="submit" className="de-btn de-btn-primary" disabled={saving}>{saving ? "Guardando en Neon..." : editingProduct ? "Guardar cambios" : "Crear producto"}</button></div>
          </form>
        </div>
      )}

      {categoryModalOpen && (
        <div className="de-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setCategoryModalOpen(false); }}>
          <form onSubmit={saveCategory} className="de-modal" style={{ maxWidth: 520 }}>
            <div className="de-card-heading"><div><p className="de-eyebrow">Clasificación del catálogo</p><h2 className="de-card-title">Nueva categoría</h2></div><button type="button" className="de-btn de-btn-secondary" onClick={() => setCategoryModalOpen(false)}>×</button></div>
            <label className="de-form-field">Nombre de la categoría<input className="de-input" value={categoryDraft.name} onChange={(e) => setCategoryDraft({ ...categoryDraft, name: e.target.value })} maxLength={80} required/></label>
            <label className="de-form-field" style={{ marginTop: 14 }}>Descripción (opcional)<textarea className="de-input" rows="3" value={categoryDraft.description} onChange={(e) => setCategoryDraft({ ...categoryDraft, description: e.target.value })} maxLength={255}/></label>
            {categoryFeedback && <p role="alert" className="de-feedback">{categoryFeedback}</p>}
            <div className="flex justify-end gap-2" style={{ marginTop: 22 }}><button type="button" className="de-btn de-btn-secondary" onClick={() => setCategoryModalOpen(false)} disabled={saving}>Cancelar</button><button type="submit" className="de-btn de-btn-primary" disabled={saving}>{saving ? "Guardando..." : "Crear categoría"}</button></div>
          </form>
        </div>
      )}
    </DashboardLayout>
  );
};

export default AdminPanel;
