import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useEffect, useState, useCallback, useRef } from 'react';
import { fetchTodayAttendance, fetchHourlyLogs, fetchTasks } from '../services/api.js';

const ALL_LINKS = [
  { to: '/login', label: 'Login' },
  { to: '/tasks', label: 'Daily Task / Tracker' },
  { to: '/attendance', label: 'Attendance' },
  { to: '/status', label: 'Work Status' },
  { to: '/task-mgmt', label: 'Task Management' },
  { to: '/leaves', label: 'Leave Application', employeeOnly: true },
  { to: '/leaves/teamleader', label: 'Leave Requests', teamleaderOnly: true },
  { to: '/holidays', label: 'Calendar', teamleaderOnly: true },
  { to: '/employees', label: 'Employees', teamleaderOnly: true },
  { to: '/daily-report', label: 'Daily Report', employeeOnly: true },
  { to: '/daily-reports/teamleader', label: 'Daily Reports', teamleaderOnly: true },
  { to: '/expenses', label: 'Expenditure', employeeOnly: true },
  { to: '/expenditures/teamleader', label: 'Expenditures', teamleaderOnly: true }
];

export function TopNav() {
  const navigate = useNavigate();
  const location = useLocation();
  // Disable task-related links when env flag is falsy
  const enableTaskMgmt = import.meta.env.VITE_ENABLE_TASK_MANAGEMENT === 'true';

  const [user, setUser] = useState(null);
  const [assignedTasks, setAssignedTasks] = useState([]);
  const taskIntervalRef = useRef(null);

  // Default avatar with better visibility on dark background
  const defaultAvatarSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><rect fill="#4a5568" width="100%" height="100%" rx="32"/><circle cx="32" cy="24" r="10" fill="#cbd5e0"/><ellipse cx="32" cy="48" rx="18" ry="12" fill="#cbd5e0"/></svg>`;
  const defaultAvatar = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(defaultAvatarSvg)}`;

  // Function to load user from localStorage
  const loadUser = () => {
    try {
      const stored = localStorage.getItem('user');
      if (stored) {
        const parsed = JSON.parse(stored);
        console.log('TopNav loaded user:', parsed, 'has profile_photo:', !!parsed.profile_photo);
        setUser(parsed);
      } else {
        setUser(null);
      }
    } catch (e) {
      console.error('Error loading user:', e);
      setUser(null);
    }
  };

  useEffect(() => {
    // Load user on mount
    loadUser();

    // Listen for cross-component user updates (dispatched by profile page)
    const onUserUpdated = (ev) => {
      try {
        const payloadUser = ev?.detail || JSON.parse(localStorage.getItem('user') || 'null');
        console.log('TopNav user-updated event:', payloadUser);
        setUser(payloadUser);
      } catch (err) {
        setUser(null);
      }
    };

    // Listen for storage changes (when login happens in same tab)
    const onStorageChange = (e) => {
      if (e.key === 'user' || e.key === 'token') {
        console.log('TopNav detected storage change, reloading user');
        loadUser();
      }
    };

    // Listen for custom login event
    const onLogin = () => {
      console.log('TopNav detected login event, reloading user');
      loadUser();
    };

    window.addEventListener('user-updated', onUserUpdated);
    window.addEventListener('storage', onStorageChange);
    window.addEventListener('user-login', onLogin);
    
    // Also check periodically (fallback for same-tab updates) - use ref to avoid dependency issues
    const interval = setInterval(() => {
      const currentUser = localStorage.getItem('user');
      if (currentUser) {
        try {
          const parsed = JSON.parse(currentUser);
          const stored = localStorage.getItem('user');
          if (stored) {
            const currentParsed = JSON.parse(stored);
            const currentId = currentParsed?.id;
            // Get current state without causing re-render
            const stateUser = JSON.parse(localStorage.getItem('user') || 'null');
            const stateId = stateUser?.id;
            if (currentId !== stateId) {
              console.log('TopNav detected user ID change, reloading');
              loadUser();
            }
          }
        } catch (e) {
          // ignore parse errors
        }
      } else {
        // Check if user state exists but localStorage doesn't
        const stored = localStorage.getItem('user');
        if (!stored) {
          setUser(null);
        }
      }
    }, 5000); // Increased interval to 5 seconds to reduce load

    return () => {
      window.removeEventListener('user-updated', onUserUpdated);
      window.removeEventListener('storage', onStorageChange);
      window.removeEventListener('user-login', onLogin);
      clearInterval(interval);
    };
  }, []); // Empty dependency array - only run on mount/unmount

  // Load assigned tasks for managers - using useCallback to prevent recreation
  const loadAssignedTasks = useCallback(async () => {
    const currentUser = user; // Capture user at the time of callback creation
    if (!currentUser || (currentUser.role !== 'teamleader' && currentUser.role !== 'admin' && currentUser.role !== 'cfo' && currentUser.role !== 'ceo')) {
      setAssignedTasks([]);
      return;
    }

    try {
      const allTasks = await fetchTasks();
      if (allTasks && Array.isArray(allTasks)) {
        const managerTasks = allTasks.filter(
          task => task.assignee_id === currentUser.id || task.created_by === currentUser.id
        );
        const activeTasks = managerTasks.filter(
          task => task.status !== 'done' && task.status !== 'deployed' && task.status !== 'completed'
        );
        setAssignedTasks(activeTasks);
      } else {
        setAssignedTasks([]);
      }
    } catch (error) {
      console.error('Error loading assigned tasks:', error);
      setAssignedTasks([]);
    }
  }, [user?.id, user?.role]); // Only depend on user.id and user.role, not the entire user object

  // Load assigned tasks when user changes
  useEffect(() => {
    // Clear any existing interval
    if (taskIntervalRef.current) {
      clearInterval(taskIntervalRef.current);
      taskIntervalRef.current = null;
    }

    if (user && (user.role === 'teamleader' || user.role === 'admin' || user.role === 'cfo' || user.role === 'ceo')) {
      // Load immediately
      loadAssignedTasks();
      // Refresh tasks every 60 seconds (increased from 30 to reduce API calls)
      taskIntervalRef.current = setInterval(() => {
        loadAssignedTasks();
      }, 60000);
    } else {
      setAssignedTasks([]);
    }

    // Cleanup on unmount or when user changes
    return () => {
      if (taskIntervalRef.current) {
        clearInterval(taskIntervalRef.current);
        taskIntervalRef.current = null;
      }
    };
  }, [user?.id, user?.role, loadAssignedTasks]); // Include loadAssignedTasks but it's now stable

  const links = ALL_LINKS.filter((l) => {
    // Hide all links for managers/admins/cfo/ceo - they should only see welcome message
    if (user && (user.role === 'manager' || user.role === 'admin' || user.role === 'cfo' || user.role === 'ceo')) {
      return false;
    }
    
    // Hide task-related links if task management is disabled
    if (!enableTaskMgmt) {
      if (l.to === '/tasks' || l.to === '/task-mgmt') return false;
    }
    
    // Hide login link if user is already logged in
    if (user && l.to === '/login') return false;
    
    // Show manager-only links only to managers/admins (legacy support)
    if (l.managerOnly && (!user || (user.role !== 'manager' && user.role !== 'admin'))) {
      return false;
    }
    
    // Show teamleader-only links only to teamleaders/admins/cfo/ceo (not managers)
    if (l.teamleaderOnly && (!user || (user.role !== 'teamleader' && user.role !== 'admin' && user.role !== 'cfo' && user.role !== 'ceo'))) {
      return false;
    }
    
    // Show employee-only links only to employees
    if (l.employeeOnly && (!user || user.role !== 'user')) {
      return false;
    }
    
    return true;
  });

  async function handleLogout() {
    // Try to capture today's attendance and hourly logs before clearing auth
    try {
      const attendance = await fetchTodayAttendance();
      const logs = await fetchHourlyLogs();

      // Compute basic summary
      const login_time = attendance?.login_time || null;
      const logout_time = attendance?.logout_time || null;
      let total_hours = null;
      if (login_time && logout_time) {
        const diff = new Date(logout_time) - new Date(login_time);
        total_hours = Math.round((diff / (1000 * 60 * 60)) * 100) / 100; // two decimals
      }

      const tasks_completed = Array.isArray(logs) ? logs.length : 0;
      const activity_summary = (Array.isArray(logs) ? logs : []).slice(0, 5).map((l) => l.description || `${l.hour_slot}:00`);

      const summary = {
        login_time,
        logout_time,
        total_hours,
        tasks_completed,
        activity_summary
      };

      sessionStorage.setItem('logoutSummary', JSON.stringify(summary));
    } catch (err) {
      // If fetching fails (missing token etc), still clear and continue
      console.warn('Could not fetch logout summary', err?.message || err);
      sessionStorage.removeItem('logoutSummary');
    }

    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
    navigate('/login');
  }

  return (
    <nav
      className="topbar"
      style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 24px', minHeight: 72 }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '22px', fontSize: '15px' }}>
        {/* Show brand/logo for all users */}
        <NavLink
            to="/?charts=true"
            className="brand"
            style={{ 
              textDecoration: 'none', 
              color: 'inherit', 
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'flex-start',
              height: 'auto',
              paddingTop: '2px'
            }}
            onClick={(e) => {
              e.preventDefault();
              navigate('/?charts=true');
            }}
          >
            <img 
              src="/vita-systems-logo.png" 
              alt="Vita Systems Logo" 
              style={{ 
                height: '70px', 
                width: 'auto',
                maxWidth: '350px',
                objectFit: 'contain',
                display: 'none',
                marginTop: '-8px',
                alignSelf: 'flex-start'
              }}
              onLoad={(e) => {
                // Show image if it loads successfully
                e.target.style.display = 'block';
                const fallback = e.target.nextElementSibling;
                if (fallback) {
                  fallback.style.display = 'none';
                }
              }}
              onError={(e) => {
                // Hide image and show text fallback if image doesn't load
                e.target.style.display = 'none';
                const fallback = e.target.nextElementSibling;
                if (fallback) {
                  fallback.style.display = 'block';
                }
              }}
            />
            <div style={{ display: 'block', lineHeight: 1.05 }}>
              <span className="brand-primary" style={{ display: 'block', fontWeight: 800, fontSize: '20px' }}>VITA SYSTEMS</span>
              <span className="brand-secondary" style={{ display: 'block', fontSize: '14px', marginTop: 4 }}>PRIVATE LIMITED</span>
            </div>
          </NavLink>

        {links.map((link) => {
          // If the Employee link is clicked while already logged in, send user to dashboard instead of login page
          if (link.to === '/login' && user) {
            return (
              <NavLink key="employee" to="/">
                {link.label}
              </NavLink>
            );
          }

          // Add click handler for Employee link to reset registration mode
          if (link.to === '/login') {
            // If already on /login route, use button to ensure click handler works
            if (location.pathname === '/login') {
              return (
                <button
                  key={link.to}
                  onClick={() => {
                    // Dispatch event to reset registration mode
                    window.dispatchEvent(new CustomEvent('reset-to-login'));
                  }}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: 'inherit',
                    cursor: 'pointer',
                    padding: '6px 10px',
                    borderRadius: '6px',
                    fontSize: '15px',
                    textDecoration: 'none'
                  }}
                  onMouseOver={(e) => e.target.style.background = 'rgba(255, 255, 255, 0.12)'}
                  onMouseOut={(e) => e.target.style.background = 'transparent'}
                >
                  {link.label}
                </button>
              );
            }
            // Otherwise use NavLink for navigation
            return (
              <NavLink 
                key={link.to} 
                to={link.to}
                onClick={() => {
                  // Dispatch event to reset registration mode
                  window.dispatchEvent(new CustomEvent('reset-to-login'));
                }}
              >
                {link.label}
              </NavLink>
            );
          }

          return (
            <NavLink key={link.to} to={link.to}>
              {link.label}
            </NavLink>
          );
        })}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        {!user ? (
          // show login control on the right when not authenticated
          <NavLink to="/login" className="btn btn-primary" style={{ padding: '6px 10px', borderRadius: 4 }}>
            Login
          </NavLink>
        ) : (
          // when logged in, show assigned tasks (for managers), profile image, and logout control
          <>
            {/* Show assigned tasks for teamleaders only (not for admin/cfo/ceo) */}
            {user.role === 'teamleader' && (
              <div style={{ position: 'relative' }}>
                <button
                  onClick={() => {
                    // Navigate to status page to show only TO DO list
                    navigate('/status?view=todo');
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '8px 12px',
                    backgroundColor: 'rgba(255, 255, 255, 0.1)',
                    border: '1px solid rgba(255, 255, 255, 0.2)',
                    borderRadius: '6px',
                    color: 'white',
                    cursor: 'pointer',
                    fontSize: '14px',
                    fontWeight: 500
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.15)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.1)';
                  }}
                >
                  <span>📋 Assigned Works</span>
                </button>

              </div>
            )}

            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <button
                onClick={() => navigate('/profile')}
                title="Edit profile"
                style={{ 
                  background: 'transparent', 
                  border: 'none', 
                  padding: 0, 
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <img
                  src={user.profile_photo || defaultAvatar}
                  alt="Profile"
                  onError={(e) => { 
                    console.log('Image load error, using default avatar');
                    e.currentTarget.src = defaultAvatar; 
                  }}
                  style={{ 
                    width: 40, 
                    height: 40, 
                    borderRadius: '50%', 
                    objectFit: 'cover', 
                    border: '2px solid rgba(255, 255, 255, 0.3)',
                    backgroundColor: '#4a5568',
                    display: 'block'
                  }}
                />
              </button>

              <button 
                onClick={handleLogout} 
                className="btn btn-ghost" 
                style={{ 
                  padding: '6px 12px', 
                  borderRadius: 4,
                  background: 'rgba(255, 255, 255, 0.1)',
                  color: 'white',
                  border: '1px solid rgba(255, 255, 255, 0.2)'
                }}
              >
                Logout
              </button>
            </div>
          </>
        )}
      </div>
    </nav>
  );
}

