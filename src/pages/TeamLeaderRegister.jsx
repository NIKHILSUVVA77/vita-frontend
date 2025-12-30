import { useState } from 'react';
import { registerUser } from '../services/api.js';

export default function TeamLeaderRegister() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState(null);

  const submit = async () => {
    const resp = await registerUser({ name, email, password, role: 'manager' });
    setMessage(resp ? 'Registration successful' : 'Registration failed');
  };

  return (
    <div className="card">
      <h3>Team Lead Registration</h3>
      <input
        placeholder="Full name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        style={{ marginBottom: 8 }}
      />
      <input
        placeholder="Email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        style={{ marginBottom: 8 }}
      />
      <input
        placeholder="Password"
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        style={{ marginBottom: 8 }}
      />
      <button className="btn" onClick={submit}>
        Register & Sign In
      </button>
      {message && <p>{message}</p>}
    </div>
  );
}



