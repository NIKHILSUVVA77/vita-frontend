import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { createLeaveRequest, fetchLeaveRequests, fetchHolidays } from '../services/api.js';

export default function LeaveApplication() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');
  const [totalDays, setTotalDays] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [myLeaves, setMyLeaves] = useState([]);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedStart, setSelectedStart] = useState(null);
  const [selectedEnd, setSelectedEnd] = useState(null);
  const [selecting, setSelecting] = useState(false);
  const [holidays, setHolidays] = useState([]);

  useEffect(() => {
    const stored = localStorage.getItem('user');
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        setUser(parsed);
        if (parsed.role !== 'user') {
          navigate('/');
        }
      } catch (e) {
        navigate('/login');
      }
    } else {
      navigate('/login');
    }
  }, [navigate]);

  useEffect(() => {
    loadMyLeaves();
    loadHolidays();
    // Poll for status updates every 30 seconds
    const interval = setInterval(loadMyLeaves, 30000);
    return () => clearInterval(interval);
  }, []);

  const loadHolidays = async () => {
    try {
      // Load holidays for the entire year to show all holidays
      const year = currentMonth.getFullYear();
      const data = await fetchHolidays({ year });
      console.log('LeaveApplication: Loaded holidays for year', year, ':', data);
      setHolidays(data || []);
    } catch (err) {
      console.error('Error loading holidays:', err);
      setHolidays([]);
    }
  };

  useEffect(() => {
    loadHolidays();
  }, [currentMonth]);

  const loadMyLeaves = async () => {
    try {
      const data = await fetchLeaveRequests();
      setMyLeaves(data || []);
      
      // Check for newly approved/rejected leaves and show notification
      const approvedLeaves = data.filter(l => l.status === 'approved' && l.reviewed_at);
      const rejectedLeaves = data.filter(l => l.status === 'rejected' && l.reviewed_at);
      
      if (approvedLeaves.length > 0) {
        const latest = approvedLeaves.sort((a, b) => new Date(b.reviewed_at) - new Date(a.reviewed_at))[0];
        if (new Date(latest.reviewed_at).getTime() > Date.now() - 35000) { // Within last 35 seconds
          setSuccess(`Your leave request (${formatDate(latest.start_date)} - ${formatDate(latest.end_date)}) has been approved!`);
          setTimeout(() => setSuccess(null), 10000);
        }
      }
      
      if (rejectedLeaves.length > 0) {
        const latest = rejectedLeaves.sort((a, b) => new Date(b.reviewed_at) - new Date(a.reviewed_at))[0];
        if (new Date(latest.reviewed_at).getTime() > Date.now() - 35000) { // Within last 35 seconds
          setError(`Your leave request (${formatDate(latest.start_date)} - ${formatDate(latest.end_date)}) has been rejected.`);
          setTimeout(() => setError(null), 10000);
        }
      }
    } catch (err) {
      console.error('Error loading leaves:', err);
    }
  };

  // Calculate total days when dates change
  useEffect(() => {
    if (startDate && endDate) {
      const start = new Date(startDate);
      const end = new Date(endDate);
      if (end >= start) {
        const diffTime = Math.abs(end - start);
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
        setTotalDays(diffDays);
      } else {
        setTotalDays(0);
      }
    } else {
      setTotalDays(0);
    }
  }, [startDate, endDate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!startDate) {
      setError('Please select a leave date');
      return;
    }

    // If only start date is selected, use it as end date too (single day leave)
    const finalStartDate = startDate;
    const finalEndDate = endDate || startDate;

    setLoading(true);
    try {
      await createLeaveRequest({
        start_date: finalStartDate,
        end_date: finalEndDate,
        reason: reason || null
      });
      setSuccess('Leave request submitted successfully!');
      setStartDate('');
      setEndDate('');
      setReason('');
      setTotalDays(0);
      setSelectedStart(null);
      setSelectedEnd(null);
      setSelecting(false);
      loadMyLeaves();
      setTimeout(() => setSuccess(null), 5000);
    } catch (err) {
      const errorMsg = err.response?.data?.error || err.message || 'Failed to submit leave request';
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateStr) => {
    return new Date(dateStr).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'approved': return '#10b981';
      case 'rejected': return '#ef4444';
      case 'pending': return '#f59e0b';
      default: return '#6b7280';
    }
  };

  // Calendar helper functions
  const getDaysInMonth = (date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();
    
    return { daysInMonth, startingDayOfWeek, year, month };
  };

  const handleDateClick = (day) => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const clickedDate = new Date(year, month, day);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    // Prevent past dates
    if (clickedDate < today) {
      return;
    }

    // Format date as YYYY-MM-DD without timezone conversion
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

    if (!selectedStart || (selectedStart && selectedEnd)) {
      // Start new selection - set only start date
      setSelectedStart(clickedDate);
      setSelectedEnd(null);
      setSelecting(true);
      setStartDate(dateStr);
      setEndDate('');
    } else if (selectedStart && !selectedEnd) {
      // Complete selection - set end date
      if (clickedDate < selectedStart) {
        // If clicked date is before start, make it the new start and clear end
        setSelectedStart(clickedDate);
        setSelectedEnd(null);
        setStartDate(dateStr);
        setEndDate('');
        setSelecting(true);
      } else {
        // Set end date (can be same as start for single day leave)
        setSelectedEnd(clickedDate);
        setEndDate(dateStr);
        setSelecting(false);
      }
    }
  };

  const isDateInRange = (day) => {
    if (!selectedStart) return false;
    const date = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), day);
    
    if (selectedStart && selectedEnd) {
      return date >= selectedStart && date <= selectedEnd;
    } else if (selectedStart && !selectedEnd) {
      return date.getTime() === selectedStart.getTime();
    }
    return false;
  };

  const isDateSelected = (day) => {
    const date = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), day);
    if (selectedStart && date.getTime() === selectedStart.getTime()) return true;
    if (selectedEnd && date.getTime() === selectedEnd.getTime()) return true;
    return false;
  };

  const isPastDate = (day) => {
    const date = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), day);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return date < today;
  };

  const isHoliday = (day) => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    // Format date as YYYY-MM-DD without timezone conversion
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const found = holidays.find(h => {
      if (!h.holiday_date) return false;
      
      // Always convert to string first to avoid timezone issues
      let holidayDate;
      if (h.holiday_date instanceof Date) {
        // If it's a Date object, use UTC methods to avoid timezone conversion
        // This ensures "2024-12-25" stays as December 25 regardless of timezone
        const d = h.holiday_date;
        holidayDate = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
      } else {
        // Handle string formats (YYYY-MM-DD or with time)
        holidayDate = String(h.holiday_date);
        // Remove time portion if present
        if (holidayDate.includes('T')) {
          holidayDate = holidayDate.split('T')[0];
        }
        // Remove time portion if present (space separated)
        if (holidayDate.includes(' ')) {
          holidayDate = holidayDate.split(' ')[0];
        }
        // Remove any trailing characters
        holidayDate = holidayDate.substring(0, 10);
      }
      
      // Compare dates
      return holidayDate === dateStr;
    });
    return found;
  };

  const navigateMonth = (direction) => {
    setCurrentMonth(prev => {
      const newDate = new Date(prev);
      newDate.setMonth(prev.getMonth() + direction);
      return newDate;
    });
  };

  const renderCalendar = () => {
    const { daysInMonth, startingDayOfWeek, year, month } = getDaysInMonth(currentMonth);
    const days = [];
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

    // Add empty cells for days before the first day of the month
    for (let i = 0; i < startingDayOfWeek; i++) {
      days.push(<div key={`empty-${i}`} style={{ padding: '8px' }}></div>);
    }

    // Add cells for each day of the month
    for (let day = 1; day <= daysInMonth; day++) {
      const isPast = isPastDate(day);
      const inRange = isDateInRange(day);
      const isSelected = isDateSelected(day);
      const holiday = isHoliday(day);
      
      days.push(
        <div
          key={day}
          onClick={() => !isPast && !holiday && handleDateClick(day)}
          title={holiday ? `Holiday: ${holiday.holiday_name}` : ''}
          style={{
            width: holiday ? '40px' : '100%',
            height: holiday ? '40px' : 'auto',
            minHeight: '40px',
            padding: '8px',
            textAlign: 'center',
            cursor: isPast || holiday ? 'not-allowed' : 'pointer',
            opacity: isPast ? 0.3 : 1,
            backgroundColor: holiday
              ? '#fee2e2'
              : isSelected
                ? '#3b82f6'
                : inRange
                  ? '#dbeafe'
                  : 'transparent',
            color: holiday
              ? '#dc2626'
              : isSelected
                ? 'white'
                : inRange
                  ? '#1e40af'
                  : '#111827',
            borderRadius: holiday ? '50%' : '6px',
            fontWeight: holiday || isSelected ? 600 : 400,
            border: holiday ? '3px solid #dc2626' : 'none',
            display: holiday ? 'flex' : 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: holiday ? '0 auto' : '0',
            transition: 'all 0.2s ease',
            position: 'relative',
            boxSizing: 'border-box'
          }}
          onMouseEnter={(e) => {
            if (!isPast && !isSelected && !holiday) {
              e.target.style.backgroundColor = inRange ? '#bfdbfe' : '#f3f4f6';
            } else if (holiday) {
              e.target.style.backgroundColor = '#fecaca';
            }
          }}
          onMouseLeave={(e) => {
            if (!isPast && !isSelected && !holiday) {
              e.target.style.backgroundColor = inRange ? '#dbeafe' : 'transparent';
            } else if (holiday) {
              e.target.style.backgroundColor = '#fee2e2';
            }
          }}
        >
          {day}
        </div>
      );
    }

    return (
      <div style={{
        backgroundColor: '#ffffff',
        borderRadius: '12px',
        padding: '20px',
        boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <button
            type="button"
            onClick={() => navigateMonth(-1)}
            style={{
              backgroundColor: '#f3f4f6',
              border: 'none',
              padding: '8px 16px',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: 500
            }}
          >
            ← Previous
          </button>
          <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 600 }}>
            {monthNames[month]} {year}
          </h3>
          <button
            type="button"
            onClick={() => navigateMonth(1)}
            style={{
              backgroundColor: '#f3f4f6',
              border: 'none',
              padding: '8px 16px',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: 500
            }}
          >
            Next →
          </button>
        </div>
        
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '4px', marginBottom: '8px' }}>
          {dayNames.map(day => (
            <div key={day} style={{ textAlign: 'center', padding: '8px', fontSize: '12px', fontWeight: 600, color: '#6b7280' }}>
              {day}
            </div>
          ))}
        </div>
        
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '4px' }}>
          {days}
        </div>
        
        <div style={{ marginTop: '16px', padding: '12px', backgroundColor: '#f9fafb', borderRadius: '6px', fontSize: '12px', color: '#6b7280' }}>
          <div>💡 Click a date to select start date, then click another date to select end date</div>
          {selectedStart && (
            <div style={{ marginTop: '8px' }}>
              <strong>Start:</strong> {selectedStart.toLocaleDateString()}
              {selectedEnd && <span> | <strong>End:</strong> {selectedEnd.toLocaleDateString()}</span>}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div style={{ padding: '20px', maxWidth: '1200px', margin: '0 auto' }}>
      <h2 style={{ marginBottom: '24px', fontSize: '28px', fontWeight: 600 }}>Leave Application</h2>

      {/* Leave Application Form */}
      <div style={{
        backgroundColor: '#ffffff',
        borderRadius: '12px',
        padding: '24px',
        marginBottom: '24px',
        boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
      }}>
        <h3 style={{ marginTop: 0, marginBottom: '20px', fontSize: '20px', fontWeight: 600 }}>
          Apply for Leave
        </h3>

        <form onSubmit={handleSubmit}>
          {/* Calendar for date selection */}
          <div style={{ marginBottom: '24px' }}>
            <label style={{ display: 'block', marginBottom: '12px', fontSize: '14px', fontWeight: 500, color: '#374151' }}>
              Select Leave Dates *
            </label>
            {renderCalendar()}
          </div>

          {totalDays > 0 && (
            <div style={{
              marginBottom: '16px',
              padding: '12px',
              backgroundColor: '#eff6ff',
              borderRadius: '6px',
              fontSize: '14px',
              color: '#1e40af',
              fontWeight: 500
            }}>
              Total Leave Days: <strong>{totalDays}</strong> {totalDays === 1 ? 'day' : 'days'}
            </div>
          )}

          <div style={{ marginBottom: '16px' }}>
            <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500, color: '#374151' }}>
              Reason (Optional)
            </label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Enter reason for leave..."
              rows={4}
              style={{
                width: '100%',
                padding: '10px',
                border: '1px solid #d1d5db',
                borderRadius: '6px',
                fontSize: '14px',
                fontFamily: 'inherit',
                resize: 'vertical'
              }}
            />
          </div>

          {error && (
            <div style={{
              marginBottom: '16px',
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
              marginBottom: '16px',
              padding: '12px',
              backgroundColor: '#d1fae5',
              color: '#065f46',
              borderRadius: '6px',
              fontSize: '14px'
            }}>
              ✅ {success}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{
              backgroundColor: loading ? '#9ca3af' : '#3b82f6',
              color: 'white',
              border: 'none',
              padding: '12px 24px',
              borderRadius: '8px',
              fontSize: '16px',
              fontWeight: 600,
              cursor: loading ? 'not-allowed' : 'pointer',
              opacity: loading ? 0.6 : 1
            }}
          >
            {loading ? 'Submitting...' : 'Apply Leave'}
          </button>
        </form>
      </div>

      {/* My Leave Requests */}
      <div style={{
        backgroundColor: '#ffffff',
        borderRadius: '12px',
        padding: '24px',
        boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
      }}>
        <h3 style={{ marginTop: 0, marginBottom: '20px', fontSize: '20px', fontWeight: 600 }}>
          My Leave Requests
        </h3>

        {myLeaves.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px', color: '#6b7280' }}>
            No leave requests found
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
              <colgroup>
                <col style={{ width: '25%' }} />
                <col style={{ width: '10%' }} />
                <col style={{ width: '30%' }} />
                <col style={{ width: '15%' }} />
                <col style={{ width: '20%' }} />
              </colgroup>
              <thead>
                <tr style={{ borderBottom: '2px solid #e5e7eb' }}>
                  <th style={{ padding: '12px', textAlign: 'left', fontSize: '14px', fontWeight: 600, color: '#374151' }}>Date Range</th>
                  <th style={{ padding: '12px', textAlign: 'left', fontSize: '14px', fontWeight: 600, color: '#374151' }}>Days</th>
                  <th style={{ padding: '12px', textAlign: 'left', fontSize: '14px', fontWeight: 600, color: '#374151' }}>Reason</th>
                  <th style={{ padding: '12px', textAlign: 'left', fontSize: '14px', fontWeight: 600, color: '#374151' }}>Status</th>
                  <th style={{ padding: '12px', textAlign: 'left', fontSize: '14px', fontWeight: 600, color: '#374151' }}>Submitted</th>
                </tr>
              </thead>
              <tbody>
                {myLeaves.map((leave) => (
                  <tr key={leave.id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                    <td style={{ padding: '12px', fontSize: '14px', color: '#111827', wordWrap: 'break-word' }}>
                      {formatDate(leave.start_date)} - {formatDate(leave.end_date)}
                    </td>
                    <td style={{ padding: '12px', fontSize: '14px', color: '#111827', fontWeight: 500 }}>
                      {leave.total_days} {leave.total_days === 1 ? 'day' : 'days'}
                    </td>
                    <td style={{ padding: '12px', fontSize: '14px', color: '#6b7280', wordWrap: 'break-word', overflowWrap: 'break-word' }}>
                      {leave.reason || 'N/A'}
                    </td>
                    <td style={{ padding: '12px', fontSize: '14px' }}>
                      <span style={{
                        padding: '4px 12px',
                        borderRadius: '12px',
                        fontSize: '12px',
                        fontWeight: 600,
                        backgroundColor: `${getStatusColor(leave.status)}20`,
                        color: getStatusColor(leave.status),
                        textTransform: 'capitalize',
                        display: 'inline-block'
                      }}>
                        {leave.status}
                      </span>
                    </td>
                    <td style={{ padding: '12px', fontSize: '14px', color: '#6b7280' }}>
                      {new Date(leave.submitted_at).toLocaleDateString()}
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

