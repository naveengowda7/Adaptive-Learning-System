import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./hooks/useAuth";
import RegisterPage from "./pages/RegisterPage";
import LoginPage from "./pages/LoginPage";
import DashboardPage from "./pages/DashboardPage";
import ModuleListPage from "./pages/ModuleListPage";
import ModuleDetailPage from "./pages/ModuleDetailPage";
import LearnPage from "./pages/LearnPage";
import QueryPage from "./pages/QueryPage";
import ProjectsPage from "./pages/ProjectsPage";
import HomePage from "./pages/HomePage";
import ProjectPage from "./pages/ProjectPage";
import RemedialPage from "./pages/RemedialPage";
import "./styles/global.css";

function PrivateRoute({ children }) {
  const { user } = useAuth();
  return user ? children : <Navigate to="/login" replace />;
}

function PublicRoute({ children }) {
  const { user } = useAuth();
  return !user ? children : <Navigate to="/dashboard" replace />;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route
        path="/register"
        element={
          <PublicRoute>
            <RegisterPage />
          </PublicRoute>
        }
      />
      <Route
        path="/login"
        element={
          <PublicRoute>
            <LoginPage />
          </PublicRoute>
        }
      />
      <Route
        path="/dashboard"
        element={
          <PrivateRoute>
            <DashboardPage />
          </PrivateRoute>
        }
      />
      <Route
        path="/modules"
        element={
          <PrivateRoute>
            <ModuleListPage />
          </PrivateRoute>
        }
      />
      <Route
        path="/modules/:id"
        element={
          <PrivateRoute>
            <ModuleDetailPage />
          </PrivateRoute>
        }
      />
      <Route
        path="/learn/:id"
        element={
          <PrivateRoute>
            <LearnPage />
          </PrivateRoute>
        }
      />
      <Route
        path="/query/:id"
        element={
          <PrivateRoute>
            <QueryPage />
          </PrivateRoute>
        }
      />
      <Route
        path="/projects"
        element={
          <PrivateRoute>
            <ProjectsPage />
          </PrivateRoute>
        }
      />
      <Route
        path="/projects/:id"
        element={
          <PrivateRoute>
            <ProjectPage />
          </PrivateRoute>
        }
      />
      <Route
        path="/remedial/:id"
        element={
          <PrivateRoute>
            <RemedialPage />
          </PrivateRoute>
        }
      />
      <Route
        path="/remedial/:id/:depth"
        element={
          <PrivateRoute>
            <RemedialPage />
          </PrivateRoute>
        }
      />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}
