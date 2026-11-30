
import { useState } from "react";
import { Link } from "react-router-dom";

const RecoverPassword = () => {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [touched, setTouched] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // VALIDAR CORREO ELECTRÓNICO
  const validateEmail = (value) => {
    if (!value.trim()) {
      return "El correo electrónico es obligatorio.";
    }

    const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!regex.test(value.trim())) {
      return "Ingresa un correo electrónico válido.";
    }

    return "";
  };

  // ACTUALIZAR EL CORREO
  const handleChange = (e) => {
    const value = e.target.value;

    setEmail(value);
    setTouched(true);
    setError(validateEmail(value));
    setFeedback(null);
  };

  // VALIDAR AL SALIR DEL CAMPO
  const handleBlur = () => {
    setTouched(true);
    setError(validateEmail(email));
  };

  // PROCESAR SOLICITUD
  const handleSubmit = (e) => {
    e.preventDefault();

    setTouched(true);

    const validationError = validateEmail(email);

    setError(validationError);
    setFeedback(null);

    if (validationError) {
      setFeedback({
        type: "error",
        text: "Por favor, corrige el correo electrónico."
      });

      return;
    }

    // LA SOLICITUD REAL SE CONECTARÁ CON FASTAPI
    // CUANDO DESARROLLEMOS EL BACKEND.

    setFeedback({
      type: "info",
      text: "Tu correo tiene un formato válido. El envío del enlace de recuperación estará disponible cuando conectemos el servidor."
    });
  };

  return (
    <main className="flex min-h-[75vh] items-center justify-center bg-[#fffaf6] px-4 py-16">

      <section className="w-full max-w-xl rounded-[2rem] border border-[#f0dce0] bg-white px-7 py-10 shadow-xl sm:px-12 sm:py-14">

        {/* ENCABEZADO */}

        <div className="mb-10 text-center">

          <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-[#f8e5e6] text-4xl">
            💌
          </div>

          <p className="mb-3 text-xs font-bold uppercase tracking-[0.22em] text-[#bd7888]">
            Dulce Encanto
          </p>

          <h1 className="text-3xl font-bold text-[#68434a] sm:text-4xl">
            Recuperar contraseña
          </h1>

          <p className="mt-5 text-sm leading-7 text-[#876f70]">
            ¿Olvidaste tu contraseña? No te preocupes.
            Ingresa el correo electrónico asociado a tu
            cuenta para iniciar el proceso de recuperación.
          </p>

        </div>

        {/* FORMULARIO */}

        <form onSubmit={handleSubmit} noValidate>

          <div className="mb-8">

            <label
              htmlFor="recoverEmail"
              className="mb-3 block text-sm font-bold text-[#68434a]"
            >
              Correo electrónico
            </label>

            <input
              id="recoverEmail"
              name="email"
              type="email"
              value={email}
              onChange={handleChange}
              onBlur={handleBlur}
              placeholder="ejemplo@correo.com"
              autoComplete="email"
              maxLength={254}
              className={`w-full rounded-xl border bg-[#fffaf8] px-5 py-4 text-sm text-[#68434a] outline-none transition focus:border-[#bd7888] focus:ring-4 focus:ring-[#f8e5e6] ${
                touched && error
                  ? "border-red-400"
                  : "border-[#efdee0]"
              }`}
            />

            {touched && error && (
              <p className="mt-3 text-xs font-medium text-red-600">
                ⚠ {error}
              </p>
            )}

            {touched && !error && email.trim() && (
              <p className="mt-3 text-xs font-medium text-green-700">
                ✓ Correo electrónico válido
              </p>
            )}

          </div>

          {/* MENSAJES */}

          {feedback && (
            <div
              role="alert"
              className={`mb-7 rounded-xl p-4 text-sm leading-7 ${
                feedback.type === "error"
                  ? "bg-red-50 text-red-700"
                  : "border border-[#f0dce0] bg-[#fff1f3] text-[#80515b]"
              }`}
            >
              {feedback.text}
            </div>
          )}

          {/* BOTÓN */}

          <button
            type="submit"
            className="w-full rounded-xl bg-[#a96776] px-6 py-4 text-sm font-bold text-white shadow-md transition hover:-translate-y-0.5 hover:bg-[#80515b]"
          >
            Recuperar contraseña
          </button>

        </form>

        {/* REGRESAR AL LOGIN */}

        <div className="mt-9 border-t border-[#f0dce0] pt-7 text-center">

          <p className="mb-4 text-sm text-[#876f70]">
            ¿Ya recuerdas tu contraseña?
          </p>

          <Link
            to="/login"
            className="font-bold text-[#a96776] no-underline hover:text-[#68434a] hover:underline"
          >
            ← Regresar al inicio de sesión
          </Link>

        </div>

      </section>

    </main>
  );
};

export default RecoverPassword;
