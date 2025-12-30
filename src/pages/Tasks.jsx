import { useEffect, useState } from 'react';
import { createHourlyLog, fetchHourlyLogs } from '../services/api.js';

export default function Tasks() {
  const [logs, setLogs] = useState([]);
  const [description, setDescription] = useState('');
  const [hour, setHour] = useState(14);

  const load = async () => {
    const data = await fetchHourlyLogs();
    setLogs(data || []);
  };

  useEffect(() => {
    load();
  }, []);

  const submit = async () => {
    if (!description) return;
    await createHourlyLog({
      date: new Date().toISOString().slice(0, 10),
      hour_slot: Number(hour),
      description
    });
    setDescription('');
    load();
  };

  return (
    <div className="card">
      <h3>Hourly Activity (2–10 PM)</h3>
      <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
        <select value={hour} onChange={(e) => setHour(e.target.value)}>
          {Array.from({ length: 9 }, (_, i) => 14 + i).map((h) => (
            <option key={h} value={h}>
              {h}:00
            </option>
          ))}
        </select>
        <input
          style={{ flex: 1 }}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="What did you work on?"
        />
        <button className="btn" onClick={submit}>
          Submit
        </button>
      </div>
      <ul>
        {logs.map((l) => (
          <li key={l.id}>
            {l.hour_slot}:00 - {l.description}
          </li>
        ))}
      </ul>
    </div>
  );
}











