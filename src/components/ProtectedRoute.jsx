import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

const ProtectedRoute = ({ allowedRoles = [] }) => {
  const { user, loading } = useAuth();

  if (loading) return <div className="flex justify-center items-center h-screen">Chargement...</div>;
  if (!user) return <Navigate to="/login" replace />;
  
  // Si l'utilisateur n'a pas le rôle requis pour cette route spécifique
  if (allowedRoles.length && !allowedRoles.includes(user.role)) {
    if (user.role === 'Enseignant') return <Navigate to="/espace-enseignant" replace />;
    if (user.role === 'Etudiant') return <Navigate to="/mon-espace" replace />; // 🟢 Redirection propre pour l'étudiant
    
    return <Navigate to="/" replace />;
  }
  
  return <Outlet />;
};

export default ProtectedRoute;