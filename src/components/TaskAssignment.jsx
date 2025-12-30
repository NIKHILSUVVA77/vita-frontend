import { useState, useEffect } from 'react';
import { fetchEmployees, createTask } from '../services/api.js';

export default function TaskAssignment({ onTaskCreated, user, selectedEmployeeId = null, onViewEmployee = null, filterEmployeeId = null, showFormInitially = false, onFormClose = null, onFormStateChange = null }) {
  const [employees, setEmployees] = useState([]);
  const [selectedEmployee, setSelectedEmployee] = useState(selectedEmployeeId ? selectedEmployeeId.toString() : '');
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingEmployees, setLoadingEmployees] = useState(true);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  
  // Task form fields
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDescription, setTaskDescription] = useState('');
  const [taskPriority, setTaskPriority] = useState('medium');
  const [taskDueDate, setTaskDueDate] = useState('');

  // Only show for managers/admins
  if (!user || (user.role !== 'teamleader' && user.role !== 'manager' && user.role !== 'admin' && user.role !== 'cfo' && user.role !== 'ceo')) {
    return null;
  }

  useEffect(() => {
    loadEmployees();
    if (selectedEmployeeId) {
      setSelectedEmployee(selectedEmployeeId.toString());
    }
  }, [selectedEmployeeId]);

  // Show form when showFormInitially prop is true
  useEffect(() => {
    if (showFormInitially) {
      setShowTaskForm(true);
    }
  }, [showFormInitially]);

  // Notify parent when form state changes
  useEffect(() => {
    if (onFormStateChange) {
      onFormStateChange(showTaskForm);
    }
  }, [showTaskForm, onFormStateChange]);

  const loadEmployees = async () => {
    try {
      setLoadingEmployees(true);
      const data = await fetchEmployees();
      setEmployees(data || []);
    } catch (err) {
      console.error('Error loading employees:', err);
      setError('Failed to load employees');
    } finally {
      setLoadingEmployees(false);
    }
  };

  const handleEmployeeSelect = (e) => {
    const newEmployeeId = e.target.value;
    setSelectedEmployee(newEmployeeId);
    
    // If showFormInitially was true and an employee is selected, automatically show the form
    if (newEmployeeId && showFormInitially) {
      setShowTaskForm(true);
    } else {
      setShowTaskForm(false);
    }
    
    setTaskTitle('');
    setTaskDescription('');
    setTaskPriority('medium');
    setTaskDueDate('');
    setError('');
    setSuccessMessage('');
    
    // Clear filter when employee selection is cleared
    if (!newEmployeeId && onViewEmployee) {
      onViewEmployee(null);
    }
  };

  const handleAddClick = () => {
    if (!selectedEmployee) {
      setError('Please select an employee first');
      return;
    }
    setShowTaskForm(true);
    setError('');
    setSuccessMessage('');
  };

  const handleSave = async () => {
    if (!taskTitle.trim()) {
      setError('Task title is required');
      return;
    }

    setLoading(true);
    setError('');
    setSuccessMessage('');

    try {
      const assigneeId = selectedEmployee ? parseInt(selectedEmployee) : null;
      if (!assigneeId || isNaN(assigneeId)) {
        setError('Please select a valid employee');
        setLoading(false);
        return;
      }

      const taskData = {
        title: taskTitle.trim(),
        description: taskDescription.trim() || '',
        assignee_id: assigneeId,
        status: 'todo',
        priority: taskPriority,
        due_date: taskDueDate || null
      };

      console.log('Creating task with data:', taskData);
      await createTask(taskData);
      
      // Reset form
      setTaskTitle('');
      setTaskDescription('');
      setTaskPriority('medium');
      setTaskDueDate('');
      setShowTaskForm(false);
      
      // Only clear selectedEmployee if we're not in embedded mode (selectedEmployeeId not provided)
      // If selectedEmployeeId is provided, keep the employee selected since we're on their account page
      if (!selectedEmployeeId) {
        setSelectedEmployee('');
      }
      
      // Show success message
      setSuccessMessage('Task is assigned');
      
      // Clear success message after 3 seconds
      setTimeout(() => {
        setSuccessMessage('');
      }, 3000);
      
      // Notify parent to refresh tasks
      if (onTaskCreated) {
        onTaskCreated();
      }
    } catch (err) {
      console.error('Task creation error:', err);
      let errorMessage = 'Failed to create task';
      
      if (err.response?.data?.error) {
        // Handle Zod validation errors
        if (typeof err.response.data.error === 'object') {
          const zodErrors = err.response.data.error;
          if (zodErrors.fieldErrors) {
            const fieldErrors = Object.entries(zodErrors.fieldErrors)
              .map(([field, messages]) => `${field}: ${Array.isArray(messages) ? messages.join(', ') : messages}`)
              .join('; ');
            errorMessage = `Validation error: ${fieldErrors}`;
          } else if (zodErrors.formErrors) {
            errorMessage = `Validation error: ${zodErrors.formErrors.join(', ')}`;
          } else {
            errorMessage = JSON.stringify(err.response.data.error);
          }
        } else {
          errorMessage = err.response.data.error;
        }
      } else if (err.message) {
        errorMessage = err.message;
      }
      
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    setShowTaskForm(false);
    setTaskTitle('');
    setTaskDescription('');
    setTaskPriority('medium');
    setTaskDueDate('');
    setError('');
    setSuccessMessage('');
    if (onFormClose) {
      onFormClose();
    }
  };

  const getEmployeeName = (emp) => {
    if (emp.first_name && emp.last_name) {
      return `${emp.first_name} ${emp.last_name}`;
    }
    return emp.name || emp.email;
  };

  return (
    <div style={{
      padding: '16px',
      backgroundColor: '#ffffff',
      border: '1px solid #e5e7eb',
      borderRadius: '8px',
      marginBottom: '20px'
    }}>
      <h3 style={{ margin: '0 0 16px 0', fontSize: '16px', fontWeight: 600, color: '#111827' }}>
        Assign Task to Employee
      </h3>

      {error && (
        <div style={{
          padding: '8px 12px',
          backgroundColor: '#fee2e2',
          color: '#dc2626',
          borderRadius: '6px',
          marginBottom: '12px',
          fontSize: '14px'
        }}>
          {error}
        </div>
      )}

      {successMessage && (
        <div style={{
          padding: '8px 12px',
          backgroundColor: '#d1fae5',
          color: '#065f46',
          borderRadius: '6px',
          marginBottom: '12px',
          fontSize: '14px',
          fontWeight: 500
        }}>
          ✓ {successMessage}
        </div>
      )}

      <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
        {!selectedEmployeeId && (
          <>
            <div style={{ flex: '0 0 auto', minWidth: '160px', maxWidth: '200px' }}>
              <label style={{ display: 'block', marginBottom: '6px', fontSize: '13px', fontWeight: 500, color: '#374151' }}>
                Select Employee
              </label>
              <select
                value={selectedEmployee}
                onChange={handleEmployeeSelect}
                style={{
                  width: '100%',
                  padding: '6px 10px',
                  border: '1px solid #d1d5db',
                  borderRadius: '6px',
                  fontSize: '13px',
                  backgroundColor: '#ffffff',
                  cursor: 'pointer'
                }}
              >
                <option value="">-- Select Employee --</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {getEmployeeName(emp)}
                  </option>
                ))}
              </select>
            </div>
            {selectedEmployee && onViewEmployee && (
              <div>
                <button
                  onClick={() => {
                    if (selectedEmployee) {
                      onViewEmployee(parseInt(selectedEmployee));
                    }
                  }}
                  disabled={!selectedEmployee || showTaskForm}
                  style={{
                    padding: '6px 16px',
                    backgroundColor: selectedEmployee && !showTaskForm ? '#10b981' : '#9ca3af',
                    color: 'white',
                    border: 'none',
                    borderRadius: '6px',
                    cursor: selectedEmployee && !showTaskForm ? 'pointer' : 'not-allowed',
                    fontSize: '13px',
                    fontWeight: 500,
                    height: '32px',
                    whiteSpace: 'nowrap'
                  }}
                >
                  View
                </button>
              </div>
            )}
          </>
        )}
        {selectedEmployeeId && (
          <>
            {loadingEmployees ? (
              <div style={{ flex: '1', padding: '8px 12px', color: '#6b7280', fontSize: '14px' }}>
                Loading employee data...
              </div>
            ) : selectedEmployee ? (
              <>
                <div style={{ flex: '0 0 auto', minWidth: '152px', maxWidth: '182px' }}>
                  <label style={{ display: 'block', marginBottom: '6px', fontSize: '14px', fontWeight: 500, color: '#374151' }}>
                    Employee
                  </label>
                  <div style={{
                    width: '100%',
                    padding: '6px 8px',
                    border: '1px solid #d1d5db',
                    borderRadius: '6px',
                    fontSize: '12px',
                    backgroundColor: '#f3f4f6',
                    color: '#111827'
                  }}>
                    {(() => {
                      const emp = employees.find(e => e.id === parseInt(selectedEmployee));
                      return emp ? `${getEmployeeName(emp)} ${emp.employee_id ? `(${emp.employee_id})` : ''}` : 'Employee not found';
                    })()}
                  </div>
                </div>
                {!showTaskForm && !showFormInitially && (
                  <div style={{ marginLeft: '32px' }}>
                    <button
                      onClick={handleAddClick}
                      style={{
                        padding: '6px 16px',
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
                      Add Task
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div style={{ flex: '1', padding: '8px 12px', color: '#6b7280', fontSize: '14px' }}>
                Employee not found
              </div>
            )}
          </>
        )}
      </div>

      {showTaskForm && (
        <div style={{
          marginTop: '20px',
          padding: '16px',
          backgroundColor: '#f9fafb',
          borderRadius: '6px',
          border: '1px solid #e5e7eb'
        }}>
          <h4 style={{ margin: '0 0 16px 0', fontSize: '14px', fontWeight: 600, color: '#111827' }}>
            Task Details
          </h4>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div>
              <label style={{ display: 'block', marginBottom: '6px', fontSize: '14px', fontWeight: 500, color: '#374151' }}>
                Task Title <span style={{ color: '#dc2626' }}>*</span>
              </label>
              <input
                type="text"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="Enter task title"
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  border: '1px solid #d1d5db',
                  borderRadius: '6px',
                  fontSize: '14px'
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', marginBottom: '6px', fontSize: '14px', fontWeight: 500, color: '#374151' }}>
                Description
              </label>
              <textarea
                value={taskDescription}
                onChange={(e) => setTaskDescription(e.target.value)}
                placeholder="Enter task description"
                rows={3}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  border: '1px solid #d1d5db',
                  borderRadius: '6px',
                  fontSize: '14px',
                  fontFamily: 'inherit',
                  resize: 'vertical'
                }}
              />
            </div>

            <div style={{ display: 'flex', gap: '12px' }}>
              <div style={{ flex: 1 }}>
                <label style={{ display: 'block', marginBottom: '6px', fontSize: '14px', fontWeight: 500, color: '#374151' }}>
                  Priority
                </label>
                <select
                  value={taskPriority}
                  onChange={(e) => setTaskPriority(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    border: '1px solid #d1d5db',
                    borderRadius: '6px',
                    fontSize: '14px'
                  }}
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </div>

              <div style={{ flex: 1 }}>
                <label style={{ display: 'block', marginBottom: '6px', fontSize: '14px', fontWeight: 500, color: '#374151' }}>
                  Due Date
                </label>
                <input
                  type="date"
                  value={taskDueDate}
                  onChange={(e) => setTaskDueDate(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    border: '1px solid #d1d5db',
                    borderRadius: '6px',
                    fontSize: '14px'
                  }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', marginTop: '8px' }}>
              <button
                onClick={handleCancel}
                disabled={loading}
                style={{
                  padding: '8px 16px',
                  backgroundColor: '#f3f4f6',
                  color: '#374151',
                  border: '1px solid #d1d5db',
                  borderRadius: '6px',
                  cursor: loading ? 'not-allowed' : 'pointer',
                  fontSize: '14px',
                  fontWeight: 500
                }}
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={loading || !taskTitle.trim()}
                style={{
                  padding: '8px 16px',
                  backgroundColor: loading || !taskTitle.trim() ? '#9ca3af' : '#10b981',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: loading || !taskTitle.trim() ? 'not-allowed' : 'pointer',
                  fontSize: '14px',
                  fontWeight: 500
                }}
              >
                {loading ? 'Saving...' : 'Save Task'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

