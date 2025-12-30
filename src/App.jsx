import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { TopNav } from './components/TopNav.jsx';
import { AutoAttendance } from './components/AutoAttendance.jsx';
import { ProtectedRoute } from './components/ProtectedRoute.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Attendance from './pages/Attendance.jsx';
import Tasks from './pages/Tasks.jsx';
import Reports from './pages/Reports.jsx';
import Status from './pages/Status.jsx';
import Login from './pages/Login.jsx';
import Logout from './pages/Logout.jsx';
import Profile from './pages/Profile.jsx';
import EmployeeList from './pages/EmployeeList.jsx';
import UserAccount from './pages/UserAccount.jsx';
import TeamLeaderAttendance from './pages/TeamLeaderAttendance.jsx';
import LeaveApplication from './pages/LeaveApplication.jsx';
import TeamLeaderLeaveRequests from './pages/TeamLeaderLeaveRequests.jsx';
import HolidayManagement from './pages/HolidayManagement.jsx';
import DailyReport from './pages/DailyReport.jsx';
import TeamLeaderDailyReports from './pages/TeamLeaderDailyReports.jsx';
import Expenditures from './pages/Expenditures.jsx';
import TeamLeaderExpenditures from './pages/TeamLeaderExpenditures.jsx';

// Component to handle root route - redirect to login if not authenticated, or appropriate dashboard if authenticated
function RootRoute() {
  const navigate = useNavigate();
  const [isChecking, setIsChecking] = useState(true);
  
  useEffect(() => {
    const userStr = localStorage.getItem('user');
    const token = localStorage.getItem('token');
    
    if (!token || !userStr) {
      // Not authenticated - redirect to login
      navigate('/login', { replace: true });
      return;
    }
    
    try {
      const user = JSON.parse(userStr);
      // User is authenticated - redirect employees to /employeehome, teamleader to /teamleaderhome, manager/admin/cfo/ceo to /employeehome (welcome page)
      if (user.role === 'user') {
        navigate('/employeehome', { replace: true });
      } else if (user.role === 'teamleader') {
        // Team leader - redirect to /teamleaderhome
        navigate('/teamleaderhome', { replace: true });
      } else if (user.role === 'manager' || user.role === 'admin' || user.role === 'cfo' || user.role === 'ceo') {
        // Manager/Admin/CFO/CEO - redirect to employee home (shows welcome message)
        navigate('/employeehome', { replace: true });
      } else {
        navigate('/teamleaderhome', { replace: true }); // Default for other roles
      }
    } catch (e) {
      // Invalid user data
      localStorage.removeItem('user');
      localStorage.removeItem('token');
      navigate('/login', { replace: true });
    }
  }, [navigate]);
  
  if (isChecking) {
    return <div style={{ padding: '20px', textAlign: 'center' }}>Loading...</div>;
  }
  
  // If authenticated manager/admin, show dashboard
  return <Dashboard />;
}

export default function App() {
  const location = useLocation();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  
  // Check authentication status
  useEffect(() => {
    const checkAuth = () => {
      const token = localStorage.getItem('token');
      const user = localStorage.getItem('user');
      setIsAuthenticated(!!(token && user));
    };
    
    checkAuth();
    
    // Listen for auth changes
    const handleStorageChange = () => {
      checkAuth();
    };
    
    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('user-login', handleStorageChange);
    
    // Also check periodically for same-tab updates
    const interval = setInterval(checkAuth, 500);
    
    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('user-login', handleStorageChange);
      clearInterval(interval);
    };
  }, []);
  
  // Determine if current route is a login/register page
  const isLoginPage = location.pathname === '/login' || location.pathname === '/logout';
  
  // Show TopNav and AutoAttendance only when authenticated and not on login pages
  const showNavAndAttendance = isAuthenticated && !isLoginPage;
  
  return (
    <div className="layout">
      {showNavAndAttendance && <AutoAttendance />}
      {showNavAndAttendance && <TopNav />}
      <main className="content" style={!showNavAndAttendance ? { padding: 0, margin: 0 } : {}}>
        <Routes>
          <Route path="/" element={<RootRoute />} />
          <Route path="/employeehome" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="/teamleaderhome" element={<ProtectedRoute requiredRole="teamleader"><Dashboard /></ProtectedRoute>} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Login />} />
          <Route path="/logout" element={<Logout />} />
          <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
          <Route path="/attendance" element={<ProtectedRoute><Attendance /></ProtectedRoute>} />
          <Route path="/attendance/teamleader" element={<ProtectedRoute requiredRole="teamleader"><TeamLeaderAttendance /></ProtectedRoute>} />
          {import.meta.env.VITE_ENABLE_TASK_MANAGEMENT === 'true' && (
            <Route path="/tasks" element={<ProtectedRoute><Tasks /></ProtectedRoute>} />
          )}
          <Route path="/reports" element={<ProtectedRoute><Reports /></ProtectedRoute>} />
          <Route path="/status" element={<ProtectedRoute><Status /></ProtectedRoute>} />
          <Route path="/employees" element={<ProtectedRoute><EmployeeList /></ProtectedRoute>} />
          <Route path="/user/:userId" element={<ProtectedRoute><UserAccount /></ProtectedRoute>} />
          <Route path="/leaves" element={<ProtectedRoute><LeaveApplication /></ProtectedRoute>} />
          <Route path="/leaves/teamleader" element={<ProtectedRoute requiredRole="teamleader"><TeamLeaderLeaveRequests /></ProtectedRoute>} />
          <Route path="/holidays" element={<ProtectedRoute requiredRole="teamleader"><HolidayManagement /></ProtectedRoute>} />
          <Route path="/daily-report" element={<ProtectedRoute><DailyReport /></ProtectedRoute>} />
          <Route path="/daily-reports/teamleader" element={<ProtectedRoute requiredRole="teamleader"><TeamLeaderDailyReports /></ProtectedRoute>} />
          <Route path="/expenses" element={<ProtectedRoute><Expenditures /></ProtectedRoute>} />
          <Route path="/expenditures/teamleader" element={<ProtectedRoute requiredRole="teamleader"><TeamLeaderExpenditures /></ProtectedRoute>} />

          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </main>
    </div>
  );
}

