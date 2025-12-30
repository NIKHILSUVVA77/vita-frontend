import { Navigate, useLocation } from 'react-router-dom';

export function ProtectedRoute({ children, requiredRole = null }) {
  const location = useLocation();
  
  // Check if user is authenticated
  const token = localStorage.getItem('token');
  const userStr = localStorage.getItem('user');
  
  if (!token || !userStr) {
    // Not authenticated - redirect to login
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  
  try {
    const user = JSON.parse(userStr);
    
    // If role is required, check if user has the right role
    if (requiredRole) {
      if (requiredRole === 'manager' && user.role !== 'manager' && user.role !== 'admin') {
        return <Navigate to="/login" replace />;
      }
      if (requiredRole === 'teamleader' && user.role !== 'teamleader' && user.role !== 'admin' && user.role !== 'cfo' && user.role !== 'ceo') {
        // Only teamleader, admin, cfo, ceo can access teamleader pages - managers cannot
        return <Navigate to="/login" replace />;
      }
      if (requiredRole === 'user' && user.role !== 'user') {
        return <Navigate to="/login" replace />;
      }
    }
    
    return children;
  } catch (e) {
    // Invalid user data - redirect to login
    return <Navigate to="/login" replace />;
  }
}
