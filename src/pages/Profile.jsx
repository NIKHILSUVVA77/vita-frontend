import { useEffect, useState } from 'react';
import { updateProfile } from '../services/api.js';
import { ImageCropper } from '../components/ImageCropper.jsx';


export default function Profile() {
  const [user, setUser] = useState(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [designation, setDesignation] = useState('');
  const [department, setDepartment] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [workType, setWorkType] = useState('Office');
  const [shiftTiming, setShiftTiming] = useState('14:00 - 22:00');
  const [breakPolicy, setBreakPolicy] = useState('auto');
  const [profilePhoto, setProfilePhoto] = useState(null);
  const [message, setMessage] = useState(null);
  const [showCropper, setShowCropper] = useState(false);
  const [imageToCrop, setImageToCrop] = useState(null);

  useEffect(() => {
    const s = localStorage.getItem('user');
    if (s) {
      const u = JSON.parse(s);
      setUser(u);
      setName(u.name || '');
      setEmail(u.email || '');
      setPhone(u.phone || '');
      setDesignation(u.designation || '');
      setDepartment(u.department || '');
      setEmployeeId(u.employee_id || '');
      setWorkType(u.work_type || 'Office');
      setShiftTiming(u.shift_timing || '14:00 - 22:00');
      setBreakPolicy(u.break_policy || 'auto');
      setProfilePhoto(u.profile_photo || null);
    }
  }, []);

  async function handleImageFile(file) {
    if (!file) return;
    try {
      const reader = new FileReader();
      reader.onload = () => {
        setImageToCrop(reader.result);
        setShowCropper(true);
      };
      reader.readAsDataURL(file);
    } catch (err) {
      console.error('Image read failed', err);
    }
  }

  async function handleSave() {
    setMessage(null);
    
    // Validate name if provided
    if (name && name.length < 2) {
      setMessage('Name must be at least 2 characters');
      return;
    }
    
    const payload = {
      name: name || undefined,
      phone: phone || null,
      designation: designation || null,
      department: department || null,
      employeeId: employeeId || null,
      attendanceSettings: { workType, shiftTiming, breakPolicy },
      profile_photo: profilePhoto || null
    };

    console.log('Saving profile with payload:', { ...payload, profile_photo: payload.profile_photo ? `[${payload.profile_photo.length} chars]` : 'null' });
    
    try {
      const resp = await updateProfile(payload);
      if (resp && resp.user) {
        localStorage.setItem('user', JSON.stringify(resp.user));
        // notify other components (TopNav) that user was updated
        try { window.dispatchEvent(new CustomEvent('user-updated', { detail: resp.user })); } catch (e) {}
        setMessage('Profile saved successfully');
        setUser(resp.user);
      } else {
        setMessage('Failed to save profile. Please check console for details.');
      }
    } catch (err) {
      console.error('Save error:', err);
      setMessage('Failed to save profile: ' + (err.message || 'Unknown error'));
    }
  }

  return (
    <div className="page-container">
      <div className="card" style={{ maxWidth: 760, margin: '24px auto' }}>
        <h2>Edit Profile</h2>

        <div style={{ display: 'flex', gap: 18 }}>
          <div>
            <div style={{ marginBottom: 8 }}>
              <img src={profilePhoto || '/default-avatar.png'} alt="profile" style={{ width: 120, height: 120, borderRadius: '50%', objectFit: 'cover' }} />
            </div>
            <input type="file" accept="image/*" onChange={(e) => handleImageFile(e.target.files && e.target.files[0])} />
          </div>

          <div style={{ flex: 1 }}>
            <input placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} style={{ width: '100%', padding: 8, marginBottom: 8 }} />
            <input placeholder="Email" value={email} disabled style={{ width: '100%', padding: 8, marginBottom: 8 }} />
            <input placeholder="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} style={{ width: '100%', padding: 8, marginBottom: 8 }} />
            <input placeholder="Designation" value={designation} onChange={(e) => setDesignation(e.target.value)} style={{ width: '100%', padding: 8, marginBottom: 8 }} />
            <input placeholder="Department" value={department} onChange={(e) => setDepartment(e.target.value)} style={{ width: '100%', padding: 8, marginBottom: 8 }} />
            <input placeholder="Employee ID" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} style={{ width: '100%', padding: 8, marginBottom: 8 }} />

            <h4>Attendance & Shift Settings</h4>
            <select value={workType} onChange={(e) => setWorkType(e.target.value)} style={{ width: '100%', padding: 8, marginBottom: 8 }}>
              <option>Office</option>
              <option>Remote</option>
              <option>Hybrid</option>
            </select>
            <input placeholder="Shift Timing" value={shiftTiming} onChange={(e) => setShiftTiming(e.target.value)} style={{ width: '100%', padding: 8, marginBottom: 8 }} />
            <input placeholder="Break Policy" value={breakPolicy} onChange={(e) => setBreakPolicy(e.target.value)} style={{ width: '100%', padding: 8, marginBottom: 8 }} />

            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn" onClick={handleSave}>Save</button>
              <button className="btn outline" onClick={() => window.location.href = '/'}>Cancel</button>
            </div>

            {message && <p style={{ marginTop: 8 }}>{message}</p>}
          </div>
        </div>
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
