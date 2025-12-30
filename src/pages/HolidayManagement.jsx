import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchHolidays, createHoliday, updateHoliday, deleteHoliday } from '../services/api.js';

export default function HolidayManagement() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [holidays, setHolidays] = useState([]);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(null);
  const [holidayName, setHolidayName] = useState('');
  const [holidayDescription, setHolidayDescription] = useState('');
  const [editingHoliday, setEditingHoliday] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [filterYear, setFilterYear] = useState(new Date().getFullYear());
  const [filterMonth, setFilterMonth] = useState(null);

  useEffect(() => {
    const stored = localStorage.getItem('user');
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        setUser(parsed);
        if (parsed.role !== 'teamleader' && parsed.role !== 'manager' && parsed.role !== 'admin' && parsed.role !== 'cfo' && parsed.role !== 'ceo') {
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
    loadHolidays();
  }, [currentMonth]);

  // Auto-update calendar when month/year filters change
  useEffect(() => {
    if (filterMonth !== null) {
      // If a specific month is selected, update the calendar to show that month
      const newDate = new Date(filterYear, filterMonth - 1, 1);
      setCurrentMonth(newDate);
    } else {
      // If "All Months" is selected, show current month of selected year
      const newDate = new Date(filterYear, new Date().getMonth(), 1);
      setCurrentMonth(newDate);
    }
  }, [filterYear, filterMonth]);

  const loadHolidays = async () => {
    try {
      // Load holidays for the entire year to show all holidays
      const year = currentMonth.getFullYear();
      const data = await fetchHolidays({ year });
      console.log('📅 Loaded holidays for year', year, ':', data);
      console.log('📅 Total holidays loaded:', data?.length || 0);
      if (data && data.length > 0) {
        console.log('📅 Holiday dates (after normalization):', data.map(h => ({
          id: h.id,
          name: h.holiday_name,
          date: h.holiday_date,
          dateType: typeof h.holiday_date,
          dateValue: String(h.holiday_date),
          normalized: normalizeDateString(h.holiday_date)
        })));
      }
      setHolidays(data || []);
    } catch (err) {
      console.error('Error loading holidays:', err);
      setHolidays([]);
    }
  };

  const handleDateClick = (day) => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    // Format date as YYYY-MM-DD without timezone conversion
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    console.log('Date clicked:', day, 'Formatted as:', dateStr, 'Month:', month + 1, 'Year:', year);
    
    // Check if holiday already exists on this date (normalize date format for comparison)
    const existingHoliday = holidays.find(h => {
      if (!h.holiday_date) return false;
      let holidayDate = String(h.holiday_date);
      if (holidayDate.includes('T')) holidayDate = holidayDate.split('T')[0];
      if (holidayDate.includes(' ')) holidayDate = holidayDate.split(' ')[0];
      holidayDate = holidayDate.substring(0, 10);
      // Direct string comparison - don't parse as Date to avoid timezone issues
      return holidayDate === dateStr;
    });
    
    if (existingHoliday) {
      setEditingHoliday(existingHoliday);
      setHolidayName(existingHoliday.holiday_name);
      setHolidayDescription(existingHoliday.description || '');
      setSelectedDate(dateStr);
      setShowForm(true);
    } else {
      setEditingHoliday(null);
      setHolidayName('');
      setHolidayDescription('');
      setSelectedDate(dateStr);
      setShowForm(true);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!selectedDate || !holidayName.trim()) {
      setError('Please select a date and enter a holiday name');
      return;
    }

    setLoading(true);
    try {
      if (editingHoliday) {
        await updateHoliday(editingHoliday.id, {
          holiday_date: selectedDate,
          holiday_name: holidayName.trim(),
          description: holidayDescription.trim() || null
        });
        setSuccess('Holiday updated successfully!');
      } else {
        await createHoliday({
          holiday_date: selectedDate,
          holiday_name: holidayName.trim(),
          description: holidayDescription.trim() || null
        });
        setSuccess('Holiday added successfully!');
      }
      
      setShowForm(false);
      setSelectedDate(null);
      setHolidayName('');
      setHolidayDescription('');
      setEditingHoliday(null);
      loadHolidays();
      setTimeout(() => setSuccess(null), 5000);
    } catch (err) {
      const errorMsg = err.response?.data?.error || err.message || 'Failed to save holiday';
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (holidayId) => {
    if (!window.confirm('Are you sure you want to delete this holiday?')) {
      return;
    }

    try {
      await deleteHoliday(holidayId);
      setSuccess('Holiday deleted successfully!');
      loadHolidays();
      setTimeout(() => setSuccess(null), 5000);
    } catch (err) {
      const errorMsg = err.response?.data?.error || err.message || 'Failed to delete holiday';
      setError(errorMsg);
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
        console.log(`🔍 Comparing: Calendar day ${day} (${dateStr}) with holiday date ${holidayDate}`, {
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
      // Update filters to match the displayed month
      setFilterYear(newDate.getFullYear());
      setFilterMonth(newDate.getMonth() + 1); // Month is 0-indexed, so add 1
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
      days.push(<div key={`empty-${i}`} style={{ width: '100%', minHeight: '32px', padding: '2px', boxSizing: 'border-box' }}></div>);
    }

    // Add cells for each day of the month
    for (let day = 1; day <= daysInMonth; day++) {
      const holiday = isHoliday(day);
      // Format date as YYYY-MM-DD without timezone conversion
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      // Normalize selectedDate for comparison (in case it has time component)
      let normalizedSelectedDate = selectedDate;
      if (selectedDate) {
        normalizedSelectedDate = String(selectedDate);
        if (normalizedSelectedDate.includes('T')) normalizedSelectedDate = normalizedSelectedDate.split('T')[0];
        if (normalizedSelectedDate.includes(' ')) normalizedSelectedDate = normalizedSelectedDate.split(' ')[0];
        normalizedSelectedDate = normalizedSelectedDate.substring(0, 10);
      }
      const isSelected = normalizedSelectedDate === dateStr;
      
      days.push(
        <div
          key={day}
          onClick={() => handleDateClick(day)}
          title={holiday ? holiday.holiday_name : ''}
          style={{
            width: holiday ? '28px' : '100%',
            height: holiday ? '28px' : 'auto',
            minHeight: '32px',
            padding: '2px',
            textAlign: 'center',
            cursor: 'pointer',
            backgroundColor: holiday 
              ? '#fee2e2' 
              : isSelected
                ? '#dbeafe'
                : 'transparent',
            color: holiday ? '#dc2626' : isSelected ? '#1e40af' : '#0284c7',
            borderRadius: holiday ? '50%' : '4px',
            fontWeight: holiday ? 600 : isSelected ? 600 : 400,
            border: holiday ? '2px solid #dc2626' : isSelected ? '1px solid #3b82f6' : 'none',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: holiday ? 'auto' : '0',
            transition: 'all 0.2s ease',
            position: 'relative',
            boxSizing: 'border-box',
            fontSize: '13px'
          }}
          onMouseEnter={(e) => {
            if (!holiday && !isSelected) {
              e.target.style.backgroundColor = '#f3f4f6';
            } else if (holiday) {
              e.target.style.backgroundColor = '#fecaca';
            }
          }}
          onMouseLeave={(e) => {
            if (!holiday && !isSelected) {
              e.target.style.backgroundColor = 'transparent';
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
        padding: '16px',
        boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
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
        
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '2px', marginBottom: '4px' }}>
          {dayNames.map(day => (
            <div key={day} style={{ textAlign: 'center', padding: '4px', fontSize: '11px', fontWeight: 600, color: '#6b7280' }}>
              {day}
            </div>
          ))}
        </div>
        
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '2px' }}>
          {days}
        </div>
        
        <div style={{ marginTop: '16px', padding: '12px', backgroundColor: '#f9fafb', borderRadius: '6px', fontSize: '12px', color: '#6b7280' }}>
          <div>💡 Click on a date to add or edit a holiday. Holidays are highlighted in red.</div>
        </div>
      </div>
    );
  };

  return (
    <div style={{ padding: '20px', maxWidth: '1400px', margin: '0 auto' }}>
      <h2 style={{ marginBottom: '24px', fontSize: '28px', fontWeight: 600 }}>Calendar</h2>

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

      {/* Filters */}
      <div style={{
        backgroundColor: '#ffffff',
        borderRadius: '12px',
        padding: '16px',
        marginBottom: '24px',
        boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
        display: 'flex',
        gap: '16px',
        alignItems: 'center'
      }}>
        <label style={{ fontSize: '14px', fontWeight: 500, color: '#0ea5e9' }}>
          Filter by Year:
        </label>
        <select
          value={filterYear}
          onChange={(e) => setFilterYear(parseInt(e.target.value))}
          style={{
            padding: '8px 12px',
            border: '1px solid #d1d5db',
            borderRadius: '6px',
            fontSize: '14px'
          }}
        >
          {Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - 2 + i).map(year => (
            <option key={year} value={year}>{year}</option>
          ))}
        </select>
        
        <label style={{ fontSize: '14px', fontWeight: 500, color: '#374151', marginLeft: '16px' }}>
          Filter by Month:
        </label>
        <select
          value={filterMonth || ''}
          onChange={(e) => setFilterMonth(e.target.value ? parseInt(e.target.value) : null)}
          style={{
            padding: '8px 12px',
            border: '1px solid #d1d5db',
            borderRadius: '6px',
            fontSize: '14px'
          }}
        >
          <option value="">All Months</option>
          {['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map((month, idx) => (
            <option key={idx} value={idx + 1}>{month}</option>
          ))}
        </select>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: showForm ? '2fr 1fr' : '1fr', gap: '24px' }}>
        {/* Calendar */}
        <div>
          {renderCalendar()}
        </div>

        {/* Holiday Form */}
        {showForm && (
          <div style={{
            backgroundColor: '#ffffff',
            borderRadius: '12px',
            padding: '24px',
            boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
            height: 'fit-content',
            position: 'sticky',
            top: '20px'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 600 }}>
                {editingHoliday ? 'Edit Holiday' : 'Add Holiday'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowForm(false);
                  setSelectedDate(null);
                  setHolidayName('');
                  setHolidayDescription('');
                  setEditingHoliday(null);
                }}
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

            <form onSubmit={handleSubmit}>
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500, color: '#374151' }}>
                  Date
                </label>
                <input
                  type="date"
                  value={selectedDate || ''}
                  readOnly
                  style={{
                    width: '100%',
                    padding: '10px',
                    border: '1px solid #d1d5db',
                    borderRadius: '6px',
                    fontSize: '14px',
                    backgroundColor: '#f9fafb'
                  }}
                />
              </div>

              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500, color: '#374151' }}>
                  Holiday Name *
                </label>
                <input
                  type="text"
                  value={holidayName}
                  onChange={(e) => setHolidayName(e.target.value)}
                  placeholder="e.g., New Year's Day"
                  required
                  style={{
                    width: '100%',
                    padding: '10px',
                    border: '1px solid #d1d5db',
                    borderRadius: '6px',
                    fontSize: '14px'
                  }}
                />
              </div>

              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500, color: '#374151' }}>
                  Description (Optional)
                </label>
                <textarea
                  value={holidayDescription}
                  onChange={(e) => setHolidayDescription(e.target.value)}
                  placeholder="Enter holiday description..."
                  rows={3}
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

              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="submit"
                  disabled={loading}
                  style={{
                    flex: 1,
                    backgroundColor: loading ? '#9ca3af' : '#3b82f6',
                    color: 'white',
                    border: 'none',
                    padding: '10px',
                    borderRadius: '6px',
                    fontSize: '14px',
                    fontWeight: 600,
                    cursor: loading ? 'not-allowed' : 'pointer'
                  }}
                >
                  {loading ? 'Saving...' : editingHoliday ? 'Update' : 'Add Holiday'}
                </button>
                {editingHoliday && (
                  <button
                    type="button"
                    onClick={() => handleDelete(editingHoliday.id)}
                    style={{
                      backgroundColor: '#ef4444',
                      color: 'white',
                      border: 'none',
                      padding: '10px 16px',
                      borderRadius: '6px',
                      fontSize: '14px',
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                  >
                    Delete
                  </button>
                )}
              </div>
            </form>
          </div>
        )}
      </div>

      {/* Holidays List */}
      <div style={{
        backgroundColor: '#ffffff',
        borderRadius: '12px',
        padding: '24px',
        marginTop: '24px',
        boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
      }}>
        <h3 style={{ marginTop: 0, marginBottom: '20px', fontSize: '20px', fontWeight: 600 }}>
          {(() => {
            const displayYear = currentMonth.getFullYear();
            const displayMonth = currentMonth.getMonth() + 1;
            return `Holidays for ${new Date(displayYear, displayMonth - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}`;
          })()} ({(() => {
            // Filter holidays based on currently displayed month
            const displayYear = currentMonth.getFullYear();
            const displayMonth = currentMonth.getMonth() + 1;
            
            const filtered = holidays.filter(holiday => {
              if (!holiday.holiday_date) return false;
              const dateStr = normalizeDateString(holiday.holiday_date);
              if (!dateStr) return false;
              const [year, month] = dateStr.split('-').map(Number);
              
              // Filter by displayed year and month
              return year === displayYear && month === displayMonth;
            });
            return filtered.length;
          })()})
        </h3>

        {(() => {
          // Filter holidays based on currently displayed month
          const displayYear = currentMonth.getFullYear();
          const displayMonth = currentMonth.getMonth() + 1;
          
          const filteredHolidays = holidays.filter(holiday => {
            if (!holiday.holiday_date) return false;
            const dateStr = normalizeDateString(holiday.holiday_date);
            if (!dateStr) return false;
            const [year, month] = dateStr.split('-').map(Number);
            
            // Filter by displayed year and month
            return year === displayYear && month === displayMonth;
          });

          return filteredHolidays.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px', color: '#6b7280' }}>
              No holidays found
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '12px' }}>
              {filteredHolidays.map(holiday => (
              <div
                key={holiday.id}
                style={{
                  padding: '16px',
                  border: '1px solid #e5e7eb',
                  borderRadius: '8px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}
              >
                <div>
                  <div style={{ fontSize: '16px', fontWeight: 600, color: '#111827', marginBottom: '4px' }}>
                    {holiday.holiday_name}
                  </div>
                  <div style={{ fontSize: '14px', color: '#6b7280' }}>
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
                  {holiday.description && (
                    <div style={{ fontSize: '13px', color: '#9ca3af', marginTop: '4px' }}>
                      {holiday.description}
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    onClick={() => {
                      setEditingHoliday(holiday);
                      setHolidayName(holiday.holiday_name);
                      setHolidayDescription(holiday.description || '');
                      // Normalize date string safely without timezone conversion
                      const dateStr = normalizeDateString(holiday.holiday_date);
                      setSelectedDate(dateStr || '');
                      setShowForm(true);
                    }}
                    style={{
                      backgroundColor: '#3b82f6',
                      color: 'white',
                      border: 'none',
                      padding: '6px 12px',
                      borderRadius: '4px',
                      fontSize: '12px',
                      fontWeight: 500,
                      cursor: 'pointer'
                    }}
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleDelete(holiday.id)}
                    style={{
                      backgroundColor: '#ef4444',
                      color: 'white',
                      border: 'none',
                      padding: '6px 12px',
                      borderRadius: '4px',
                      fontSize: '12px',
                      fontWeight: 500,
                      cursor: 'pointer'
                    }}
                  >
                    Delete
                  </button>
                </div>
              </div>
              ))}
            </div>
          );
        })()}
      </div>
    </div>
  );
}

