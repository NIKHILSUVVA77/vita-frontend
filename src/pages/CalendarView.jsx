import { useState, useEffect } from 'react';
import { fetchHolidays } from '../services/api.js';

export default function CalendarView() {
  const [holidays, setHolidays] = useState([]);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedHoliday, setSelectedHoliday] = useState(null);

  useEffect(() => {
    loadHolidays();
  }, [currentMonth]);

  const loadHolidays = async () => {
    try {
      // Load holidays for the entire year to show all holidays
      const year = currentMonth.getFullYear();
      const data = await fetchHolidays({ year });
      console.log('CalendarView: Loaded holidays for year', year, ':', data);
      setHolidays(data || []);
    } catch (err) {
      console.error('Error loading holidays:', err);
      setHolidays([]);
    }
  };

  const getDaysInMonth = (date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();
    
    return { daysInMonth, startingDayOfWeek, year, month };
  };

  // Utility function to normalize date to YYYY-MM-DD string format
  // NEVER creates Date objects to avoid timezone issues
  const normalizeDateString = (dateValue) => {
    if (!dateValue) return null;
    
    // If it's already a string, extract just the date part
    if (typeof dateValue === 'string') {
      let dateStr = dateValue.trim();
      // Remove time portion if present (ISO format)
      if (dateStr.includes('T')) {
        dateStr = dateStr.split('T')[0];
      }
      // Remove time portion if present (space separated)
      if (dateStr.includes(' ')) {
        dateStr = dateStr.split(' ')[0];
      }
      // Remove any trailing characters - ensure we only have YYYY-MM-DD
      dateStr = dateStr.substring(0, 10);
      // Validate format - must be exactly YYYY-MM-DD
      if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        return dateStr;
      }
      // If it's not in the right format, return null
      return null;
    }
    
    // If it's a Date object, we need to be very careful
    // NEVER use new Date() constructor with date strings - it causes timezone issues
    if (dateValue instanceof Date) {
      // Check if the date is valid
      if (isNaN(dateValue.getTime())) {
        return null;
      }
      // Use UTC methods to avoid timezone conversion issues
      // This ensures we get the date components as they were stored, not converted to local time
      const year = dateValue.getUTCFullYear();
      const month = String(dateValue.getUTCMonth() + 1).padStart(2, '0');
      const day = String(dateValue.getUTCDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    }
    
    // Fallback: try to convert to string and extract date part
    // This handles edge cases where the value might be a number or other type
    try {
      const dateStr = String(dateValue).split('T')[0].split(' ')[0].substring(0, 10);
      if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        return dateStr;
      }
    } catch (e) {
      console.error('Error normalizing date:', dateValue, e);
    }
    
    return null;
  };

  const isHoliday = (day) => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    // Format date as YYYY-MM-DD without timezone conversion
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    
    const found = holidays.find(h => {
      if (!h.holiday_date) return false;
      
      // Normalize the holiday date to YYYY-MM-DD string format
      const holidayDate = normalizeDateString(h.holiday_date);
      if (!holidayDate) return false;
      
      // Debug logging for December dates
      if (month === 11 && (day === 24 || day === 25)) {
        console.log(`🔍 CalendarView: Comparing day ${day} (${dateStr}) with holiday ${holidayDate}`, {
          holidayName: h.holiday_name,
          originalDate: h.holiday_date,
          normalizedDate: holidayDate,
          matches: holidayDate === dateStr
        });
      }
      
      // Direct string comparison - no date parsing to avoid timezone issues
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
      days.push(<div key={`empty-${i}`} style={{ width: '14.28%', padding: '8px' }}></div>);
    }

    // Add cells for each day of the month
    for (let day = 1; day <= daysInMonth; day++) {
      const holiday = isHoliday(day);
      
      days.push(
        <div
          key={day}
          onClick={() => holiday && setSelectedHoliday(holiday)}
          title={holiday ? holiday.holiday_name : ''}
          style={{
            width: holiday ? '40px' : '14.28%',
            height: holiday ? '40px' : 'auto',
            padding: '8px',
            textAlign: 'center',
            cursor: holiday ? 'pointer' : 'default',
            backgroundColor: holiday ? '#fee2e2' : 'transparent',
            color: holiday ? '#dc2626' : '#111827',
            borderRadius: holiday ? '50%' : '6px',
            fontWeight: holiday ? 600 : 400,
            border: holiday ? '3px solid #dc2626' : 'none',
            display: holiday ? 'flex' : 'block',
            alignItems: holiday ? 'center' : 'normal',
            justifyContent: holiday ? 'center' : 'normal',
            margin: holiday ? '0 auto' : '0',
            transition: 'all 0.2s ease',
            position: 'relative'
          }}
          onMouseEnter={(e) => {
            if (holiday) {
              e.target.style.backgroundColor = '#fecaca';
            }
          }}
          onMouseLeave={(e) => {
            if (holiday) {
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
        
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
          {days}
        </div>
        
        <div style={{ marginTop: '16px', padding: '12px', backgroundColor: '#f9fafb', borderRadius: '6px', fontSize: '12px', color: '#6b7280' }}>
          <div>📅 Holidays are highlighted in red. Click on a holiday to see details.</div>
        </div>
      </div>
    );
  };

  return (
    <div style={{ padding: '20px', maxWidth: '1200px', margin: '0 auto' }}>
      <h2 style={{ marginBottom: '24px', fontSize: '28px', fontWeight: 600 }}>Calendar</h2>

      <div style={{ display: 'grid', gridTemplateColumns: selectedHoliday ? '2fr 1fr' : '1fr', gap: '24px' }}>
        {renderCalendar()}

        {selectedHoliday && (
          <div style={{
            backgroundColor: '#ffffff',
            borderRadius: '12px',
            padding: '24px',
            boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
            height: 'fit-content',
            position: 'sticky',
            top: '20px'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 600 }}>Holiday Details</h3>
              <button
                type="button"
                onClick={() => setSelectedHoliday(null)}
                style={{
                  backgroundColor: 'transparent',
                  border: 'none',
                  fontSize: '20px',
                  cursor: 'pointer',
                  color: '#6b7280'
                }}
              >
                ×
              </button>
            </div>
            <div style={{ padding: '16px', backgroundColor: '#fee2e2', borderRadius: '8px', border: '2px solid #dc2626' }}>
              <div style={{ fontSize: '20px', fontWeight: 600, color: '#dc2626', marginBottom: '8px' }}>
                {selectedHoliday.holiday_name}
              </div>
              <div style={{ fontSize: '14px', color: '#991b1b', marginBottom: '8px' }}>
                {(() => {
                  // Parse date string safely without timezone conversion
                  const dateStr = String(selectedHoliday.holiday_date).split('T')[0].split(' ')[0].substring(0, 10);
                  const [year, month, day] = dateStr.split('-').map(Number);
                  const date = new Date(year, month - 1, day);
                  return date.toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                    weekday: 'long'
                  });
                })()}
              </div>
              {selectedHoliday.description && (
                <div style={{ fontSize: '14px', color: '#991b1b' }}>
                  {selectedHoliday.description}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Upcoming Holidays */}
      <div style={{
        backgroundColor: '#ffffff',
        borderRadius: '12px',
        padding: '24px',
        marginTop: '24px',
        boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
      }}>
        <h3 style={{ marginTop: 0, marginBottom: '20px', fontSize: '20px', fontWeight: 600 }}>
          Upcoming Holidays
        </h3>
        {holidays.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px', color: '#6b7280' }}>
            No holidays scheduled for this month
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '12px' }}>
            {holidays.map(holiday => (
              <div
                key={holiday.id}
                onClick={() => setSelectedHoliday(holiday)}
                style={{
                  padding: '16px',
                  border: '1px solid #fee2e2',
                  borderRadius: '8px',
                  backgroundColor: '#fef2f2',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease'
                }}
                onMouseEnter={(e) => {
                  e.target.style.backgroundColor = '#fee2e2';
                }}
                onMouseLeave={(e) => {
                  e.target.style.backgroundColor = '#fef2f2';
                }}
              >
                <div style={{ fontSize: '16px', fontWeight: 600, color: '#dc2626', marginBottom: '4px' }}>
                  {holiday.holiday_name}
                </div>
                <div style={{ fontSize: '14px', color: '#991b1b' }}>
                  {(() => {
                    // Parse date string safely without timezone conversion
                    const dateStr = String(holiday.holiday_date).split('T')[0].split(' ')[0].substring(0, 10);
                    const [year, month, day] = dateStr.split('-').map(Number);
                    const date = new Date(year, month - 1, day);
                    return date.toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric'
                    });
                  })()}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}






