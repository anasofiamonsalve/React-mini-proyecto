
import RegisterForm from "../components/RegisterForm.jsx";

const Registro = () => {
  return (
    <main className="min-h-screen bg-gradient-to-br from-[#fffaf6] via-[#fff1f3] to-[#f8e5e6] px-4 py-12 sm:px-8 sm:py-16">

      <div className="mx-auto max-w-5xl">

        <div className="mb-10 text-center">

          <p className="mb-3 text-xs font-bold uppercase tracking-[0.25em] text-[#bd7888]">
            Bienvenido a nuestra familia
          </p>

          <h1 className="font-serif text-3xl font-bold text-[#68434a] sm:text-4xl">
            Tu espacio en Dulce Encanto
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-[#876f70]">
            Crea tu cuenta para disfrutar de una experiencia
            especial y mantener tus datos de cliente organizados.
          </p>

        </div>

        <RegisterForm />

      </div>

    </main>
  );
};

export default Registro;