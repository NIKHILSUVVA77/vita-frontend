import { useState, useEffect } from 'react';
import { fetchExpendituresSummary, fetchExpenditures, clearExpenditure } from '../services/api.js';

export default function TeamLeaderExpenditures() {
  const [user, setUser] = useState(null);
  const [summary, setSummary] = useState([]);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [employeeExpenditures, setEmployeeExpenditures] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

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
    loadSummary();
  }, []);

  const loadSummary = async () => {
    try {
      setLoading(true);
      const data = await fetchExpendituresSummary();
      setSummary(data || []);
    } catch (error) {
      console.error('Error loading summary:', error);
      setError('Failed to load expenditures summary');
      setSummary([]);
    } finally {
      setLoading(false);
    }
  };

  const handleViewEmployee = async (employee) => {
    try {
      setLoadingDetails(true);
      setSelectedEmployee(employee);
      const data = await fetchExpenditures(employee.userId);
      setEmployeeExpenditures(data || []);
      setError('');
    } catch (error) {
      console.error('Error loading employee expenditures:', error);
      setError('Failed to load employee expenditures');
      setEmployeeExpenditures([]);
    } finally {
      setLoadingDetails(false);
    }
  };

  const handleClearExpenditure = async (expenditure) => {
    if (!window.confirm(`Are you sure you want to clear this expenditure of ${formatCurrency(expenditure.price)}?`)) {
      return;
    }

    try {
      await clearExpenditure(expenditure.id);
      setSuccessMessage('Expenditure cleared successfully');
      
      // Reload data
      await loadSummary();
      if (selectedEmployee) {
        const data = await fetchExpenditures(selectedEmployee.userId);
        setEmployeeExpenditures(data || []);
      }
      
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (err) {
      console.error('Error clearing expenditure:', err);
      setError(err.response?.data?.error || err.message || 'Failed to clear expenditure');
    }
  };

  const handleBack = () => {
    setSelectedEmployee(null);
    setEmployeeExpenditures([]);
    setError('');
    setSuccessMessage('');
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR'
    }).format(amount);
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const getEmployeeName = (emp) => {
    if (emp.first_name && emp.last_name) {
      return `${emp.first_name} ${emp.last_name}`;
    }
    return emp.name || emp.email;
  };

  if (loading) {
    return (
      <div style={{ padding: '40px', textAlign: 'center' }}>
        <div>Loading...</div>
      </div>
    );
  }

  // Show employee details view
  if (selectedEmployee) {
    return (
      <div style={{ padding: '24px', maxWidth: '1400px', margin: '0 auto', backgroundColor: '#FFF8E7', minHeight: '100vh' }}>
        <div style={{ marginBottom: '24px' }}>
          <button
            onClick={handleBack}
            style={{
              padding: '8px 16px',
              backgroundColor: 'transparent',
              color: '#6b7280',
              border: '1px solid #e5e7eb',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: 500,
              marginBottom: '16px'
            }}
          >
            ← Back to Summary
          </button>
          <h1 style={{ fontSize: '28px', fontWeight: 600, marginBottom: '8px' }}>
            Expenditures {getEmployeeName(selectedEmployee)}
          </h1>
          {selectedEmployee.employeeId && (
            <p style={{ margin: 0, color: '#6b7280', fontSize: '14px' }}>
              Employee ID: {selectedEmployee.employeeId}
            </p>
          )}
        </div>

        {error && (
          <div style={{
            padding: '12px',
            backgroundColor: '#fee2e2',
            color: '#dc2626',
            borderRadius: '6px',
            marginBottom: '16px',
            fontSize: '14px'
          }}>
            {error}
          </div>
        )}

        {successMessage && (
          <div style={{
            padding: '12px',
            backgroundColor: '#d1fae5',
            color: '#065f46',
            borderRadius: '6px',
            marginBottom: '16px',
            fontSize: '14px',
            fontWeight: 500
          }}>
            ✓ {successMessage}
          </div>
        )}

        {loadingDetails ? (
          <div style={{ padding: '40px', textAlign: 'center' }}>
            <div>Loading expenditures...</div>
          </div>
        ) : (
          <div style={{
            backgroundColor: 'white',
            borderRadius: '12px',
            overflow: 'hidden',
            boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
          }}>
            <div style={{ padding: '20px', borderBottom: '1px solid #e5e7eb' }}>
              <h2 style={{ fontSize: '20px', fontWeight: 600, margin: 0 }}>
                All Expenditures ({employeeExpenditures.length})
              </h2>
            </div>

            {employeeExpenditures.length === 0 ? (
              <div style={{ padding: '40px', textAlign: 'center', color: '#6b7280' }}>
                No expenditures found for this employee.
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#f9fafb' }}>
                      <th style={{ padding: '12px', textAlign: 'left', fontSize: '14px', fontWeight: 600, borderBottom: '2px solid #e5e7eb' }}>Date</th>
                      <th style={{ padding: '12px', textAlign: 'left', fontSize: '14px', fontWeight: 600, borderBottom: '2px solid #e5e7eb' }}>Description</th>
                      <th style={{ padding: '12px', textAlign: 'right', fontSize: '14px', fontWeight: 600, borderBottom: '2px solid #e5e7eb' }}>Price</th>
                      <th style={{ padding: '12px', textAlign: 'center', fontSize: '14px', fontWeight: 600, borderBottom: '2px solid #e5e7eb' }}>Status</th>
                      <th style={{ padding: '12px', textAlign: 'center', fontSize: '14px', fontWeight: 600, borderBottom: '2px solid #e5e7eb' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {employeeExpenditures.map(expenditure => (
                      <tr key={expenditure.id} style={{ borderBottom: '1px solid #e5e7eb' }}>
                        <td style={{ padding: '12px', fontSize: '14px' }}>
                          {formatDate(expenditure.expenseDate)}
                        </td>
                        <td style={{ padding: '12px', fontSize: '14px', maxWidth: '400px' }}>
                          <div style={{
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap'
                          }}>
                            {expenditure.description}
                          </div>
                        </td>
                        <td style={{ padding: '12px', textAlign: 'right', fontSize: '14px', fontWeight: 500 }}>
                          {formatCurrency(expenditure.price)}
                        </td>
                        <td style={{ padding: '12px', textAlign: 'center' }}>
                          <span style={{
                            padding: '4px 12px',
                            borderRadius: '12px',
                            fontSize: '12px',
                            fontWeight: 500,
                            backgroundColor: expenditure.status === 'cleared' ? '#d1fae5' : '#fef3c7',
                            color: expenditure.status === 'cleared' ? '#065f46' : '#92400e'
                          }}>
                            {expenditure.status === 'cleared' ? 'Cleared' : 'Pending'}
                          </span>
                        </td>
                        <td style={{ padding: '12px', textAlign: 'center' }}>
                          {expenditure.status === 'pending' ? (
                            <button
                              onClick={() => handleClearExpenditure(expenditure)}
                              style={{
                                padding: '6px 12px',
                                backgroundColor: '#10b981',
                                color: 'white',
                                border: 'none',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                fontSize: '12px',
                                fontWeight: 500
                              }}
                            >
                              Clear
                            </button>
                          ) : (
                            <span style={{ color: '#6b7280', fontSize: '12px' }}>
                              Cleared {expenditure.clearedAt ? formatDate(expenditure.clearedAt) : ''}
                              {expenditure.clearedByName && ` by ${expenditure.clearedByName}`}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // Show summary view
  return (
    <div style={{ padding: '24px', maxWidth: '1400px', margin: '0 auto', backgroundColor: '#FFF8E7', minHeight: '100vh' }}>
      <h1 style={{ fontSize: '28px', fontWeight: 600, marginBottom: '24px' }}>Expenditures Overview</h1>

      {error && (
        <div style={{
          padding: '12px',
          backgroundColor: '#fee2e2',
          color: '#dc2626',
          borderRadius: '6px',
          marginBottom: '16px',
          fontSize: '14px'
        }}>
          {error}
        </div>
      )}

      {successMessage && (
        <div style={{
          padding: '12px',
          backgroundColor: '#d1fae5',
          color: '#065f46',
          borderRadius: '6px',
          marginBottom: '16px',
          fontSize: '14px',
          fontWeight: 500
        }}>
          ✓ {successMessage}
        </div>
      )}

      {summary.length === 0 ? (
        <div style={{
          backgroundColor: 'white',
          padding: '40px',
          borderRadius: '12px',
          textAlign: 'center',
          color: '#6b7280',
          boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
        }}>
          No expenditures found.
        </div>
      ) : (
        <div style={{
          backgroundColor: 'white',
          borderRadius: '12px',
          overflow: 'hidden',
          boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
        }}>
          <div style={{ padding: '20px', borderBottom: '1px solid #e5e7eb' }}>
            <h2 style={{ fontSize: '20px', fontWeight: 600, margin: 0 }}>
              Employees Expenditures Summary
            </h2>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ backgroundColor: '#f9fafb' }}>
                  <th style={{ padding: '12px', textAlign: 'left', fontSize: '14px', fontWeight: 600, borderBottom: '2px solid #e5e7eb' }}>Employee</th>
                  <th style={{ padding: '12px', textAlign: 'right', fontSize: '14px', fontWeight: 600, borderBottom: '2px solid #e5e7eb' }}>Total Amount</th>
                  <th style={{ padding: '12px', textAlign: 'right', fontSize: '14px', fontWeight: 600, borderBottom: '2px solid #e5e7eb' }}>Pending Amount</th>
                  <th style={{ padding: '12px', textAlign: 'center', fontSize: '14px', fontWeight: 600, borderBottom: '2px solid #e5e7eb' }}>Pending Count</th>
                  <th style={{ padding: '12px', textAlign: 'center', fontSize: '14px', fontWeight: 600, borderBottom: '2px solid #e5e7eb' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {summary.map(employee => (
                  <tr key={employee.userId} style={{ borderBottom: '1px solid #e5e7eb' }}>
                    <td style={{ padding: '12px', fontSize: '14px' }}>
                      <div>
                        <div style={{ fontWeight: 500 }}>{employee.employeeName}</div>
                        {employee.employeeId && (
                          <div style={{ fontSize: '12px', color: '#6b7280' }}>
                            ID: {employee.employeeId}
                          </div>
                        )}
                      </div>
                    </td>
                    <td style={{ padding: '12px', textAlign: 'right', fontSize: '14px', fontWeight: 500 }}>
                      {formatCurrency(employee.totalAmount)}
                    </td>
                    <td style={{ padding: '12px', textAlign: 'right', fontSize: '14px', fontWeight: 500, color: '#f59e0b' }}>
                      {formatCurrency(employee.pendingAmount)}
                    </td>
                    <td style={{ padding: '12px', textAlign: 'center', fontSize: '14px' }}>
                      <span style={{
                        padding: '4px 12px',
                        borderRadius: '12px',
                        fontSize: '12px',
                        fontWeight: 500,
                        backgroundColor: employee.pendingCount > 0 ? '#fef3c7' : '#d1fae5',
                        color: employee.pendingCount > 0 ? '#92400e' : '#065f46'
                      }}>
                        {employee.pendingCount}
                      </span>
                    </td>
                    <td style={{ padding: '12px', textAlign: 'center' }}>
                      <button
                        onClick={() => handleViewEmployee(employee)}
                        style={{
                          padding: '6px 16px',
                          backgroundColor: '#3b82f6',
                          color: 'white',
                          border: 'none',
                          borderRadius: '6px',
                          cursor: 'pointer',
                          fontSize: '13px',
                          fontWeight: 500
                        }}
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

