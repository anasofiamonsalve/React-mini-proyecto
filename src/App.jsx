import { Routes, Route, useLocation } from "react-router-dom";

import Header from "./components/Header.jsx";
import Footer from "./components/footer.jsx";
import Index from "./pages/Index.jsx";
import Nosotros from "./pages/Nosotros.jsx";
import Contacto from "./pages/Contacto.jsx";
import Login from "./pages/Login.jsx";
import Registro from "./pages/Registro.jsx";
import RecoverPassword from "./pages/RecoverPassword.jsx";
import AdminPanel from "./pages/AdminPanel.jsx";
import EmployeePanel from "./pages/EmployeePanel.jsx";

import "./App.css";

const App = () => {
  const location = useLocation();
  const isDashboard = location.pathname.startsWith("/panel/");

  return (
    <>
      {!isDashboard && <Header />}

      <Routes>
        <Route path="/" element={<Index />} />
        <Route path="/nosotros" element={<Nosotros />} />
        <Route path="/contacto" element={<Contacto />} />
        <Route path="/login" element={<Login />} />
        <Route path="/registro" element={<Registro />} />
        <Route path="/recuperar" element={<RecoverPassword />} />

        {/* Paneles internos, separados del Header y Footer públicos */}
        <Route path="/panel/admin" element={<AdminPanel />} />
        <Route path="/panel/empleado" element={<EmployeePanel />} />

        <Route
          path="*"
          element={
            <div className="mx-auto max-w-3xl px-6 py-20 text-center">
              <h1 className="font-serif text-4xl font-bold text-[#68434a]">404</h1>
              <p className="mt-4 text-[#876f70]">La página que buscas no existe.</p>
            </div>
          }
        />
      </Routes>

      {!isDashboard && <Footer />}
    </>
  );
};

export default App;
