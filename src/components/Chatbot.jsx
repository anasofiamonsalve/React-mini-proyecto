
import { useState } from "react";
import "./Chatbot.css";

const respuestas = [
  {
    palabras: ["hola", "buenas", "buenos dias", "buenas tardes", "buenas noches", "hey"],
    respuesta:
      "¡Hola! ❤️ Bienvenido a Dulce Encanto. Estoy aquí para ayudarte. ¿Qué te gustaría saber?"
  },
  {
    palabras: [
      "que me ofrece",
      "que ofrece la pagina",
      "que ofrece dulce encanto",
      "que puedo encontrar",
      "que puedo hacer",
      "que servicios tienen",
      "que ofrece el sitio",
      "para que sirve la pagina",
      "que puedo realizar en la pagina",
      "que funcionalidades tiene",
      "que puedo hacer aqui",
      "informacion de la pagina",
      "informacion sobre dulce encanto",
      "que mas ofrece",
      "que mas puedo hacer"
    ],
    respuesta:
      "¡Dulce Encanto tiene varias opciones para ti! ❤️🍰 En nuestra página puedes consultar el catálogo de productos, realizar reservas, solicitar cotizaciones, consultar el estado de tus pedidos, realizar abonos y revisar los pagos pendientes. También puedes gestionar tu cuenta y comunicarte con nuestro equipo. ¡Todo para que disfrutes de nuestros productos!"
  },
  {
    palabras: [
      "donde esta",
      "donde queda",
      "ubicacion",
      "direccion",
      "lugar",
      "local",
      "como llego",
      "donde estan ubicados",
      "donde se encuentran",
      "queda cerca"
    ],
    respuesta:
      "¡Claro! ❤️ Puedes consultar nuestra ubicación y dirección en la sección Contacto de Dulce Encanto. ¡Esperamos tu visita!"
  },
  {
    palabras: [
      "como reservo unas galletas",
      "como reservar galletas",
      "quiero reservar galletas",
      "reservo unas galletas",
      "reservar galletas",
      "galletas",
      "galleta"
    ],
    respuesta:
      "¡Qué rico! 🍪❤️ Para reservar tus galletas, ingresa a la sección Productos, busca las galletas que deseas y selecciona la opción para realizar tu pedido o reserva. Completa los detalles solicitados y envía tu solicitud. Después, el administrador revisará tu pedido y te enviará una cotización."
  },
  {
    palabras: [
      "modificar mis datos",
      "modificar datos",
      "editar mis datos",
      "editar datos",
      "actualizar mis datos",
      "actualizar datos",
      "cambiar mis datos",
      "cambiar datos",
      "mis datos personales",
      "cambiar mi informacion",
      "editar mi informacion",
      "modificar mi perfil"
    ],
    respuesta:
      "¡Claro que sí! ❤️ Puedes modificar tus datos personales ingresando a tu cuenta de cliente. Busca la sección de tu perfil o información personal, donde podrás revisar y actualizar los datos habilitados para edición. Si no encuentras esa opción, comunícate con nuestro equipo administrativo."
  },
  {
    palabras: [
      "que productos venden",
      "que productos tienen",
      "catalogo",
      "productos",
      "producto",
      "tortas",
      "pasteles",
      "postres",
      "que venden"
    ],
    respuesta:
      "¡Tenemos deliciosas opciones para ti! 🍰❤️ Puedes conocer nuestros productos ingresando a la sección Productos de la página. Allí podrás consultar el catálogo y elegir lo que más te guste."
  },
  {
    palabras: [
      "cuanto cuesta",
      "cuanto valen",
      "precios",
      "precio",
      "valor de los productos",
      "cuanto vale"
    ],
    respuesta:
      "¡Con mucho gusto! ❤️ Puedes consultar los precios disponibles en la sección Productos. Si deseas realizar un pedido especial, puedes solicitar una cotización para conocer el valor total."
  },
  {
    palabras: [
      "como hacer una reserva",
      "como reservar",
      "quiero reservar",
      "hacer una reserva",
      "realizar una reserva",
      "reservar un producto",
      "hacer un pedido",
      "quiero pedir",
      "quiero comprar",
      "comprar",
      "reservas",
      "reserva",
      "reservar"
    ],
    respuesta:
      "¡Claro! ❤️ Para realizar una reserva, inicia sesión en tu cuenta, entra a la sección Productos, selecciona el producto que deseas y sigue los pasos para enviar tu solicitud. Después, el administrador podrá realizar una cotización."
  },
  {
    palabras: [
      "mis pedidos",
      "ver mis pedidos",
      "consultar pedidos",
      "pedido",
      "pedidos"
    ],
    respuesta:
      "¡Claro! ❤️ Puedes consultar tus pedidos ingresando a tu cuenta de cliente y buscando la sección de pedidos o reservas. Allí podrás revisar la información disponible sobre tus solicitudes."
  },
  {
    palabras: [
      "cotizacion",
      "cotizaciones",
      "que es una cotizacion",
      "como funciona la cotizacion",
      "ver cotizacion",
      "mi cotizacion"
    ],
    respuesta:
      "¡Con gusto! ❤️ Después de realizar una reserva, el administrador revisará tu solicitud y preparará una cotización con el valor correspondiente. Podrás consultar esa cotización desde tu cuenta de cliente."
  },
  {
    palabras: [
      "como pagar",
      "realizar un pago",
      "hacer un abono",
      "abonar",
      "abonos",
      "pagar",
      "pagos",
      "metodos de pago"
    ],
    respuesta:
      "¡Claro! ❤️ Cuando recibas la cotización de tu pedido, podrás realizar abonos para pagar el valor correspondiente. Recuerda que los pagos deben ser revisados y confirmados por el administrador."
  },
  {
    palabras: [
      "cuanto debo",
      "saldo pendiente",
      "cuanto me falta",
      "dinero pendiente",
      "deuda",
      "saldo"
    ],
    respuesta:
      "❤️ Puedes consultar el saldo pendiente de tu cotización ingresando a tu cuenta de cliente y revisando la información de tus pagos. Allí podrás verificar cuánto has abonado y cuánto te falta por pagar."
  },
  {
    palabras: [
      "estado de mi pedido",
      "como va mi pedido",
      "consultar estado",
      "estado del pedido",
      "estado de reserva"
    ],
    respuesta:
      "¡Claro! ❤️ Ingresa a tu cuenta de cliente y consulta la sección de pedidos o reservas para revisar el estado de tu solicitud. La información se actualizará según el proceso de tu pedido."
  },
  {
    palabras: [
      "entrega",
      "entregas",
      "domicilio",
      "domicilios",
      "envios",
      "recibir mi pedido"
    ],
    respuesta:
      "¡Por supuesto! ❤️ Para conocer la información sobre las entregas de tus pedidos, puedes comunicarte con nuestro equipo de Dulce Encanto o consultar los detalles disponibles al realizar tu reserva."
  },
  {
    palabras: [
      "horario",
      "horarios",
      "a que hora atienden",
      "cuando atienden",
      "horario de atencion"
    ],
    respuesta:
      "¡Gracias por preguntar! ❤️ Para conocer nuestros horarios de atención, consulta la sección Contacto de Dulce Encanto o comunícate con nuestro equipo."
  },
  {
    palabras: [
      "contacto",
      "telefono",
      "celular",
      "whatsapp",
      "comunicarme",
      "numero"
    ],
    respuesta:
      "¡Estamos para ayudarte! ❤️ Puedes encontrar nuestra información de contacto en la sección Contacto de la página de Dulce Encanto."
  },
  {
    palabras: [
      "mi cuenta",
      "cuenta",
      "perfil",
      "iniciar sesion",
      "registrarme",
      "crear cuenta",
      "registro"
    ],
    respuesta:
      "❤️ Desde tu cuenta de cliente puedes gestionar tu información personal, realizar reservas y consultar tus pedidos, cotizaciones y pagos. Si aún no tienes una cuenta, puedes registrarte desde nuestra página."
  },
  {
    palabras: [
      "servicios",
      "que servicios ofrece",
      "servicio"
    ],
    respuesta:
      "¡En Dulce Encanto queremos ofrecerte una experiencia deliciosa! 🍰❤️ Puedes consultar nuestros productos, realizar reservas, solicitar cotizaciones y hacer seguimiento a tus pedidos desde nuestra página."
  },
  {
    palabras: ["gracias", "muchas gracias", "te agradezco"],
    respuesta:
      "¡Con mucho gusto! ❤️ En Dulce Encanto estamos felices de ayudarte. ¡Esperamos que disfrutes nuestros productos!"
  },
  {
    palabras: ["adios", "hasta luego", "chao", "nos vemos"],
    respuesta:
      "¡Hasta pronto! ❤️ Gracias por visitar Dulce Encanto. ¡Que tengas un día muy dulce!"
  }
];

function normalizarTexto(texto) {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[¿?¡!.,]/g, "")
    .trim();
}

function obtenerRespuesta(mensaje) {
  const texto = normalizarTexto(mensaje);

  const resultado = respuestas.find((item) =>
    item.palabras.some((palabra) =>
      texto.includes(normalizarTexto(palabra))
    )
  );

  return resultado
    ? resultado.respuesta
    : "¡Gracias por tu pregunta! ❤️ Todavía no tengo esa información. Puedes consultar las secciones de nuestra página o comunicarte con el equipo de Dulce Encanto para recibir ayuda.";
}

export default function Chatbot() {
  const [abierto, setAbierto] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [conversacion, setConversacion] = useState([
    {
      tipo: "bot",
      texto:
        "¡Hola! ❤️ Soy el asistente virtual de Dulce Encanto. Estoy aquí para ayudarte. ¿Qué te gustaría saber?"
    }
  ]);

  const sugerencias = [
    "¿Qué ofrecen?",
    "Productos",
    "Reservar galletas",
    "Pagos",
    "Cotizaciones",
    "Mi cuenta",
    "Ubicación"
  ];

  function enviarMensaje(texto = mensaje) {
    if (!texto.trim()) return;

    const nuevoMensaje = {
      tipo: "usuario",
      texto: texto
    };

    const respuestaBot = {
      tipo: "bot",
      texto: obtenerRespuesta(texto)
    };

    setConversacion((anterior) => [
      ...anterior,
      nuevoMensaje,
      respuestaBot
    ]);

    setMensaje("");
  }

  function manejarEnvio(e) {
    e.preventDefault();
    enviarMensaje();
  }

  return (
    <div className="chatbot-container">
      <button
        className="chatbot-boton"
        onClick={() => setAbierto(!abierto)}
        aria-label="Abrir asistente virtual"
      >
        {abierto ? "✖" : "💬"}
      </button>

      {abierto && (
        <div className="chatbot-ventana">
          <div className="chatbot-header">
            <div>
              <h3>Dulce Encanto 🍰</h3>
              <span>Asistente virtual</span>
            </div>

            <button
              className="chatbot-cerrar"
              onClick={() => setAbierto(false)}
            >
              ✖
            </button>
          </div>

          <div className="chatbot-mensajes">
            {conversacion.map((item, index) => (
              <div
                key={index}
                className={`mensaje mensaje-${item.tipo}`}
              >
                {item.texto}
              </div>
            ))}

            {conversacion.length === 1 && (
              <div className="chatbot-sugerencias">
                <p>También puedes preguntarme:</p>

                {sugerencias.map((opcion, index) => (
                  <button
                    key={index}
                    onClick={() => enviarMensaje(opcion)}
                  >
                    {opcion}
                  </button>
                ))}
              </div>
            )}
          </div>

          <form
            className="chatbot-formulario"
            onSubmit={manejarEnvio}
          >
            <input
              type="text"
              placeholder="Escribe tu pregunta..."
              value={mensaje}
              onChange={(e) => setMensaje(e.target.value)}
            />

            <button type="submit">
              ➤
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
