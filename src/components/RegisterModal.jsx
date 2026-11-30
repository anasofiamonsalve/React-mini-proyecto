
import { useEffect } from "react";
import RegisterForm from "./RegisterForm.jsx";

const RegisterModal = ({ isOpen, onClose }) => {

  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };

  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (

    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center bg-[#39232b]/65 px-3 py-4 backdrop-blur-sm sm:px-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-register-title"
        className="relative max-h-[94vh] w-full max-w-5xl overflow-y-auto rounded-[2rem] bg-white shadow-2xl"
        onMouseDown={(event) => event.stopPropagation()}
      >

        {/* ENCABEZADO DEL MODAL */}

        <div className="sticky top-0 z-20 flex items-center justify-between border-b border-[#f0dce0] bg-[#fffaf6]/95 px-5 py-4 backdrop-blur-sm">

          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#bd7888]">
              Dulce Encanto
            </p>

            <h2
              id="modal-register-title"
              className="mt-1 font-serif text-lg font-bold text-[#68434a]"
            >
              Registro de clientes
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana de registro"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-[#f8e5e6] text-xl font-bold text-[#80515b] transition hover:bg-[#edcbd2]"
          >
            ×
          </button>

        </div>

        {/* FORMULARIO */}

        <div className="p-3 sm:p-6">
          <RegisterForm insideModal />
        </div>

      </div>

    </div>
  );
};

export default RegisterModal;
