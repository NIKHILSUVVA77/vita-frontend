import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import KanbanBoard from '../components/KanbanBoard.jsx';

const statuses = [
  { label: 'Online', count: 14 },
  { label: 'Offline', count: 6 },
  { label: 'In Meeting', count: 3 }
];

export default function Status() {
  const location = useLocation();
  const [showKanban, setShowKanban] = useState(true);

  // Check if we should show only TO DO list (from Assigned Works button)
  const showOnlyTodo = new URLSearchParams(location.search).get('view') === 'todo';

  // Show Kanban board by default when navigating to /status
  useEffect(() => {
    setShowKanban(true);
  }, [location.pathname]);

  if (showKanban) {
    return <KanbanBoard onBack={() => setShowKanban(false)} showOnlyTodo={showOnlyTodo} />;
  }

  return (
    <div style={{ padding: '20px' }}>
      <div style={{ marginBottom: '20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <h2 style={{ margin: 0, fontSize: '24px', fontWeight: 600 }}>Status</h2>
        <button
          onClick={() => setShowKanban(true)}
          style={{
            padding: '10px 20px',
            backgroundColor: '#3b82f6',
            color: 'white',
            border: 'none',
            borderRadius: '6px',
            cursor: 'pointer',
            fontSize: '14px',
            fontWeight: 500
          }}
        >
          Work Status
        </button>
      </div>
      <div className="grid">
        {statuses.map((s) => (
          <div className="card" key={s.label}>
            <h4>{s.label}</h4>
            <p>{s.count} people</p>
          </div>
        ))}
      </div>
    </div>
  );
}





