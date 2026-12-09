import { Navigate, useLocation } from "react-router-dom";
import { useAuth, getRedirectPathByRole } from "../../context/AuthContext.js";
import type { UserRole } from "../../api/auth.api.js";

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}

export function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7FAF8] text-emerald-900">
        <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-white px-5 py-3 shadow-sm">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
          <span className="text-sm font-medium">Vérification de session...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={getRedirectPathByRole(user.role)} replace />;
  }

  return <>{children}</>;
}