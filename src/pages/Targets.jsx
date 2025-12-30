import { useEffect, useState } from 'react';
import { fetchTasks } from '../services/api.js';

export default function Targets() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadTasks = async () => {
      try {
        setLoading(true);
        const allTasks = await fetchTasks();
        if (allTasks && Array.isArray(allTasks)) {
          // Filter tasks that are not done
          const incompleteTasks = allTasks.filter(
            task => task.status !== 'done' && task.status !== 'deployed' && task.status !== 'completed'
          );
          setTasks(incompleteTasks);
        } else {
          setTasks([]);
        }
      } catch (error) {
        console.error('Error loading tasks:', error);
        setTasks([]);
      } finally {
        setLoading(false);
      }
    };

    loadTasks();
  }, []);

  const formatDate = (dateStr) => {
    if (!dateStr) return 'No due date';
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const getStatusColor = (status) => {
    switch (status?.toLowerCase()) {
      case 'todo':
        return '#fbbf24'; // yellow
      case 'in_progress':
        return '#3b82f6'; // blue
      case 'in_testing':
        return '#a78bfa'; // purple
      case 'review':
        return '#ec4899'; // pink
      default:
        return '#6b7280'; // gray
    }
  };

  return (
    <div>
      <div className="card">
        <h3 style={{ marginTop: 0 }}>Incomplete Tasks</h3>
        {loading ? (
          <p style={{ color: '#666' }}>Loading tasks...</p>
        ) : tasks.length === 0 ? (
          <p style={{ color: '#666' }}>No incomplete tasks found.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {tasks.map((task) => (
              <div
                key={task.id}
                style={{
                  padding: '12px',
                  border: '1px solid #e5e7eb',
                  borderRadius: '8px',
                  backgroundColor: '#f9fafb'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                  <div style={{ flex: 1 }}>
                    <h4 style={{ margin: 0, marginBottom: '4px', fontSize: '16px', fontWeight: 600 }}>
                      {task.title}
                    </h4>
                    {task.description && (
                      <p style={{ margin: 0, fontSize: '14px', color: '#6b7280', marginBottom: '8px' }}>
                        {task.description}
                      </p>
                    )}
                  </div>
                  <span
                    style={{
                      padding: '4px 12px',
                      borderRadius: '12px',
                      fontSize: '12px',
                      fontWeight: 500,
                      backgroundColor: getStatusColor(task.status) + '20',
                      color: getStatusColor(task.status),
                      textTransform: 'capitalize'
                    }}
                  >
                    {task.status?.replace('_', ' ') || 'Unknown'}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: '16px', fontSize: '12px', color: '#6b7280' }}>
                  {task.due_date && (
                    <span>Due: {formatDate(task.due_date)}</span>
                  )}
                  {task.priority && (
                    <span style={{ textTransform: 'capitalize' }}>
                      Priority: {task.priority}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}








