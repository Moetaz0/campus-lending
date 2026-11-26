import { Navigate, Route, Routes } from "react-router-dom";
import { isAdmin, isStaff, useAuth } from "./auth.jsx";
import Layout from "./components/Layout.jsx";
import { Spinner } from "./components/ui.jsx";
import Audit from "./pages/Audit.jsx";
import Catalog from "./pages/Catalog.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Loans from "./pages/Loans.jsx";
import Login from "./pages/Login.jsx";
import Users from "./pages/Users.jsx";

function Protected({ children, allow }) {
  const { user, loading } = useAuth();
  if (loading) return <Spinner label="Checking your session" />;
  if (!user) return <Navigate to="/login" replace />;
  if (allow && !allow(user)) return <Navigate to="/" replace />;
  return children;
}

function Home() {
  const { user } = useAuth();
  return <Navigate to={isStaff(user) ? "/dashboard" : "/catalog"} replace />;
}

export default function App() {
  const { user, loading } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={!loading && user ? <Navigate to="/" replace /> : <Login />} />
      <Route
        element={
          <Protected>
            <Layout />
          </Protected>
        }
      >
        <Route index element={<Home />} />
        <Route path="/dashboard" element={<Protected allow={isStaff}><Dashboard /></Protected>} />
        <Route path="/catalog" element={<Catalog />} />
        <Route path="/loans" element={<Loans />} />
        <Route path="/users" element={<Protected allow={isAdmin}><Users /></Protected>} />
        <Route path="/audit" element={<Protected allow={isAdmin}><Audit /></Protected>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
