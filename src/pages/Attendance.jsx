import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { clockAction, fetchAttendanceRecords, fetchTodayAttendance } from '../services/api.js';

export default function Attendance() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [records, setRecords] = useState([]);
  const [todayStatus, setTodayStatus] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [location, setLocation] = useState(null);
  const [locationError, setLocationError] = useState(null);
  const [elapsedTime, setElapsedTime] = useState(0); // in seconds

  useEffect(() => {
    // Check if user is manager/admin and redirect
    const stored = localStorage.getItem('user');
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        setUser(parsed);
        if (parsed.role === 'teamleader' || parsed.role === 'manager' || parsed.role === 'admin' || parsed.role === 'cfo' || parsed.role === 'ceo') {
          navigate('/attendance/teamleader', { replace: true });
          return;
        }
      } catch (e) {
        console.error('Error parsing user:', e);
      }
    }
    
    loadTodayStatus();
    loadRecords();
    getLocation();
  }, [navigate]);

  const getLocationName = async (lat, lng) => {
    try {
      // Use OpenStreetMap Nominatim API for reverse geocoding (free, no API key needed)
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
        {
          headers: {
            'User-Agent': 'EmployeeMonitoringSystem/1.0'
          }
        }
      );
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      
      if (data && data.address) {
        const addr = data.address;
        // Build a readable address with better priority
        const parts = [];
        
        // Try to build a complete address
        if (addr.house_number && addr.road) {
          parts.push(`${addr.house_number} ${addr.road}`);
        } else if (addr.road) {
          parts.push(addr.road);
        }
        
        if (addr.suburb || addr.neighbourhood) {
          parts.push(addr.suburb || addr.neighbourhood);
        }
        
        if (addr.city || addr.town || addr.village) {
          parts.push(addr.city || addr.town || addr.village);
        }
        
        if (addr.state || addr.region) {
          parts.push(addr.state || addr.region);
        }
        
        if (addr.country) {
          parts.push(addr.country);
        }
        
        // If we have a good address, return it
        if (parts.length >= 2) {
          return parts.join(', ');
        }
        
        // Fallback to display_name if available
        if (data.display_name) {
          return data.display_name;
        }
      }
      
      // Final fallback: coordinates
      return `Location (${lat.toFixed(6)}, ${lng.toFixed(6)})`;
    } catch (error) {
      console.warn('Reverse geocoding failed:', error);
      // Return coordinates as fallback
      return `Location (${lat.toFixed(6)}, ${lng.toFixed(6)})`;
    }
  };

  const getLocation = async () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const lat = position.coords.latitude;
          const lng = position.coords.longitude;
          
          // Get location name from coordinates
          const locationName = await getLocationName(lat, lng);
          
          setLocation({
            latitude: lat,
            longitude: lng,
            address: locationName
          });
          setLocationError(null);
        },
        (err) => {
          console.warn('Geolocation error:', err);
          // Fallback to office location
          setLocation({
            latitude: null,
            longitude: null,
            address: 'Office Location'
          });
          setLocationError('GPS not available, using office location');
        }
      );
    } else {
      // Fallback to office location
      setLocation({
        latitude: null,
        longitude: null,
        address: 'Office Location'
      });
      setLocationError('Geolocation not supported, using office location');
    }
  };

  const loadTodayStatus = async () => {
    try {
      const data = await fetchTodayAttendance();
      setTodayStatus(data);
    } catch (err) {
      console.error('Error loading today status:', err);
      setTodayStatus(null);
    }
  };

  const loadRecords = async () => {
    try {
      const data = await fetchAttendanceRecords();
      setRecords(data || []);
    } catch (err) {
      console.error('Error loading records:', err);
    }
  };

  const handleClockAction = async (action) => {
    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      // Get fresh location when clocking in/out
      let currentLocation = location;
      if (!currentLocation || !currentLocation.address) {
        // If location is not available, try to get it now
        await new Promise((resolve) => {
          if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
              async (position) => {
                const lat = position.coords.latitude;
                const lng = position.coords.longitude;
                const locationName = await getLocationName(lat, lng);
                currentLocation = {
                  latitude: lat,
                  longitude: lng,
                  address: locationName
                };
                setLocation(currentLocation);
                resolve();
              },
              (err) => {
                console.warn('Geolocation error during clock action:', err);
                currentLocation = {
                  latitude: null,
                  longitude: null,
                  address: 'Office Location'
                };
                setLocation(currentLocation);
                resolve();
              },
              { timeout: 5000 }
            );
          } else {
            currentLocation = {
              latitude: null,
              longitude: null,
              address: 'Office Location'
            };
            setLocation(currentLocation);
            resolve();
          }
        });
      }

      const locationStr = currentLocation?.address || 'Office Location';
      await clockAction(
        action,
        locationStr,
        currentLocation?.latitude || null,
        currentLocation?.longitude || null
      );
      
      setSuccess(`${action === 'clock-in' ? 'Clocked in' : 'Clocked out'} successfully!`);
      setTimeout(() => setSuccess(null), 3000);
      
      // Reload data immediately to update status
      await Promise.all([
        loadTodayStatus(),
        loadRecords()
      ]);
      
      // Refresh location for next action
      getLocation();
    } catch (err) {
      const errorMsg = err.response?.data?.error || err.message || 'Failed to process clock action';
      setError(errorMsg);
      setTimeout(() => setError(null), 5000);
    } finally {
      setLoading(false);
    }
  };

  const formatTime = (timestamp) => {
    if (!timestamp) return 'N/A';
    return new Date(timestamp).toLocaleString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true
    });
  };

  const formatDate = (dateStr) => {
    return new Date(dateStr).toLocaleDateString('en-US', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const formatHours = (hours) => {
    if (!hours && hours !== 0) return 'N/A';
    const h = Math.floor(hours);
    const m = Math.round((hours - h) * 60);
    return `${h}h ${m}m`;
  };

  // Calculate working hours from clock-in and clock-out times
  const calculateWorkingHours = (clockIn, clockOut) => {
    if (!clockIn || !clockOut) return null;
    try {
      const inTime = new Date(clockIn);
      const outTime = new Date(clockOut);
      const diffMs = outTime - inTime;
      if (diffMs <= 0) return null;
      const hours = diffMs / (1000 * 60 * 60); // Convert milliseconds to hours
      return hours;
    } catch (error) {
      console.error('Error calculating working hours:', error);
      return null;
    }
  };

  // Check if user is clocked in: has login_time but no logout_time
  // Only consider clocked in if there's a login_time and NO logout_time
  const isClockedIn = Boolean(todayStatus?.login_time) && !Boolean(todayStatus?.logout_time);

  // Timer effect - update elapsed time every second when clocked in
  useEffect(() => {
    const loginTime = todayStatus?.login_time;
    const logoutTime = todayStatus?.logout_time;
    const isCurrentlyClockedIn = loginTime && !logoutTime;

    if (!isCurrentlyClockedIn || !loginTime) {
      setElapsedTime(0);
      return;
    }

    // Store the clock-in time as a timestamp to avoid dependency issues
    const clockInTimestamp = new Date(loginTime).getTime();

    const updateTimer = () => {
      try {
        const now = Date.now();
        const diffMs = now - clockInTimestamp;
        if (diffMs >= 0) {
          setElapsedTime(Math.floor(diffMs / 1000)); // Store in seconds
        }
      } catch (error) {
        console.error('Error updating timer:', error);
      }
    };

    // Update immediately
    updateTimer();

    // Update every second (1000ms)
    const interval = setInterval(updateTimer, 1000);

    return () => {
      clearInterval(interval);
    };
  }, [todayStatus?.login_time, todayStatus?.logout_time]);

  // Format elapsed time as HH:MM:SS
  const formatElapsedTime = (seconds) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  return (
    <div style={{ padding: '20px', maxWidth: '1200px', margin: '0 auto' }}>
      <h2 style={{ marginBottom: '24px', fontSize: '28px', fontWeight: 600 }}>Attendance</h2>

      {/* Current Status Card */}
      <div style={{
        backgroundColor: '#ffffff',
        borderRadius: '12px',
        padding: '24px',
        marginBottom: '24px',
        boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
        border: `2px solid ${isClockedIn ? '#10b981' : '#e5e7eb'}`
      }}>
        <h3 style={{ marginTop: 0, marginBottom: '16px', fontSize: '20px', fontWeight: 600 }}>
          Today's Status
        </h3>
        
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '20px' }}>
          <div>
            <div style={{ fontSize: '14px', color: '#6b7280', marginBottom: '4px' }}>Clock In</div>
            <div style={{ fontSize: '18px', fontWeight: 600, color: '#111827', marginBottom: '4px' }}>
              {todayStatus?.login_time ? formatTime(todayStatus.login_time) : 'Not clocked in'}
            </div>
            {isClockedIn && todayStatus?.login_time && elapsedTime >= 0 && (
              <div style={{ 
                fontSize: '16px', 
                fontWeight: 600, 
                color: '#10b981',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                marginTop: '8px',
                fontFamily: 'monospace'
              }}>
                <span style={{ fontSize: '14px' }}>⏱️</span>
                <span>Elapsed: {formatElapsedTime(elapsedTime)}</span>
              </div>
            )}
          </div>
          <div>
            <div style={{ fontSize: '14px', color: '#6b7280', marginBottom: '4px' }}>Clock Out</div>
            <div style={{ fontSize: '18px', fontWeight: 600, color: '#111827' }}>
              {todayStatus?.logout_time && todayStatus.logout_time !== null ? formatTime(todayStatus.logout_time) : 'Not clocked out'}
            </div>
          </div>
        </div>

        {locationError && (
          <div style={{
            padding: '8px 12px',
            backgroundColor: '#fef3c7',
            color: '#92400e',
            borderRadius: '6px',
            fontSize: '14px',
            marginBottom: '16px'
          }}>
            ⚠ {locationError}
          </div>
        )}

        {location && (
          <div style={{
            padding: '8px 12px',
            backgroundColor: '#f3f4f6',
            borderRadius: '6px',
            fontSize: '14px',
            marginBottom: '16px',
            color: '#374151',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <span>📍</span>
            <span><strong>Current Location:</strong> {location.address}</span>
            {location.latitude && location.longitude && (
              <span style={{ fontSize: '12px', color: '#6b7280' }}>
                ({location.latitude.toFixed(6)}, {location.longitude.toFixed(6)})
              </span>
            )}
          </div>
        )}

        <div style={{ display: 'flex', gap: '12px' }}>
          <button
            className="btn"
            onClick={() => handleClockAction('clock-in')}
            disabled={loading || isClockedIn}
            style={{
              backgroundColor: isClockedIn ? '#9ca3af' : '#3b82f6',
              color: 'white',
              border: 'none',
              padding: '12px 24px',
              borderRadius: '8px',
              fontSize: '16px',
              fontWeight: 600,
              cursor: loading || isClockedIn ? 'not-allowed' : 'pointer',
              opacity: loading || isClockedIn ? 0.6 : 1
            }}
          >
            {loading ? 'Processing...' : 'Clock In'}
          </button>
          <button
            className="btn outline"
            onClick={() => handleClockAction('clock-out')}
            disabled={loading || !isClockedIn}
            style={{
              backgroundColor: isClockedIn ? '#ef4444' : '#9ca3af',
              color: 'white',
              border: 'none',
              padding: '12px 24px',
              borderRadius: '8px',
              fontSize: '16px',
              fontWeight: 600,
              cursor: loading || !isClockedIn ? 'not-allowed' : 'pointer',
              opacity: loading || !isClockedIn ? 0.6 : 1,
              transition: 'all 0.2s ease'
            }}
          >
            {loading ? 'Processing...' : 'Clock Out'}
          </button>
        </div>

        {error && (
          <div style={{
            marginTop: '16px',
            padding: '12px',
            backgroundColor: '#fee2e2',
            color: '#991b1b',
            borderRadius: '6px',
            fontSize: '14px'
          }}>
            ❌ {error}
          </div>
        )}

        {success && (
          <div style={{
            marginTop: '16px',
            padding: '12px',
            backgroundColor: '#d1fae5',
            color: '#065f46',
            borderRadius: '6px',
            fontSize: '14px'
          }}>
            ✅ {success}
          </div>
        )}
      </div>

      {/* Attendance Records */}
      <div style={{
        backgroundColor: '#ffffff',
        borderRadius: '12px',
        padding: '24px',
        boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
      }}>
        <h3 style={{ marginTop: 0, marginBottom: '20px', fontSize: '20px', fontWeight: 600 }}>
          Attendance Records
        </h3>

        {records.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px', color: '#6b7280' }}>
            No attendance records found
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid #e5e7eb' }}>
                  <th style={{ padding: '12px', textAlign: 'left', fontSize: '14px', fontWeight: 600, color: '#374151' }}>Date</th>
                  <th style={{ padding: '12px', textAlign: 'left', fontSize: '14px', fontWeight: 600, color: '#374151' }}>Clock In</th>
                  <th style={{ padding: '12px', textAlign: 'left', fontSize: '14px', fontWeight: 600, color: '#374151' }}>Clock Out</th>
                  <th style={{ padding: '12px', textAlign: 'left', fontSize: '14px', fontWeight: 600, color: '#374151' }}>Working Hours</th>
                  <th style={{ padding: '12px', textAlign: 'left', fontSize: '14px', fontWeight: 600, color: '#374151' }}>Location</th>
                </tr>
              </thead>
              <tbody>
                {records.map((record, idx) => (
                  <tr key={idx} style={{ borderBottom: '1px solid #f3f4f6' }}>
                    <td style={{ padding: '12px', fontSize: '14px', color: '#111827' }}>
                      {formatDate(record.date)}
                    </td>
                    <td style={{ padding: '12px', fontSize: '14px', color: '#111827' }}>
                      {record.clockIn ? formatTime(record.clockIn) : <span style={{ color: '#9ca3af' }}>N/A</span>}
                    </td>
                    <td style={{ padding: '12px', fontSize: '14px', color: '#111827' }}>
                      {record.clockOut ? formatTime(record.clockOut) : (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ color: '#9ca3af' }}>N/A</span>
                          {record.status === 'OPEN' && (
                            <span style={{
                              backgroundColor: '#fef3c7',
                              color: '#d97706',
                              padding: '2px 8px',
                              borderRadius: '4px',
                              fontSize: '11px',
                              fontWeight: 600
                            }}>
                              OPEN
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td style={{ padding: '12px', fontSize: '14px', color: '#111827', fontWeight: 500 }}>
                      {(() => {
                        // Use backend value if available, otherwise calculate from clock-in/out times
                        const workingHours = record.totalWorkingHours ?? calculateWorkingHours(record.clockIn, record.clockOut);
                        return workingHours ? formatHours(workingHours) : <span style={{ color: '#9ca3af' }}>N/A</span>;
                      })()}
                    </td>
                    <td style={{ padding: '12px', fontSize: '13px', color: '#6b7280' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        {record.clockInLocation && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span style={{ color: '#10b981', fontWeight: 600 }}>📍 In:</span>
                            <span>{record.clockInLocation}</span>
                          </div>
                        )}
                        {record.clockOutLocation && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span style={{ color: '#ef4444', fontWeight: 600 }}>📍 Out:</span>
                            <span>{record.clockOutLocation}</span>
                          </div>
                        )}
                        {!record.clockInLocation && !record.clockOutLocation && (
                          <span style={{ color: '#9ca3af' }}>N/A</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
