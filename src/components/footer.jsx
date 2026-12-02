import { Link } from "react-router-dom";

const Footer = () => {
  // Escribe el número con código de país, sin +, espacios ni guiones.
  // Ejemplo de formato para Colombia: 57XXXXXXXXXX
  const numeroWhatsApp = "";

  const mensajeWhatsApp = encodeURIComponent(
    "Hola, quiero información sobre Dulce Encanto."
  );

  const enlaceWhatsApp = numeroWhatsApp
    ? `https://wa.me/${numeroWhatsApp}?text=${mensajeWhatsApp}`
    : "https://wa.me/";

  return (
    <>
      <footer className="mt-16 bg-[#68434a] text-[#fff8f4]">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-6 py-12 sm:grid-cols-2 lg:grid-cols-4">
          {/* IDENTIDAD */}
          <div>
            <h2 className="mb-4 text-2xl font-bold">🧁 Dulce Encanto</h2>
            <p className="text-sm leading-7 text-[#f5dfe1]">
              Endulzamos tus momentos especiales con amor, creatividad y deliciosas
              preparaciones artesanales.
            </p>
          </div>

          {/* ENLACES */}
          <div>
            <h3 className="mb-4 text-lg font-bold">Enlaces rápidos</h3>
            <ul className="space-y-3">
              <li>
                <Link className="text-[#fff8f4] no-underline hover:text-[#f2bdca]" to="/">
                  Inicio
                </Link>
              </li>
              <li>
                <Link className="text-[#fff8f4] no-underline hover:text-[#f2bdca]" to="/nosotros">
                  Nosotros
                </Link>
              </li>
              <li>
                <Link className="text-[#fff8f4] no-underline hover:text-[#f2bdca]" to="/contacto">
                  Contacto
                </Link>
              </li>
            </ul>
          </div>

          {/* CONTACTO Y REDES */}
          <div>
            <h3 className="mb-4 text-lg font-bold">Contáctanos</h3>
            <p className="mb-3 text-sm">📍 Medellín, Colombia</p>
            <Link to="/contacto" className="text-sm text-[#f5dfe1] underline">
              Información de contacto
            </Link>

            <h4 className="mb-3 mt-6 font-bold">Síguenos</h4>
            <div className="flex flex-wrap gap-3 text-sm">
              <a
                href="https://www.instagram.com/"
                target="_blank"
                rel="noreferrer"
                className="text-[#fff8f4] hover:text-[#f2bdca]"
              >
                Instagram
              </a>
              <a
                href="https://www.facebook.com/"
                target="_blank"
                rel="noreferrer"
                className="text-[#fff8f4] hover:text-[#f2bdca]"
              >
                Facebook
              </a>
              <a
                href="https://www.tiktok.com/"
                target="_blank"
                rel="noreferrer"
                className="text-[#fff8f4] hover:text-[#f2bdca]"
              >
                TikTok
              </a>
            </div>
          </div>

          {/* GOOGLE MAPS */}
          <div>
            <h3 className="mb-4 text-lg font-bold">Nuestra ubicación</h3>
            <div className="overflow-hidden rounded-xl">
              <iframe
                title="Ubicación de referencia en Medellín"
                src="https://www.google.com/maps?q=Medell%C3%ADn%2C%20Colombia&output=embed"
                width="100%"
                height="180"
                style={{ border: 0 }}
                loading="lazy"
                allowFullScreen
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </div>
        </div>

        {/* DERECHOS RESERVADOS */}
        <div className="border-t border-white/20 px-4 py-5 text-center text-sm">
          © {new Date().getFullYear()} Dulce Encanto. Todos los derechos reservados.
          Propiedad intelectual protegida.
        </div>
      </footer>

      {/* BOTÓN FLOTANTE DE WHATSAPP: SE MANTIENE EN ESTE FOOTER */}
      <a
        href={enlaceWhatsApp}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Contactar por WhatsApp"
        title="Contáctanos por WhatsApp"
        className="fixed bottom-5 right-5 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-xl transition duration-300 hover:scale-110 hover:bg-[#1DA851] hover:shadow-2xl focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-[#9be7b4]"
      >
        <svg
          viewBox="0 0 32 32"
          className="h-8 w-8"
          role="img"
          aria-hidden="true"
        >
          <path
            fill="currentColor"
            d="M16.02 3.2c-7.05 0-12.78 5.72-12.78 12.77 0 2.25.59 4.44 1.72 6.37L3.13 28.8l6.62-1.74a12.75 12.75 0 0 0 6.27 1.64h.01c7.04 0 12.77-5.73 12.77-12.77 0-3.41-1.33-6.62-3.74-9.03a12.68 12.68 0 0 0-9.04-3.7Zm.01 23.33h-.01a10.6 10.6 0 0 1-5.4-1.48l-.39-.23-3.93 1.03 1.05-3.83-.25-.4a10.55 10.55 0 0 1-1.62-5.65c0-5.84 4.75-10.59 10.6-10.59 2.83 0 5.49 1.1 7.49 3.1a10.52 10.52 0 0 1 3.1 7.5c0 5.84-4.75 10.59-10.64 10.59Z"
          />
          <path
            fill="currentColor"
            d="M22.18 18.14c-.34-.17-2.02-1-2.33-1.11-.31-.12-.54-.17-.77.17-.23.35-.88 1.11-1.08 1.34-.2.23-.4.26-.74.09-.34-.17-1.44-.53-2.74-1.69-1.01-.9-1.69-2.01-1.89-2.36-.2-.35-.02-.54.15-.71.15-.15.34-.4.51-.6.17-.2.23-.35.34-.58.11-.23.06-.43-.03-.6-.09-.17-.77-1.86-1.06-2.55-.28-.66-.56-.57-.77-.58h-.66c-.23 0-.6.09-.91.43-.31.34-1.2 1.17-1.2 2.84s1.23 3.3 1.4 3.53c.17.23 2.42 3.7 5.86 5.18.82.35 1.46.56 1.96.72.82.26 1.56.22 2.15.13.66-.1 2.02-.83 2.31-1.63.28-.8.28-1.49.2-1.63-.09-.14-.31-.23-.65-.4Z"
          />
        </svg>
      </a>
    </>
  );
};

export default Footer;
