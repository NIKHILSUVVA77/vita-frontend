import { useState, useEffect } from 'react';
import { fetchDailyReports, fetchDailyReportsStats, fetchEmployees } from '../services/api.js';

export default function TeamLeaderDailyReports() {
  const [user, setUser] = useState(null);
  const [reports, setReports] = useState([]);
  const [stats, setStats] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Filters - default to today's date
  const [filters, setFilters] = useState({
    startDate: new Date().toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0],
    employeeId: ''
  });

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    if (storedUser) {
      try {
        const parsedUser = JSON.parse(storedUser);
        setUser(parsedUser);
      } catch (e) {
        console.error('Error parsing user:', e);
      }
    }
    loadEmployees();
    loadData();
  }, []);


  const loadEmployees = async () => {
    try {
      const data = await fetchEmployees();
      setEmployees(data || []);
    } catch (error) {
      console.error('Error loading employees:', error);
    }
  };

  const loadData = async () => {
    try {
      setLoading(true);
      const [reportsData, statsData] = await Promise.all([
        fetchDailyReports(filters),
        fetchDailyReportsStats(filters)
      ]);
      setReports(reportsData || []);
      setStats(statsData || null);
    } catch (error) {
      console.error('Error loading data:', error);
      setReports([]);
      setStats(null);
    } finally {
      setLoading(false);
    }
  };

  const formatTime = (hours, minutes) => {
    const totalMinutes = hours * 60 + minutes;
    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;
    return `${h}h ${m}m`;
  };

  const formatTotalTime = (totalMinutes) => {
    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;
    return `${h}h ${m}m`;
  };

  const handleExport = () => {
    // Simple CSV export
    const headers = ['Date', 'Employee', 'Task Description', 'Time Spent'];
    const rows = reports.map(r => [
      new Date(r.reportDate).toLocaleDateString(),
      r.employeeName,
      r.taskDescription,
      formatTime(r.timeSpentHours, r.timeSpentMinutes)
    ]);
    
    const csv = [headers, ...rows].map(row => 
      row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')
    ).join('\n');
    
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `daily-reports-${filters.startDate}-to-${filters.endDate}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div style={{ padding: '24px', textAlign: 'center' }}>
        <div>Loading...</div>
      </div>
    );
  }

  return (
    <div style={{ padding: '24px', maxWidth: '1400px', margin: '0 auto' }}>
      <h1 style={{ fontSize: '28px', fontWeight: 600, marginBottom: '24px' }}>Daily Work Reports</h1>

      {/* Filters */}
      <div style={{
        backgroundColor: 'white',
        padding: '20px',
        borderRadius: '12px',
        marginBottom: '24px',
        boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
      }}>
        <h2 style={{ fontSize: '18px', fontWeight: 600, marginBottom: '16px' }}>Filters</h2>
        <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div style={{ minWidth: '150px', marginRight: '32px' }}>
            <label style={{ display: 'block', marginBottom: '6px', fontSize: '12px', fontWeight: 500 }}>
              Start Date
            </label>
            <input
              type="date"
              value={filters.startDate}
              onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
              style={{
                width: '100%',
                padding: '6px 8px',
                border: '1px solid #d1d5db',
                borderRadius: '6px',
                fontSize: '13px'
              }}
            />
          </div>

          <div style={{ minWidth: '150px', marginRight: '32px' }}>
            <label style={{ display: 'block', marginBottom: '6px', fontSize: '12px', fontWeight: 500 }}>
              End Date
            </label>
            <input
              type="date"
              value={filters.endDate}
              onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
              style={{
                width: '100%',
                padding: '6px 8px',
                border: '1px solid #d1d5db',
                borderRadius: '6px',
                fontSize: '13px'
              }}
            />
          </div>

          <div style={{ minWidth: '180px', marginRight: '32px' }}>
            <label style={{ display: 'block', marginBottom: '6px', fontSize: '12px', fontWeight: 500 }}>
              Employee
            </label>
            <select
              value={filters.employeeId}
              onChange={(e) => setFilters({ ...filters, employeeId: e.target.value })}
              style={{
                width: '100%',
                padding: '6px 8px',
                border: '1px solid #d1d5db',
                borderRadius: '6px',
                fontSize: '13px'
              }}
            >
              <option value="">All Employees</option>
              {employees.map(emp => (
                <option key={emp.id} value={emp.id}>{emp.name}</option>
              ))}
            </select>
          </div>

          <button
            onClick={loadData}
            style={{
              padding: '6px 20px',
              backgroundColor: '#3b82f6',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '13px',
              fontWeight: 500,
              height: '32px',
              whiteSpace: 'nowrap'
            }}
          >
            Show
          </button>

          <button
            onClick={handleExport}
            style={{
              padding: '6px 20px',
              backgroundColor: '#10b981',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '13px',
              fontWeight: 500,
              height: '32px',
              whiteSpace: 'nowrap'
            }}
          >
            Export CSV
          </button>
        </div>
      </div>

      {/* Statistics */}
      {stats && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px', marginBottom: '24px' }}>
          {/* Employee Stats */}
          <div style={{
            backgroundColor: 'white',
            padding: '20px',
            borderRadius: '12px',
            boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
          }}>
            <h3 style={{ fontSize: '18px', fontWeight: 600, marginBottom: '16px' }}>Total Hours by Employee</h3>
            <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
              {stats.employeeStats && stats.employeeStats.length > 0 ? (
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#f9fafb' }}>
                      <th style={{ padding: '8px', textAlign: 'left', fontSize: '12px', fontWeight: 600 }}>Employee</th>
                      <th style={{ padding: '8px', textAlign: 'right', fontSize: '12px', fontWeight: 600 }}>Time</th>
                      <th style={{ padding: '8px', textAlign: 'right', fontSize: '12px', fontWeight: 600 }}>Reports</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.employeeStats.map((stat, idx) => (
                      <tr key={stat.userId || idx} style={{ borderBottom: '1px solid #e5e7eb' }}>
                        <td style={{ padding: '8px', fontSize: '14px' }}>{stat.employeeName}</td>
                        <td style={{ padding: '8px', textAlign: 'right', fontSize: '14px', fontWeight: 500 }}>
                          {formatTotalTime(stat.totalTimeMinutes)}
                        </td>
                        <td style={{ padding: '8px', textAlign: 'right', fontSize: '14px' }}>{stat.reportCount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div style={{ padding: '20px', textAlign: 'center', color: '#6b7280' }}>No data</div>
              )}
            </div>
          </div>

          {/* Project Stats */}
          <div style={{
            backgroundColor: 'white',
            padding: '20px',
            borderRadius: '12px',
            boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
          }}>
            <h3 style={{ fontSize: '18px', fontWeight: 600, marginBottom: '16px' }}>Total Hours by Project</h3>
            <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
              {stats.projectStats && stats.projectStats.length > 0 ? (
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#f9fafb' }}>
                      <th style={{ padding: '8px', textAlign: 'left', fontSize: '12px', fontWeight: 600 }}>Project</th>
                      <th style={{ padding: '8px', textAlign: 'right', fontSize: '12px', fontWeight: 600 }}>Time</th>
                      <th style={{ padding: '8px', textAlign: 'right', fontSize: '12px', fontWeight: 600 }}>Reports</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.projectStats.map((stat, idx) => (
                      <tr key={stat.projectName || idx} style={{ borderBottom: '1px solid #e5e7eb' }}>
                        <td style={{ padding: '8px', fontSize: '14px' }}>{stat.projectName}</td>
                        <td style={{ padding: '8px', textAlign: 'right', fontSize: '14px', fontWeight: 500 }}>
                          {formatTotalTime(stat.totalTimeMinutes)}
                        </td>
                        <td style={{ padding: '8px', textAlign: 'right', fontSize: '14px' }}>{stat.reportCount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div style={{ padding: '20px', textAlign: 'center', color: '#6b7280' }}>No data</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Reports Table */}
      <div style={{
        backgroundColor: 'white',
        borderRadius: '12px',
        overflow: 'hidden',
        boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
      }}>
        <div style={{ padding: '20px', borderBottom: '1px solid #e5e7eb' }}>
          <h2 style={{ fontSize: '20px', fontWeight: 600, margin: 0 }}>All Reports ({reports.length})</h2>
        </div>

        {reports.length === 0 ? (
          <div style={{ padding: '40px', textAlign: 'center', color: '#6b7280' }}>
            No reports found for the selected filters.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ backgroundColor: '#f9fafb' }}>
                  <th style={{ padding: '12px', textAlign: 'left', fontSize: '14px', fontWeight: 600, borderBottom: '2px solid #e5e7eb' }}>Date</th>
                  <th style={{ padding: '12px', textAlign: 'left', fontSize: '14px', fontWeight: 600, borderBottom: '2px solid #e5e7eb' }}>Employee</th>
                  <th style={{ padding: '12px', textAlign: 'left', fontSize: '14px', fontWeight: 600, borderBottom: '2px solid #e5e7eb' }}>Task Description</th>
                  <th style={{ padding: '12px', textAlign: 'right', fontSize: '14px', fontWeight: 600, borderBottom: '2px solid #e5e7eb' }}>Time Spent</th>
                </tr>
              </thead>
              <tbody>
                {reports.map(report => (
                  <tr key={report.id} style={{ borderBottom: '1px solid #e5e7eb' }}>
                    <td style={{ padding: '12px', fontSize: '14px' }}>
                      {new Date(report.reportDate).toLocaleDateString()}
                    </td>
                    <td style={{ padding: '12px', fontSize: '14px' }}>
                      {report.employeeName || 'Unknown'}
                    </td>
                    <td style={{ padding: '12px', fontSize: '14px', maxWidth: '400px' }}>
                      <div style={{
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                      }}>
                        {report.taskDescription}
                      </div>
                    </td>
                    <td style={{ padding: '12px', textAlign: 'right', fontSize: '14px', fontWeight: 500 }}>
                      {formatTime(report.timeSpentHours, report.timeSpentMinutes)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

