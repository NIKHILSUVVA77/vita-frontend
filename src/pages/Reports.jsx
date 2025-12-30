import { useState } from 'react';
import { requestReport } from '../services/api.js';

export default function Reports() {
  const [status, setStatus] = useState(null);

  const generate = async () => {
    const resp = await requestReport();
    setStatus(resp);
  };

  return (
    <div className="card">
      <h3>Reports</h3>
      <p>Daily/weekly productivity, attendance, project contributions.</p>
      <button className="btn" onClick={generate}>
        Queue Report
      </button>
      {status && <pre>{JSON.stringify(status, null, 2)}</pre>}
    </div>
  );
}











