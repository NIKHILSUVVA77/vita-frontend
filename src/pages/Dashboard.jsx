import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { fetchManagerOverview, fetchTodayAttendance, fetchHourlyLogs, fetchHolidays, fetchTasks, fetchEmployees } from '../services/api.js';

// Sample data - replace with actual API data
const COLORS = ['#ec4899', '#60a5fa', '#fbbf24', '#a78bfa', '#f97316', '#34d399'];

export default function Dashboard() {
  const [searchParams] = useSearchParams();
  const showCharts = searchParams.get('charts') === 'true';
  
  const [user, setUser] = useState(null);
  const [viewTab, setViewTab] = useState('chart-view');
  const [filterGroup, setFilterGroup] = useState('All Groups');
  const [filterUser, setFilterUser] = useState('All Users');
  const [dateFrom, setDateFrom] = useState(new Date().toISOString().split('T')[0]);
  const [dateTo, setDateTo] = useState(new Date().toISOString().split('T')[0]);
  const [data, setData] = useState(null);
  const [attendance, setAttendance] = useState(null);
  const [logs, setLogs] = useState([]);
  const [upcomingHolidays, setUpcomingHolidays] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [employees, setEmployees] = useState([]);

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    if (storedUser) {
      try {
        const parsedUser = JSON.parse(storedUser);
        setUser(parsedUser);
        
        // Load data based on user role and whether charts are requested
        if (showCharts || parsedUser.role === 'teamleader') {
          fetchManagerOverview().then(setData).catch(() => setData(null));
          // Load tasks for manager dashboard
          fetchTasks().then(setTasks).catch(() => setTasks([]));
          // Load employees list for dropdown
          fetchEmployees().then(setEmployees).catch(() => setEmployees([]));
        }
        if (!showCharts) {
          const loadAttendanceData = () => {
            fetchTodayAttendance().then(setAttendance).catch(() => setAttendance(null));
            fetchHourlyLogs().then(setLogs).catch(() => setLogs([]));
          };
          loadAttendanceData();
          
          // Load upcoming holidays for current and next month
          const loadHolidays = async () => {
            try {
              const currentYear = new Date().getFullYear();
              const currentMonth = new Date().getMonth() + 1;
              const nextMonth = currentMonth === 12 ? 1 : currentMonth + 1;
              const nextYear = currentMonth === 12 ? currentYear + 1 : currentYear;
              
              const today = new Date();
              today.setHours(0, 0, 0, 0);
              
              // Fetch holidays for current year and next year (if next month is in next year)
              const [currentYearHolidays, nextYearHolidays] = await Promise.all([
                fetchHolidays({ year: currentYear }),
                nextYear !== currentYear ? fetchHolidays({ year: nextYear }) : Promise.resolve([])
              ]);
              
              const allHolidays = [...currentYearHolidays, ...nextYearHolidays];
              
              // Filter upcoming holidays (current month and next month, from today onwards)
              const upcoming = allHolidays.filter(holiday => {
                const holidayDate = new Date(holiday.holiday_date);
                holidayDate.setHours(0, 0, 0, 0);
                const holidayMonth = holidayDate.getMonth() + 1;
                const holidayYear = holidayDate.getFullYear();
                
                // Include holidays from current month or next month that are today or in the future
                const isCurrentMonth = holidayYear === currentYear && holidayMonth === currentMonth;
                const isNextMonth = holidayYear === nextYear && holidayMonth === nextMonth;
                
                return (isCurrentMonth || isNextMonth) && holidayDate >= today;
              }).sort((a, b) => new Date(a.holiday_date) - new Date(b.holiday_date));
              
              setUpcomingHolidays(upcoming);
            } catch (err) {
              console.error('Error loading holidays:', err);
              setUpcomingHolidays([]);
            }
          };
          loadHolidays();
          
          // Listen for attendance updates from AutoAttendance component
          const handleAttendanceUpdate = () => {
            loadAttendanceData();
          };
          window.addEventListener('attendance-updated', handleAttendanceUpdate);
          
          return () => {
            window.removeEventListener('attendance-updated', handleAttendanceUpdate);
          };
        }
      } catch (e) {
        console.error('Failed to parse user:', e);
      }
    }
  }, [showCharts]);

  // Filter tasks based on selected user
  const getFilteredTasks = () => {
    if (!tasks || tasks.length === 0) {
      return [];
    }
    
    // If "All Users" is selected, return all tasks
    if (filterUser === 'All Users') {
      return tasks;
    }
    
    // Otherwise, filter by selected user ID
    const selectedUserId = parseInt(filterUser);
    if (isNaN(selectedUserId)) {
      return tasks;
    }
    
    return tasks.filter(task => task.assignee_id === selectedUserId);
  };

  // Calculate overdue tasks by user
  const calculateOverdueTasksByUser = () => {
    const filteredTasks = getFilteredTasks();
    if (!filteredTasks || filteredTasks.length === 0) {
      return [];
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Filter tasks that are overdue (due_date < today and not completed)
    const overdueTasks = filteredTasks.filter(task => {
      if (!task.due_date) return false;
      
      // Check if task is not completed
      const isNotCompleted = task.status !== 'done' && 
                             task.status !== 'deployed' && 
                             task.status !== 'completed';
      
      if (!isNotCompleted) return false;

      // Check if due date has passed
      const dueDate = new Date(task.due_date);
      dueDate.setHours(0, 0, 0, 0);
      
      return dueDate < today;
    });

    // Group by user and count overdue tasks
    const userOverdueCount = {};
    overdueTasks.forEach(task => {
      const userName = task.assignee_name || `User ${task.assignee_id}` || 'Unassigned';
      if (!userOverdueCount[userName]) {
        userOverdueCount[userName] = 0;
      }
      userOverdueCount[userName]++;
    });

    // Convert to array format for chart
    const result = Object.entries(userOverdueCount)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value); // Sort by count descending

    return result.length > 0 ? result : [{ name: 'No overdue tasks', value: 0 }];
  };

  // Calculate users who completed tasks early (before due date)
  const calculateEarlyCompletedTasksByUser = () => {
    const filteredTasks = getFilteredTasks();
    if (!filteredTasks || filteredTasks.length === 0) {
      return [];
    }

    // Filter tasks that are completed and were completed before due date
    const earlyCompletedTasks = filteredTasks.filter(task => {
      if (!task.due_date) return false;
      
      // Check if task is completed
      const isCompleted = task.status === 'done' || 
                          task.status === 'deployed' || 
                          task.status === 'completed';
      
      if (!isCompleted) return false;

      // Get due date
      const dueDate = new Date(task.due_date);
      dueDate.setHours(0, 0, 0, 0);

      // Get completion date (use updated_at as proxy for completion date)
      // If updated_at exists and is before due_date, it was completed early
      if (task.updated_at) {
        const completionDate = new Date(task.updated_at);
        completionDate.setHours(0, 0, 0, 0);
        
        // Task was completed early if completion date is before due date
        return completionDate < dueDate;
      }
      
      // If no updated_at, check if due date is in the future (task completed before due date)
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      // If due date is in the future and task is completed, it was completed early
      return dueDate > today;
    });

    // If a specific user is selected, show their data directly
    if (filterUser !== 'All Users') {
      const selectedUserId = parseInt(filterUser);
      const selectedEmployee = employees.find(emp => emp.id === selectedUserId);
      const userName = selectedEmployee 
        ? (selectedEmployee.first_name && selectedEmployee.last_name 
            ? `${selectedEmployee.first_name} ${selectedEmployee.last_name}` 
            : selectedEmployee.name || selectedEmployee.email)
        : 'Selected User';
      
      return [{ name: userName, value: earlyCompletedTasks.length }];
    }

    // Group by user and count early completed tasks
    const userEarlyCount = {};
    earlyCompletedTasks.forEach(task => {
      const userName = task.assignee_name || `User ${task.assignee_id}` || 'Unassigned';
      if (!userEarlyCount[userName]) {
        userEarlyCount[userName] = 0;
      }
      userEarlyCount[userName]++;
    });

    // Convert to array format for chart
    const result = Object.entries(userEarlyCount)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value); // Sort by count descending

    return result.length > 0 ? result : [{ name: 'No early completions', value: 0 }];
  };

  // Data for charts - use real data
  const unproductiveByUser = calculateOverdueTasksByUser();
  const productiveByUser = calculateEarlyCompletedTasksByUser();

  const mostProductive = [
    { name: 'User 1', value: 8 },
    { name: 'User 2', value: 3 },
    { name: 'User 3', value: -1 },
    { name: 'User 4', value: -3 },
    { name: 'User 5', value: -10 },
    { name: 'User 6', value: -15 },
    { name: 'User 7', value: -23 }
  ];

  const leastProductive = [
    { name: 'User 7', value: -23 },
    { name: 'User 6', value: -15 },
    { name: 'User 5', value: -10 },
    { name: 'User 3', value: -1 },
    { name: 'User 2', value: 3 },
    { name: 'User 1', value: 8 }
  ];

  // Calculate task completion percentage by user
  const calculateTaskCompletionByUser = () => {
    const filteredTasks = getFilteredTasks();
    if (!filteredTasks || filteredTasks.length === 0) {
      return [];
    }

    // Group tasks by user
    const userTasks = {};
    filteredTasks.forEach(task => {
      const userName = task.assignee_name || `User ${task.assignee_id}` || 'Unassigned';
      if (!userTasks[userName]) {
        userTasks[userName] = { total: 0, completed: 0 };
      }
      userTasks[userName].total++;
      
      // Check if task is completed
      const isCompleted = task.status === 'done' || 
                          task.status === 'deployed' || 
                          task.status === 'completed';
      if (isCompleted) {
        userTasks[userName].completed++;
      }
    });

    // If a specific user is selected, show their data directly
    if (filterUser !== 'All Users') {
      const selectedUserId = parseInt(filterUser);
      const selectedEmployee = employees.find(emp => emp.id === selectedUserId);
      const userName = selectedEmployee 
        ? (selectedEmployee.first_name && selectedEmployee.last_name 
            ? `${selectedEmployee.first_name} ${selectedEmployee.last_name}` 
            : selectedEmployee.name || selectedEmployee.email)
        : 'Selected User';
      
      const userData = userTasks[userName] || { total: 0, completed: 0 };
      const percentage = userData.total > 0 ? Math.round((userData.completed / userData.total) * 100) : 0;
      
      return [{ name: userName, value: percentage }];
    }

    // Calculate percentage and convert to array
    const result = Object.entries(userTasks)
      .map(([name, data]) => {
        const percentage = data.total > 0 ? Math.round((data.completed / data.total) * 100) : 0;
        return { name, value: percentage };
      })
      .filter(item => item.value > 0) // Only show users with completed tasks
      .sort((a, b) => b.value - a.value); // Sort by percentage descending

    return result.length > 0 ? result : [{ name: 'No data', value: 0 }];
  };

  const unproductiveActivity = calculateTaskCompletionByUser();

  // Use the same task completion data for productive activity
  const productiveActivity = calculateTaskCompletionByUser();

  // Calculate average task completion percentage (or single user's percentage if filtered)
  const totalUnproductive = unproductiveActivity.length > 0 && unproductiveActivity[0].value > 0
    ? (filterUser !== 'All Users' 
        ? unproductiveActivity[0].value 
        : Math.round(unproductiveActivity.reduce((sum, item) => sum + item.value, 0) / unproductiveActivity.length))
    : 0;
  // Calculate average task completion percentage (or single user's percentage if filtered)
  const totalProductive = productiveActivity.length > 0 && productiveActivity[0].value > 0
    ? (filterUser !== 'All Users' 
        ? productiveActivity[0].value 
        : Math.round(productiveActivity.reduce((sum, item) => sum + item.value, 0) / productiveActivity.length))
    : 0;

  // Render pie chart with center text
  const renderPieChart = (data, centerValue) => (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            innerRadius={60}
            outerRadius={100}
            paddingAngle={2}
            dataKey="value"
          >
            {data.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip />
        </PieChart>
      </ResponsiveContainer>
      <div style={{
        position: 'absolute',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        fontSize: '24px',
        fontWeight: 'bold',
        pointerEvents: 'none'
      }}>
        {centerValue}
      </div>
    </div>
  );

  // Show teamleader dashboard for teamleaders only
  const isTeamLeader = user && user.role === 'teamleader';
  const isEmployee = user && user.role === 'user';
  const isManager = user && user.role === 'manager';
  const isAdmin = user && user.role === 'admin';
  const isCFO = user && user.role === 'cfo';
  const isCEO = user && user.role === 'ceo';
  
  // If no user, show nothing (will redirect)
  if (!user) {
    return null;
  }
  
  // Manager/Admin/CFO/CEO Dashboard - show only welcome message
  if (isManager || isAdmin || isCFO || isCEO) {
    const userName = user.firstName && user.lastName 
      ? `${user.firstName} ${user.lastName}` 
      : user.name || 'User';
    
    // Get role display name
    const roleDisplayName = user.role === 'manager' ? 'Manager' :
                           user.role === 'admin' ? 'Admin' :
                           user.role === 'cfo' ? 'CFO' :
                           user.role === 'ceo' ? 'CEO' : user.role;
    
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        minHeight: '60vh',
        padding: '40px'
      }}>
        <div style={{
          textAlign: 'center',
          padding: '40px',
          backgroundColor: '#ffffff',
          borderRadius: '12px',
          boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
          maxWidth: '600px'
        }}>
          <h1 style={{ 
            fontSize: '36px', 
            fontWeight: 700, 
            color: '#000000', 
            marginBottom: '16px',
            marginTop: 0
          }}>
            Welcome, {userName}
          </h1>
          <p style={{ 
            fontSize: '18px', 
            color: '#666666',
            margin: '8px 0',
            fontWeight: 600
          }}>
            Role: {roleDisplayName}
          </p>
          <p style={{ 
            fontSize: '16px', 
            color: '#999999',
            margin: 0
          }}>
            You have successfully logged in.
          </p>
        </div>
      </div>
    );
  }
  
  // Employee Dashboard (for regular users) - show employee view by default
  if (isEmployee && !showCharts) {
    // Employee - show employee dashboard
    const todayAttendance = attendance || null;
    const loginTime = todayAttendance?.login_time ? new Date(todayAttendance.login_time).toLocaleTimeString() : '--';
    const logoutTime = todayAttendance?.logout_time ? new Date(todayAttendance.logout_time).toLocaleTimeString() : '--';

    const formatHolidayDate = (dateStr) => {
      const date = new Date(dateStr);
      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      });
    };

    return (
      <div>
        <h1 style={{ 
          fontSize: '32px', 
          fontWeight: 700, 
          color: '#000000', 
          marginBottom: '16px',
          marginTop: 0,
          fontFamily: 'system-ui, sans-serif',
          textAlign: 'center'
        }}>
          VITA SYSTEMS
        </h1>
        <div className="card" style={{ marginBottom: '16px' }}>
          <h1 style={{ color: 'orange' }}>Welcome, {user?.name || 'User'}</h1>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px', marginBottom: '16px' }}>
          <div className="card">
            <h3>Today's Time</h3>
            <div style={{ display: 'flex', gap: '20px' }}>
              <div>
                <p style={{ margin: 0, fontSize: '12px', color: '#666' }}>Login</p>
                <p style={{ margin: 0, fontSize: '18px', fontWeight: 'bold' }}>{loginTime}</p>
              </div>
              <div>
                <p style={{ margin: 0, fontSize: '12px', color: '#666' }}>Logout</p>
                <p style={{ margin: 0, fontSize: '18px', fontWeight: 'bold' }}>{logoutTime}</p>
              </div>
            </div>
          </div>

          {!isEmployee && (
          <div className="card">
            <h3>Targets</h3>
            <p style={{ fontSize: '13px', color: '#666' }}>
              Track your performance and goals
            </p>
            <a href="/targets" style={{ display: 'block', marginTop: '8px', fontSize: '12px', color: '#0066cc' }}>
              View targets →
            </a>
          </div>
          )}
        </div>

        {upcomingHolidays.length > 0 && (
          <div className="card">
            <h3>Upcoming Holidays</h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', marginTop: '12px' }}>
              {upcomingHolidays.map((holiday) => (
                <div 
                  key={holiday.id}
                  style={{
                    padding: '10px 14px',
                    backgroundColor: '#fef2f2',
                    borderRadius: '8px',
                    border: '1px solid #fee2e2',
                    minWidth: '140px',
                    flex: '0 1 auto',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px'
                  }}
                >
                  <div style={{ fontSize: '14px', fontWeight: 600, color: '#dc2626', lineHeight: '1.2' }}>
                        {holiday.holiday_name}
                      </div>
                  <div style={{ fontSize: '12px', color: '#991b1b', lineHeight: '1.2' }}>
                        {formatHolidayDate(holiday.holiday_date)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // TeamLeader/Admin Dashboard - always show charts dashboard (teamleader view)
  // Also show charts if employee explicitly requests it via ?charts=true
  const shouldShowCharts = isTeamLeader || showCharts;
  
  if (!shouldShowCharts) {
    // This shouldn't happen - employee should have been handled above
    // But just in case, return null
    return null;
  }
  
  console.log('Dashboard: Showing manager dashboard for user:', user.role);
  
  // Manager/Admin Dashboard with charts, filters, and analytics

  return (
    <div style={{ background: '#FFF8E7', minHeight: '100vh' }}>
      {/* Filter Bar */}
      <div style={{ 
        background: 'white', 
        padding: '16px 20px', 
        borderBottom: '1px solid #e5e7eb',
        display: 'flex',
        alignItems: 'center',
        gap: '16px',
        flexWrap: 'wrap'
      }}>
        <span style={{ fontWeight: 600, marginRight: '8px' }}>FILTER BY:</span>
        <select 
          value={filterGroup} 
          onChange={(e) => setFilterGroup(e.target.value)}
          style={{ padding: '6px 12px', border: '1px solid #d1d5db', borderRadius: '4px' }}
        >
          <option>All Groups</option>
          <option>HR</option>
          <option>IT</option>
          <option>Sales</option>
          <option>Finance</option>
        </select>
        <select 
          value={filterUser} 
          onChange={(e) => setFilterUser(e.target.value)}
          style={{ padding: '6px 12px', border: '1px solid #d1d5db', borderRadius: '4px' }}
        >
          <option value="All Users">All Users</option>
          {employees.map((emp) => {
            const displayName = emp.first_name && emp.last_name 
              ? `${emp.first_name} ${emp.last_name}` 
              : emp.name || emp.email;
            return (
              <option key={emp.id} value={emp.id}>
                {displayName} {emp.employee_id ? `(${emp.employee_id})` : ''}
              </option>
            );
          })}
        </select>
        <span style={{ marginLeft: '16px', marginRight: '8px' }}>From:</span>
        <input 
          type="date" 
          value={dateFrom} 
          onChange={(e) => setDateFrom(e.target.value)}
          style={{ padding: '6px 12px', border: '1px solid #d1d5db', borderRadius: '4px' }}
        />
        <span style={{ marginRight: '8px' }}>To:</span>
        <input 
          type="date" 
          value={dateTo} 
          onChange={(e) => setDateTo(e.target.value)}
          style={{ padding: '6px 12px', border: '1px solid #d1d5db', borderRadius: '4px' }}
        />
      </div>

      {/* Chart View Content */}
        <div style={{ padding: '20px' }}>
          <div style={{ 
            display: 'grid', 
            gridTemplateColumns: 'repeat(3, 1fr)', 
            gap: '20px',
            marginBottom: '20px'
          }}>
            {/* Row 1: Bar Charts */}
            <div className="chart-panel" style={{ minHeight: '350px', background: 'white', padding: '16px', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
              <div className="chart-panel-header">
                <h3 className="chart-panel-title">Unproductive Activity by User</h3>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <select style={{ padding: '4px 8px', border: '1px solid #d1d5db', borderRadius: '4px', fontSize: '12px' }}>
                    <option>Bar</option>
                  </select>
                  <button style={{ padding: '4px 8px', border: '1px solid #d1d5db', borderRadius: '4px', background: 'white', cursor: 'pointer' }}>□</button>
                </div>
              </div>
              <div style={{ width: '100%', height: '280px', marginTop: '12px' }}>
                {unproductiveByUser.length > 0 && unproductiveByUser[0].value > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={unproductiveByUser} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" angle={-45} textAnchor="end" height={80} />
                    <YAxis />
                      <Tooltip 
                        formatter={(value) => [`${value} overdue task${value !== 1 ? 's' : ''}`, 'Count']}
                        labelFormatter={(label) => `User: ${label}`}
                      />
                      <Bar dataKey="value" fill="#ef4444" />
                  </BarChart>
                </ResponsiveContainer>
                ) : (
                  <div style={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'center', 
                    height: '100%',
                    color: '#6b7280',
                    fontSize: '14px'
                  }}>
                    No data available
                  </div>
                )}
              </div>
            </div>

            <div className="chart-panel" style={{ minHeight: '350px', background: 'white', padding: '16px', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
              <div className="chart-panel-header">
                <h3 className="chart-panel-title">Productive Activity by User</h3>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <select style={{ padding: '4px 8px', border: '1px solid #d1d5db', borderRadius: '4px', fontSize: '12px' }}>
                    <option>Bar</option>
                  </select>
                  <button style={{ padding: '4px 8px', border: '1px solid #d1d5db', borderRadius: '4px', background: 'white', cursor: 'pointer' }}>□</button>
                </div>
              </div>
              <div style={{ width: '100%', height: '280px', marginTop: '12px' }}>
                {productiveByUser.length > 0 && productiveByUser[0].value > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={productiveByUser} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" angle={-45} textAnchor="end" height={80} />
                    <YAxis />
                      <Tooltip 
                        formatter={(value) => [`${value} task${value !== 1 ? 's' : ''} completed early`, 'Count']}
                        labelFormatter={(label) => `User: ${label}`}
                      />
                      <Bar dataKey="value" fill="#10b981" />
                  </BarChart>
                </ResponsiveContainer>
                ) : (
                  <div style={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'center', 
                    height: '100%',
                    color: '#6b7280',
                    fontSize: '14px'
                  }}>
                    No data available
                  </div>
                )}
              </div>
            </div>

            <div className="chart-panel" style={{ minHeight: '350px', background: 'white', padding: '16px', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
              <div className="chart-panel-header">
                <h3 className="chart-panel-title">Most Productive Users</h3>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <select style={{ padding: '4px 8px', border: '1px solid #d1d5db', borderRadius: '4px', fontSize: '12px' }}>
                    <option>Bar</option>
                  </select>
                  <button style={{ padding: '4px 8px', border: '1px solid #d1d5db', borderRadius: '4px', background: 'white', cursor: 'pointer' }}>□</button>
                </div>
              </div>
              <div style={{ width: '100%', height: '280px', marginTop: '12px' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={mostProductive} layout="vertical" margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis type="number" />
                    <YAxis dataKey="name" type="category" width={80} />
                    <Tooltip />
                    <Bar dataKey="value" fill="#34d399" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div style={{ 
            display: 'grid', 
            gridTemplateColumns: 'repeat(3, 1fr)', 
            gap: '20px'
          }}>
            {/* Row 2: Pie Charts and Bar Chart */}
            <div className="chart-panel" style={{ minHeight: '350px', background: 'white', padding: '16px', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
              <div className="chart-panel-header">
                <h3 className="chart-panel-title">Unproductive Activity</h3>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <select style={{ padding: '4px 8px', border: '1px solid #d1d5db', borderRadius: '4px', fontSize: '12px' }}>
                    <option>Pie</option>
                  </select>
                  <button style={{ padding: '4px 8px', border: '1px solid #d1d5db', borderRadius: '4px', background: 'white', cursor: 'pointer' }}>□</button>
                </div>
              </div>
              <div style={{ width: '100%', height: '280px', marginTop: '12px', position: 'relative' }}>
                {renderPieChart(unproductiveActivity, totalUnproductive)}
              </div>
              <div style={{ marginTop: '12px', fontSize: '12px', color: '#6b7280' }}>
                {unproductiveActivity.map((item, idx) => (
                  <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                    <div style={{ width: '12px', height: '12px', background: COLORS[idx % COLORS.length], borderRadius: '2px' }}></div>
                    <span>{item.name}: {item.value}% tasks completed</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="chart-panel" style={{ minHeight: '350px', background: 'white', padding: '16px', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
              <div className="chart-panel-header">
                <h3 className="chart-panel-title">Productive Activity</h3>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <select style={{ padding: '4px 8px', border: '1px solid #d1d5db', borderRadius: '4px', fontSize: '12px' }}>
                    <option>Pie</option>
                  </select>
                  <button style={{ padding: '4px 8px', border: '1px solid #d1d5db', borderRadius: '4px', background: 'white', cursor: 'pointer' }}>□</button>
                </div>
              </div>
              <div style={{ width: '100%', height: '280px', marginTop: '12px', position: 'relative' }}>
                {renderPieChart(productiveActivity, totalProductive)}
              </div>
              <div style={{ marginTop: '12px', fontSize: '12px', color: '#6b7280' }}>
                {productiveActivity.map((item, idx) => (
                  <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                    <div style={{ width: '12px', height: '12px', background: COLORS[idx % COLORS.length], borderRadius: '2px' }}></div>
                    <span>{item.name}: {item.value}% tasks completed</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="chart-panel" style={{ minHeight: '350px', background: 'white', padding: '16px', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
              <div className="chart-panel-header">
                <h3 className="chart-panel-title">Least Productive Users</h3>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <select style={{ padding: '4px 8px', border: '1px solid #d1d5db', borderRadius: '4px', fontSize: '12px' }}>
                    <option>Bar</option>
                  </select>
                  <button style={{ padding: '4px 8px', border: '1px solid #d1d5db', borderRadius: '4px', background: 'white', cursor: 'pointer' }}>□</button>
                </div>
              </div>
              <div style={{ width: '100%', height: '280px', marginTop: '12px' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={leastProductive} layout="vertical" margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis type="number" />
                    <YAxis dataKey="name" type="category" width={80} />
                    <Tooltip />
                    <Bar dataKey="value" fill="#f97316" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>

    </div>
  );
}
