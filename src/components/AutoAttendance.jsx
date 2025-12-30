import { useEffect, useRef } from 'react';
import { clockAction } from '../services/api.js';

// Event to notify other components that attendance was updated
const ATTENDANCE_UPDATED_EVENT = 'attendance-updated';

export function AutoAttendance() {
  const hasClockedIn = useRef(false);
  const clockInTime = useRef(null);

  useEffect(() => {
    // Check if user is logged in
    const token = localStorage.getItem('token');
    const user = localStorage.getItem('user');
    
    if (!token || !user) {
      return; // User not logged in, don't track
    }

    // Auto clock-in when app opens
    const handleClockIn = async () => {
      try {
        const today = new Date().toISOString().slice(0, 10);
        
        // Check for pending clock-out from previous session
        const pendingClockOut = localStorage.getItem(`pendingClockOut_${today}`);
        if (pendingClockOut) {
          try {
            await clockAction('clock-out');
            localStorage.removeItem(`pendingClockOut_${today}`);
            console.log('Sent pending clock-out from previous session');
          } catch (err) {
            console.warn('Failed to send pending clock-out:', err);
          }
        }
        
        // Check if already clocked in today (prevent duplicate)
        const lastClockIn = localStorage.getItem(`clockIn_${today}`);
        
        // Only clock in if not already clocked in today, or if it's a new day
        if (!lastClockIn || lastClockIn !== today) {
          await clockAction('clock-in');
          hasClockedIn.current = true;
          clockInTime.current = new Date().toISOString();
          localStorage.setItem(`clockIn_${today}`, today);
          localStorage.setItem(`clockInTime_${today}`, clockInTime.current);
          console.log('Auto clocked in at:', clockInTime.current);
          // Notify other components to refresh attendance data
          window.dispatchEvent(new CustomEvent(ATTENDANCE_UPDATED_EVENT));
        } else {
          hasClockedIn.current = true;
          clockInTime.current = localStorage.getItem(`clockInTime_${today}`);
        }
      } catch (err) {
        console.error('Auto clock-in failed:', err);
      }
    };

    handleClockIn();

    // Auto clock-out when app closes
    const handleClockOut = async () => {
      if (hasClockedIn.current) {
        try {
          const token = localStorage.getItem('token');
          if (!token) return;
          
          const apiBase = import.meta.env.VITE_API_BASE || 'http://localhost:4000/api/v1';
          const url = `${apiBase}/attendance/clock`;
          
          // Use fetch with keepalive for reliable delivery on page unload
          fetch(url, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ action: 'clock-out' }),
            keepalive: true // Ensures request completes even if page unloads
          }).catch(err => {
            // If fetch fails, store clock-out to be sent on next page load
            console.warn('Clock-out request failed, storing for retry:', err);
            const today = new Date().toISOString().slice(0, 10);
            localStorage.setItem(`pendingClockOut_${today}`, new Date().toISOString());
          });
          
          console.log('Auto clocked out');
        } catch (err) {
          console.error('Auto clock-out failed:', err);
          // Store for retry on next page load
          const today = new Date().toISOString().slice(0, 10);
          localStorage.setItem(`pendingClockOut_${today}`, new Date().toISOString());
        }
      }
    };

    // Handle page unload (browser close, tab close, navigation away)
    const handleBeforeUnload = (e) => {
      handleClockOut();
    };

    // Handle visibility change (tab switch, minimize)
    const handleVisibilityChange = () => {
      if (document.hidden) {
        // Tab is hidden, but don't clock out yet (user might come back)
        // We'll clock out on actual unload
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Cleanup
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      // Also try to clock out on component unmount
      handleClockOut();
    };
  }, []);

  return null; // This component doesn't render anything
}

