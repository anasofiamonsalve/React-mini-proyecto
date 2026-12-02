import { useState } from "react";
import { Link } from "react-router-dom";

const API_URL = "http://127.0.0.1:8000/api";

// =====================================
// FUNCIONES AUXILIARES
// =====================================

const normalizar = (texto = "") =>
  texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

const inputEstilos =
  "w-full rounded-xl border border-[#efdee0] bg-[#fffaf8] px-4 py-3.5 text-sm text-[#68434a] outline-none transition placeholder:text-[#b8a3a3] focus:border-[#bd7888] focus:ring-4 focus:ring-[#f8e5e6]";

const formularioInicial = {
  firstName: "",
  lastName: "",
  documentType: "",
  documentNumber: "",
  address: "",
  phone: "",
  email: "",
  password: "",
  confirmPassword: "",
  acceptTerms: false,
};

// Comprobar que la contraseña no contenga el nombre o el apellido.
const contieneNombre = (password, form) => {
  const clave = normalizar(password);
  const partesNombre = [form.firstName, form.lastName]
    .flatMap((nombre) => normalizar(nombre).split(/\s+/))
    .filter((parte) => parte.length >= 3);

  return partesNombre.some((parte) => clave.includes(parte));
};

// =====================================
// COMPONENTE REUTILIZABLE DE CAMPOS
// =====================================

const Campo = ({
  label,
  name,
  value,
  onChange,
  onBlur,
  error,
  touched,
  placeholder,
  type = "text",
  maxLength,
  autoComplete,
  disabled = false,
}) => {
  const tieneError = Boolean(touched && error);

  return (
    <div className="min-w-0">
      <label
        htmlFor={name}
        className="mb-2 block text-sm font-bold text-[#68434a]"
      >
        {label}
      </label>

      <input
        id={name}
        name={name}
        type={type}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        placeholder={placeholder}
        maxLength={maxLength}
        autoComplete={autoComplete}
        required
        disabled={disabled}
        aria-invalid={tieneError}
        className={`${inputEstilos} ${
          tieneError ? "border-red-400" : ""
        } ${disabled ? "cursor-not-allowed opacity-60" : ""}`}
      />

      {tieneError && (
        <p className="mt-2 text-xs text-red-600">⚠ {error}</p>
      )}

      {touched && !error && value && (
        <p className="mt-2 text-xs font-medium text-green-700">
          ✓ Campo válido
        </p>
      )}
    </div>
  );
};

// =====================================
// COMPONENTE PRINCIPAL
// =====================================

const RegisterForm = ({ insideModal = false }) => {
  const [form, setForm] = useState(formularioInicial);
  const [touched, setTouched] = useState({});
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [loading, setLoading] = useState(false);
  const [registrationComplete, setRegistrationComplete] = useState(false);

  // =====================================
  // REQUISITOS DE SEGURIDAD
  // =====================================

  const passwordRules = [
    {
      label: "Mínimo 10 caracteres",
      valid: form.password.length >= 10,
    },
    {
      label: "Una letra mayúscula",
      valid: /[A-Z]/.test(form.password),
    },
    {
      label: "Una letra minúscula",
      valid: /[a-z]/.test(form.password),
    },
    {
      label: "Al menos un número",
      valid: /[0-9]/.test(form.password),
    },
    {
      label: "Un carácter especial",
      valid: /[^A-Za-z0-9\s]/.test(form.password),
    },
    {
      label: "No incluir nombre ni apellido",
      valid:
        Boolean(form.firstName.trim() && form.lastName.trim()) &&
        !contieneNombre(form.password, form),
    },
    {
      label: "Las contraseñas coinciden",
      valid:
        Boolean(form.confirmPassword) &&
        form.password === form.confirmPassword,
    },
  ];

  const passwordProgress = passwordRules.filter((rule) => rule.valid).length;

  // =====================================
  // VALIDAR TODOS LOS CAMPOS
  // =====================================

  const validarFormulario = (datos) => {
    const nuevosErrores = {};

    if (!datos.firstName.trim()) {
      nuevosErrores.firstName = "El nombre es obligatorio.";
    } else if (
      !/^[\p{L}][\p{L}\s'-]{1,49}$/u.test(datos.firstName.trim())
    ) {
      nuevosErrores.firstName =
        "Ingresa un nombre válido de 2 a 50 caracteres.";
    }

    if (!datos.lastName.trim()) {
      nuevosErrores.lastName = "El apellido es obligatorio.";
    } else if (
      !/^[\p{L}][\p{L}\s'-]{1,49}$/u.test(datos.lastName.trim())
    ) {
      nuevosErrores.lastName =
        "Ingresa un apellido válido de 2 a 50 caracteres.";
    }

    if (!datos.documentType) {
      nuevosErrores.documentType = "Selecciona el tipo de documento.";
    }

    if (!datos.documentNumber.trim()) {
      nuevosErrores.documentNumber =
        "El número de documento es obligatorio.";
    } else if (!/^[A-Za-z0-9-]{5,20}$/.test(datos.documentNumber.trim())) {
      nuevosErrores.documentNumber =
        "Utiliza entre 5 y 20 caracteres alfanuméricos.";
    }

    if (!datos.address.trim()) {
      nuevosErrores.address = "La dirección es obligatoria.";
    } else if (
      datos.address.trim().length < 5 ||
      datos.address.trim().length > 100
    ) {
      nuevosErrores.address =
        "La dirección debe tener entre 5 y 100 caracteres.";
    }

    const cantidadDigitos = datos.phone.replace(/\D/g, "").length;
    if (!datos.phone.trim()) {
      nuevosErrores.phone = "El teléfono es obligatorio.";
    } else if (
      !/^[0-9+\s()-]+$/.test(datos.phone) ||
      cantidadDigitos < 7 ||
      cantidadDigitos > 15
    ) {
      nuevosErrores.phone =
        "Ingresa un teléfono válido de 7 a 15 dígitos.";
    }

    if (!datos.email.trim()) {
      nuevosErrores.email = "El correo electrónico es obligatorio.";
    } else if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(datos.email.trim())
    ) {
      nuevosErrores.email = "Ingresa un correo electrónico válido.";
    }

    if (!datos.password) {
      nuevosErrores.password = "La contraseña es obligatoria.";
    } else if (datos.password.length < 10) {
      nuevosErrores.password = "Debe tener al menos 10 caracteres.";
    } else if (!/[A-Z]/.test(datos.password)) {
      nuevosErrores.password = "Debe contener una letra mayúscula.";
    } else if (!/[a-z]/.test(datos.password)) {
      nuevosErrores.password = "Debe contener una letra minúscula.";
    } else if (!/[0-9]/.test(datos.password)) {
      nuevosErrores.password = "Debe contener un número.";
    } else if (!/[^A-Za-z0-9\s]/.test(datos.password)) {
      nuevosErrores.password = "Debe contener un carácter especial.";
    } else if (
      datos.firstName.trim() &&
      datos.lastName.trim() &&
      contieneNombre(datos.password, datos)
    ) {
      nuevosErrores.password =
        "No incluyas tu nombre ni tu apellido en la contraseña.";
    }

    if (!datos.confirmPassword) {
      nuevosErrores.confirmPassword = "Confirma tu contraseña.";
    } else if (datos.confirmPassword !== datos.password) {
      nuevosErrores.confirmPassword = "Las contraseñas no coinciden.";
    }

    if (!datos.acceptTerms) {
      nuevosErrores.acceptTerms =
        "Debes aceptar el tratamiento de datos personales.";
    }

    return nuevosErrores;
  };

  // =====================================
  // ACTUALIZAR CAMPOS
  // =====================================

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    const nuevosDatos = {
      ...form,
      [name]: type === "checkbox" ? checked : value,
    };

    setForm(nuevosDatos);
    setTouched((previous) => ({ ...previous, [name]: true }));
    setErrors(validarFormulario(nuevosDatos));
    setFeedback(null);
  };

  // =====================================
  // VALIDAR AL SALIR DEL CAMPO
  // =====================================

  const handleBlur = (e) => {
    const { name } = e.target;
    setTouched((previous) => ({ ...previous, [name]: true }));
    setErrors(validarFormulario(form));
  };

  // =====================================
  // ENVIAR FORMULARIO AL BACKEND
  // =====================================

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (loading || registrationComplete) return;

    const nuevosErrores = validarFormulario(form);
    setErrors(nuevosErrores);
    setTouched(
      Object.fromEntries(Object.keys(form).map((campo) => [campo, true]))
    );

    if (Object.keys(nuevosErrores).length > 0) {
      setFeedback({
        type: "error",
        text: "Revisa los campos señalados antes de continuar.",
      });
      return;
    }

    setLoading(true);
    setFeedback({
      type: "info",
      text: "Estamos creando tu cuenta. Por favor, espera...",
    });

    try {
      const payload = {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        documentType: form.documentType,
        documentNumber: form.documentNumber.trim(),
        address: form.address.trim(),
        phone: form.phone.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
        confirmPassword: form.confirmPassword,
        acceptTerms: form.acceptTerms,
      };

      const response = await fetch(`${API_URL}/auth/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        let message = "No fue posible crear tu cuenta. Inténtalo nuevamente.";

        if (Array.isArray(data.detail)) {
          message = data.detail
            .map((item) => item.msg || "Hay un dato que debes revisar.")
            .join(" ");
        } else if (typeof data.detail === "string" && data.detail.trim()) {
          message = data.detail;
        } else if (response.status === 409) {
          message =
            "Ya existe una cuenta con ese correo o número de documento. Verifica tus datos o intenta iniciar sesión.";
        } else if (response.status === 422) {
          message =
            "El servidor encontró datos que no cumplen el formato requerido. Revisa la información del formulario.";
        } else if (response.status >= 500) {
          message =
            "El servidor tuvo un problema al guardar tu cuenta. Revisa los registros de FastAPI para conocer el detalle.";
        }

        throw new Error(message);
      }

      setRegistrationComplete(true);
      setFeedback({
        type: "success",
        text:
          data.message ||
          "¡Tu cuenta fue creada correctamente! Ya puedes iniciar sesión en Dulce Encanto.",
      });

      // Limpiar los datos sensibles del formulario después del registro exitoso.
      setForm(formularioInicial);
      setTouched({});
      setErrors({});
      setShowPassword(false);
      setShowConfirmPassword(false);
    } catch (error) {
      const message =
        error instanceof TypeError
          ? "No se pudo conectar con FastAPI. Comprueba que el Backend esté activo en http://127.0.0.1:8000 y que CORS permita el origen de React."
          : error.message || "Ocurrió un error al crear tu cuenta.";

      setFeedback({ type: "error", text: message });
    } finally {
      setLoading(false);
    }
  };

  // =====================================
  // PRESENTACIÓN DEL FORMULARIO
  // =====================================

  return (
    <section
      className={`mx-auto w-full ${
        insideModal
          ? "max-w-none rounded-none border-0 bg-white p-2 shadow-none sm:p-5"
          : "max-w-4xl rounded-[2rem] border border-[#f0dce0] bg-white p-6 shadow-xl sm:p-10 lg:p-12"
      }`}
    >
      {/* ENCABEZADO */}
      <div className="mb-10 text-center">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-[#f8e5e6] text-3xl">
          🌸
        </div>
        <p className="mb-3 text-xs font-bold uppercase tracking-[0.22em] text-[#bd7888]">
          Dulce Encanto
        </p>
        <h2 className="font-serif text-3xl font-bold text-[#68434a] sm:text-4xl">
          {registrationComplete ? "¡Bienvenido a Dulce Encanto!" : "Crea tu cuenta"}
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-[#876f70]">
          {registrationComplete
            ? "Tu registro se completó. Ya puedes ingresar con el correo y la contraseña que elegiste."
            : "Regístrate y forma parte de nuestro mundo dulce. Completa tus datos para crear tu cuenta de cliente."}
        </p>
      </div>

      {registrationComplete ? (
        <div className="rounded-2xl border border-green-100 bg-green-50 p-6 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-green-100 text-2xl text-green-700">
            ✓
          </div>
          <h3 className="font-serif text-xl font-bold text-[#356a43]">
            ¡Cuenta creada correctamente!
          </h3>
          <p className="mt-3 text-sm leading-7 text-green-800">
            {feedback?.text || "Tu cuenta ya está registrada."}
          </p>
          <Link
            to="/login"
            className="mt-6 inline-flex w-full items-center justify-center rounded-xl bg-[#a96776] px-6 py-4 text-sm font-bold text-white no-underline shadow-md transition duration-300 hover:-translate-y-0.5 hover:bg-[#80515b] sm:w-auto"
          >
            Ir a iniciar sesión
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate>
          {/* 01. DATOS PERSONALES */}
          <div className="mb-10">
            <div className="mb-7 border-b border-[#f0dce0] pb-4">
              <h3 className="font-serif text-xl font-bold text-[#80515b]">
                01. Datos personales
              </h3>
              <p className="mt-2 text-xs text-[#987f80]">
                Cuéntanos un poco sobre ti.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-x-6 gap-y-7 sm:grid-cols-2">
              <Campo
                label="Nombre"
                name="firstName"
                value={form.firstName}
                onChange={handleChange}
                onBlur={handleBlur}
                error={errors.firstName}
                touched={touched.firstName}
                placeholder="Tus nombres"
                maxLength={50}
                autoComplete="given-name"
                disabled={loading}
              />

              <Campo
                label="Apellido"
                name="lastName"
                value={form.lastName}
                onChange={handleChange}
                onBlur={handleBlur}
                error={errors.lastName}
                touched={touched.lastName}
                placeholder="Tus apellidos"
                maxLength={50}
                autoComplete="family-name"
                disabled={loading}
              />

              {/* TIPO DE DOCUMENTO */}
              <div>
                <label
                  htmlFor="documentType"
                  className="mb-2 block text-sm font-bold text-[#68434a]"
                >
                  Tipo de documento
                </label>
                <select
                  id="documentType"
                  name="documentType"
                  value={form.documentType}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  required
                  disabled={loading}
                  className={`${inputEstilos} ${
                    touched.documentType && errors.documentType
                      ? "border-red-400"
                      : ""
                  }`}
                >
                  <option value="">Selecciona una opción</option>
                  <option value="CC">Cédula de ciudadanía</option>
                  <option value="TI">Tarjeta de identidad</option>
                  <option value="CE">Cédula de extranjería</option>
                  <option value="PASAPORTE">Pasaporte</option>
                  <option value="PPT">Permiso por Protección Temporal</option>
                </select>
                {touched.documentType && errors.documentType && (
                  <p className="mt-2 text-xs text-red-600">
                    ⚠ {errors.documentType}
                  </p>
                )}
                {touched.documentType && !errors.documentType && form.documentType && (
                  <p className="mt-2 text-xs font-medium text-green-700">
                    ✓ Campo válido
                  </p>
                )}
              </div>

              <Campo
                label="Número de documento"
                name="documentNumber"
                value={form.documentNumber}
                onChange={handleChange}
                onBlur={handleBlur}
                error={errors.documentNumber}
                touched={touched.documentNumber}
                placeholder="Número de identificación"
                maxLength={20}
                disabled={loading}
              />

              <Campo
                label="Dirección de residencia"
                name="address"
                value={form.address}
                onChange={handleChange}
                onBlur={handleBlur}
                error={errors.address}
                touched={touched.address}
                placeholder="Calle, carrera, número..."
                maxLength={100}
                autoComplete="street-address"
                disabled={loading}
              />

              <Campo
                label="Teléfono"
                name="phone"
                type="tel"
                value={form.phone}
                onChange={handleChange}
                onBlur={handleBlur}
                error={errors.phone}
                touched={touched.phone}
                placeholder="Ej. 3001234567"
                maxLength={20}
                autoComplete="tel"
                disabled={loading}
              />
            </div>
          </div>

          {/* 02. DATOS DE ACCESO */}
          <div className="mb-10">
            <div className="mb-7 border-b border-[#f0dce0] pb-4">
              <h3 className="font-serif text-xl font-bold text-[#80515b]">
                02. Datos de acceso
              </h3>
              <p className="mt-2 text-xs text-[#987f80]">
                Estos datos te permitirán ingresar a tu cuenta.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-x-6 gap-y-7 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Campo
                  label="Correo electrónico"
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  error={errors.email}
                  touched={touched.email}
                  placeholder="ejemplo@correo.com"
                  maxLength={254}
                  autoComplete="email"
                  disabled={loading}
                />
              </div>

              {/* CONTRASEÑA */}
              <div>
                <label
                  htmlFor="password"
                  className="mb-2 block text-sm font-bold text-[#68434a]"
                >
                  Contraseña
                </label>
                <div className="relative">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    value={form.password}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    placeholder="Crea una contraseña"
                    maxLength={64}
                    autoComplete="new-password"
                    disabled={loading}
                    aria-invalid={Boolean(touched.password && errors.password)}
                    className={`${inputEstilos} pr-20 ${
                      touched.password && errors.password ? "border-red-400" : ""
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((current) => !current)}
                    disabled={loading}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-[#a96776] hover:text-[#68434a]"
                  >
                    {showPassword ? "Ocultar" : "Mostrar"}
                  </button>
                </div>
                {touched.password && errors.password && (
                  <p className="mt-2 text-xs text-red-600">⚠ {errors.password}</p>
                )}
              </div>

              {/* CONFIRMAR CONTRASEÑA */}
              <div>
                <label
                  htmlFor="confirmPassword"
                  className="mb-2 block text-sm font-bold text-[#68434a]"
                >
                  Confirmar contraseña
                </label>
                <div className="relative">
                  <input
                    id="confirmPassword"
                    name="confirmPassword"
                    type={showConfirmPassword ? "text" : "password"}
                    value={form.confirmPassword}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    placeholder="Repite tu contraseña"
                    maxLength={64}
                    autoComplete="new-password"
                    disabled={loading}
                    aria-invalid={Boolean(
                      touched.confirmPassword && errors.confirmPassword
                    )}
                    className={`${inputEstilos} pr-20 ${
                      touched.confirmPassword && errors.confirmPassword
                        ? "border-red-400"
                        : ""
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((current) => !current)}
                    disabled={loading}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-[#a96776] hover:text-[#68434a]"
                  >
                    {showConfirmPassword ? "Ocultar" : "Mostrar"}
                  </button>
                </div>
                {touched.confirmPassword && errors.confirmPassword && (
                  <p className="mt-2 text-xs text-red-600">
                    ⚠ {errors.confirmPassword}
                  </p>
                )}
                {touched.confirmPassword &&
                  !errors.confirmPassword &&
                  form.confirmPassword && (
                    <p className="mt-2 text-xs font-medium text-green-700">
                      ✓ Las contraseñas coinciden
                    </p>
                  )}
              </div>
            </div>

            {/* REQUISITOS DE SEGURIDAD */}
            <div className="mt-8 rounded-2xl border border-[#f0dce0] bg-[#fffaf8] p-5 sm:p-6">
              <div className="mb-5 flex items-center justify-between gap-3">
                <h4 className="text-sm font-bold text-[#68434a]">
                  Seguridad de tu contraseña
                </h4>
                <span className="text-xs font-bold text-[#a96776]">
                  {passwordProgress}/7
                </span>
              </div>

              <div className="mb-5 h-2 overflow-hidden rounded-full bg-[#f0dce0]">
                <div
                  className="h-full rounded-full bg-[#bd7888] transition-all duration-300"
                  style={{ width: `${(passwordProgress / 7) * 100}%` }}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {passwordRules.map((rule, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs ${
                        rule.valid
                          ? "bg-green-100 text-green-700"
                          : "bg-[#f0e8e8] text-[#a18b88]"
                      }`}
                    >
                      {rule.valid ? "✓" : "○"}
                    </span>
                    <span
                      className={`text-xs ${
                        rule.valid
                          ? "font-semibold text-green-700"
                          : "text-[#876f70]"
                      }`}
                    >
                      {rule.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 03. TRATAMIENTO DE DATOS */}
          <div className="mb-8 rounded-2xl bg-[#fff7f5] p-5 sm:p-6">
            <h3 className="mb-4 text-sm font-bold text-[#68434a]">
              03. Tratamiento de datos personales
            </h3>
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                name="acceptTerms"
                checked={form.acceptTerms}
                onChange={handleChange}
                onBlur={handleBlur}
                disabled={loading}
                className="mt-1 h-4 w-4 shrink-0 accent-[#bd7888]"
              />
              <span className="text-sm leading-6 text-[#68434a]">
                Acepto la política de tratamiento de datos personales y autorizo
                el uso de mi información para gestionar mi cuenta en Dulce Encanto.
              </span>
            </label>
            {touched.acceptTerms && errors.acceptTerms && (
              <p className="mt-3 text-xs text-red-600">
                ⚠ {errors.acceptTerms}
              </p>
            )}
          </div>

          {/* MENSAJES */}
          {feedback && (
            <div
              role="alert"
              aria-live="polite"
              className={`mb-6 rounded-xl p-4 text-sm leading-6 ${
                feedback.type === "error"
                  ? "bg-red-50 text-red-700"
                  : feedback.type === "success"
                    ? "bg-green-50 text-green-800"
                    : "bg-[#fff1f3] text-[#80515b]"
              }`}
            >
              {feedback.text}
            </div>
          )}

          {/* BOTÓN CREAR CUENTA */}
          <button
            type="submit"
            disabled={loading || registrationComplete}
            className="w-full rounded-xl bg-[#a96776] px-6 py-4 text-sm font-bold text-white shadow-md transition duration-300 hover:-translate-y-0.5 hover:bg-[#80515b] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading
              ? "Creando tu cuenta..."
              : registrationComplete
                ? "Cuenta creada"
                : "Crear cuenta"}
          </button>
        </form>
      )}

      {/* VOLVER AL LOGIN */}
      {!insideModal && !registrationComplete && (
        <div className="mt-8 border-t border-[#f0dce0] pt-7 text-center">
          <p className="mb-3 text-sm text-[#876f70]">
            ¿Ya tienes una cuenta?
          </p>
          <Link
            to="/login"
            className="text-sm font-bold text-[#a96776] no-underline hover:text-[#68434a] hover:underline"
          >
            Iniciar sesión
          </Link>
        </div>
      )}
    </section>
  );
};

export default RegisterForm;
