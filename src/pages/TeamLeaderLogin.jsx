import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { login, registerUser } from '../services/api.js';
import { ImageCropper } from '../components/ImageCropper.jsx';

export default function TeamLeaderLogin() {
  const navigate = useNavigate();
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  
  // Login fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  
  // Registration fields
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [workEmail, setWorkEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [designation, setDesignation] = useState('');
  const [department, setDepartment] = useState('');
  const [profilePhoto, setProfilePhoto] = useState(null);
  const [workType, setWorkType] = useState('');
  const [shiftTiming, setShiftTiming] = useState('');
  const [termsConsent, setTermsConsent] = useState(false);
  const [showCropper, setShowCropper] = useState(false);
  const [imageToCrop, setImageToCrop] = useState(null);
  
  const [message, setMessage] = useState(null);

  const submitLogin = async () => {
    setMessage(null);
    if (!email || !email.includes('@')) {
      setMessage('Valid email is required');
      return;
    }
    if (!password || password.length < 6) {
      setMessage('Password is required (at least 6 characters)');
      return;
    }
    
    try {
      const resp = await login(email, password, 'manager'); // Pass 'manager' as expected role
      if (resp) {
        localStorage.setItem('user', JSON.stringify(resp.user));
        localStorage.setItem('token', resp.accessToken);
        window.dispatchEvent(new CustomEvent('user-login', { detail: resp.user }));
        setMessage('Logged in');
        navigate('/teamleaderhome');
      } else {
        setMessage('Login failed');
      }
    } catch (err) {
      // Handle role validation errors
      const errorMessage = err.message || 'Login failed';
      setMessage(errorMessage);
    }
  };

  const submitRegister = async () => {
    setMessage(null);
    
    // Validate all required fields
    if (!firstName || firstName.trim().length < 2) {
      setMessage('First name is required (at least 2 characters)');
      return;
    }
    if (!lastName || lastName.trim().length < 2) {
      setMessage('Last name is required (at least 2 characters)');
      return;
    }
    if (!workEmail || !workEmail.includes('@')) {
      setMessage('Valid work email address is required');
      return;
    }
    if (!phone || phone.trim().length === 0) {
      setMessage('Phone number is required');
      return;
    }
    if (!regPassword || regPassword.length < 6) {
      setMessage('Password is required (at least 6 characters)');
      return;
    }
    if (regPassword !== confirmPassword) {
      setMessage('Passwords do not match');
      return;
    }
    if (!designation || designation.trim().length === 0) {
      setMessage('Designation is required');
      return;
    }
    if (!department || department === '') {
      setMessage('Department is required');
      return;
    }
    if (!shiftTiming || shiftTiming === '') {
      setMessage('Shift timing is required');
      return;
    }
    if (!workType || workType === '') {
      setMessage('Work type is required');
      return;
    }
    if (!termsConsent) {
      setMessage('Please accept terms & privacy');
      return;
    }
    
    // Build registration payload
    const payload = {
      name: `${firstName.trim()} ${lastName.trim()}`,
      email: workEmail.trim(),
      password: regPassword,
      phone: phone.trim(),
      designation: designation.trim(),
      department: department.trim(),
      profile_photo: profilePhoto,
      attendanceSettings: {
        workType,
        shiftTiming: shiftTiming.trim()
      },
      role: 'manager'
    };
    
    const resp = await registerUser(payload);
    if (resp) {
      localStorage.setItem('user', JSON.stringify(resp.user));
      localStorage.setItem('token', resp.accessToken);
      window.dispatchEvent(new CustomEvent('user-login', { detail: resp.user }));
      setMessage('Registered and logged in');
      navigate('/teamleaderhome');
    } else {
      setMessage('Registration failed');
    }
  };


  return (
    <div className="card">
      <h3>Team Lead Login</h3>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingLeft: 200 }}>
        {!isRegisterMode ? (
          // Login view
          <>
            <input
              required
              style={{ maxWidth: 260, padding: '8px 10px' }}
              placeholder="Email *"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <input
              required
              style={{ maxWidth: 260, padding: '8px 10px' }}
              placeholder="Password *"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
              <button className="btn" onClick={submitLogin}>
                Login
              </button>
              <button
                className="btn outline"
                onClick={() => {
                  setIsRegisterMode(true);
                  setMessage(null);
                }}
              >
                Register
              </button>
            </div>
          </>
        ) : (
          // Registration view
          <>
            <input
              required
              style={{ maxWidth: 260, padding: '8px 10px' }}
              placeholder="First Name *"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
            />
            <input
              required
              style={{ maxWidth: 260, padding: '8px 10px' }}
              placeholder="Last Name *"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
            />
            <input
              required
              type="email"
              style={{ maxWidth: 260, padding: '8px 10px' }}
              placeholder="Work Email Address *"
              value={workEmail}
              onChange={(e) => setWorkEmail(e.target.value)}
            />
            <input
              required
              style={{ maxWidth: 260, padding: '8px 10px' }}
              placeholder="Phone Number *"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            <input
              required
              style={{ maxWidth: 260, padding: '8px 10px' }}
              placeholder="Password *"
              type="password"
              value={regPassword}
              onChange={(e) => setRegPassword(e.target.value)}
            />
            <input
              required
              style={{ maxWidth: 260, padding: '8px 10px' }}
              placeholder="Confirm Password *"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
            <input
              required
              style={{ maxWidth: 260, padding: '8px 10px' }}
              placeholder="Designation *"
              value={designation}
              onChange={(e) => setDesignation(e.target.value)}
            />
            <select
              required
              style={{ maxWidth: 260, padding: '8px 10px' }}
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
            >
              <option value="">Select Department *</option>
              <option value="IT">IT</option>
              <option value="HR">HR</option>
              <option value="SALES">SALES</option>
              <option value="FINANCE">FINANCE</option>
              <option value="OPERATIONS">OPERATIONS</option>
              <option value="MARKETING">MARKETING</option>
            </select>

            <div style={{ marginTop: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div>
                  <img 
                    src={profilePhoto || '/default-avatar.png'} 
                    alt="upload image" 
                    style={{ width: 80, height: 80, borderRadius: '50%', objectFit: 'cover' }} 
                  />
                </div>
                <div>
                  <input 
                    type="file" 
                    accept="image/*" 
                    onChange={async (e) => {
                      const f = e.target.files && e.target.files[0];
                      if (!f) return;
                      try {
                        const reader = new FileReader();
                        reader.onload = () => {
                          setImageToCrop(reader.result);
                          setShowCropper(true);
                        };
                        reader.readAsDataURL(f);
                      } catch (err) {
                        console.error('Image read failed', err);
                      }
                    }} 
                  />
                </div>
              </div>
            </div>

            <h4 style={{ margin: '8px 0 0 0' }}>Shift Settings</h4>
            <select
              required
              style={{ maxWidth: 260, padding: '8px 10px' }}
              value={workType}
              onChange={(e) => setWorkType(e.target.value)}
            >
              <option value="">Select Work Type *</option>
              <option value="Office">Office</option>
              <option value="Remote">Remote</option>
              <option value="Hybrid">Hybrid</option>
            </select>
            <select
              required
              style={{ maxWidth: 260, padding: '8px 10px' }}
              value={shiftTiming}
              onChange={(e) => setShiftTiming(e.target.value)}
            >
              <option value="">Select Shift Timing *</option>
              <option value="12:00 - 20:00">12-8pm</option>
              <option value="14:00 - 22:00">2pm-10pm</option>
              <option value="10:00 - 18:00">10-6pm</option>
            </select>

            <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input 
                type="checkbox" 
                checked={termsConsent} 
                onChange={(e) => setTermsConsent(e.target.checked)} 
                required
              />
              I agree to Terms & Privacy *
            </label>

            <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
              <button className="btn" onClick={submitRegister}>
                Create account
              </button>
              <button
                className="btn outline"
                onClick={() => {
                  setIsRegisterMode(false);
                  setMessage(null);
                }}
              >
                Back to Login
              </button>
            </div>
          </>
        )}

        {message && <p style={{ margin: 0, color: '#dc2626', fontWeight: 500 }}>{message}</p>}
      </div>

      {showCropper && imageToCrop && (
        <ImageCropper
          imageSrc={imageToCrop}
          aspectRatio={1}
          onCropComplete={(croppedImage) => {
            setProfilePhoto(croppedImage);
            setShowCropper(false);
            setImageToCrop(null);
          }}
          onCancel={() => {
            setShowCropper(false);
            setImageToCrop(null);
          }}
        />
      )}
    </div>
  );
}
