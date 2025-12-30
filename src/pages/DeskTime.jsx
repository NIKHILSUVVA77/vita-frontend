import { useEffect, useState } from 'react';
import { fetchDeskTime } from '../services/api.js';

export default function DeskTime() {
  const [items, setItems] = useState([]);

  useEffect(() => {
    fetchDeskTime().then(setItems).catch(() => setItems([]));
  }, []);

  return (
    <div className="card">
      <h3>Desk Time</h3>
      <ul>
        {items.map((d) => (
          <li key={d.id}>
            {d.date}: Desk {(d.desk_duration_sec / 3600).toFixed(1)}h, Idle{' '}
            {(d.idle_duration_sec / 3600).toFixed(1)}h
          </li>
        ))}
      </ul>
    </div>
  );
}











