import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

export default function Logout() {
  const [summary, setSummary] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    try {
      const s = sessionStorage.getItem('logoutSummary');
      if (s) {
        setSummary(JSON.parse(s));
        // clear stored summary after reading so refresh won't duplicate
        sessionStorage.removeItem('logoutSummary');
      } else {
        setSummary(null);
      }
    } catch (e) {
      setSummary(null);
    }
  }, []);

  function formatTime(t) {
    if (!t) return '--';
    try {
      return new Date(t).toLocaleTimeString();
    } catch (e) {
      return t;
    }
  }

  return (
    <div className="page-container" style={{ padding: 20 }}>
      <div className="card" style={{ maxWidth: 720, margin: '20px auto' }}>
        <h2 style={{ color: '#16a34a' }}>Logout Successful!</h2>

        <div style={{ marginTop: 12 }}>
          <p><strong>Login Time:</strong> {summary ? formatTime(summary.login_time) : '--'}</p>
          <p><strong>Logout Time:</strong> {summary ? formatTime(summary.logout_time) : '--'}</p>
          <p><strong>Total Hours Worked:</strong> {summary && summary.total_hours !== null ? `${summary.total_hours} hrs` : '--'}</p>
          <p><strong>Tasks Completed:</strong> {summary ? summary.tasks_completed : '--'}</p>

          <div style={{ marginTop: 10 }}>
            <strong>Activity Summary:</strong>
            {summary && Array.isArray(summary.activity_summary) && summary.activity_summary.length > 0 ? (
              <ul style={{ marginTop: 6 }}>
                {summary.activity_summary.map((a, idx) => (
                  <li key={idx} style={{ marginBottom: 4 }}>{a}</li>
                ))}
              </ul>
            ) : (
              <p style={{ color: '#666' }}>No activity details available.</p>
            )}
          </div>
        </div>

        <div style={{ marginTop: 18 }}>
          <button onClick={() => navigate('/')} className="btn btn-primary">Return to Home</button>
        </div>
      </div>
    </div>
  );
}
