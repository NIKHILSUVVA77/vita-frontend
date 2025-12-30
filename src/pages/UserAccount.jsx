import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { fetchEmployees, createTask, fetchTasks } from '../services/api.js';
import TaskAssignment from '../components/TaskAssignment.jsx';

export default function UserAccount() {
  const { userId } = useParams();
  const navigate = useNavigate();
  const [employee, setEmployee] = useState(null);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [employeeTasks, setEmployeeTasks] = useState([]);

  useEffect(() => {
    // Check if user is manager/admin
    try {
      const stored = localStorage.getItem('user');
      if (stored) {
        const parsed = JSON.parse(stored);
        setUser(parsed);
        if (parsed.role !== 'teamleader' && parsed.role !== 'manager' && parsed.role !== 'admin' && parsed.role !== 'cfo' && parsed.role !== 'ceo') {
          navigate('/');
          return;
        }
      } else {
        navigate('/login');
        return;
      }
    } catch (e) {
      console.error('Error loading user:', e);
      navigate('/login');
      return;
    }

    loadEmployeeData();
    loadEmployeeTasks();
  }, [userId, navigate]);

  const loadEmployeeData = async () => {
    try {
      setLoading(true);
      const employees = await fetchEmployees();
      const found = employees.find(emp => emp.id === parseInt(userId));
      if (found) {
        setEmployee(found);
      } else {
        navigate('/employees');
      }
    } catch (err) {
      console.error('Error loading employee:', err);
      navigate('/employees');
    } finally {
      setLoading(false);
    }
  };

  const loadEmployeeTasks = async () => {
    try {
      const allTasks = await fetchTasks();
      const tasks = allTasks.filter(task => task.assignee_id === parseInt(userId));
      setEmployeeTasks(tasks);
    } catch (err) {
      console.error('Error loading tasks:', err);
    }
  };

  const handleTaskCreated = () => {
    loadEmployeeTasks();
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
        <p>Loading employee data...</p>
      </div>
    );
  }

  if (!employee) {
    return null;
  }

  return (
    <div style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto' }}>
      {/* Header */}
      <div style={{ marginBottom: '24px' }}>
        <button
          onClick={() => navigate('/employees')}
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
          ← Back to Employee List
        </button>
        <h2 style={{ margin: '0 0 8px 0', fontSize: '24px', fontWeight: 600, color: '#111827' }}>
          {getEmployeeName(employee)}'s Account
        </h2>
        {employee.employee_id && (
          <p style={{ margin: 0, color: '#6b7280', fontSize: '14px' }}>
            Employee ID: {employee.employee_id}
          </p>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
        {/* Left Column - Employee Info */}
        <div>
          <div style={{
            padding: '24px',
            backgroundColor: '#ffffff',
            border: '1px solid #e5e7eb',
            borderRadius: '8px',
            marginBottom: '24px'
          }}>
            <h3 style={{ margin: '0 0 20px 0', fontSize: '18px', fontWeight: 600, color: '#111827' }}>
              Employee Information
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 500, color: '#6b7280', marginBottom: '4px' }}>
                  Name
                </label>
                <div style={{ fontSize: '14px', color: '#111827' }}>
                  {getEmployeeName(employee)}
                </div>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 500, color: '#6b7280', marginBottom: '4px' }}>
                  Email
                </label>
                <div style={{ fontSize: '14px', color: '#111827' }}>
                  {employee.email}
                </div>
              </div>
              {employee.designation && (
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 500, color: '#6b7280', marginBottom: '4px' }}>
                    Designation
                  </label>
                  <div style={{ fontSize: '14px', color: '#111827' }}>
                    {employee.designation}
                  </div>
                </div>
              )}
              {employee.department && (
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 500, color: '#6b7280', marginBottom: '4px' }}>
                    Department
                  </label>
                  <div style={{ fontSize: '14px', color: '#111827' }}>
                    {employee.department}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Employee Tasks Summary */}
          <div style={{
            padding: '24px',
            backgroundColor: '#ffffff',
            border: '1px solid #e5e7eb',
            borderRadius: '8px'
          }}>
            <h3 style={{ margin: '0 0 16px 0', fontSize: '18px', fontWeight: 600, color: '#111827' }}>
              Tasks Summary
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px' }}>
                <span style={{ color: '#6b7280' }}>Total Tasks:</span>
                <span style={{ fontWeight: 600, color: '#111827' }}>{employeeTasks.length}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px' }}>
                <span style={{ color: '#6b7280' }}>TO DO:</span>
                <span style={{ fontWeight: 600, color: '#6b7280' }}>
                  {employeeTasks.filter(t => t.status === 'todo' || t.status === 'TO DO').length}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px' }}>
                <span style={{ color: '#6b7280' }}>In Progress:</span>
                <span style={{ fontWeight: 600, color: '#3b82f6' }}>
                  {employeeTasks.filter(t => t.status === 'in_progress' || t.status === 'IN PROGRESS').length}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px' }}>
                <span style={{ color: '#6b7280' }}>Completed:</span>
                <span style={{ fontWeight: 600, color: '#10b981' }}>
                  {employeeTasks.filter(t => t.status === 'done' || t.status === 'DONE').length}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column - Task Assignment */}
        <div>
          <div style={{
            padding: '24px',
            backgroundColor: '#ffffff',
            border: '1px solid #e5e7eb',
            borderRadius: '8px'
          }}>
            <h3 style={{ margin: '0 0 20px 0', fontSize: '18px', fontWeight: 600, color: '#111827' }}>
              Assign Task to {getEmployeeName(employee)}
            </h3>
            <TaskAssignment
              user={user}
              selectedEmployeeId={parseInt(userId)}
              onTaskCreated={handleTaskCreated}
            />
          </div>
        </div>
      </div>
    </div>
  );
}





