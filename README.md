
# 🍰 Dulce Encanto

## Descripción del proyecto

**Dulce Encanto** es una aplicación web diseñada para facilitar la consulta, reserva y gestión de productos de repostería. Su objetivo es ofrecer a los clientes una experiencia sencilla y organizada, permitiéndoles conocer el catálogo de productos, realizar reservas, recibir cotizaciones y gestionar sus pagos desde una misma plataforma.

El sistema también cuenta con un módulo administrativo que permite gestionar los productos, las reservas, las cotizaciones, los pagos y el seguimiento de los pedidos.

## 🎯 Objetivo general

Desarrollar una aplicación web para Dulce Encanto que permita gestionar de manera eficiente los productos, las reservas, las cotizaciones y los pagos, mejorando la comunicación entre los clientes y el personal administrativo.

## ✨ Funcionalidades principales

### 👤 Módulo de clientes
- Registro e inicio de sesión.
- Gestión y actualización de datos personales.
- Consulta del catálogo de productos.
- Realización de reservas de productos.
- Consulta de cotizaciones.
- Registro de abonos y pagos.
- Consulta del saldo pendiente.
- Seguimiento del estado de los pedidos.

### 🛠️ Módulo administrativo
- Gestión de productos.
- Consulta y administración de reservas.
- Elaboración y envío de cotizaciones.
- Consulta y validación de abonos realizados por los clientes.
- Confirmación del pago total de las cotizaciones.
- Actualización del estado de los pedidos.
- Gestión de la información necesaria para la preparación de los productos.

### 💬 Asistente virtual
La aplicación cuenta con un chatbot que funciona como asistente virtual y permite responder preguntas frecuentes de los usuarios relacionadas con:

- Información general de Dulce Encanto.
- Productos disponibles.
- Reservas.
- Cotizaciones.
- Pagos y abonos.
- Ubicación y contacto.
- Gestión de la cuenta.

## 💳 Proceso de reservas y pagos

El funcionamiento del proceso de compra se desarrolla de la siguiente manera:

1. El cliente selecciona los productos que desea reservar.
2. El administrador revisa la solicitud.
3. El administrador genera una cotización con el valor correspondiente.
4. El cliente realiza abonos hasta completar el valor total.
5. El administrador revisa y confirma los pagos.
6. Cuando el pago está completo, el pedido puede avanzar a la etapa de preparación.

## 💻 Tecnologías utilizadas

### Frontend
- React: desarrollo de interfaces de usuario.
- Vite: herramienta de desarrollo y compilación.
- JavaScript: lógica e interactividad.
- HTML5: estructura de la aplicación.
- CSS3: estilos y diseño visual.
- React Router: navegación entre las diferentes páginas.

### Backend
- Python: lenguaje de programación.
- FastAPI: desarrollo de servicios y API.
- SQLAlchemy: interacción con la base de datos.
- Pydantic: validación de datos.

### Herramientas de desarrollo
- Visual Studio Code.
- Git y GitHub.
- Postman.
- Navegador web.

## 📁 Estructura del proyecto

```text
Dulce-Encanto/
│
├── Frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── context/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── package.json
│   └── README.md
│
└── Backend/
    ├── app/
    │   ├── main.py
    │   ├── models/
    │   ├── routes/
    │   ├── schemas/
    │   └── core/
    └── requirements.txt
```

*Nota: la estructura es una referencia general y puede variar según la organización actual de las carpetas del proyecto.*

## ⚙️ Instalación y ejecución

### 1. Clonar el repositorio

```bash
git clone URL_DEL_REPOSITORIO
```

### 2. Ingresar a la carpeta del frontend

```bash
cd Frontend
```

### 3. Instalar las dependencias

```bash
npm install
```

### 4. Ejecutar el proyecto

```bash
npm run dev
```

Vite iniciará el servidor de desarrollo. Abre en el navegador la dirección que aparece en la terminal.

### 5. Ejecutar el backend

Desde la carpeta `Backend`, activa el entorno virtual e instala las dependencias:

```bash
pip install -r requirements.txt
```

Ejecuta el servidor:

```bash
uvicorn app.main:app --reload
```

La documentación interactiva de la API de FastAPI estará disponible normalmente en:

```text
http://127.0.0.1:8000/docs
```

## 🚀 Alcance del proyecto

Dulce Encanto busca centralizar los procesos de atención al cliente, reservas, cotizaciones y pagos mediante una plataforma web. De esta manera, se facilita la organización administrativa y se mejora la experiencia de los usuarios durante el proceso de solicitud y compra de productos.

## 👩‍💻 Autores

Proyecto desarrollado como parte del proceso de formación en **Análisis y Desarrollo de Software**.

---

**Dulce Encanto – Endulzamos tus momentos especiales. ❤️🍰**
