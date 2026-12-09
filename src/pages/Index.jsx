
import { Link } from "react-router-dom";
import Carousel from "../components/Carousel.jsx";

import macarons from "../assets/images/inicio1.png";
import brownies from "../assets/images/inicio2.png";
import galletas from "../assets/images/inicio3.png";

const Index = () => {
  return (
    <main className="overflow-hidden bg-[#fffaf6]">

      {/* 1. PORTADA PRINCIPAL */}
      <section className="relative bg-gradient-to-br from-[#f8e2e5] via-[#fff3eb] to-[#f5d9d2]">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-5 py-12 sm:px-10 sm:py-16 lg:grid-cols-[0.9fr_1.1fr] lg:gap-12 lg:py-16">

          {/* TEXTO PRINCIPAL */}
          <div className="relative z-10 text-center lg:text-left">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#e9c4cc] bg-white/70 px-5 py-2 text-xs font-bold uppercase tracking-[0.18em] text-[#a96776]">
              🧁 Pastelería artesanal
            </span>

            <h1 className="mt-6 font-serif text-4xl font-bold leading-tight text-[#68434a] sm:text-5xl lg:text-6xl">
              Un mundo lleno de
              <span className="block text-[#bd7888]">
                dulzura y amor
              </span>
            </h1>

            <p className="mx-auto mt-6 max-w-lg text-base leading-8 text-[#765d5b] sm:text-lg lg:mx-0">
              En Dulce Encanto transformamos cada momento
              en una experiencia especial. Descubre nuestras
              tortas, cupcakes, postres y creaciones artesanales,
              preparados para llenar tus días de dulzura.
            </p>

            {/* BOTONES */}
            <div className="mt-8 flex flex-wrap justify-center gap-4 lg:justify-start">
              <a
                href="#galeria"
                className="inline-flex items-center justify-center rounded-full bg-[#a96776] px-7 py-4 text-sm font-bold text-white no-underline shadow-lg transition duration-300 hover:-translate-y-1 hover:bg-[#80515b] hover:shadow-xl"
              >
                Descubre nuestras delicias →
              </a>

              <Link
                to="/nosotros"
                className="inline-flex items-center justify-center rounded-full border-2 border-[#bd7888] bg-white/60 px-7 py-4 text-sm font-bold text-[#80515b] no-underline transition hover:bg-white"
              >
                Conócenos
              </Link>
            </div>

            {/* DETALLES DE LA MARCA */}
            <div className="mt-9 flex flex-wrap justify-center gap-x-7 gap-y-4 border-t border-[#e8cbd0] pt-6 lg:justify-start">
              <div>
                <p className="text-base font-bold text-[#80515b]">
                  ♡ Creatividad
                </p>
                <p className="mt-1 text-xs text-[#876f70]">
                  En cada preparación
                </p>
              </div>

              <div>
                <p className="text-base font-bold text-[#80515b]">
                  ✿ Delicadeza
                </p>
                <p className="mt-1 text-xs text-[#876f70]">
                  En cada detalle
                </p>
              </div>

              <div>
                <p className="text-base font-bold text-[#80515b]">
                  ♥ Dulzura
                </p>
                <p className="mt-1 text-xs text-[#876f70]">
                  En cada momento
                </p>
              </div>
            </div>
          </div>

          {/* CARRUSEL EN EL LUGAR DEL PASTEL */}
          <div className="relative mx-auto w-full max-w-2xl lg:pl-2">
            <Carousel variant="hero" />

            <div className="pointer-events-none absolute -right-2 -top-5 z-10 flex h-16 w-16 items-center justify-center rounded-full border-4 border-white bg-[#fffaf6] text-3xl shadow-lg sm:-right-5 sm:h-20 sm:w-20">
              🌸
            </div>
          </div>

        </div>
      </section>

      {/* 2. PRESENTACIÓN DE LA PASTELERÍA */}
      <section className="mx-auto max-w-7xl px-6 py-20 sm:px-10 lg:py-24">
        <div className="mx-auto mb-12 max-w-3xl text-center">
          <p className="mb-4 text-xs font-bold uppercase tracking-[0.25em] text-[#bd7888]">
            Un poquito de nosotros
          </p>

          <h2 className="font-serif text-3xl font-bold leading-tight text-[#68434a] sm:text-4xl">
            Dulces momentos para compartir
          </h2>

          <p className="mx-auto mt-5 max-w-2xl text-base leading-8 text-[#876f70]">
            Cada celebración merece un detalle especial.
            Por eso, en Dulce Encanto queremos acompañarte
            con preparaciones llenas de sabor, creatividad
            y dedicación.
          </p>
        </div>

        {/* PRODUCTOS DESTACADOS */}
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">

          {/* MACARONS */}
          <article className="group overflow-hidden rounded-3xl border border-[#f0dce0] bg-white shadow-sm transition duration-300 hover:-translate-y-2 hover:shadow-xl">
            <div className="h-64 overflow-hidden">
              <img
                src={macarons}
                alt="Macarons artesanales"
                className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
              />
            </div>

            <div className="p-7">
              <p className="mb-3 text-xs font-bold uppercase tracking-widest text-[#bd7888]">
                Delicadeza francesa
              </p>

              <h3 className="font-serif text-2xl font-bold text-[#68434a]">
                Macarons artesanales
              </h3>

              <p className="mt-3 text-sm leading-7 text-[#876f70]">
                Pequeñas delicias de textura suave y sabores
                irresistibles, perfectas para regalar o compartir.
              </p>
            </div>
          </article>

          {/* BROWNIES */}
          <article className="group overflow-hidden rounded-3xl border border-[#f0dce0] bg-white shadow-sm transition duration-300 hover:-translate-y-2 hover:shadow-xl">
            <div className="h-64 overflow-hidden">
              <img
                src={brownies}
                alt="Brownies artesanales de chocolate"
                className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
              />
            </div>

            <div className="p-7">
              <p className="mb-3 text-xs font-bold uppercase tracking-widest text-[#bd7888]">
                Pasión por el chocolate
              </p>

              <h3 className="font-serif text-2xl font-bold text-[#68434a]">
                Brownies de chocolate
              </h3>

              <p className="mt-3 text-sm leading-7 text-[#876f70]">
                Suaves por dentro, deliciosos y con todo el
                sabor del chocolate en cada bocado.
              </p>
            </div>
          </article>

          {/* GALLETAS */}
          <article className="group overflow-hidden rounded-3xl border border-[#f0dce0] bg-white shadow-sm transition duration-300 hover:-translate-y-2 hover:shadow-xl sm:col-span-2 lg:col-span-1">
            <div className="h-64 overflow-hidden">
              <img
                src={galletas}
                alt="Galletas artesanales decoradas"
                className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
              />
            </div>

            <div className="p-7">
              <p className="mb-3 text-xs font-bold uppercase tracking-widest text-[#bd7888]">
                Hechas con cariño
              </p>

              <h3 className="font-serif text-2xl font-bold text-[#68434a]">
                Galletas artesanales
              </h3>

              <p className="mt-3 text-sm leading-7 text-[#876f70]">
                Galletas horneadas con dedicación, ideales
                para acompañar tus momentos especiales.
              </p>
            </div>
          </article>

        </div>
      </section>

      {/* 3. NUESTRA ESENCIA */}
      <section className="bg-[#f8e5e6] px-6 py-20 sm:px-10 lg:py-24">
        <div className="mx-auto max-w-7xl">
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <p className="mb-4 text-xs font-bold uppercase tracking-[0.25em] text-[#a96776]">
              Nuestra esencia
            </p>

            <h2 className="font-serif text-3xl font-bold text-[#68434a] sm:text-4xl">
              ¿Qué hace especial a Dulce Encanto?
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <article className="rounded-3xl bg-white p-8 text-center shadow-sm">
              <div className="mb-5 text-5xl">🧁</div>

              <h3 className="font-serif text-xl font-bold text-[#68434a]">
                Creatividad
              </h3>

              <p className="mt-4 text-sm leading-7 text-[#876f70]">
                Nos inspiramos en cada ocasión para crear
                presentaciones dulces, bonitas y especiales.
              </p>
            </article>

            <article className="rounded-3xl bg-white p-8 text-center shadow-sm">
              <div className="mb-5 text-5xl">💗</div>

              <h3 className="font-serif text-xl font-bold text-[#68434a]">
                Dedicación
              </h3>

              <p className="mt-4 text-sm leading-7 text-[#876f70]">
                Cuidamos los detalles y ponemos cariño
                en cada preparación de nuestra pastelería.
              </p>
            </article>

            <article className="rounded-3xl bg-white p-8 text-center shadow-sm">
              <div className="mb-5 text-5xl">🌷</div>

              <h3 className="font-serif text-xl font-bold text-[#68434a]">
                Momentos especiales
              </h3>

              <p className="mt-4 text-sm leading-7 text-[#876f70]">
                Queremos formar parte de tus celebraciones
                y ayudarte a crear recuerdos inolvidables.
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* 4. INVITACIÓN FINAL */}
      <section className="cta-final-dulce">
        <div className="cta-final-contenido">
          <span className="cta-final-etiqueta">
            DULCE ENCANTO
          </span>

          <h2>
            ¿Listo para endulzar tus momentos?
          </h2>

          <p>
            Conoce nuestra historia y descubre todo lo
            que tenemos preparado para ti. Creamos
            momentos especiales con sabor, creatividad
            y mucho amor.
          </p>

          <Link
            to="/contacto"
            className="cta-final-boton"
          >
            Contáctanos →
          </Link>
        </div>
      </section>

    </main>
  );
};

export default Index;
