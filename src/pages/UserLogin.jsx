import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { login, registerUser } from '../services/api.js';
import { ImageCropper } from '../components/ImageCropper.jsx';

export default function UserLogin() {
  const navigate = useNavigate();
  const location = useLocation();
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  
  // Set mode based on route
  useEffect(() => {
    const handleResetToLogin = () => {
      console.log('Resetting to login mode');
      setIsRegisterMode(false);
      setMessage(null);
      setErrors({});
    };

    // Listen for custom event from TopNav
    const eventHandler = () => {
      console.log('Received reset-to-login event');
      handleResetToLogin();
    };
    window.addEventListener('reset-to-login', eventHandler);

    // Set mode based on pathname
    if (location.pathname === '/register') {
      setIsRegisterMode(true);
    } else if (location.pathname === '/login') {
      setIsRegisterMode(false);
      setMessage(null);
      setErrors({});
    }

    return () => {
      window.removeEventListener('reset-to-login', eventHandler);
    };
  }, [location.pathname]);
  
  // Separate effect to handle the reset event without dependencies
  useEffect(() => {
    const eventHandler = () => {
      console.log('Received reset-to-login event (second listener)');
      setIsRegisterMode(false);
      setMessage(null);
      setErrors({});
    };
    window.addEventListener('reset-to-login', eventHandler);
    return () => {
      window.removeEventListener('reset-to-login', eventHandler);
    };
  }, []);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [department, setDepartment] = useState('');
  const [designation, setDesignation] = useState('');
  const [workType, setWorkType] = useState('');
  const [shiftTiming, setShiftTiming] = useState('');
  const [termsConsent, setTermsConsent] = useState(false);
  const [message, setMessage] = useState(null);
  const [profilePhoto, setProfilePhoto] = useState(null);
  const [showCropper, setShowCropper] = useState(false);
  const [imageToCrop, setImageToCrop] = useState(null);
  
  // Field-specific errors
  const [errors, setErrors] = useState({});

  const clearFieldError = (fieldName) => {
    setErrors(prev => {
      const newErrors = { ...prev };
      delete newErrors[fieldName];
      return newErrors;
    });
  };

  const submitLogin = async () => {
    setErrors({});
    setMessage(null);
    
    if (!email || !email.includes('@')) {
      setErrors({ email: 'Valid email is required' });
      return;
    }
    if (!password || password.length < 6) {
      setErrors({ password: 'Password is required (at least 6 characters)' });
      return;
    }
    
    try {
      const resp = await login(email, password, 'user'); // Pass 'user' as expected role
      if (resp) {
        // Save user data to localStorage
        localStorage.setItem('user', JSON.stringify(resp.user));
        localStorage.setItem('token', resp.accessToken);
        // Dispatch custom event to notify TopNav
        window.dispatchEvent(new CustomEvent('user-login', { detail: resp.user }));
        setMessage('Logged in');
        // Navigate to employee home page
        navigate('/employeehome');
      } else {
        setErrors({ general: 'Login failed - Invalid credentials' });
      }
    } catch (err) {
      // Handle role validation errors
      const errorMessage = err.message || 'Login failed - Invalid credentials';
      setErrors({ general: errorMessage });
    }
  };

  const submitRegister = async () => {
    setErrors({});
    setMessage(null);
    
    const newErrors = {};
    
    // Validate all required fields
    if (!name || name.trim().length < 2) {
      newErrors.name = 'Name is required (at least 2 characters)';
    }
    if (!email || !email.includes('@')) {
      newErrors.email = 'Valid email is required';
    }
    if (!password || password.length < 6) {
      newErrors.password = 'Password is required (at least 6 characters)';
    }
    if (password !== confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match';
    }
    if (!phone || phone.trim().length === 0) {
      newErrors.phone = 'Phone number is required';
    } else {
      const phoneDigits = phone.replace(/\D/g, ''); // Remove non-digits
      if (phoneDigits === '0000000000' || phoneDigits === '000000000') {
        newErrors.phone = 'Phone number cannot be all zeroes';
      }
    }
    if (!designation || designation.trim().length === 0) {
      newErrors.designation = 'Designation is required';
    }
    if (!department || department === '') {
      newErrors.department = 'Department is required';
    }
    if (!shiftTiming || shiftTiming === '') {
      newErrors.shiftTiming = 'Shift timing is required';
    }
    if (!workType || workType === '') {
      newErrors.workType = 'Work type is required';
    }
    if (!termsConsent) {
      newErrors.termsConsent = 'Please accept terms & privacy';
    }
    
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }
    // Build registration payload with requested fields
    const payload = {
      name: name.trim(),
      email: email.trim(),
      password,
      phone: phone.trim(),
      designation: designation.trim(),
      department: department.trim(),
      profile_photo: null, // Profile photo removed from registration
      attendanceSettings: {
        workType,
        shiftTiming: shiftTiming.trim()
      },
      role: 'user'
    };
    console.log('Registration payload:', payload);
    const resp = await registerUser(payload);
    console.log('Registration response:', resp);
    if (resp) {
      // Save user data to localStorage
      localStorage.setItem('user', JSON.stringify(resp.user));
      localStorage.setItem('token', resp.accessToken);
      // Dispatch custom event to notify TopNav
      window.dispatchEvent(new CustomEvent('user-login', { detail: resp.user }));
      setMessage('Registered and logged in');
      // Navigate to employee home page
      navigate('/employeehome');
    } else {
      setErrors({ general: 'Registration failed. Please try again.' });
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: '40px 20px 20px 20px', background: '#FFF8E7' }}>
      {!isRegisterMode ? (
        <div className="card" style={{ padding: '32px', minWidth: '500px', width: 'auto', background: '#FFF8E7' }}>
          <h3>Employee</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingLeft: 0, maxWidth: '100%' }}>

            {/* Login view: only email/password + register button */}
            {errors.email && <p style={{ margin: 0, color: '#dc2626', fontWeight: 500, fontSize: '12px' }}>{errors.email}</p>}
            <input
              style={{ maxWidth: 260, padding: '8px 10px', borderColor: errors.email ? '#dc2626' : undefined }}
              placeholder="Email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                clearFieldError('email');
              }}
            />
            {errors.password && <p style={{ margin: 0, color: '#dc2626', fontWeight: 500, fontSize: '12px' }}>{errors.password}</p>}
            <input
              style={{ maxWidth: 260, padding: '8px 10px', borderColor: errors.password ? '#dc2626' : undefined }}
              placeholder="Password"
              type="password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                clearFieldError('password');
              }}
            />
            {errors.general && <p style={{ margin: 0, color: '#dc2626', fontWeight: 500, fontSize: '12px' }}>{errors.general}</p>}

            <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
              <button className="btn" onClick={submitLogin}>
                Login
              </button>
              <button
                className="btn outline"
                onClick={() => {
                  // Navigate to register route
                  navigate('/register');
                  setMessage(null);
                  setErrors({});
                }}
              >
                Register
              </button>
            </div>
            {message && <p style={{ margin: 0, color: '#dc2626', fontWeight: 500 }}>{message}</p>}
          </div>
        </div>
      ) : (
        // Registration view: Green section on top, form fields below in grid
        <div style={{ 
          width: '100%', 
          maxWidth: '1200px', 
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          height: 'calc(100vh - 92px)',
          overflow: 'hidden'
        }}>
          {/* Top Section - Green Branding */}
          <div style={{
            background: 'linear-gradient(135deg, #1e7e34 0%, #2d9f47 50%, #3db85a 100%)',
            padding: '16px 30px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            position: 'relative',
            overflow: 'hidden',
            flexShrink: 0
          }}>
            {/* Background Pattern */}
            <div style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundImage: 'url("data:image/svg+xml,%3Csvg width=\'60\' height=\'60\' viewBox=\'0 0 60 60\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cg fill=\'none\' fill-rule=\'evenodd\'%3E%3Cg fill=\'%23ffffff\' fill-opacity=\'0.05\'%3E%3Cpath d=\'M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z\'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")',
              opacity: 0.3
            }}></div>
            
            {/* Content */}
            <div style={{ position: 'relative', zIndex: 1, flex: 1 }}>
             {/*  <h1 style={{ 
                fontSize: '24px', 
                fontWeight: 700, 
                color: 'white', 
                margin: '0 0 8px 0',
                fontFamily: 'system-ui, sans-serif'
              }}>
                VITA SYSTEMS
              </h1> */}
              <h2 style={{ 
                fontSize: '22px', 
                fontWeight: 800, 
                color: 'white', 
                margin: '0 0 4px 0',
                lineHeight: '1.2',
                fontFamily: 'system-ui, sans-serif'
              }}>
                Welcome to Employee Portal
              </h2>
              <p style={{ 
                fontSize: '12px', 
                color: 'rgba(255,255,255,0.9)', 
                margin: '0 0 0 0',
                lineHeight: '1.4'
              }}>
                Your intelligent workplace companion for productivity tracking, attendance management, and performance optimization.
              </p>
            </div>
           
            {/* Features List - Compact */}
            {/*<div style={{ position: 'relative', zIndex: 1, display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
              {[
                'AI-Powered Tracking',
                'Real-time Monitoring',
                'Automated Management',
                'Performance Insights',
                'Secure Management'
              ].map((feature, idx) => (
                <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <div style={{
                    width: '18px',
                    height: '18px',
                    borderRadius: '50%',
                    background: 'rgba(255,255,255,0.2)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}>
                    <svg width="10" height="10" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M11.6667 3.5L5.25 9.91667L2.33334 7" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </div>
                  <span style={{ color: 'white', fontSize: '13px', fontWeight: 500 }}>{feature}</span>
                </div>
              ))}
            </div> */}
          </div>

          {/* Form Section - Grid Layout */}
          <div style={{
            background: '#FDF5E6',
            padding: '16px 30px',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            flex: 1
          }}>
            <h2 style={{ 
              fontSize: '20px', 
              fontWeight: 700, 
              color: '#1e7e34', 
              margin: '0 0 12px 0',
              fontFamily: 'system-ui, sans-serif'
            }}>
              Create Account
            </h2>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              {/* Personal Information Section */}
              <div style={{ gridColumn: '1 / -1' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
                  <div style={{
                    width: '16px',
                    height: '16px',
                    borderRadius: '50%',
                    background: '#1e7e34',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}>
                    <svg width="9" height="9" viewBox="0 0 12 12" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M6 6C7.10457 6 8 5.10457 8 4C8 2.89543 7.10457 2 6 2C4.89543 2 4 2.89543 4 4C4 5.10457 4.89543 6 6 6Z" fill="white"/>
                      <path d="M6 7C4.34315 7 3 8.34315 3 10V11H9V10C9 8.34315 7.65685 7 6 7Z" fill="white"/>
                    </svg>
                  </div>
                  <h3 style={{ 
                    fontSize: '14px', 
                    fontWeight: 600, 
                    color: '#1e7e34', 
                    margin: 0,
                    fontFamily: 'system-ui, sans-serif'
                  }}>
                    Personal Information
                  </h3>
                </div>
                
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  <div>
                    {errors.name && <p style={{ margin: '0 0 2px 0', color: '#dc2626', fontWeight: 500, fontSize: '10px' }}>{errors.name}</p>}
                    <input
                      required
                      style={{ 
                        padding: '8px 10px', 
                        fontSize: '12px', 
                        border: '1px solid #e2e8f0',
                        borderRadius: '6px',
                        borderColor: errors.name ? '#dc2626' : '#e2e8f0',
                        outline: 'none',
                        width: '100%',
                        boxSizing: 'border-box'
                      }}
                      placeholder="Full name"
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        clearFieldError('name');
                      }}
                      onFocus={(e) => e.target.style.borderColor = '#1e7e34'}
                      onBlur={(e) => e.target.style.borderColor = errors.name ? '#dc2626' : '#e2e8f0'}
                    />
                  </div>
                  
                  <div>
                    {errors.email && <p style={{ margin: '0 0 2px 0', color: '#dc2626', fontWeight: 500, fontSize: '10px' }}>{errors.email}</p>}
                    <input
                      required
                      type="email"
                      style={{ 
                        padding: '8px 10px', 
                        fontSize: '12px', 
                        border: '1px solid #e2e8f0',
                        borderRadius: '6px',
                        borderColor: errors.email ? '#dc2626' : '#e2e8f0',
                        outline: 'none',
                        width: '100%',
                        boxSizing: 'border-box'
                      }}
                      placeholder="Enter your email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        clearFieldError('email');
                      }}
                      onFocus={(e) => e.target.style.borderColor = '#1e7e34'}
                      onBlur={(e) => e.target.style.borderColor = errors.email ? '#dc2626' : '#e2e8f0'}
                    />
                  </div>
                  
                  <div>
                    {errors.phone && <p style={{ margin: '0 0 2px 0', color: '#dc2626', fontWeight: 500, fontSize: '10px' }}>{errors.phone}</p>}
                    <input
                      required
                      style={{ 
                        padding: '8px 10px', 
                        fontSize: '12px', 
                        border: '1px solid #e2e8f0',
                        borderRadius: '6px',
                        borderColor: errors.phone ? '#dc2626' : '#e2e8f0',
                        outline: 'none',
                        width: '100%',
                        boxSizing: 'border-box'
                      }}
                      placeholder="Enter your phone number"
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        clearFieldError('phone');
                      }}
                      onFocus={(e) => e.target.style.borderColor = '#1e7e34'}
                      onBlur={(e) => e.target.style.borderColor = errors.phone ? '#dc2626' : '#e2e8f0'}
                    />
                  </div>
                  
                  <div>
                    {/* Empty div to maintain grid layout */}
                  </div>
                  
                  <div>
                    {errors.password && <p style={{ margin: '0 0 2px 0', color: '#dc2626', fontWeight: 500, fontSize: '10px' }}>{errors.password}</p>}
                    <input
                      required
                      type="password"
                      style={{ 
                        padding: '8px 10px', 
                        fontSize: '12px', 
                        border: '1px solid #e2e8f0',
                        borderRadius: '6px',
                        borderColor: errors.password ? '#dc2626' : '#e2e8f0',
                        outline: 'none',
                        width: '100%',
                        boxSizing: 'border-box'
                      }}
                      placeholder="Password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        clearFieldError('password');
                        clearFieldError('confirmPassword');
                      }}
                      onFocus={(e) => e.target.style.borderColor = '#1e7e34'}
                      onBlur={(e) => e.target.style.borderColor = errors.password ? '#dc2626' : '#e2e8f0'}
                    />
                  </div>
                  
                  <div>
                    {errors.confirmPassword && <p style={{ margin: '0 0 2px 0', color: '#dc2626', fontWeight: 500, fontSize: '10px' }}>{errors.confirmPassword}</p>}
                    <input
                      required
                      type="password"
                      style={{ 
                        padding: '8px 10px', 
                        fontSize: '12px', 
                        border: '1px solid #e2e8f0',
                        borderRadius: '6px',
                        borderColor: errors.confirmPassword ? '#dc2626' : '#e2e8f0',
                        outline: 'none',
                        width: '100%',
                        boxSizing: 'border-box'
                      }}
                      placeholder="Confirm Password"
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        clearFieldError('confirmPassword');
                      }}
                      onFocus={(e) => e.target.style.borderColor = '#1e7e34'}
                      onBlur={(e) => e.target.style.borderColor = errors.confirmPassword ? '#dc2626' : '#e2e8f0'}
                    />
                  </div>
                </div>
              </div>

              {/* Work Information Section */}
              <div style={{ gridColumn: '1 / -1', marginTop: '6px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
                  <div style={{
                    width: '16px',
                    height: '16px',
                    borderRadius: '50%',
                    background: '#1e7e34',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}>
                    <svg width="9" height="9" viewBox="0 0 12 12" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M2 2H10V10H2V2Z" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                      <path d="M2 4H10" stroke="white" strokeWidth="1.5" strokeLinecap="round"/>
                      <path d="M4 2V4" stroke="white" strokeWidth="1.5" strokeLinecap="round"/>
                    </svg>
                  </div>
                  <h3 style={{ 
                    fontSize: '14px', 
                    fontWeight: 600, 
                    color: '#1e7e34', 
                    margin: 0,
                    fontFamily: 'system-ui, sans-serif'
                  }}>
                    Work Information
                  </h3>
                </div>
                
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  <div>
                    {errors.designation && <p style={{ margin: '0 0 2px 0', color: '#dc2626', fontWeight: 500, fontSize: '10px' }}>{errors.designation}</p>}
                    <input
                      required
                      style={{ 
                        padding: '8px 10px', 
                        fontSize: '12px', 
                        border: '1px solid #e2e8f0',
                        borderRadius: '6px',
                        borderColor: errors.designation ? '#dc2626' : '#e2e8f0',
                        outline: 'none',
                        width: '100%',
                        boxSizing: 'border-box'
                      }}
                      placeholder="Designation / Job Title"
                      value={designation}
                      onChange={(e) => {
                        setDesignation(e.target.value);
                        clearFieldError('designation');
                      }}
                      onFocus={(e) => e.target.style.borderColor = '#1e7e34'}
                      onBlur={(e) => e.target.style.borderColor = errors.designation ? '#dc2626' : '#e2e8f0'}
                    />
                  </div>
                  
                  <div>
                    {errors.department && <p style={{ margin: '0 0 2px 0', color: '#dc2626', fontWeight: 500, fontSize: '10px' }}>{errors.department}</p>}
                    <select
                      required
                      style={{ 
                        padding: '8px 10px', 
                        fontSize: '12px', 
                        border: '1px solid #e2e8f0',
                        borderRadius: '6px',
                        borderColor: errors.department ? '#dc2626' : '#e2e8f0',
                        outline: 'none',
                        background: '#ffffff',
                        cursor: 'pointer',
                        width: '100%',
                        boxSizing: 'border-box'
                      }}
                      value={department}
                      onChange={(e) => {
                        setDepartment(e.target.value);
                        clearFieldError('department');
                      }}
                      onFocus={(e) => e.target.style.borderColor = '#1e7e34'}
                      onBlur={(e) => e.target.style.borderColor = errors.department ? '#dc2626' : '#e2e8f0'}
                    >
                      <option value="">Select Department</option>
                      <option value="HR">HR</option>
                      <option value="IT">IT</option>
                      <option value="Sales">Sales</option>
                      <option value="Finance">Finance</option>
                      <option value="Operations">Operations</option>
                      <option value="Marketing">Marketing</option>
                    </select>
                  </div>
                  
                  <div>
                    {errors.workType && <p style={{ margin: '0 0 2px 0', color: '#dc2626', fontWeight: 500, fontSize: '10px' }}>{errors.workType}</p>}
                    <select 
                      required
                      style={{ 
                        padding: '8px 10px', 
                        fontSize: '12px', 
                        border: '1px solid #e2e8f0',
                        borderRadius: '6px',
                        borderColor: errors.workType ? '#dc2626' : '#e2e8f0',
                        outline: 'none',
                        background: '#ffffff',
                        cursor: 'pointer',
                        width: '100%',
                        boxSizing: 'border-box'
                      }} 
                      value={workType} 
                      onChange={(e) => {
                        setWorkType(e.target.value);
                        clearFieldError('workType');
                      }}
                      onFocus={(e) => e.target.style.borderColor = '#1e7e34'}
                      onBlur={(e) => e.target.style.borderColor = errors.workType ? '#dc2626' : '#e2e8f0'}
                    >
                      <option value="">Select Work Type</option>
                      <option value="Office">Office</option>
                      <option value="Remote">Remote</option>
                      <option value="Hybrid">Hybrid</option>
                    </select>
                  </div>
                  
                  <div>
                    {errors.shiftTiming && <p style={{ margin: '0 0 2px 0', color: '#dc2626', fontWeight: 500, fontSize: '10px' }}>{errors.shiftTiming}</p>}
                    <select
                      required
                      style={{ 
                        padding: '8px 10px', 
                        fontSize: '12px', 
                        border: '1px solid #e2e8f0',
                        borderRadius: '6px',
                        borderColor: errors.shiftTiming ? '#dc2626' : '#e2e8f0',
                        outline: 'none',
                        background: '#ffffff',
                        cursor: 'pointer',
                        width: '100%',
                        boxSizing: 'border-box'
                      }}
                      value={shiftTiming}
                      onChange={(e) => {
                        setShiftTiming(e.target.value);
                        clearFieldError('shiftTiming');
                      }}
                      onFocus={(e) => e.target.style.borderColor = '#1e7e34'}
                      onBlur={(e) => e.target.style.borderColor = errors.shiftTiming ? '#dc2626' : '#e2e8f0'}
                    >
                      <option value="">Select Shift Timing</option>
                      <option value="12:00 - 20:00">12-8pm</option>
                      <option value="14:00 - 22:00">2pm-10pm</option>
                      <option value="10:00 - 18:00">10-6pm</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Terms Consent */}
              <div style={{ gridColumn: '1 / -1', marginTop: '4px' }}>
                {errors.termsConsent && <p style={{ margin: '0 0 4px 0', color: '#dc2626', fontWeight: 500, fontSize: '10px' }}>{errors.termsConsent}</p>}
                <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: '12px', cursor: 'pointer' }}>
                  <input 
                    type="checkbox" 
                    checked={termsConsent} 
                    onChange={(e) => {
                      setTermsConsent(e.target.checked);
                      clearFieldError('termsConsent');
                    }}
                    style={{ width: '14px', height: '14px', cursor: 'pointer' }}
                  />
                  <span style={{ color: '#475569' }}>I agree to Terms & Privacy</span>
                </label>
              </div>

              {/* Error Messages */}
              {errors.general && <p style={{ gridColumn: '1 / -1', margin: 0, color: '#dc2626', fontWeight: 500, fontSize: '11px' }}>{errors.general}</p>}
              {message && <p style={{ gridColumn: '1 / -1', margin: 0, color: message.includes('success') ? '#059669' : '#dc2626', fontWeight: 500, fontSize: '11px' }}>{message}</p>}

              {/* Buttons */}
              <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 10, marginTop: '8px' }}>
                <button 
                  className="btn" 
                  onClick={submitRegister}
                  style={{ 
                    flex: 1,
                    padding: '10px',
                    background: '#1e7e34',
                    color: 'white',
                    border: 'none',
                    borderRadius: '6px',
                    fontSize: '13px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    transition: 'background 0.2s'
                  }}
                  onMouseOver={(e) => e.target.style.background = '#2d9f47'}
                  onMouseOut={(e) => e.target.style.background = '#1e7e34'}
                >
                  Create Account
                </button>
                <button
                  className="btn outline"
                  onClick={() => {
                    navigate('/login');
                    setMessage(null);
                    setErrors({});
                  }}
                  style={{ 
                    flex: 1,
                    padding: '10px',
                    background: 'transparent',
                    color: '#64748b',
                    border: '1px solid #e2e8f0',
                    borderRadius: '6px',
                    fontSize: '13px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    transition: 'all 0.2s'
                  }}
                  onMouseOver={(e) => {
                    e.target.style.borderColor = '#1e7e34';
                    e.target.style.color = '#1e7e34';
                  }}
                  onMouseOut={(e) => {
                    e.target.style.borderColor = '#e2e8f0';
                    e.target.style.color = '#64748b';
                  }}
                >
                  Back to Login
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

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
