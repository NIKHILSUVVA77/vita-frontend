import { useState, useEffect } from 'react';
import { fetchManagerAttendanceDashboard, fetchEmployees } from '../services/api.js';

export default function TeamLeaderAttendance() {
  const [attendanceData, setAttendanceData] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({
    startDate: null,
    endDate: null,
    employeeId: '',
    department: '',
    selectedMonth: ''
  });

  const [filtersApplied, setFiltersApplied] = useState(false);
  const [showCalendar, setShowCalendar] = useState(false);
  const [selectedMonthDate, setSelectedMonthDate] = useState(null);

  useEffect(() => {
    loadEmployees();
    // Load today's attendance by default on initial load
    const today = new Date().toISOString().split('T')[0];
    const defaultFilters = {
      startDate: today,
      endDate: today,
      employeeId: '',
      department: '',
      selectedMonth: ''
    };
    setFilters(defaultFilters);
    setFiltersApplied(true);
    // Load attendance with today's date
    fetchManagerAttendanceDashboard(defaultFilters).then(data => {
      setAttendanceData(data || []);
    }).catch(err => {
      console.error('Error loading attendance:', err);
    });
  }, []);

  const loadEmployees = async () => {
    try {
      const data = await fetchEmployees();
      setEmployees(data || []);
    } catch (err) {
      console.error('Error loading employees:', err);
    }
  };

  const loadAttendance = async () => {
    setLoading(true);
    try {
      const data = await fetchManagerAttendanceDashboard(filters);
      setAttendanceData(data || []);
    } catch (err) {
      console.error('Error loading attendance:', err);
    } finally {
      setLoading(false);
    }
  };

  const formatTime = (timestamp) => {
    if (!timestamp) return 'N/A';
    return new Date(timestamp).toLocaleString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true
    });
  };

  const formatDate = (dateStr) => {
    return new Date(dateStr).toLocaleDateString('en-US', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const formatHours = (hours) => {
    if (!hours) return 'N/A';
    const h = Math.floor(hours);
    const m = Math.round((hours - h) * 60);
    return `${h}h ${m}m`;
  };

  const handleFilterChange = async (key, value) => {
    // If month is selected, automatically show calendar and set date range
    if (key === 'selectedMonth' && value) {
      const [year, month] = value.split('-').map(Number);
      const firstDay = new Date(year, month - 1, 1);
      const lastDay = new Date(year, month, 0);
      
      const monthDate = new Date(year, month - 1, 1);
      const newFilters = {
        ...filters,
        selectedMonth: value,
        startDate: firstDay.toISOString().split('T')[0],
        endDate: lastDay.toISOString().split('T')[0]
      };
      
      setSelectedMonthDate(monthDate);
      setShowCalendar(true);
      setFilters(newFilters);
      setFiltersApplied(true);
      
      // Automatically load attendance for the selected month
      await loadAttendanceWithFilters(newFilters);
    } else if (key === 'selectedMonth' && !value) {
      // Clear month selection
      setShowCalendar(false);
      setSelectedMonthDate(null);
      setFilters(prev => ({
        ...prev,
        selectedMonth: '',
        startDate: null,
        endDate: null
      }));
      setFiltersApplied(false);
    } else {
      setFilters(prev => ({
        ...prev,
        [key]: value
      }));
      setFiltersApplied(false); // Reset applied state when filters change
    }
  };

  const loadAttendanceWithFilters = async (filterData) => {
    setLoading(true);
    try {
      const data = await fetchManagerAttendanceDashboard(filterData);
      setAttendanceData(data || []);
    } catch (err) {
      console.error('Error loading attendance:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleShowResults = () => {
    setFiltersApplied(true);
    loadAttendance();
  };

  const exportToCSV = () => {
    const headers = ['Date', 'Employee ID', 'Employee Name', 'Department', 'Clock In', 'Clock Out', 'Working Hours', 'Clock In Location', 'Clock Out Location'];
    const rows = attendanceData.map(record => [
      record.date,
      record.employeeId || 'N/A',
      record.employeeName,
      record.department || 'N/A',
      record.clockIn ? formatTime(record.clockIn) : 'N/A',
      record.clockOut ? formatTime(record.clockOut) : (record.status === 'OPEN' ? 'N/A (OPEN)' : 'N/A'),
      record.totalWorkingHours ? formatHours(record.totalWorkingHours) : 'N/A',
      record.clockInLocation || 'N/A',
      record.clockOutLocation || 'N/A'
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `attendance_${filters.startDate || 'report'}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // All available departments (show all, not just those with employees)
  const allDepartments = ['IT', 'HR', 'SALES', 'FINANCE', 'OPERATIONS', 'MARKETING'];
  
  // Get unique departments from employees (for reference)
  const employeeDepartments = [...new Set(employees.map(emp => emp.department).filter(Boolean))];
  
  // Use all departments for the dropdown
  const departments = allDepartments;

  // Generate month options for dropdown
  const getMonthOptions = () => {
    const options = [];
    const currentDate = new Date();
    const currentYear = currentDate.getFullYear();
    
    // Generate options for current year and previous year
    for (let year = currentYear - 1; year <= currentYear + 1; year++) {
      for (let month = 1; month <= 12; month++) {
        const date = new Date(year, month - 1, 1);
        const monthName = date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
        const value = `${year}-${String(month).padStart(2, '0')}`;
        options.push({ value, label: monthName });
      }
    }
    return options;
  };

  // Calendar rendering functions
  const getDaysInMonth = (date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();
    return { daysInMonth, startingDayOfWeek, year, month };
  };

  const hasAttendanceOnDate = (day) => {
    if (!attendanceData || attendanceData.length === 0) return false;
    const year = selectedMonthDate.getFullYear();
    const month = selectedMonthDate.getMonth();
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return attendanceData.some(record => {
      const recordDate = new Date(record.date).toISOString().split('T')[0];
      return recordDate === dateStr;
    });
  };

  const renderCalendar = () => {
    if (!selectedMonthDate) return null;
    
    const { daysInMonth, startingDayOfWeek, year, month } = getDaysInMonth(selectedMonthDate);
    const days = [];
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

    // Add empty cells for days before the first day of the month
    for (let i = 0; i < startingDayOfWeek; i++) {
      days.push(<div key={`empty-${i}`} style={{ width: '14.28%', padding: '8px' }}></div>);
    }

    // Add cells for each day of the month
    for (let day = 1; day <= daysInMonth; day++) {
      const hasAttendance = hasAttendanceOnDate(day);
      
      days.push(
        <div
          key={day}
          style={{
            width: '14.28%',
            padding: '8px',
            textAlign: 'center',
            backgroundColor: hasAttendance ? '#dbeafe' : 'transparent',
            color: hasAttendance ? '#1e40af' : '#111827',
            borderRadius: '6px',
            fontWeight: hasAttendance ? 600 : 400,
            border: hasAttendance ? '2px solid #3b82f6' : '1px solid #e5e7eb',
            cursor: 'default',
            transition: 'all 0.2s ease'
          }}
        >
          {day}
        </div>
      );
    }

    return (
      <div style={{
        backgroundColor: '#ffffff',
        borderRadius: '12px',
        padding: '20px',
        marginTop: '24px',
        boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 600 }}>
            {monthNames[month]} {year}
          </h3>
        </div>
        
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '4px', marginBottom: '8px' }}>
          {dayNames.map(day => (
            <div key={day} style={{ textAlign: 'center', padding: '8px', fontSize: '12px', fontWeight: 600, color: '#6b7280' }}>
              {day}
            </div>
          ))}
        </div>
        
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
          {days}
        </div>
        
        <div style={{ marginTop: '16px', padding: '12px', backgroundColor: '#f9fafb', borderRadius: '6px', fontSize: '12px', color: '#6b7280' }}>
          <div>📅 Days with attendance records are highlighted in blue.</div>
        </div>
      </div>
    );
  };

  return (
    <div style={{ padding: '20px', maxWidth: '1400px', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <h2 style={{ margin: 0, fontSize: '28px', fontWeight: 600 }}>Attendance Dashboard</h2>
        <button
          onClick={exportToCSV}
          disabled={attendanceData.length === 0}
          style={{
            backgroundColor: '#10b981',
            color: 'white',
            border: 'none',
            padding: '10px 20px',
            borderRadius: '8px',
            fontSize: '14px',
            fontWeight: 600,
            cursor: attendanceData.length === 0 ? 'not-allowed' : 'pointer',
            opacity: attendanceData.length === 0 ? 0.5 : 1
          }}
        >
          📥 Export to CSV
        </button>
      </div>

      {/* Filters */}
      <div style={{
        backgroundColor: '#ffffff',
        borderRadius: '12px',
        padding: '20px',
        marginBottom: '24px',
        boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
      }}>
        <h3 style={{ marginTop: 0, marginBottom: '16px', fontSize: '18px', fontWeight: 600 }}>
          Filters
        </h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', alignItems: 'flex-end' }}>
          {/* Month Filter */}
          <div style={{ maxWidth: '200px', marginRight: '32px' }}>
            <label style={{ display: 'block', fontSize: '14px', fontWeight: 500, marginBottom: '6px', color: '#374151' }}>
              Filter by Month
            </label>
            <select
              value={filters.selectedMonth}
              onChange={(e) => handleFilterChange('selectedMonth', e.target.value)}
              style={{
                width: '100%',
                padding: '8px 12px',
                border: '1px solid #d1d5db',
                borderRadius: '6px',
                fontSize: '14px'
              }}
            >
              <option value="">Select Month</option>
              {getMonthOptions().map(option => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          {/* Date Range */}
          <div style={{ maxWidth: '180px', marginRight: '32px' }}>
            <label style={{ display: 'block', fontSize: '14px', fontWeight: 500, marginBottom: '6px', color: '#374151' }}>
              Start Date
            </label>
            <input
              type="date"
              value={filters.startDate || ''}
              onChange={(e) => handleFilterChange('startDate', e.target.value)}
              style={{
                width: '100%',
                padding: '6px 10px',
                border: '1px solid #d1d5db',
                borderRadius: '6px',
                fontSize: '13px'
              }}
            />
          </div>

          <div style={{ maxWidth: '180px', marginRight: '32px' }}>
            <label style={{ display: 'block', fontSize: '14px', fontWeight: 500, marginBottom: '6px', color: '#374151' }}>
              End Date
            </label>
            <input
              type="date"
              value={filters.endDate || ''}
              onChange={(e) => handleFilterChange('endDate', e.target.value)}
              style={{
                width: '100%',
                padding: '6px 10px',
                border: '1px solid #d1d5db',
                borderRadius: '6px',
                fontSize: '13px'
              }}
            />
          </div>

          {/* Employee Filter */}
          <div>
            <label style={{ display: 'block', fontSize: '14px', fontWeight: 500, marginBottom: '6px', color: '#374151' }}>
              Employee
            </label>
            <select
              value={filters.employeeId}
              onChange={(e) => handleFilterChange('employeeId', e.target.value)}
              style={{
                width: '100%',
                padding: '8px 12px',
                border: '1px solid #d1d5db',
                borderRadius: '6px',
                fontSize: '14px'
              }}
            >
              <option value="">All Employees</option>
              {employees.map(emp => (
                <option key={emp.id} value={emp.employee_id}>
                  {emp.first_name} {emp.last_name}
                </option>
              ))}
            </select>
          </div>

          {/* Department Filter */}
          <div>
            <label style={{ display: 'block', fontSize: '14px', fontWeight: 500, marginBottom: '6px', color: '#374151' }}>
              Department
            </label>
            <select
              value={filters.department}
              onChange={(e) => handleFilterChange('department', e.target.value)}
              style={{
                width: '100%',
                padding: '8px 12px',
                border: '1px solid #d1d5db',
                borderRadius: '6px',
                fontSize: '14px'
              }}
            >
              <option value="">All Departments</option>
              {departments.map(dept => (
                <option key={dept} value={dept}>{dept}</option>
              ))}
            </select>
          </div>

          {/* Show Results Button */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button
              onClick={handleShowResults}
              disabled={loading}
              style={{
                padding: '10px 24px',
                backgroundColor: '#3b82f6',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                fontSize: '16px',
                fontWeight: 600,
                cursor: loading ? 'not-allowed' : 'pointer',
                opacity: loading ? 0.6 : 1,
                height: 'fit-content'
              }}
            >
              {loading ? 'Loading...' : 'Show Results'}
            </button>
          <button
            onClick={() => {
              setFilters({
                startDate: null,
                endDate: null,
                employeeId: '',
                department: '',
                selectedMonth: ''
              });
              setFiltersApplied(false);
              setShowCalendar(false);
              setSelectedMonthDate(null);
            }}
              style={{
                padding: '10px 20px',
                backgroundColor: 'transparent',
                color: '#6b7280',
                border: '1px solid #d1d5db',
                borderRadius: '6px',
                fontSize: '14px',
                cursor: 'pointer',
                height: 'fit-content'
              }}
            >
              Clear Filters
            </button>
            {filtersApplied && (
              <span style={{ color: '#10b981', fontSize: '14px', fontWeight: 500 }}>
                ✓ Filters applied
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Attendance Table */}
      <div style={{
        backgroundColor: '#ffffff',
        borderRadius: '12px',
        padding: '24px',
        boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <h3 style={{ margin: 0, fontSize: '20px', fontWeight: 600 }}>
            Attendance Records ({attendanceData.length})
          </h3>
          <button
            onClick={loadAttendance}
            disabled={loading}
            style={{
              padding: '8px 16px',
              backgroundColor: '#3b82f6',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              fontSize: '14px',
              fontWeight: 500,
              cursor: loading ? 'not-allowed' : 'pointer',
              opacity: loading ? 0.6 : 1
            }}
          >
            {loading ? 'Loading...' : 'Refresh'}
          </button>
        </div>

        {loading && attendanceData.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px', color: '#6b7280' }}>
            Loading attendance data...
          </div>
        ) : attendanceData.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px', color: '#6b7280' }}>
            No attendance records found for the selected filters
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid #e5e7eb', backgroundColor: '#f9fafb' }}>
                  <th style={{ padding: '12px', textAlign: 'left', fontSize: '14px', fontWeight: 600, color: '#374151' }}>Date</th>
                  <th style={{ padding: '12px', textAlign: 'left', fontSize: '14px', fontWeight: 600, color: '#374151' }}>Employee ID</th>
                  <th style={{ padding: '12px', textAlign: 'left', fontSize: '14px', fontWeight: 600, color: '#374151' }}>Employee Name</th>
                  <th style={{ padding: '12px', textAlign: 'left', fontSize: '14px', fontWeight: 600, color: '#374151' }}>Department</th>
                  <th style={{ padding: '12px', textAlign: 'left', fontSize: '14px', fontWeight: 600, color: '#374151' }}>Clock In</th>
                  <th style={{ padding: '12px', textAlign: 'left', fontSize: '14px', fontWeight: 600, color: '#374151' }}>Clock Out</th>
                  <th style={{ padding: '12px', textAlign: 'left', fontSize: '14px', fontWeight: 600, color: '#374151' }}>Working Hours</th>
                  <th style={{ padding: '12px', textAlign: 'left', fontSize: '14px', fontWeight: 600, color: '#374151' }}>Location</th>
                </tr>
              </thead>
              <tbody>
                {attendanceData.map((record, idx) => (
                  <tr key={idx} style={{ borderBottom: '1px solid #f3f4f6' }}>
                    <td style={{ padding: '12px', fontSize: '14px', color: '#111827' }}>
                      {formatDate(record.date)}
                    </td>
                    <td style={{ padding: '12px', fontSize: '14px', color: '#111827', fontWeight: 500 }}>
                      {record.employeeId ? String(record.employeeId) : 'N/A'}
                    </td>
                    <td style={{ padding: '12px', fontSize: '14px', color: '#111827' }}>
                      {record.employeeName}
                    </td>
                    <td style={{ padding: '12px', fontSize: '14px', color: '#6b7280' }}>
                      {record.department || 'N/A'}
                    </td>
                    <td style={{ padding: '12px', fontSize: '14px', color: '#111827' }}>
                      {record.clockIn ? formatTime(record.clockIn) : <span style={{ color: '#9ca3af' }}>N/A</span>}
                    </td>
                    <td style={{ padding: '12px', fontSize: '14px', color: '#111827' }}>
                      {record.clockOut ? formatTime(record.clockOut) : (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ color: '#9ca3af' }}>N/A</span>
                          {record.status === 'OPEN' && (
                            <span style={{
                              backgroundColor: '#fef3c7',
                              color: '#d97706',
                              padding: '2px 8px',
                              borderRadius: '4px',
                              fontSize: '11px',
                              fontWeight: 600
                            }}>
                              OPEN
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td style={{ padding: '12px', fontSize: '14px', color: '#111827', fontWeight: 500 }}>
                      {record.totalWorkingHours ? formatHours(record.totalWorkingHours) : <span style={{ color: '#9ca3af' }}>N/A</span>}
                    </td>
                    <td style={{ padding: '12px', fontSize: '13px', color: '#6b7280' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        {record.clockInLocation && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span style={{ color: '#10b981', fontWeight: 600 }}>📍 In:</span>
                            <span>{record.clockInLocation}</span>
                          </div>
                        )}
                        {record.clockOutLocation && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span style={{ color: '#ef4444', fontWeight: 600 }}>📍 Out:</span>
                            <span>{record.clockOutLocation}</span>
                          </div>
                        )}
                        {!record.clockInLocation && !record.clockOutLocation && (
                          <span style={{ color: '#9ca3af' }}>N/A</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Calendar View */}
      {showCalendar && selectedMonthDate && renderCalendar()}
    </div>
  );
}

