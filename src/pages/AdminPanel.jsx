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

const API_URL =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api";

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

function getPasswordChecks(password = "", firstName = "", lastName = "") {
  const normalized = normalizeForPasswordCheck(password);
  const personalParts = `${firstName} ${lastName}`
    .split(/\s+/)
    .map(normalizeForPasswordCheck)
    .filter((part) => part.length >= 3);

  return [
    { id: "length", label: "Entre 10 y 64 caracteres", valid: password.length >= 10 && password.length <= 64 },
    { id: "uppercase", label: "Al menos una letra mayúscula", valid: /[A-Z]/.test(password) },
    { id: "lowercase", label: "Al menos una letra minúscula", valid: /[a-z]/.test(password) },
    { id: "number", label: "Al menos un número", valid: /[0-9]/.test(password) },
    { id: "special", label: "Al menos un carácter especial", valid: /[^A-Za-z0-9\s]/.test(password) },
    { id: "personal", label: "No contiene el nombre ni el apellido", valid: !personalParts.some((part) => normalized.includes(part)) },
  ];
}

function getPasswordStrength(checks, password) {
  if (!password) return { label: "Sin evaluar", color: "#a08b91", width: "0%" };
  const score = checks.filter((item) => item.valid).length;
  if (score <= 2) return { label: "Débil", color: "#c65b62", width: "33%" };
  if (score <= 4) return { label: "Media", color: "#d49a43", width: "66%" };
  if (score === 5) return { label: "Buena", color: "#6e9b78", width: "85%" };
  return { label: "Fuerte", color: "#39845a", width: "100%" };
}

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
  const email = draft.email.trim();
  const emailPattern = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;
  if (email.length > 254 || !emailPattern.test(email) || email.includes("..")) errors.email = "Ingresa un correo válido, sin espacios y con un dominio correcto.";

  if (!editingUser || draft.password) {
    const failedPasswordChecks = getPasswordChecks(draft.password, firstName, lastName).filter((item) => !item.valid);
    if (failedPasswordChecks.length) errors.password = "La contraseña todavía no cumple todos los requisitos.";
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
  const [roles, setRoles] = useState([]);
  const [permissionCatalog, setPermissionCatalog] = useState([]);
  const [loadingRoles, setLoadingRoles] = useState(false);
  const [rolesError, setRolesError] = useState("");
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState(null);
  const [roleDraft, setRoleDraft] = useState({ name: "", description: "", status: "active", permissionIds: [] });
  const [roleModalFeedback, setRoleModalFeedback] = useState("");
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [orders, setOrders] = useState([]);
  const [quoteDrafts, setQuoteDrafts] = useState({});
  const [inventory, setInventory] = useState([]);
  const [loadingInventory, setLoadingInventory] = useState(true);
  const [inventoryError, setInventoryError] = useState("");
  const [inventorySearch, setInventorySearch] = useState("");
  const [inventoryFilter, setInventoryFilter] = useState("Todos");
  const [movementModalOpen, setMovementModalOpen] = useState(false);
  const [movementDraft, setMovementDraft] = useState({ productId: "", movementType: "entry", quantity: "", reason: "" });
  const [movementFeedback, setMovementFeedback] = useState("");
  const [reports, setReports] = useState(null);
  const [loadingReports, setLoadingReports] = useState(false);
  const [reportsError, setReportsError] = useState("");
  const [reportStartDate, setReportStartDate] = useState("");
  const [reportEndDate, setReportEndDate] = useState("");
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [syncingOrders, setSyncingOrders] = useState(false);
  const [lastOrdersSync, setLastOrdersSync] = useState(null);
  const [orderError, setOrderError] = useState("");
  const [pageError, setPageError] = useState("");
  const [productError, setProductError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [saving, setSaving] = useState(false);
  const [rowBusyId, setRowBusyId] = useState(null);
  const [confirmation, setConfirmation] = useState(null);

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("Todos");
  const [statusFilter, setStatusFilter] = useState("Todos");
  const [productSearch, setProductSearch] = useState("");
  const [productStatusFilter, setProductStatusFilter] = useState("Todos");
  const [orderSearch, setOrderSearch] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState("Todos");

  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [userDraft, setUserDraft] = useState(emptyUserDraft);
  const [userTouched, setUserTouched] = useState({});
  const [userSubmitted, setUserSubmitted] = useState(false);
  const [userModalFeedback, setUserModalFeedback] = useState("");
  const [showUserPassword, setShowUserPassword] = useState(false);

  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [productDraft, setProductDraft] = useState(emptyProductDraft);
  const [productTouched, setProductTouched] = useState({});
  const [productSubmitted, setProductSubmitted] = useState(false);
  const [productModalFeedback, setProductModalFeedback] = useState("");
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [categoryDraft, setCategoryDraft] = useState({ name: "", description: "" });
  const [categoryFeedback, setCategoryFeedback] = useState("");

  const userValidationErrors = useMemo(() => {
    // Primero se calculan las validaciones normales del formulario.
    // No se debe leer userValidationErrors dentro de su propia inicialización.
    const errors = validateUserDraft(userDraft, editingUser);
    const normalizedEmail = userDraft.email.trim().toLowerCase();
    const emailAlreadyUsed = normalizedEmail && users.some((user) =>
      String(user.email || "").trim().toLowerCase() === normalizedEmail && user.id !== editingUser
    );

    if (!errors.email && emailAlreadyUsed) {
      errors.email = "Este correo ya está registrado en otra cuenta.";
    }

    return errors;
  }, [userDraft, editingUser, users]);
  const passwordChecks = useMemo(
    () => getPasswordChecks(userDraft.password, userDraft.firstName, userDraft.lastName),
    [userDraft.password, userDraft.firstName, userDraft.lastName]
  );
  const passwordStrength = useMemo(
    () => getPasswordStrength(passwordChecks, userDraft.password),
    [passwordChecks, userDraft.password]
  );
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

  const loadRoles = useCallback(async (activeToken) => {
    setLoadingRoles(true);
    setRolesError("");
    try {
      const data = await adminRequest("/admin/roles", activeToken);
      setRoles(Array.isArray(data.roles) ? data.roles : []);
      setPermissionCatalog(Array.isArray(data.permissions) ? data.permissions : []);
    } catch (error) {
      handleAuthError(error, setRolesError);
    } finally {
      setLoadingRoles(false);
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

  const openRoleModal = (role = null) => {
    setEditingRole(role);
    setRoleDraft(role ? {
      name: role.name || "",
      description: role.description || "",
      status: role.status || "active",
      permissionIds: Array.isArray(role.permissionIds) ? role.permissionIds.map(Number) : [],
    } : { name: "", description: "", status: "active", permissionIds: [] });
    setRoleModalFeedback("");
    setRoleModalOpen(true);
  };

  const saveRole = async (event) => {
    event.preventDefault();
    if (!token) return;
    const name = roleDraft.name.trim();
    if (name.length < 2 || name.length > 50) {
      setRoleModalFeedback("El nombre debe tener entre 2 y 50 caracteres.");
      return;
    }
    if (roleDraft.description.trim().length > 255) {
      setRoleModalFeedback("La descripción no puede superar 255 caracteres.");
      return;
    }
    setSaving(true);
    setRoleModalFeedback("");
    try {
      const payload = { name, description: roleDraft.description.trim(), status: roleDraft.status };
      if (!editingRole) payload.permissionIds = roleDraft.permissionIds;
      else if (editingRole.name !== "Administrador") payload.permissionIds = roleDraft.permissionIds;
      const saved = editingRole
        ? await adminRequest(`/admin/roles/${editingRole.id}`, token, { method: "PATCH", body: JSON.stringify(payload) })
        : await adminRequest("/admin/roles", token, { method: "POST", body: JSON.stringify(payload) });
      setRoles((current) => {
        const exists = current.some((item) => item.id === saved.id);
        return exists ? current.map((item) => item.id === saved.id ? saved : item) : [...current, saved].sort((a, b) => a.id - b.id);
      });
      setRoleModalOpen(false);
      setFeedback(`El rol ${saved.name} se ${editingRole ? "actualizó" : "creó"} correctamente en Neon.`);
      await loadRoles(token);
    } catch (error) {
      setRoleModalFeedback(error.message || "No fue posible guardar el rol.");
      if (error.status === 401 || error.status === 403) handleAuthError(error, setRoleModalFeedback);
    } finally {
      setSaving(false);
    }
  };

  const toggleRoleStatus = async (role) => {
    if (!token || role.name === "Administrador") return;
    const nextStatus = role.status === "active" ? "inactive" : "active";
    setRowBusyId(role.id);
    setRolesError("");
    try {
      const updated = await adminRequest(`/admin/roles/${role.id}`, token, { method: "PATCH", body: JSON.stringify({ status: nextStatus }) });
      setRoles((current) => current.map((item) => item.id === updated.id ? updated : item));
      setFeedback(`El rol ${role.name} ahora está ${nextStatus === "active" ? "activo" : "inactivo"}.`);
    } catch (error) {
      handleAuthError(error, setRolesError);
    } finally {
      setRowBusyId(null);
    }
  };

  const loadInventory = useCallback(async (activeToken, options = {}) => {
    const silent = options.silent === true;
    if (!silent) setLoadingInventory(true);
    try {
      const data = await adminRequest("/admin/inventory", activeToken);
      setInventory(Array.isArray(data) ? data : []);
      setInventoryError("");
    } catch (error) {
      handleAuthError(error, setInventoryError);
    } finally {
      if (!silent) setLoadingInventory(false);
    }
  }, []);

  const loadReports = useCallback(async (activeToken, startDate = reportStartDate, endDate = reportEndDate) => {
    if (!activeToken) return;
    setLoadingReports(true);
    setReportsError("");
    try {
      const params = new URLSearchParams();
      if (startDate) params.set("start_date", startDate);
      if (endDate) params.set("end_date", endDate);
      const query = params.toString();
      const data = await adminRequest(`/admin/reports${query ? `?${query}` : ""}`, activeToken);
      setReports(data);
    } catch (error) {
      handleAuthError(error, setReportsError);
    } finally {
      setLoadingReports(false);
    }
  }, [reportStartDate, reportEndDate]);

  const loadOrders = useCallback(async (activeToken, options = {}) => {
    const silent = options.silent === true;
    if (silent) setSyncingOrders(true);
    else setLoadingOrders(true);
    try {
      const data = await adminRequest("/admin/orders", activeToken);
      setOrders(Array.isArray(data) ? data : []);
      setOrderError("");
      setLastOrdersSync(new Date());
    } catch (error) {
      handleAuthError(error, setOrderError);
    } finally {
      if (silent) setSyncingOrders(false);
      else setLoadingOrders(false);
    }
  }, []);

  const updateOrderStatus = async (order, nextStatus) => {
    setRowBusyId(order.id);
    setFeedback("");
    try {
      const updated = await adminRequest(`/admin/orders/${order.id}/status`, token, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      setOrders((current) => current.map((item) => item.id === order.id ? { ...item, status: updated.status } : item));
      setFeedback(`El estado del pedido ${order.orderNumber || `#${order.id}`} se actualizó correctamente.`);
    } catch (error) {
      handleAuthError(error, setOrderError);
    } finally {
      setRowBusyId(null);
    }
  };

  const saveOrderQuote = async (order) => {
    const draft = quoteDrafts[order.id] || {};
    const total = Number(draft.total ?? order.total ?? 0);
    const depositPercent = Number(draft.depositPercent ?? order.depositPercent ?? 50);
    const quoteNotes = String(draft.quoteNotes ?? order.quoteNotes ?? "");
    if (!Number.isFinite(total) || total <= 0) {
      setOrderError("El total de la cotización debe ser mayor que cero.");
      return;
    }
    if (!Number.isFinite(depositPercent) || depositPercent <= 0 || depositPercent > 100) {
      setOrderError("El porcentaje del abono debe estar entre 1 y 100.");
      return;
    }
    setRowBusyId(order.id);
    setOrderError("");
    setFeedback("");
    try {
      await adminRequest(`/admin/orders/${order.id}/quote`, token, {
        method: "PATCH",
        body: JSON.stringify({ total, deposit_percent: depositPercent, quote_notes: quoteNotes }),
      });
      await loadOrders(token, { silent: true });
      setFeedback(`La cotización del pedido ${order.orderNumber || `#${order.id}`} se guardó correctamente.`);
    } catch (error) {
      handleAuthError(error, setOrderError);
    } finally {
      setRowBusyId(null);
    }
  };

  const reviewOrderPayment = async (order, payment, nextStatus) => {
    setRowBusyId(order.id);
    setOrderError("");
    setFeedback("");
    try {
      await adminRequest(`/admin/orders/${order.id}/payments/${payment.id}/status`, token, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      await loadOrders(token, { silent: true });
      setFeedback(nextStatus === "confirmed" ? "Abono confirmado correctamente." : "Abono rechazado correctamente.");
    } catch (error) {
      handleAuthError(error, setOrderError);
    } finally {
      setRowBusyId(null);
    }
  };

  const requestOrderRemoval = (order) => {
    setConfirmation({
      type: "order",
      id: order.id,
      name: order.orderNumber || `#${order.id}`,
    });
  };

  useEffect(() => {
    const session = getStoredSession();
    if (!session?.token) {
      setPageError("No encontramos una sesión activa. Inicia sesión con una cuenta administradora.");
      setProductError("No encontramos una sesión activa. Inicia sesión con una cuenta administradora.");
      setOrderError("No encontramos una sesión activa. Inicia sesión con una cuenta administradora.");
      setReportsError("No encontramos una sesión activa. Inicia sesión con una cuenta administradora.");
      setLoadingUsers(false);
      setLoadingProducts(false);
      setLoadingOrders(false);
      return;
    }
    setToken(session.token);
    loadUsers(session.token);
    loadRoles(session.token);
    loadProducts(session.token);
    loadOrders(session.token);
    loadInventory(session.token);
  }, [loadUsers, loadRoles, loadProducts, loadOrders, loadInventory]);

  useEffect(() => {
    if (activeItem !== "orders" || !token) return undefined;
    const refresh = () => {
      if (document.visibilityState === "visible") loadOrders(token, { silent: true });
    };
    const intervalId = window.setInterval(refresh, 15000);
    const handleVisibility = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [activeItem, token, loadOrders]);

  useEffect(() => {
    if (activeItem !== "reports" || !token) return undefined;
    loadReports(token);
    return undefined;
  }, [activeItem, token, loadReports]);

  useEffect(() => {
    if (activeItem !== "inventory" || !token) return undefined;
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") loadInventory(token, { silent: true });
    }, 15000);
    return () => window.clearInterval(intervalId);
  }, [activeItem, token, loadInventory]);

  const filteredInventory = useMemo(() => {
    const term = inventorySearch.trim().toLowerCase();
    return inventory.filter((item) => {
      const matchesText = !term || `${item.productName || ""} ${item.sku || ""} ${item.category || ""}`.toLowerCase().includes(term);
      const matchesFilter = inventoryFilter === "Todos"
        || (inventoryFilter === "Bajo" && item.lowStock)
        || (inventoryFilter === "Disponible" && !item.lowStock && Number(item.quantity) > 0)
        || (inventoryFilter === "Agotado" && Number(item.quantity) <= 0);
      return matchesText && matchesFilter;
    });
  }, [inventory, inventorySearch, inventoryFilter]);

  const inventoryLowCount = useMemo(() => inventory.filter((item) => item.lowStock).length, [inventory]);
  const inventoryOutCount = useMemo(() => inventory.filter((item) => Number(item.quantity) <= 0).length, [inventory]);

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

  const filteredOrders = useMemo(() => {
    const term = orderSearch.trim().toLowerCase();
    return orders.filter((order) => {
      const text = `${order.orderNumber || order.id} ${order.clientName || ""} ${order.clientEmail || ""}`.toLowerCase();
      return (!term || text.includes(term)) && (orderStatusFilter === "Todos" || order.status === orderStatusFilter);
    });
  }, [orders, orderSearch, orderStatusFilter]);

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
    setShowUserPassword(false);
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
    setShowUserPassword(false);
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
      const message = String(error.message || "");
      if (/email|correo|e-mail|unique|duplicad/i.test(message)) {
        setUserModalFeedback("No se pudo guardar: ese correo o dato único ya está registrado. Verifica la información e inténtalo nuevamente.");
        setUserTouched((current) => ({ ...current, email: true }));
      } else {
        handleAuthError(error, setUserModalFeedback);
      }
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

  const archiveUser = (user) => {
    setConfirmation({ type: "user", id: user.id, name: `${user.firstName} ${user.lastName}`.trim() });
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

  const archiveProduct = (product) => {
    setConfirmation({ type: "product", id: product.id, name: product.name });
  };

  const confirmRemoval = async () => {
    if (!confirmation) return;
    const { type, id, name } = confirmation;
    setRowBusyId(id);
    setFeedback("");
    try {
      const endpoint = type === "product" ? `/admin/products/${id}` : type === "order" ? `/admin/orders/${id}` : `/admin/users/${id}`;
      const result = await adminRequest(endpoint, token, { method: "DELETE" });
      if (type === "order") {
        setOrders((current) => current.filter((item) => String(item.id) !== String(id)));
      } else if (type === "product") {
        setProducts((current) => result.deleted
          ? current.filter((item) => item.id !== id)
          : current.map((item) => item.id === id ? { ...item, status: "inactive" } : item));
      } else {
        setUsers((current) => result.deleted
          ? current.filter((item) => item.id !== id)
          : current.map((item) => item.id === id ? { ...item, status: "inactive" } : item));
      }
      setFeedback(result.message || (type === "order" ? `El pedido ${name} fue eliminado correctamente.` : `${name} procesado correctamente.`));
      setConfirmation(null);
    } catch (error) {
      handleAuthError(error, setFeedback);
    } finally {
      setRowBusyId(null);
    }
  };


  const openMovementModal = (item = null, movementType = "entry") => {
    setMovementDraft({
      productId: item ? String(item.productId) : (inventory[0] ? String(inventory[0].productId) : ""),
      movementType,
      quantity: "",
      reason: "",
    });
    setMovementFeedback("");
    setMovementModalOpen(true);
  };

  const saveInventoryMovement = async (event) => {
    event.preventDefault();
    setMovementFeedback("");
    const quantity = Number(movementDraft.quantity);
    if (!movementDraft.productId) {
      setMovementFeedback("Selecciona un producto para registrar el movimiento.");
      return;
    }
    if (!Number.isFinite(quantity) || quantity <= 0) {
      setMovementFeedback("La cantidad debe ser un número mayor que cero.");
      return;
    }
    if (movementDraft.reason.trim().length > 255) {
      setMovementFeedback("El motivo no puede superar 255 caracteres.");
      return;
    }
    setSaving(true);
    try {
      const result = await adminRequest("/admin/inventory/movements", token, {
        method: "POST",
        body: JSON.stringify({
          product_id: Number(movementDraft.productId),
          movement_type: movementDraft.movementType,
          quantity,
          reason: movementDraft.reason.trim() || null,
        }),
      });
      await loadInventory(token, { silent: true });
      setMovementModalOpen(false);
      setFeedback(result.message || "El movimiento de inventario se registró correctamente.");
    } catch (error) {
      handleAuthError(error, setMovementFeedback);
    } finally {
      setSaving(false);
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
                <td><div className="flex flex-wrap gap-2"><button type="button" onClick={() => openEditUser(user)} className="de-btn de-btn-secondary">Editar</button><button type="button" onClick={() => toggleUserStatus(user)} className="de-btn de-btn-secondary" disabled={rowBusyId === user.id}>{user.status === "active" ? "Desactivar" : "Activar"}</button>{user.status === "active" && <button type="button" onClick={() => archiveUser(user)} className="de-btn de-btn-danger" disabled={rowBusyId === user.id}>Eliminar</button>}</div></td>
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
                <td>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => openEditProduct(product)}
                      className="de-btn de-btn-secondary"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleProductStatus(product)}
                      className="de-btn de-btn-secondary"
                      disabled={rowBusyId === product.id}
                    >
                      {rowBusyId === product.id
                        ? "Guardando..."
                        : product.status === "active"
                          ? "Desactivar"
                          : "Activar"}
                    </button>
                    <button
                      type="button"
                      onClick={() => archiveProduct(product)}
                      className="de-btn de-btn-danger"
                      disabled={rowBusyId === product.id}
                    >
                      Eliminar
                    </button>
                  </div>
                </td>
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

  const renderInventory = () => (
    <section className="de-panel-card">
      <div className="de-page-heading">
        <div>
          <p className="de-eyebrow">Control de existencias</p>
          <h1 className="de-page-title">Inventario</h1>
          <p className="de-page-subtitle">Consulta las cantidades disponibles y registra entradas, salidas o ajustes de productos.</p>
        </div>
        <button type="button" onClick={() => openMovementModal()} className="de-btn de-btn-primary" disabled={!inventory.length}>＋ Registrar movimiento</button>
      </div>

      {feedback && <p role="status" className="de-feedback">{feedback}</p>}
      {inventoryError && <p role="alert" className="de-feedback">{inventoryError} {!token && <button type="button" onClick={() => navigate("/login", { replace: true })}>Iniciar sesión</button>}</p>}

      <div className="de-stats-grid" style={{ marginBottom: 20 }}>
        <StatCard label="Productos controlados" value={inventory.length} detail="Registros de inventario" icon="▥" />
        <StatCard label="Existencias bajas" value={inventoryLowCount} detail="Igual o por debajo del mínimo" icon="!" />
        <StatCard label="Agotados" value={inventoryOutCount} detail="Sin unidades disponibles" icon="◷" />
        <StatCard label="Productos disponibles" value={inventory.filter((item) => Number(item.quantity) > 0).length} detail="Con existencias mayores a cero" icon="✓" />
      </div>

      <div className="de-toolbar">
        <div className="de-toolbar-left">
          <input className="de-search" type="search" value={inventorySearch} onChange={(event) => setInventorySearch(event.target.value)} placeholder="Buscar producto, SKU o categoría…" aria-label="Buscar en inventario" />
          <select className="de-select" value={inventoryFilter} onChange={(event) => setInventoryFilter(event.target.value)} aria-label="Filtrar inventario">
            <option value="Todos">Todos los niveles</option>
            <option value="Bajo">Existencias bajas</option>
            <option value="Agotado">Agotados</option>
            <option value="Disponible">Disponibles</option>
          </select>
        </div>
        <span className="de-card-description">Mostrando {filteredInventory.length} de {inventory.length} productos</span>
      </div>

      {loadingInventory ? <p className="de-empty">Cargando inventario desde Neon...</p> : inventoryError ? <p className="de-empty">No fue posible consultar el inventario. Revisa el mensaje anterior.</p> : (
        <div className="de-table-wrap">
          <table className="de-table">
            <thead><tr><th>Producto</th><th>SKU</th><th>Categoría</th><th>Existencias</th><th>Mínimo</th><th>Estado</th><th>Última actualización</th><th>Acciones</th></tr></thead>
            <tbody>
              {filteredInventory.map((item) => (
                <tr key={item.productId}>
                  <td className="de-table-primary"><strong>{item.productName}</strong><small style={{ display: "block", opacity: .7 }}>{item.productStatus === "inactive" ? "Producto inactivo" : "Producto activo"}</small></td>
                  <td>{item.sku || "—"}</td>
                  <td>{item.category || "Sin categoría"}</td>
                  <td><strong style={{ color: item.lowStock ? "#b4534b" : "#397653" }}>{Number(item.quantity).toLocaleString("es-CO")} {item.unit}</strong></td>
                  <td>{Number(item.minimumQuantity).toLocaleString("es-CO")} {item.unit}</td>
                  <td><span className={`de-badge ${Number(item.quantity) <= 0 ? "de-badge-inactive" : item.lowStock ? "de-badge-progress" : "de-badge-active"}`}>{Number(item.quantity) <= 0 ? "Agotado" : item.lowStock ? "Stock bajo" : "Disponible"}</span></td>
                  <td>{item.updatedAt ? new Date(item.updatedAt).toLocaleString("es-CO", { dateStyle: "short", timeStyle: "short" }) : "—"}</td>
                  <td><div className="flex flex-wrap gap-2">
                    <button type="button" className="de-btn de-btn-secondary" onClick={() => openMovementModal(item, "entry")}>＋ Entrada</button>
                    <button type="button" className="de-btn de-btn-secondary" onClick={() => openMovementModal(item, "exit")}>− Salida</button>
                    <button type="button" className="de-btn de-btn-secondary" onClick={() => openMovementModal(item, "adjustment")}>Ajustar</button>
                  </div></td>
                </tr>
              ))}
              {!filteredInventory.length && <tr><td colSpan="8" className="de-empty">{inventory.length ? "No hay productos que coincidan con la búsqueda o el filtro." : "Todavía no hay productos con registros de inventario. Crea productos desde el apartado Productos y aparecerán aquí."}</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3" style={{ marginTop: 18 }}>
        <p className="de-notice" style={{ margin: 0 }}>Los cambios actualizan la tabla inventory y quedan registrados en inventory_movements en Neon. La lista se actualiza automáticamente cada 15 segundos.</p>
        <button type="button" onClick={() => loadInventory(token)} className="de-btn de-btn-secondary" disabled={loadingInventory || !token}>{loadingInventory ? "Actualizando..." : "↻ Actualizar inventario"}</button>
      </div>
    </section>
  );

  const renderRoles = () => {
    const groupedPermissions = permissionCatalog.reduce((groups, permission) => {
      const key = permission.module || "general";
      if (!groups[key]) groups[key] = [];
      groups[key].push(permission);
      return groups;
    }, {});
    const moduleLabels = { dashboard: "Panel principal", users: "Usuarios", roles: "Roles", permissions: "Permisos", clients: "Clientes", products: "Productos", services: "Servicios", orders: "Pedidos", inventory: "Inventario", reports: "Reportes", catalog: "Catálogo", profile: "Perfil" };
    return (
      <section>
        <div className="de-page-heading" style={{ alignItems: "center", gap: 16, flexWrap: "wrap" }}>
          <div><p className="de-eyebrow">Control de acceso</p><h1 className="de-page-title">Roles y permisos</h1><p className="de-page-subtitle">Administra los perfiles de acceso y define qué operaciones puede realizar cada tipo de usuario.</p></div>
          <div className="flex flex-wrap gap-2"><button type="button" className="de-btn de-btn-secondary" onClick={() => loadRoles(token)} disabled={loadingRoles || !token}>{loadingRoles ? "Actualizando..." : "↻ Actualizar"}</button><button type="button" className="de-btn de-btn-primary" onClick={() => openRoleModal()} disabled={!token}>＋ Crear rol</button></div>
        </div>
        {rolesError && <p role="alert" className="de-feedback">{rolesError}</p>}
        {feedback && <p role="status" className="de-feedback">{feedback}</p>}
        <div className="de-feature-grid" style={{ marginBottom: 22 }}>
          <StatCard label="Roles registrados" value={roles.length} detail="Perfiles configurados" icon="♧" />
          <StatCard label="Roles activos" value={roles.filter((role) => role.status === "active").length} detail="Disponibles para asignación" icon="✓" />
          <StatCard label="Permisos disponibles" value={permissionCatalog.length} detail="Acciones del sistema" icon="▤" />
        </div>
        <div className="de-panel-card">
          <div className="de-card-heading"><div><h2 className="de-card-title">Roles del sistema</h2><p className="de-card-description">Los cambios se guardan directamente en PostgreSQL (Neon).</p></div></div>
          {loadingRoles && !roles.length ? <p className="de-empty">Cargando roles y permisos...</p> : (
            <div className="de-feature-grid">
              {roles.map((role) => (
                <article className="de-panel-card" key={role.id} style={{ border: "1px solid #eadde0", minWidth: 0 }}>
                  <div className="flex items-start justify-between gap-3"><span className="de-stat-icon">{role.name === "Administrador" ? "♛" : role.name === "Empleado" ? "♙" : role.name === "Cliente" ? "♡" : "♧"}</span><span className={`de-badge ${role.status === "active" ? "de-badge-active" : "de-badge-inactive"}`}>{role.status === "active" ? "Activo" : "Inactivo"}</span></div>
                  <h3 className="de-card-title" style={{ marginTop: 14 }}>{role.name}</h3>
                  <p className="de-card-description" style={{ lineHeight: 1.7, minHeight: 48 }}>{role.description || "Sin descripción."}</p>
                  <div className="flex flex-wrap gap-3" style={{ margin: "12px 0", color: "#765e60", fontSize: 13 }}><span><strong>{role.permissions?.length || 0}</strong> permisos</span><span><strong>{role.userCount || 0}</strong> usuarios</span></div>
                  <div className="flex flex-wrap gap-2"><button type="button" className="de-btn de-btn-secondary" onClick={() => openRoleModal(role)}>Configurar</button>{role.name !== "Administrador" && <button type="button" className="de-btn de-btn-secondary" onClick={() => toggleRoleStatus(role)} disabled={rowBusyId === role.id}>{rowBusyId === role.id ? "Guardando..." : role.status === "active" ? "Desactivar" : "Activar"}</button>}</div>
                </article>
              ))}
              {!roles.length && <p className="de-empty">No hay roles registrados en Neon. Ejecuta primero el script de datos iniciales de roles y permisos.</p>}
            </div>
          )}
        </div>
        <div className="de-panel-card" style={{ marginTop: 20 }}>
          <div className="de-card-heading"><div><h2 className="de-card-title">Catálogo de permisos</h2><p className="de-card-description">Permisos definidos en la base de datos y agrupados por módulo.</p></div></div>
          {Object.entries(groupedPermissions).length ? Object.entries(groupedPermissions).map(([module, permissions]) => (
            <div key={module} style={{ marginTop: 18 }}><h3 className="de-card-title" style={{ fontSize: 15, marginBottom: 8 }}>{moduleLabels[module] || module}</h3><div className="de-table-wrap"><table className="de-table"><thead><tr><th>Permiso</th><th>Código</th><th>Descripción</th></tr></thead><tbody>{permissions.map((permission) => <tr key={permission.id}><td className="de-table-primary">{permission.action}</td><td><code>{permission.code}</code></td><td>{permission.description || "—"}</td></tr>)}</tbody></table></div></div>
          )) : <p className="de-empty">No se encontraron permisos en el catálogo.</p>}
        </div>
      </section>
    );
  };

  const renderOrders = () => {
    const statusLabels = {
      pending: "Pendiente", confirmed: "Confirmado", preparing: "En preparación",
      ready: "Listo para entregar", delivered: "Entregado", cancelled: "Cancelado",
    };
    const statusColors = {
      pending: { bg: "#fff4df", color: "#9a6416", border: "#f3d59b" },
      confirmed: { bg: "#eaf2ff", color: "#315f9c", border: "#cbdcf7" },
      preparing: { bg: "#f5edff", color: "#7650a5", border: "#dfcff5" },
      ready: { bg: "#e8f7f0", color: "#267653", border: "#c4e8d6" },
      delivered: { bg: "#e7f5eb", color: "#287044", border: "#c5e5ce" },
      cancelled: { bg: "#fff0ef", color: "#a74740", border: "#f0cfcc" },
    };
    const money = (value) => new Intl.NumberFormat("es-CO", {
      style: "currency", currency: "COP", maximumFractionDigits: 0,
    }).format(Number(value || 0));
    const date = (value) => value ? new Date(value).toLocaleString("es-CO", {
      dateStyle: "medium", timeStyle: "short",
    }) : "Sin fecha";
    const count = (status) => orders.filter((order) => order.status === status).length;

    return (
      <section className="de-panel-card">
        <div className="de-page-heading" style={{ alignItems: "center", gap: 16, flexWrap: "wrap" }}>
          <div>
            <p className="de-eyebrow">Ventas y solicitudes</p>
            <h1 className="de-page-title">Gestión de pedidos</h1>
            <p className="de-page-subtitle">Supervisa las solicitudes de tus clientes y actualiza su avance desde un solo lugar.</p>
          </div>
          <button type="button" onClick={() => loadOrders(token)} className="de-btn de-btn-secondary" disabled={loadingOrders || syncingOrders || !token}>
            {loadingOrders || syncingOrders ? "Sincronizando..." : "↻ Actualizar pedidos"}
          </button>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10, padding: "12px 15px", margin: "4px 0 20px", borderRadius: 14, background: "#f7f3ef", border: "1px solid #eee3da" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
            <span style={{ width: 9, height: 9, borderRadius: "50%", background: syncingOrders ? "#d69a36" : "#3b9b70", boxShadow: "0 0 0 4px rgba(59,155,112,.12)" }} />
            <strong style={{ fontSize: 13, color: "#59483f" }}>{syncingOrders ? "Comprobando nuevos pedidos..." : "Actualización automática activa"}</strong>
          </div>
          <span style={{ fontSize: 12, color: "#89796f" }}>
            {lastOrdersSync ? `Última sincronización: ${lastOrdersSync.toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}` : "Esperando primera sincronización"}
            {" · "}cada 15 segundos
          </span>
        </div>

        {feedback && <p role="status" className="de-feedback">{feedback}</p>}
        {orderError && <p role="alert" className="de-feedback">{orderError} {!token && <button type="button" onClick={() => navigate("/login", { replace: true })}>Iniciar sesión</button>}</p>}

        <div className="de-stats-grid" style={{ marginBottom: 20 }}>
          <StatCard label="Todos los pedidos" value={orders.length} detail="Solicitudes registradas" icon="▤" />
          <StatCard label="Pendientes" value={count("pending")} detail="Requieren revisión" icon="◷" />
          <StatCard label="En preparación" value={count("preparing") + count("confirmed")} detail="En proceso de atención" icon="✿" />
          <StatCard label="Listos / entregados" value={count("ready") + count("delivered")} detail="Pedidos listos o completados" icon="✓" />
        </div>

        <div className="de-toolbar" style={{ alignItems: "center", flexWrap: "wrap", gap: 12 }}>
          <div className="de-toolbar-left" style={{ flex: "1 1 420px", flexWrap: "wrap" }}>
            <input className="de-search" type="search" value={orderSearch} onChange={(e) => setOrderSearch(e.target.value)} placeholder="Buscar por número, cliente o correo..." aria-label="Buscar pedidos" />
            <select className="de-select" value={orderStatusFilter} onChange={(e) => setOrderStatusFilter(e.target.value)} aria-label="Filtrar pedidos por estado">
              <option value="Todos">Todos los estados</option>
              <option value="pending">Pendientes</option><option value="confirmed">Confirmados</option>
              <option value="preparing">En preparación</option><option value="ready">Listos para entregar</option>
              <option value="delivered">Entregados</option><option value="cancelled">Cancelados</option>
            </select>
          </div>
          <span className="de-card-description">Mostrando {filteredOrders.length} de {orders.length} pedidos</span>
        </div>

        {loadingOrders ? <p className="de-empty">Cargando pedidos desde Neon...</p> : orderError ? (
          <p className="de-empty">No fue posible consultar los pedidos. Revisa el mensaje anterior.</p>
        ) : filteredOrders.length ? (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 340px), 1fr))", gap: 16, marginTop: 18 }}>
            {filteredOrders.map((order) => {
              const colors = statusColors[order.status] || statusColors.pending;
              const lines = [
                ...(order.items || []).map((item) => ({ ...item, kind: "Producto" })),
                ...(order.services || []).map((item) => ({ ...item, kind: "Servicio" })),
              ];
              return (
                <article key={order.id} style={{ minWidth: 0, padding: 18, borderRadius: 18, background: "#fff", border: "1px solid #eee3dc", boxShadow: "0 5px 18px rgba(92,61,45,.055)", display: "flex", flexDirection: "column", gap: 13 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
                    <div>
                      <span style={{ fontSize: 11, color: "#a17b69", textTransform: "uppercase", letterSpacing: ".08em", fontWeight: 700 }}>Pedido</span>
                      <h3 style={{ margin: "3px 0 0", color: "#49382f", fontSize: 19, fontWeight: 750 }}>{order.orderNumber || `#${order.id}`}</h3>
                    </div>
                    <span style={{ display: "inline-flex", alignItems: "center", borderRadius: 999, padding: "6px 10px", fontSize: 11, fontWeight: 700, color: colors.color, background: colors.bg, border: `1px solid ${colors.border}`, whiteSpace: "nowrap" }}>
                      {statusLabels[order.status] || order.status}
                    </span>
                  </div>

                  <div style={{ padding: 12, borderRadius: 12, background: "#fbf8f5" }}>
                    <strong style={{ display: "block", color: "#514137", fontSize: 14 }}>{order.clientName || "Cliente"}</strong>
                    <span style={{ display: "block", color: "#89796f", fontSize: 12, marginTop: 3 }}>{order.clientEmail || "Sin correo registrado"}</span>
                    {order.clientPhone && <span style={{ display: "block", color: "#89796f", fontSize: 12, marginTop: 2 }}>{order.clientPhone}</span>}
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                    <div><span style={{ display: "block", fontSize: 11, color: "#9a887e" }}>Fecha de solicitud</span><strong style={{ display: "block", fontSize: 12, color: "#59483f", marginTop: 3 }}>{date(order.orderedAt)}</strong></div>
                    <div><span style={{ display: "block", fontSize: 11, color: "#9a887e" }}>Fecha de entrega</span><strong style={{ display: "block", fontSize: 12, color: "#59483f", marginTop: 3 }}>{date(order.expectedAt)}</strong></div>
                  </div>

                  <div>
                    <strong style={{ display: "block", fontSize: 12, color: "#6a5145", marginBottom: 7 }}>Detalle del pedido</strong>
                    {lines.length ? <div style={{ display: "grid", gap: 6 }}>
                      {lines.map((line, index) => <div key={`${line.kind}-${index}`} style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 12, color: "#6f6057" }}>
                        <span>{line.quantity} × {line.name} <small style={{ color: "#a08d82" }}>({line.kind.toLowerCase()})</small></span>
                        <strong style={{ whiteSpace: "nowrap", color: "#59483f" }}>{money(line.subtotal || 0)}</strong>
                      </div>)}
                    </div> : <p style={{ margin: 0, fontSize: 12, color: "#9a887e" }}>Solicitud pendiente de cotización o sin productos detallados.</p>}
                    {order.notes && <p style={{ margin: "9px 0 0", padding: "8px 10px", borderRadius: 9, background: "#fff8ed", color: "#806447", fontSize: 12 }}>Nota: {order.notes}</p>}
                  </div>

                  <div style={{ padding: 13, borderRadius: 12, background: "#fffaf6", border: "1px solid #eee1d8", display: "grid", gap: 9 }}>
                    <strong style={{ color: "#60483d", fontSize: 13 }}>Cotización</strong>
                    <label style={{ display: "grid", gap: 4, fontSize: 11, color: "#8b786d" }}>Total cotizado
                      <input className="de-input" type="number" min="1" step="0.01" value={quoteDrafts[order.id]?.total ?? (order.quoteStatus === "sent" ? order.total : "")} placeholder="Ingresa el total" onChange={(e) => setQuoteDrafts((current) => ({ ...current, [order.id]: { ...current[order.id], total: e.target.value } }))} />
                    </label>
                    <label style={{ display: "grid", gap: 4, fontSize: 11, color: "#8b786d" }}>Porcentaje de abono (informativo)
                      <input className="de-input" type="number" min="1" max="100" step="1" value={quoteDrafts[order.id]?.depositPercent ?? order.depositPercent ?? 50} onChange={(e) => setQuoteDrafts((current) => ({ ...current, [order.id]: { ...current[order.id], depositPercent: e.target.value } }))} />
                    </label>
                    <label style={{ display: "grid", gap: 4, fontSize: 11, color: "#8b786d" }}>Notas para la cotización
                      <textarea className="de-input" rows="2" value={quoteDrafts[order.id]?.quoteNotes ?? order.quoteNotes ?? ""} onChange={(e) => setQuoteDrafts((current) => ({ ...current, [order.id]: { ...current[order.id], quoteNotes: e.target.value } }))} placeholder="Detalles o condiciones de la cotización" />
                    </label>
                    <button type="button" className="de-btn de-btn-secondary" onClick={() => saveOrderQuote(order)} disabled={rowBusyId === order.id}>
                      {order.quoteStatus === "sent" ? "Actualizar cotización" : "Guardar y enviar cotización"}
                    </button>
                    <small style={{ color: "#8b786d" }}>Estado: {order.quoteStatus === "sent" ? "Cotización enviada" : "Pendiente de cotización"}</small>
                  </div>

                  <div style={{ padding: 13, borderRadius: 12, background: "#f8f6fb", border: "1px solid #e8e0ef", display: "grid", gap: 7 }}>
                    <strong style={{ color: "#60483d", fontSize: 13 }}>Resumen de pagos</strong>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, fontSize: 12 }}>
                      <span>Total pagado y confirmado</span><strong>{money(order.totalPaid)}</strong>
                      <span>Abonos en revisión</span><strong>{money(order.pendingTotal)}</strong>
                      <span>Saldo pendiente</span><strong style={{ color: order.balance > 0 ? "#a74740" : "#267653" }}>{money(order.balance)}</strong>
                    </div>
                    <strong style={{ fontSize: 12, color: order.fullyPaid ? "#267653" : "#9a6416" }}>{order.fullyPaid ? "Pago total confirmado" : "Pago incompleto"}</strong>
                    {(order.pendingPayments || []).length > 0 ? order.pendingPayments.map((payment) => (
                      <div key={payment.id} style={{ padding: 9, borderRadius: 9, background: "#fff", border: "1px solid #e9e0eb", display: "grid", gap: 5 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 12 }}><strong>{money(payment.amount)}</strong><span>{payment.paymentMethod || "Método no indicado"}</span></div>
                        <small style={{ color: "#806f83" }}>Referencia: {payment.reference || "Sin referencia"} · {payment.notes || "Sin notas"}</small>
                        <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
                          <button type="button" className="de-btn de-btn-secondary" disabled={rowBusyId === order.id} onClick={() => reviewOrderPayment(order, payment, "confirmed")}>Confirmar abono</button>
                          <button type="button" className="de-btn de-btn-danger" disabled={rowBusyId === order.id} onClick={() => reviewOrderPayment(order, payment, "rejected")}>Rechazar</button>
                        </div>
                      </div>
                    )) : <small style={{ color: "#8b786d" }}>No hay abonos pendientes de revisión.</small>}
                  </div>

                  <div style={{ marginTop: "auto", paddingTop: 12, borderTop: "1px solid #f0e8e2", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                    <div><span style={{ display: "block", fontSize: 11, color: "#9a887e" }}>Total</span><strong style={{ display: "block", fontSize: 20, color: "#9b5d65", marginTop: 2 }}>{money(order.total)}</strong></div>
                    <div style={{ minWidth: 150, flex: "0 1 180px" }}>
                      <label htmlFor={`order-status-${order.id}`} style={{ display: "block", fontSize: 11, color: "#8b786d", marginBottom: 5 }}>Actualizar estado</label>
                      <select id={`order-status-${order.id}`} className="de-select" style={{ width: "100%", minWidth: 0, fontSize: 12 }} value={order.status} disabled={rowBusyId === order.id} onChange={(e) => updateOrderStatus(order, e.target.value)}>
                        <option value="pending">Pendiente</option><option value="confirmed">Confirmado</option>
                        <option value="preparing" disabled={!order.fullyPaid}>En preparación</option><option value="ready" disabled={!order.fullyPaid}>Listo para entregar</option>
                        <option value="delivered" disabled={!order.fullyPaid}>Entregado</option><option value="cancelled">Cancelado</option>
                      </select>
                      {rowBusyId === order.id && <small style={{ display: "block", marginTop: 4, color: "#9b5d65" }}>Guardando cambio...</small>}
                      <button
                        type="button"
                        className="de-btn de-btn-danger"
                        style={{ width: "100%", marginTop: 9, justifyContent: "center" }}
                        onClick={() => requestOrderRemoval(order)}
                        disabled={rowBusyId === order.id}
                      >
                        {rowBusyId === order.id ? "Procesando..." : "Eliminar pedido"}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div style={{ textAlign: "center", padding: "42px 18px", marginTop: 18, borderRadius: 16, background: "#fbf8f5", border: "1px dashed #e7d8ce" }}>
            <div style={{ fontSize: 34, marginBottom: 8 }}>♡</div>
            <strong style={{ display: "block", color: "#604b40" }}>{orders.length ? "No encontramos pedidos con esos filtros" : "Todavía no hay pedidos"}</strong>
            <p style={{ color: "#97877d", fontSize: 13, margin: "6px 0 0" }}>{orders.length ? "Prueba con otro nombre o estado." : "Cuando un cliente envíe una solicitud, aparecerá aquí automáticamente."}</p>
          </div>
        )}

        <p className="de-notice" style={{ marginTop: 18 }}>Los pedidos se consultan desde PostgreSQL en Neon. Esta pantalla comprueba nuevos pedidos automáticamente cada 15 segundos mientras está abierta.</p>
      </section>
    );
  };

  const renderReports = () => {
    const money = (value) => new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(Number(value || 0));
    const statusLabels = { pending: "Pendientes", confirmed: "Confirmados", preparing: "En preparación", ready: "Listos", delivered: "Entregados", cancelled: "Cancelados" };
    const movementLabels = { entry: "Entrada", exit: "Salida", adjustment: "Ajuste" };
    const summary = reports?.summary || {};
    const maxDaily = Math.max(1, ...(reports?.dailySales || []).map((item) => Number(item.amount || 0)));
    const exportCsv = () => {
      if (!reports) {
        setReportsError("Primero debes cargar los reportes para poder exportarlos.");
        return;
      }

      try {
        const rows = [
          ["Reporte", "Dato", "Valor"],
          ["Ventas", "Ventas entregadas", summary.totalSales ?? 0],
          ["Ventas", "Pedidos entregados", summary.deliveredOrders ?? 0],
          ["Ventas", "Ticket promedio", summary.averageTicket ?? 0],
          ...(reports.ordersByStatus || []).map((item) => ["Pedidos", statusLabels[item.status] || item.status, item.total ?? 0]),
          ...(reports.dailySales || []).map((item) => ["Ventas por día", item.date, item.amount ?? 0]),
          ...(reports.topProducts || []).map((item) => ["Productos", item.productName, item.quantitySold ?? 0]),
          ...(reports.movementSummary || []).map((item) => ["Inventario", movementLabels[item.type] || item.type, item.total ?? 0]),
          ...(reports.recentMovements || []).map((item) => [
            "Movimiento reciente",
            `${item.productName || "Producto"} - ${movementLabels[item.type] || item.type} - ${item.createdAt || ""}`,
            item.quantity ?? 0,
          ]),
        ];

        const escapeCsvCell = (cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`;
        const csv = rows.map((row) => row.map(escapeCsvCell).join(";")).join("\r\n");
        const blob = new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `reportes-dulce-encanto-${new Date().toISOString().slice(0, 10)}.csv`;
        link.style.display = "none";
        document.body.appendChild(link);
        link.click();
        link.remove();
        // No revocar la URL en el mismo instante: algunos navegadores aún están iniciando la descarga.
        window.setTimeout(() => URL.revokeObjectURL(url), 1500);
        setReportsError("");
      } catch (error) {
        console.error("Error al exportar el CSV:", error);
        setReportsError("No se pudo generar el archivo CSV. Intenta nuevamente.");
      }
    };

    return (
      <section className="de-panel-card">
        <div className="de-page-heading" style={{ alignItems: "center", flexWrap: "wrap", gap: 14 }}>
          <div><p className="de-eyebrow">Indicadores del negocio</p><h1 className="de-page-title">Reportes</h1><p className="de-page-subtitle">Consulta ventas, pedidos, productos destacados y movimientos de inventario guardados en Neon.</p></div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="de-btn de-btn-secondary" onClick={() => loadReports(token)} disabled={loadingReports || !token}>{loadingReports ? "Actualizando..." : "↻ Actualizar"}</button>
            <button type="button" className="de-btn de-btn-primary" onClick={exportCsv} disabled={!reports}>↓ Exportar CSV</button>
          </div>
        </div>

        <div className="de-toolbar" style={{ alignItems: "end", flexWrap: "wrap", marginBottom: 18 }}>
          <div className="de-toolbar-left" style={{ flexWrap: "wrap", alignItems: "end" }}>
            <label className="de-form-field" style={{ minWidth: 170 }}>Desde<input className="de-input" type="date" value={reportStartDate} max={reportEndDate || undefined} onChange={(event) => setReportStartDate(event.target.value)} /></label>
            <label className="de-form-field" style={{ minWidth: 170 }}>Hasta<input className="de-input" type="date" value={reportEndDate} min={reportStartDate || undefined} onChange={(event) => setReportEndDate(event.target.value)} /></label>
            <button type="button" className="de-btn de-btn-primary" onClick={() => loadReports(token, reportStartDate, reportEndDate)} disabled={loadingReports || (reportStartDate && reportEndDate && reportStartDate > reportEndDate)}>Aplicar período</button>
            <button type="button" className="de-btn de-btn-secondary" onClick={() => { setReportStartDate(""); setReportEndDate(""); loadReports(token, "", ""); }} disabled={loadingReports}>Todo el período</button>
          </div>
          <span className="de-card-description">{reportStartDate || reportEndDate ? `${reportStartDate || "Inicio"} — ${reportEndDate || "Hoy"}` : "Todo el historial registrado"}</span>
        </div>

        {reportsError && <p role="alert" className="de-feedback">{reportsError} {!token && <button type="button" onClick={() => navigate("/login", { replace: true })}>Iniciar sesión</button>}</p>}
        {loadingReports && !reports ? <p className="de-empty">Consultando reportes desde Neon...</p> : null}
        {reports && <>
          <div className="de-stats-grid" style={{ marginBottom: 22 }}>
            <StatCard label="Ventas entregadas" value={money(summary.totalSales)} detail="Total de pedidos entregados" icon="$" />
            <StatCard label="Pedidos registrados" value={summary.totalOrders ?? 0} detail="Incluye todos los estados" icon="▤" />
            <StatCard label="Pedidos entregados" value={summary.deliveredOrders ?? 0} detail="Ventas completadas" icon="✓" />
            <StatCard label="Ticket promedio" value={money(summary.averageTicket)} detail="Promedio por pedido entregado" icon="◉" />
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4" style={{ marginBottom: 18 }}>
            <article className="de-panel-card" style={{ boxShadow: "none", border: "1px solid #eee3da" }}>
              <div className="de-card-heading"><div><h2 className="de-card-title">Pedidos por estado</h2><p className="de-card-description">Distribución de solicitudes del período</p></div></div>
              {(reports.ordersByStatus || []).length ? <div style={{ display: "grid", gap: 13, marginTop: 14 }}>
                {reports.ordersByStatus.map((item) => { const max = Math.max(1, ...reports.ordersByStatus.map((entry) => Number(entry.total))); return <div key={item.status}><div style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 13, color: "#604b40", marginBottom: 5 }}><span>{statusLabels[item.status] || item.status}</span><strong>{item.total}</strong></div><div style={{ height: 9, background: "#f4ece6", borderRadius: 99, overflow: "hidden" }}><div style={{ width: `${Number(item.total) / max * 100}%`, height: "100%", background: "#c77b87", borderRadius: 99 }} /></div></div>; })}
              </div> : <p className="de-empty">No hay pedidos para este período.</p>}
            </article>
            <article className="de-panel-card" style={{ boxShadow: "none", border: "1px solid #eee3da" }}>
              <div className="de-card-heading"><div><h2 className="de-card-title">Ventas por día</h2><p className="de-card-description">Importes de pedidos entregados</p></div></div>
              {(reports.dailySales || []).length ? <div style={{ display: "grid", gap: 10, marginTop: 14 }}>
                {reports.dailySales.slice(0, 10).map((item) => <div key={item.date} style={{ display: "grid", gridTemplateColumns: "88px 1fr auto", alignItems: "center", gap: 10, fontSize: 12 }}><span style={{ color: "#806f65" }}>{new Date(`${item.date}T12:00:00`).toLocaleDateString("es-CO", { day: "2-digit", month: "short" })}</span><div style={{ height: 10, background: "#f4ece6", borderRadius: 99, overflow: "hidden" }}><div style={{ width: `${Number(item.amount) / maxDaily * 100}%`, height: "100%", background: "#8dba9c", borderRadius: 99 }} /></div><strong style={{ color: "#604b40", whiteSpace: "nowrap" }}>{money(item.amount)}</strong></div>)}
              </div> : <p className="de-empty">No hay ventas entregadas en este período.</p>}
            </article>
          </div>

          <article className="de-panel-card" style={{ boxShadow: "none", border: "1px solid #eee3da", marginBottom: 18 }}>
            <div className="de-card-heading"><div><h2 className="de-card-title">Productos más solicitados</h2><p className="de-card-description">Unidades vendidas en pedidos no cancelados</p></div></div>
            <div className="de-table-wrap"><table className="de-table"><thead><tr><th>Producto</th><th>Unidades solicitadas</th><th>Ingresos asociados</th></tr></thead><tbody>
              {(reports.topProducts || []).map((item) => <tr key={item.productId}><td className="de-table-primary"><strong>{item.productName}</strong></td><td>{Number(item.quantitySold).toLocaleString("es-CO")}</td><td>{money(item.revenue)}</td></tr>)}
              {!(reports.topProducts || []).length && <tr><td colSpan="3" className="de-empty">Todavía no hay productos solicitados en este período.</td></tr>}
            </tbody></table></div>
          </article>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <article className="de-panel-card" style={{ boxShadow: "none", border: "1px solid #eee3da" }}>
              <div className="de-card-heading"><div><h2 className="de-card-title">Movimientos de inventario</h2><p className="de-card-description">Entradas, salidas y ajustes registrados</p></div></div>
              <div className="de-stats-grid" style={{ gridTemplateColumns: "repeat(3,minmax(0,1fr))", marginTop: 14 }}>
                {(["entry", "exit", "adjustment"]).map((type) => { const item = (reports.movementSummary || []).find((row) => row.type === type); return <div key={type} style={{ padding: 12, borderRadius: 12, background: "#fbf7f3" }}><p className="de-stat-label">{movementLabels[type]}</p><strong style={{ color: "#604b40", fontSize: 22 }}>{item?.total || 0}</strong><p className="de-stat-detail">{Number(item?.quantity || 0).toLocaleString("es-CO")} unidades</p></div>; })}
              </div>
            </article>
            <article className="de-panel-card" style={{ boxShadow: "none", border: "1px solid #eee3da" }}>
              <div className="de-card-heading"><div><h2 className="de-card-title">Últimos movimientos</h2><p className="de-card-description">Hasta 30 registros del período</p></div></div>
              <div className="de-table-wrap"><table className="de-table"><thead><tr><th>Fecha</th><th>Producto</th><th>Movimiento</th><th>Cantidad</th></tr></thead><tbody>
                {(reports.recentMovements || []).map((item) => <tr key={item.id}><td>{item.createdAt ? new Date(item.createdAt).toLocaleString("es-CO", { dateStyle: "short", timeStyle: "short" }) : "—"}</td><td>{item.productName}</td><td>{movementLabels[item.type] || item.type}</td><td>{Number(item.quantity).toLocaleString("es-CO")}</td></tr>)}
                {!(reports.recentMovements || []).length && <tr><td colSpan="4" className="de-empty">No hay movimientos de inventario en este período.</td></tr>}
              </tbody></table></div>
            </article>
          </div>
        </>}
      </section>
    );
  };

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
      {activeItem === "orders" && renderOrders()}
      {activeItem === "inventory" && renderInventory()}
      {activeItem === "reports" && renderReports()}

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
              {renderUserField("Correo electrónico", "email", { type: "email", maxLength: 254, autoComplete: "off", placeholder: "ejemplo@correo.com" })}
              <div style={{ gridColumn: "1 / -1" }}>
                <label className="de-form-field">
                  {editingUser ? "Nueva contraseña (opcional)" : "Contraseña inicial"}
                  <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
                    <input
                      className={inputClass(userFieldError("password"))}
                      style={{ width: "100%", paddingRight: 76 }}
                      type={showUserPassword ? "text" : "password"}
                      value={userDraft.password}
                      onChange={(event) => updateUserDraft("password", event.target.value)}
                      minLength={10}
                      maxLength={64}
                      autoComplete="new-password"
                      placeholder={editingUser ? "Vacío para conservar la actual" : "Crea una contraseña segura"}
                      disabled={saving}
                      aria-describedby="admin-password-help"
                    />
                    <button
                      type="button"
                      onClick={() => setShowUserPassword((visible) => !visible)}
                      disabled={saving}
                      aria-label={showUserPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                      style={{ position: "absolute", right: 10, border: 0, background: "transparent", color: "#9b5d65", fontSize: 12, fontWeight: 700, cursor: "pointer" }}
                    >
                      {showUserPassword ? "Ocultar" : "Mostrar"}
                    </button>
                  </div>
                </label>
                {(!editingUser || userDraft.password) ? (
                  <div id="admin-password-help" style={{ marginTop: 12, padding: 14, border: "1px solid #f0dce0", borderRadius: 12, background: "#fffafb" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 8 }}>
                      <strong style={{ color: "#68434a", fontSize: 13 }}>Seguridad de la contraseña</strong>
                      <span style={{ color: passwordStrength.color, fontSize: 12, fontWeight: 800 }}>{passwordStrength.label}</span>
                    </div>
                    <div style={{ height: 7, borderRadius: 99, overflow: "hidden", background: "#f0e5e7", marginBottom: 12 }}>
                      <div style={{ width: passwordStrength.width, height: "100%", borderRadius: 99, background: passwordStrength.color, transition: "width .2s ease, background .2s ease" }} />
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "7px 12px" }}>
                      {passwordChecks.map((check) => (
                        <div key={check.id} style={{ display: "flex", alignItems: "center", gap: 7, color: check.valid ? "#39845a" : "#927f83", fontSize: 12 }}>
                          <span aria-hidden="true" style={{ width: 17, height: 17, flex: "0 0 17px", display: "grid", placeItems: "center", borderRadius: "50%", background: check.valid ? "#e5f4e9" : "#f3edef", fontWeight: 800 }}>{check.valid ? "✓" : "·"}</span>
                          {check.label}
                        </div>
                      ))}
                    </div>
                    {userFieldError("password") && <small style={{ display: "block", marginTop: 10, color: "#b42318" }}>{userFieldError("password")}</small>}
                  </div>
                ) : (
                  <small style={{ display: "block", marginTop: 6, color: "#806d72" }}>Deja este campo vacío para mantener la contraseña actual.</small>
                )}
              </div>
              <label className="de-form-field">Rol<select className="de-input" value={userDraft.role} onChange={(e) => updateUserDraft("role", e.target.value)} disabled={saving}><option value="">Selecciona un rol</option>{roles.filter((role) => role.status === "active").map((role) => <option key={role.id} value={role.name}>{role.name}</option>)}</select></label>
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

      {roleModalOpen && (
        <div className="de-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setRoleModalOpen(false); }}>
          <form onSubmit={saveRole} className="de-modal" style={{ maxWidth: 760, maxHeight: "88vh", overflowY: "auto" }}>
            <div className="de-card-heading"><div><p className="de-eyebrow">Configuración de acceso</p><h2 className="de-card-title">{editingRole ? `Configurar ${editingRole.name}` : "Crear nuevo rol"}</h2><p className="de-card-description">Define el nombre, descripción y permisos del perfil.</p></div><button type="button" className="de-btn de-btn-secondary" onClick={() => setRoleModalOpen(false)} disabled={saving}>×</button></div>
            <div className="de-form-grid" style={{ marginTop: 16 }}>
              <label className="de-form-field">Nombre del rol<input className="de-input" value={roleDraft.name} onChange={(event) => setRoleDraft((current) => ({ ...current, name: event.target.value }))} minLength={2} maxLength={50} required disabled={saving || (editingRole && ["Administrador", "Empleado", "Cliente"].includes(editingRole.name))}/></label>
              <label className="de-form-field">Estado<select className="de-input" value={roleDraft.status} onChange={(event) => setRoleDraft((current) => ({ ...current, status: event.target.value }))} disabled={saving || editingRole?.name === "Administrador"}><option value="active">Activo</option><option value="inactive">Inactivo</option></select></label>
              <label className="de-form-field" style={{ gridColumn: "1 / -1" }}>Descripción<textarea className="de-input" rows="2" value={roleDraft.description} onChange={(event) => setRoleDraft((current) => ({ ...current, description: event.target.value }))} maxLength={255} disabled={saving} placeholder="Describe las responsabilidades de este rol..."/></label>
            </div>
            <div style={{ marginTop: 20 }}>
              <div className="de-card-heading"><div><h3 className="de-card-title">Matriz de permisos</h3><p className="de-card-description">Marca las acciones que podrá realizar este rol.</p></div></div>
              {editingRole?.name === "Administrador" ? <p className="de-notice">El rol Administrador conserva todos los permisos del sistema para evitar perder el acceso administrativo.</p> : Object.entries(permissionCatalog.reduce((groups, permission) => { const key = permission.module || "general"; (groups[key] ||= []).push(permission); return groups; }, {})).map(([module, permissions]) => (
                <div key={module} style={{ border: "1px solid #eadde0", borderRadius: 12, padding: 14, marginTop: 12 }}>
                  <h4 style={{ fontWeight: 700, color: "#684b54", marginBottom: 10, textTransform: "capitalize" }}>{module}</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {permissions.map((permission) => <label key={permission.id} style={{ display: "flex", alignItems: "flex-start", gap: 9, fontSize: 13, color: "#765e60" }}><input type="checkbox" checked={roleDraft.permissionIds.includes(Number(permission.id))} onChange={(event) => setRoleDraft((current) => ({ ...current, permissionIds: event.target.checked ? [...current.permissionIds, Number(permission.id)] : current.permissionIds.filter((id) => id !== Number(permission.id)) }))} disabled={saving}/><span><strong style={{ display: "block", color: "#684b54" }}>{permission.action}</strong><small>{permission.description || permission.code}</small></span></label>)}
                  </div>
                </div>
              ))}
            </div>
            {roleModalFeedback && <p role="alert" className="de-feedback">{roleModalFeedback}</p>}
            <div className="flex justify-end gap-2" style={{ marginTop: 22 }}><button type="button" className="de-btn de-btn-secondary" onClick={() => setRoleModalOpen(false)} disabled={saving}>Cancelar</button><button type="submit" className="de-btn de-btn-primary" disabled={saving}>{saving ? "Guardando en Neon..." : editingRole ? "Guardar cambios" : "Crear rol"}</button></div>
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
      {movementModalOpen && (
        <div className="de-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setMovementModalOpen(false); }}>
          <form onSubmit={saveInventoryMovement} className="de-modal" style={{ maxWidth: 560 }}>
            <div className="de-card-heading">
              <div><p className="de-eyebrow">Control de existencias</p><h2 className="de-card-title">Registrar movimiento</h2></div>
              <button type="button" onClick={() => setMovementModalOpen(false)} className="de-btn de-btn-secondary" disabled={saving}>×</button>
            </div>
            <label className="de-form-field">Producto
              <select className="de-input" value={movementDraft.productId} onChange={(event) => setMovementDraft((current) => ({ ...current, productId: event.target.value }))} required disabled={saving}>
                <option value="">Selecciona un producto</option>
                {inventory.map((item) => <option key={item.productId} value={String(item.productId)}>{item.productName} — Stock: {item.quantity} {item.unit}</option>)}
              </select>
            </label>
            <div className="de-form-grid" style={{ marginTop: 14 }}>
              <label className="de-form-field">Tipo de movimiento
                <select className="de-input" value={movementDraft.movementType} onChange={(event) => setMovementDraft((current) => ({ ...current, movementType: event.target.value }))} disabled={saving}>
                  <option value="entry">Entrada (sumar existencias)</option>
                  <option value="exit">Salida (restar existencias)</option>
                  <option value="adjustment">Ajuste (establecer cantidad real)</option>
                </select>
              </label>
              <label className="de-form-field">{movementDraft.movementType === "adjustment" ? "Cantidad real" : "Cantidad"}
                <input className="de-input" type="number" min="0.01" step="0.01" value={movementDraft.quantity} onChange={(event) => setMovementDraft((current) => ({ ...current, quantity: event.target.value }))} placeholder="Ej. 10" required disabled={saving} />
              </label>
            </div>
            <label className="de-form-field" style={{ marginTop: 14 }}>Motivo (opcional)
              <textarea className="de-input" rows="3" maxLength={255} value={movementDraft.reason} onChange={(event) => setMovementDraft((current) => ({ ...current, reason: event.target.value }))} placeholder="Compra de insumos, producto utilizado, conteo físico..." disabled={saving} />
            </label>
            {movementFeedback && <p role="alert" className="de-feedback">{movementFeedback}</p>}
            <div className="flex justify-end gap-2" style={{ marginTop: 22 }}>
              <button type="button" onClick={() => setMovementModalOpen(false)} className="de-btn de-btn-secondary" disabled={saving}>Cancelar</button>
              <button type="submit" className="de-btn de-btn-primary" disabled={saving}>{saving ? "Guardando..." : "Guardar movimiento"}</button>
            </div>
          </form>
        </div>
      )}

      {confirmation && (
        <div className="de-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && rowBusyId === null) setConfirmation(null); }}>
          <section className="de-modal" role="alertdialog" aria-modal="true" aria-labelledby="de-confirm-title" style={{ maxWidth: 480, padding: 28 }}>
            <div style={{ width: 52, height: 52, borderRadius: "50%", display: "grid", placeItems: "center", background: "#fff0ed", color: "#b4534b", fontSize: 25, marginBottom: 18 }}>!</div>
            <p className="de-eyebrow">Confirmación de administración</p>
            <h2 id="de-confirm-title" className="de-card-title" style={{ marginTop: 6 }}>
              {confirmation.type === "product" ? "¿Deseas eliminar este producto?" : confirmation.type === "order" ? "¿Deseas eliminar este pedido?" : "¿Deseas eliminar esta cuenta?"}
            </h2>
            <p style={{ color: "#765e60", lineHeight: 1.7, marginTop: 12 }}>
              {confirmation.type === "product"
                ? <>Vas a eliminar “{confirmation.name}”. Si tiene pedidos o movimientos de inventario, se desactivará y dejará de aparecer en la tienda para conservar el historial. Si no tiene registros relacionados, se eliminará de Neon junto con su inventario.</>
                : confirmation.type === "order"
                  ? <>Vas a eliminar el pedido “{confirmation.name}” y sus detalles asociados de Neon. También desaparecerá de la lista administrativa. Esta acción no se puede deshacer.</>
                  : <>Vas a eliminar la cuenta de “{confirmation.name}”. Si tiene pedidos o movimientos asociados, se desactivará para conservar el historial. Si no tiene registros relacionados, se eliminará definitivamente de Neon.</>}
            </p>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 26, flexWrap: "wrap" }}>
              <button type="button" className="de-btn de-btn-secondary" onClick={() => setConfirmation(null)} disabled={rowBusyId !== null}>Cancelar</button>
              <button type="button" className="de-btn de-btn-danger" onClick={confirmRemoval} disabled={rowBusyId !== null}>
                {rowBusyId !== null ? "Procesando..." : "Sí, continuar"}
              </button>
            </div>
          </section>
        </div>
      )}

    </DashboardLayout>
  );
};

export default AdminPanel;
