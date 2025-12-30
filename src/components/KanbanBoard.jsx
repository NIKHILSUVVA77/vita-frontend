import { useState, useEffect } from 'react';
import { fetchTasks, updateTask, fetchTaskActivities, deleteTaskActivity } from '../services/api.js';
import TaskAssignment from './TaskAssignment.jsx';

const COLUMNS = [
  { 
    id: 'todo', 
    label: 'TO DO', 
    status: 'todo',
    description: 'Work is planned but not started.',
    headerColor: '#6b7280', // Grey
    backgroundColor: '#f3f4f6' // Light grey
  },
  { 
    id: 'in_progress', 
    label: 'IN PROGRESS', 
    status: 'in_progress',
    description: 'Work is currently being done by the assignee.',
    headerColor: '#3b82f6', // Blue
    backgroundColor: '#eff6ff' // Light blue
  },
  { 
    id: 'in_testing', 
    label: 'IN TESTING', 
    status: 'in_testing',
    description: 'Work is being tested for quality assurance.',
    headerColor: '#f59e0b', // Amber/Orange
    backgroundColor: '#fffbeb' // Light amber
  },
  { 
    id: 'review', 
    label: 'REVIEW', 
    status: 'review',
    description: 'Work is under review for approval.',
    headerColor: '#8b5cf6', // Purple
    backgroundColor: '#f5f3ff' // Light purple
  },
  { 
    id: 'deployed', 
    label: 'DEPLOYED', 
    status: 'deployed',
    description: 'Work has been deployed to production.',
    headerColor: '#06b6d4', // Cyan
    backgroundColor: '#ecfeff' // Light cyan
  },
  { 
    id: 'done', 
    label: 'DONE', 
    status: 'done',
    description: 'Work has been completed and resolved.',
    headerColor: '#10b981', // Green
    backgroundColor: '#ecfdf5' // Light green
  }
];

// Map database status values to column statuses
const STATUS_MAP = {
  'todo': 'todo',
  'in_progress': 'in_progress',
  'inprogress': 'in_progress',
  'in_testing': 'in_testing',
  'testing': 'in_testing',
  'intesting': 'in_testing',
  'review': 'review',
  'reviewing': 'review',
  'deployed': 'deployed',
  'deploy': 'deployed',
  'done': 'done',
  'completed': 'done',
  'resolved': 'done',
  'closed': 'done'
};

export default function KanbanBoard({ onBack, showOnlyTodo = false }) {
  const [tasks, setTasks] = useState([]);
  const [allTasks, setAllTasks] = useState([]); // Store all tasks before filtering
  const [loading, setLoading] = useState(true);
  const [draggedTask, setDraggedTask] = useState(null);
  const [user, setUser] = useState(null);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [pendingStatusUpdate, setPendingStatusUpdate] = useState(null);
  const [statusDescription, setStatusDescription] = useState('');
  const [statusError, setStatusError] = useState('');
  const [taskActivities, setTaskActivities] = useState({});
  const [hoveredTaskId, setHoveredTaskId] = useState(null);
  const [previousStatusDescriptions, setPreviousStatusDescriptions] = useState({}); // Store previous descriptions per task per status
  const [filterEmployeeId, setFilterEmployeeId] = useState(null); // Filter by employee ID
  const [showTaskForm, setShowTaskForm] = useState(false); // Control task form visibility
  const [isTaskFormOpen, setIsTaskFormOpen] = useState(false); // Track if task form is open

  // Filter columns to show only TO DO if showOnlyTodo is true
  const visibleColumns = showOnlyTodo 
    ? COLUMNS.filter(col => col.id === 'todo')
    : COLUMNS;

  useEffect(() => {
    // Load user from localStorage
    try {
      const stored = localStorage.getItem('user');
      if (stored) {
        const parsedUser = JSON.parse(stored);
        setUser(parsedUser);
      }
    } catch (e) {
      console.error('Error loading user:', e);
    }
  }, []);

  // Reload tasks when user changes
  useEffect(() => {
    loadTasks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, user?.role]);

  // Load task activities for managers and employees (for description restoration)
  useEffect(() => {
    if (user && tasks.length > 0) {
      loadTaskActivities();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasks, user?.role]);

  const loadTaskActivities = async () => {
    if (!user) return;
    
    const activitiesMap = {};
    const descriptionsMap = {};
    
    for (const task of tasks) {
      try {
        const activities = await fetchTaskActivities(task.id);
        if (activities && activities.length > 0) {
          activitiesMap[task.id] = activities;
          
          // Store descriptions per status for restoration (for all users)
          activities.forEach(activity => {
            const taskKey = `${task.id}_${activity.status}`;
            descriptionsMap[taskKey] = activity.description;
          });
        }
      } catch (error) {
        console.error(`Error loading activities for task ${task.id}:`, error);
      }
    }
    
    setTaskActivities(activitiesMap);
    setPreviousStatusDescriptions(prev => ({ ...prev, ...descriptionsMap }));
  };

  const loadTasks = async () => {
    try {
      setLoading(true);
      const fetchedTasks = await fetchTasks();
      
      // Store all tasks
      setAllTasks(fetchedTasks || []);
      
      // Filter tasks based on user role and employee filter
      // Regular users (employees) should only see tasks assigned to them
      // Managers/admins can see all tasks, or filtered by employee if selected
      let filteredTasks = fetchedTasks || [];
      
      if (user && user.role === 'user') {
        // Regular users only see tasks assigned to them
        filteredTasks = fetchedTasks.filter(task => task.assignee_id === user.id);
      } else if (filterEmployeeId) {
        // Managers/admins: filter by selected employee
        filteredTasks = fetchedTasks.filter(task => task.assignee_id === parseInt(filterEmployeeId));
      }
      // Otherwise, managers and admins see all tasks (no filtering)
      
      setTasks(filteredTasks);
    } catch (error) {
      console.error('Error loading tasks:', error);
      setTasks([]);
      setAllTasks([]);
    } finally {
      setLoading(false);
    }
  };

  // Apply filter when filterEmployeeId changes
  useEffect(() => {
    if (allTasks.length > 0) {
      applyEmployeeFilter();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterEmployeeId]);

  const applyEmployeeFilter = () => {
    if (allTasks.length === 0) return;
    
    let filteredTasks = allTasks || [];
    
    if (user && user.role === 'user') {
      // Regular users only see tasks assigned to them
      filteredTasks = allTasks.filter(task => task.assignee_id === user.id);
    } else if (filterEmployeeId) {
      // Managers/admins: filter by selected employee
      filteredTasks = allTasks.filter(task => task.assignee_id === parseInt(filterEmployeeId));
    }
    // Otherwise, managers and admins see all tasks (no filtering)
    
    setTasks(filteredTasks);
  };

  const handleDragStart = (task) => {
    setDraggedTask(task);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  // Define status order for forward/backward movement detection
  const STATUS_ORDER = ['todo', 'in_progress', 'in_testing', 'review', 'deployed', 'done'];
  
  const isMovingForward = (fromStatus, toStatus) => {
    const fromIndex = STATUS_ORDER.indexOf(fromStatus);
    const toIndex = STATUS_ORDER.indexOf(toStatus);
    return fromIndex !== -1 && toIndex !== -1 && toIndex > fromIndex;
  };

  const handleDrop = async (e, targetStatus) => {
    e.preventDefault();
    if (!draggedTask) return;

    const currentStatus = STATUS_MAP[draggedTask.status] || draggedTask.status;
    
    // Statuses that require description (for employees only)
    const statusesRequiringDescription = ['in_progress', 'in_testing', 'review', 'deployed'];
    
    // Check if moving to a status that requires description (for employees)
    if (statusesRequiringDescription.includes(targetStatus) && 
        currentStatus !== targetStatus && 
        user?.role === 'user') {
      // Store the pending update and show modal
      setPendingStatusUpdate({ 
        taskId: draggedTask.id, 
        newStatus: targetStatus,
        oldStatus: currentStatus
      });
      
      // Check if we're reverting - restore previous description if available
      const taskKey = `${draggedTask.id}_${targetStatus}`;
      let previousDesc = previousStatusDescriptions[taskKey] || '';
      
      // If not in memory, try to fetch from activities
      if (!previousDesc && taskActivities[draggedTask.id]) {
        const previousActivity = taskActivities[draggedTask.id]
          .filter(a => a.status === targetStatus)
          .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))[0];
        if (previousActivity) {
          previousDesc = previousActivity.description;
          // Store it for future use
          setPreviousStatusDescriptions(prev => ({
            ...prev,
            [taskKey]: previousDesc
          }));
        }
      }
      
      setStatusDescription(previousDesc);
      setStatusError('');
      setShowStatusModal(true);
      setDraggedTask(null);
      return;
    }

    // For "done" status or managers, update directly without modal
    if (currentStatus !== targetStatus) {
      try {
        const isForward = isMovingForward(currentStatus, targetStatus);
        
        // Update task - backend will handle clearing previous activities when moving forward
        await updateTask(draggedTask.id, { 
          status: targetStatus,
          clear_previous: isForward && user?.role === 'user'
        });
        
        setTasks(prevTasks =>
          prevTasks.map(task =>
            task.id === draggedTask.id
              ? { ...task, status: targetStatus }
              : task
          )
        );
        
        // Reload activities to reflect changes
        if (user && (user.role === 'teamleader' || user.role === 'manager' || user.role === 'admin' || user.role === 'cfo' || user.role === 'ceo')) {
          try {
            const activities = await fetchTaskActivities(draggedTask.id);
            setTaskActivities(prev => ({
              ...prev,
              [draggedTask.id]: activities
            }));
          } catch (error) {
            console.error('Error loading activities:', error);
          }
        }
      } catch (error) {
        console.error('Error updating task:', error);
      }
    }
    setDraggedTask(null);
  };


  const handleSaveStatusUpdate = async () => {
    // Validate description
    const desc = statusDescription.trim();
    if (desc.length < 10) {
      setStatusError('Description must be at least 10 characters');
      return;
    }
    if (desc.length > 250) {
      setStatusError('Description must not exceed 250 characters');
      return;
    }

    if (!pendingStatusUpdate) return;

    try {
      setStatusError('');
      const taskId = pendingStatusUpdate.taskId;
      const newStatus = pendingStatusUpdate.newStatus;
      const oldStatus = pendingStatusUpdate.oldStatus;
      
      // Check if moving forward or backward
      const isForward = isMovingForward(oldStatus, newStatus);
      
      // Save current description for potential future restoration (always save, even when reverting)
      const taskKey = `${taskId}_${newStatus}`;
      setPreviousStatusDescriptions(prev => ({
        ...prev,
        [taskKey]: desc
      }));
      
      // Update task with status and activity note
      // Backend will handle clearing previous activities when moving forward
      // When reverting (isForward = false), we don't clear previous activities
      await updateTask(taskId, {
        status: newStatus,
        activity_note: desc,
        clear_previous: isForward // Only clear when moving forward
      });
      
      // Update local state
      setTasks(prevTasks =>
        prevTasks.map(task =>
          task.id === taskId
            ? { ...task, status: newStatus }
            : task
        )
      );
      
      // Reload activities if user is manager/admin
      if (user && (user.role === 'teamleader' || user.role === 'manager' || user.role === 'admin' || user.role === 'cfo' || user.role === 'ceo')) {
        try {
          const activities = await fetchTaskActivities(taskId);
          setTaskActivities(prev => ({
            ...prev,
            [taskId]: activities
          }));
        } catch (error) {
          console.error('Error loading activities:', error);
        }
      }
      
      // Close modal and reset
      setShowStatusModal(false);
      setPendingStatusUpdate(null);
      setStatusDescription('');
    } catch (error) {
      console.error('Error updating task:', error);
      setStatusError('Failed to update task. Please try again.');
    }
  };

  const handleCancelStatusUpdate = () => {
    // Revert - just close modal and reset
    setShowStatusModal(false);
    setPendingStatusUpdate(null);
    setStatusDescription('');
    setStatusError('');
    // Reload tasks to ensure state is correct
    loadTasks();
  };

  const getTasksByStatus = (status) => {
    return tasks.filter(task => {
      const taskStatus = STATUS_MAP[task.status] || task.status;
      return taskStatus === status;
    });
  };

  const getInitials = (name) => {
    if (!name) return '?';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };

  const getPriorityColor = (priority) => {
    switch (priority?.toLowerCase()) {
      case 'high': return '#dc2626';
      case 'medium': return '#f59e0b';
      case 'low': return '#10b981';
      default: return '#6b7280';
    }
  };

  if (loading) {
    return (
      <div style={{ padding: '40px', textAlign: 'center' }}>
        <p>Loading tasks...</p>
      </div>
    );
  }

  return (
    <div style={{
      width: '100%',
      height: '100vh',
      backgroundColor: '#FFF8E7',
      overflow: 'hidden',
      display: 'flex',
      flexDirection: 'column'
    }}>
      {/* Header */}
      <div style={{
        padding: '16px 24px',
        backgroundColor: '#ffffff',
        borderBottom: '1px solid #e5e7eb',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 600, color: '#111827' }}>
            {showOnlyTodo ? 'Assigned Works - TO DO' : 'Work Status Board'}
          </h2>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {showOnlyTodo && user && (user.role === 'teamleader' || user.role === 'manager' || user.role === 'admin' || user.role === 'cfo' || user.role === 'ceo') && (
            <button
              onClick={() => setShowTaskForm(true)}
              style={{
                padding: '8px 16px',
                backgroundColor: '#10b981',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '14px',
                fontWeight: 500
              }}
            >
              + Add Task
            </button>
          )}
          {filterEmployeeId && showOnlyTodo && (
            <button
              onClick={() => {
                setFilterEmployeeId(null);
                loadTasks();
              }}
              style={{
                padding: '6px 12px',
                backgroundColor: '#6b7280',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '14px',
                fontWeight: 500
              }}
            >
              Clear Filter
            </button>
          )}
          <button
            onClick={loadTasks}
            style={{
              padding: '6px 12px',
              backgroundColor: '#3b82f6',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: 500
            }}
          >
            Refresh
          </button>
        </div>
      </div>

      {/* Task Assignment Component (for managers when viewing Assigned Works) */}
      {showOnlyTodo && user && (user.role === 'teamleader' || user.role === 'manager' || user.role === 'admin' || user.role === 'cfo' || user.role === 'ceo') && (
        <div style={{ padding: '0 24px', marginTop: '16px' }}>
          <TaskAssignment 
            user={user} 
            onTaskCreated={() => {
              loadTasks();
              setShowTaskForm(false);
            }}
            onViewEmployee={(employeeId) => {
              setFilterEmployeeId(employeeId);
            }} 
            filterEmployeeId={filterEmployeeId}
            showFormInitially={showTaskForm}
            onFormClose={() => setShowTaskForm(false)}
            onFormStateChange={(isOpen) => setIsTaskFormOpen(isOpen)}
          />
        </div>
      )}

      {/* Board */}
      {!(showOnlyTodo && isTaskFormOpen) && (
      <div style={{
        flex: 1,
        overflowY: 'auto',
        padding: showOnlyTodo ? '10px 20px' : '20px',
        display: 'flex',
        gap: '16px',
        width: '100%',
        boxSizing: 'border-box'
      }}>
        {visibleColumns.map((column) => {
          const columnTasks = getTasksByStatus(column.status);
          return (
            <div
              key={column.id}
              style={{
                flex: '1 1 0',
                minWidth: 0,
                backgroundColor: column.backgroundColor,
                borderRadius: '8px',
                display: 'flex',
                flexDirection: 'column',
                maxHeight: '100%',
                border: `2px solid ${column.headerColor}20`
              }}
              onDragOver={handleDragOver}
              onDrop={(e) => handleDrop(e, column.status)}
            >
              {/* Column Header */}
              <div style={{
                padding: '12px 16px',
                backgroundColor: column.headerColor,
                borderRadius: '8px 8px 0 0',
                display: 'flex',
                flexDirection: 'column',
                gap: '4px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{
                      fontSize: '14px',
                      fontWeight: 600,
                      color: '#ffffff',
                      textTransform: 'uppercase'
                    }}>
                      {column.label}
                    </span>
                    <span style={{
                      fontSize: '12px',
                      color: '#ffffff',
                      backgroundColor: 'rgba(255, 255, 255, 0.2)',
                      padding: '2px 8px',
                      borderRadius: '12px'
                    }}>
                      {columnTasks.length}
                    </span>
                  </div>
                  {(column.id === 'done' || column.id === 'deployed') && (
                    <span style={{ fontSize: '16px', color: '#ffffff' }}>✓</span>
                  )}
                </div>
                <div style={{
                  fontSize: '11px',
                  color: 'rgba(255, 255, 255, 0.9)',
                  fontWeight: 400,
                  marginTop: '2px'
                }}>
                  {column.description}
                </div>
              </div>

              {/* Tasks */}
              <div style={{
                flex: 1,
                overflowY: 'auto',
                padding: '12px',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px'
              }}>
                {columnTasks.map((task) => (
                  <div
                    key={task.id}
                    draggable
                    onDragStart={() => handleDragStart(task)}
                    style={{
                      backgroundColor: '#ffffff',
                      padding: '16px',
                      borderRadius: '8px',
                      border: '2px solid #e5e7eb',
                      cursor: 'grab',
                      boxShadow: '0 2px 4px rgba(0, 0, 0, 0.08)',
                      transition: 'all 0.2s ease',
                      marginBottom: '4px',
                      minHeight: '120px',
                      display: 'flex',
                      flexDirection: 'column',
                      position: 'relative'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.boxShadow = '0 4px 12px rgba(0, 0, 0, 0.15)';
                      e.currentTarget.style.borderColor = column.headerColor;
                      e.currentTarget.style.transform = 'translateY(-2px)';
                      if (user && (user.role === 'teamleader' || user.role === 'manager' || user.role === 'admin' || user.role === 'cfo' || user.role === 'ceo')) {
                        setHoveredTaskId(task.id);
                      }
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.boxShadow = '0 2px 4px rgba(0, 0, 0, 0.08)';
                      e.currentTarget.style.borderColor = '#e5e7eb';
                      e.currentTarget.style.transform = 'translateY(0)';
                      setHoveredTaskId(null);
                    }}
                  >
                    {/* Task ID */}
                    <div style={{
                      fontSize: '11px',
                      color: '#6b7280',
                      marginBottom: '6px',
                      fontWeight: 600,
                      letterSpacing: '0.5px'
                    }}>
                      TASK-{task.id}
                    </div>

                    {/* Task Title */}
                    <div style={{
                      fontSize: '15px',
                      fontWeight: 600,
                      color: '#111827',
                      marginBottom: '10px',
                      lineHeight: '1.5',
                      flex: 1
                    }}>
                      {task.title}
                    </div>

                    {/* Task Description (if available) */}
                    {task.description && (
                      <div style={{
                        fontSize: '12px',
                        color: '#6b7280',
                        marginBottom: '12px',
                        lineHeight: '1.5',
                        wordWrap: 'break-word',
                        overflowWrap: 'break-word',
                        whiteSpace: 'normal'
                      }}>
                        {task.description}
                      </div>
                    )}

                    {/* Activity Notes for Managers (show description for current status) */}
                    {user && (user.role === 'teamleader' || user.role === 'manager' || user.role === 'admin' || user.role === 'cfo' || user.role === 'ceo') && 
                     taskActivities[task.id] && 
                     taskActivities[task.id].length > 0 && (
                      (() => {
                        const currentStatusActivity = taskActivities[task.id]
                          .filter(activity => activity.status === column.status)
                          .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))[0];
                        
                        if (currentStatusActivity) {
                          return (
                            <div style={{
                              fontSize: '11px',
                              color: '#3b82f6',
                              marginBottom: '8px',
                              padding: '8px',
                              backgroundColor: '#eff6ff',
                              borderRadius: '6px',
                              border: '1px solid #bfdbfe'
                            }}>
                              <div style={{ fontWeight: 600, marginBottom: '4px', color: '#1e40af' }}>
                                Status Update:
                              </div>
                              <div style={{ color: '#1e3a8a', lineHeight: '1.4' }}>
                                "{currentStatusActivity.description}"
                              </div>
                            </div>
                          );
                        }
                        return null;
                      })()
                    )}

                    {/* Activity Notes Tooltip on Hover for Managers */}
                    {hoveredTaskId === task.id && 
                     user && (user.role === 'teamleader' || user.role === 'manager' || user.role === 'admin' || user.role === 'cfo' || user.role === 'ceo') && 
                     taskActivities[task.id] && 
                     taskActivities[task.id].length > 0 && (
                      <div style={{
                        position: 'absolute',
                        top: '100%',
                        left: 0,
                        right: 0,
                        marginTop: '8px',
                        backgroundColor: '#1f2937',
                        color: 'white',
                        padding: '12px',
                        borderRadius: '8px',
                        fontSize: '12px',
                        zIndex: 100,
                        boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
                        maxHeight: '200px',
                        overflowY: 'auto'
                      }}>
                        <div style={{ fontWeight: 600, marginBottom: '8px', fontSize: '13px' }}>
                          Activity History:
                        </div>
                        {taskActivities[task.id]
                          .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
                          .map((activity, idx) => (
                            <div key={activity.id} style={{ marginBottom: idx < taskActivities[task.id].length - 1 ? '8px' : '0' }}>
                              <div style={{ fontSize: '11px', color: '#9ca3af', marginBottom: '4px' }}>
                                Status: {activity.status.replace('_', ' ').toUpperCase()} • {activity.user_name || 'Unknown'} • {new Date(activity.created_at).toLocaleString()}
                              </div>
                              <div style={{ color: '#e5e7eb', lineHeight: '1.4' }}>
                                "{activity.description}"
                              </div>
                            </div>
                          ))}
                      </div>
                    )}

                    {/* Task Footer */}
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginTop: 'auto',
                      paddingTop: '12px',
                      borderTop: '2px solid #f3f4f6'
                    }}>
                      {/* Priority Badge */}
                      {task.priority && (
                        <div style={{
                          fontSize: '10px',
                          padding: '2px 6px',
                          borderRadius: '4px',
                          backgroundColor: getPriorityColor(task.priority) + '20',
                          color: getPriorityColor(task.priority),
                          fontWeight: 500
                        }}>
                          {task.priority.toUpperCase()}
                        </div>
                      )}

                      {/* Assignee Name */}
                      <div style={{
                        fontSize: '11px',
                        color: '#6b7280',
                        fontWeight: 500,
                        textAlign: 'right',
                        maxWidth: '120px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                      }}>
                        {task.assignee_name || 'Unassigned'}
                      </div>
                    </div>

                    {/* Due Date (if available) */}
                    {task.due_date && (
                      <div style={{
                        fontSize: '11px',
                        color: '#dc2626',
                        marginTop: '4px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}>
                        <span>⚠</span>
                        <span>{new Date(task.due_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                      </div>
                    )}
                  </div>
                ))}
                {columnTasks.length === 0 && (
                  <div style={{
                    padding: '20px',
                    textAlign: 'center',
                    color: '#9ca3af',
                    fontSize: '14px'
                  }}>
                    No tasks
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
      )}

      {/* Status Update Modal */}
      {showStatusModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000
        }}
        onClick={handleCancelStatusUpdate}
        >
          <div style={{
            backgroundColor: 'white',
            borderRadius: '12px',
            padding: '24px',
            width: '90%',
            maxWidth: '500px',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
          }}
          onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ margin: '0 0 16px 0', fontSize: '20px', fontWeight: 600 }}>
              Update Task Status to {pendingStatusUpdate?.newStatus?.replace('_', ' ').toUpperCase() || 'NEW STATUS'}
            </h3>
            <p style={{ margin: '0 0 16px 0', fontSize: '14px', color: '#6b7280' }}>
              Please describe the current status of this task.
            </p>
            
            <textarea
              value={statusDescription}
              onChange={(e) => {
                setStatusDescription(e.target.value);
                setStatusError('');
              }}
              placeholder="Enter task status description (10-250 characters)..."
              rows={5}
              autoFocus
              style={{
                width: '100%',
                padding: '12px',
                border: statusError ? '2px solid #ef4444' : '1px solid #d1d5db',
                borderRadius: '8px',
                fontSize: '14px',
                fontFamily: 'inherit',
                resize: 'vertical',
                boxSizing: 'border-box',
                marginBottom: '8px',
                outline: 'none'
              }}
              onKeyDown={(e) => {
                // Allow Enter to submit if valid
                if (e.key === 'Enter' && e.ctrlKey && statusDescription.trim().length >= 10 && statusDescription.trim().length <= 250) {
                  handleSaveStatusUpdate();
                }
              }}
            />
            
            <div style={{ 
              fontSize: '12px', 
              color: statusError ? '#ef4444' : statusDescription.trim().length < 10 ? '#f59e0b' : '#6b7280',
              marginBottom: '16px',
              minHeight: '20px'
            }}>
              {statusError || (
                statusDescription.trim().length < 10 
                  ? `Minimum 10 characters required (${statusDescription.length}/10)`
                  : `${statusDescription.length}/250 characters`
              )}
            </div>
            
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
              <button
                onClick={handleCancelStatusUpdate}
                style={{
                  padding: '10px 20px',
                  backgroundColor: '#f3f4f6',
                  color: '#374151',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontSize: '14px',
                  fontWeight: 500
                }}
              >
                Cancel
              </button>
              <button
                onClick={handleSaveStatusUpdate}
                disabled={statusDescription.trim().length < 10 || statusDescription.trim().length > 250}
                style={{
                  padding: '10px 20px',
                  backgroundColor: statusDescription.trim().length >= 10 && statusDescription.trim().length <= 250 
                    ? '#3b82f6' 
                    : '#9ca3af',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: statusDescription.trim().length >= 10 && statusDescription.trim().length <= 250 
                    ? 'pointer' 
                    : 'not-allowed',
                  fontSize: '14px',
                  fontWeight: 500,
                  transition: 'all 0.2s ease'
                }}
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

