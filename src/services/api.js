import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE || 'http://localhost:4000/api/v1',
  withCredentials: false
});

// Ensure Authorization header is set from localStorage for every request
api.interceptors.request.use((config) => {
  try {
    const token = localStorage.getItem('token');
    if (token) config.headers = { ...config.headers, Authorization: `Bearer ${token}` };
  } catch (e) {
    // ignore
  }
  return config;
});

// Normalize date fields in responses to prevent timezone issues
api.interceptors.response.use((response) => {
  // Normalize holiday_date fields in holiday responses
  if (response.config?.url?.includes('/holidays')) {
    if (response.data && Array.isArray(response.data)) {
      response.data = response.data.map(item => {
        if (item.holiday_date) {
          const originalDate = item.holiday_date;
          // Ensure holiday_date is always a YYYY-MM-DD string
          let dateStr = String(item.holiday_date);
          if (dateStr.includes('T')) dateStr = dateStr.split('T')[0];
          if (dateStr.includes(' ')) dateStr = dateStr.split(' ')[0];
          dateStr = dateStr.substring(0, 10);
          if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
            // Log normalization for December dates
            if (dateStr.includes('-12-24') || dateStr.includes('-12-25')) {
              console.log('🔧 API Interceptor: Normalized holiday date', {
                holidayName: item.holiday_name,
                original: originalDate,
                originalType: typeof originalDate,
                normalized: dateStr
              });
            }
            item.holiday_date = dateStr;
          }
        }
        return item;
      });
    } else if (response.data && response.data.holiday_date) {
      // Handle single holiday object
      const originalDate = response.data.holiday_date;
      let dateStr = String(response.data.holiday_date);
      if (dateStr.includes('T')) dateStr = dateStr.split('T')[0];
      if (dateStr.includes(' ')) dateStr = dateStr.split(' ')[0];
      dateStr = dateStr.substring(0, 10);
      if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        response.data.holiday_date = dateStr;
      }
    }
  }
  return response;
}, (error) => {
  return Promise.reject(error);
});

export async function login(email, password, expectedRole = null) {
  try {
    const payload = { email, password };
    if (expectedRole) {
      payload.expectedRole = expectedRole;
    }
    const { data } = await api.post('/auth/login', payload);
    api.defaults.headers.common.Authorization = `Bearer ${data.accessToken}`;
    return data;
  } catch (err) {
    console.error('Login error:', err.response?.data || err.message);
    // Return error details for better error handling
    if (err.response?.data?.error) {
      throw new Error(err.response.data.error);
    }
    throw err;
  }
}

export async function fetchAttendance() {
  const { data } = await api.get('/attendance/me');
  return data;
}

export async function fetchTodayAttendance() {
  try {
    const { data } = await api.get('/attendance/today');
    return data;
  } catch (err) {
    console.error('fetchTodayAttendance error', err.response?.data || err.message);
    return null;
  }
}

export async function registerUser(payload) {
  try {
    console.log('Sending registration request:', payload);
    const { data } = await api.post('/auth/register', payload);
    api.defaults.headers.common.Authorization = `Bearer ${data.accessToken}`;
    console.log('Registration successful:', data);
    return data;
  } catch (err) {
    console.error('Registration error:', err.response?.data || err.message);
    return null;
  }
}

export async function updateProfile(payload) {
  try {
    console.log('Sending profile update:', { ...payload, profile_photo: payload.profile_photo ? `[${payload.profile_photo.length} chars]` : 'null' });
    const { data } = await api.put('/auth/profile', payload);
    console.log('Profile update response:', data);
    return data;
  } catch (err) {
    console.error('updateProfile error:', err.response?.data || err.message);
    console.error('Full error:', err);
    return null;
  }
}

export async function clockAction(action, location = null, latitude = null, longitude = null) {
  const payload = { action };
  if (location) payload.location = location;
  if (latitude !== null) payload.latitude = latitude;
  if (longitude !== null) payload.longitude = longitude;
  const { data } = await api.post('/attendance/clock', payload);
  return data;
}

export async function fetchAttendanceRecords(startDate = null, endDate = null) {
  try {
    const params = {};
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;
    const { data } = await api.get('/attendance/records', { params });
    return data;
  } catch (err) {
    console.error('fetchAttendanceRecords error:', err.response?.data || err.message);
    return [];
  }
}

export async function fetchManagerAttendanceDashboard(filters = {}) {
  try {
    const params = {};
    if (filters.date) params.date = filters.date;
    if (filters.startDate) params.startDate = filters.startDate;
    if (filters.endDate) params.endDate = filters.endDate;
    if (filters.employeeId) params.employeeId = filters.employeeId;
    if (filters.department) params.department = filters.department;
    const { data } = await api.get('/attendance/dashboard', { params });
    return data;
  } catch (err) {
    console.error('fetchManagerAttendanceDashboard error:', err.response?.data || err.message);
    return [];
  }
}

export async function createHourlyLog(payload) {
  await api.post('/attendance/hourly', payload);
}

export async function fetchHourlyLogs() {
  const { data } = await api.get('/attendance/hourly/me');
  return data;
}

export async function fetchManagerOverview() {
  const { data } = await api.get('/dashboard/teamleader/overview');
  return data;
}

export async function fetchDeskTime() {
  const { data } = await api.get('/activity/desk-time/me');
  return data;
}

export async function requestReport() {
  const { data } = await api.post('/reports', { type: 'daily' });
  return data;
}

export async function fetchTasks() {
  try {
    const { data } = await api.get('/tasks');
    return data;
  } catch (err) {
    console.error('fetchTasks error:', err.response?.data || err.message);
    return [];
  }
}

export async function updateTask(taskId, updates) {
  try {
    const { data } = await api.patch(`/tasks/${taskId}`, updates);
    return data;
  } catch (err) {
    console.error('updateTask error:', err.response?.data || err.message);
    throw err;
  }
}

export async function fetchTaskActivities(taskId) {
  try {
    const { data } = await api.get(`/tasks/${taskId}/activities`);
    return data;
  } catch (err) {
    console.error('fetchTaskActivities error:', err.response?.data || err.message);
    return [];
  }
}

export async function deleteTaskActivity(taskId, activityId) {
  try {
    const { data } = await api.delete(`/tasks/${taskId}/activities/${activityId}`);
    return data;
  } catch (err) {
    console.error('deleteTaskActivity error:', err.response?.data || err.message);
    throw err;
  }
}

// Daily Reports API
export async function fetchDailyReports(filters = {}) {
  try {
    const params = new URLSearchParams();
    if (filters.startDate) params.append('startDate', filters.startDate);
    if (filters.endDate) params.append('endDate', filters.endDate);
    if (filters.employeeId) params.append('employeeId', filters.employeeId);
    if (filters.projectName) params.append('projectName', filters.projectName);
    
    const { data } = await api.get(`/daily-reports?${params.toString()}`);
    return data;
  } catch (err) {
    console.error('fetchDailyReports error:', err.response?.data || err.message);
    throw err;
  }
}

export async function fetchDailyReportsStats(filters = {}) {
  try {
    const params = new URLSearchParams();
    if (filters.startDate) params.append('startDate', filters.startDate);
    if (filters.endDate) params.append('endDate', filters.endDate);
    if (filters.employeeId) params.append('employeeId', filters.employeeId);
    if (filters.projectName) params.append('projectName', filters.projectName);
    
    const { data } = await api.get(`/daily-reports/stats?${params.toString()}`);
    return data;
  } catch (err) {
    console.error('fetchDailyReportsStats error:', err.response?.data || err.message);
    throw err;
  }
}

export async function createDailyReport(reportData) {
  try {
    const { data } = await api.post('/daily-reports', reportData);
    return data;
  } catch (err) {
    console.error('createDailyReport error:', err.response?.data || err.message);
    throw err;
  }
}

export async function updateDailyReport(reportId, updates) {
  try {
    const { data } = await api.patch(`/daily-reports/${reportId}`, updates);
    return data;
  } catch (err) {
    console.error('updateDailyReport error:', err.response?.data || err.message);
    throw err;
  }
}

export async function deleteDailyReport(reportId) {
  try {
    const { data } = await api.delete(`/daily-reports/${reportId}`);
    return data;
  } catch (err) {
    console.error('deleteDailyReport error:', err.response?.data || err.message);
    throw err;
  }
}

export async function fetchEmployees() {
  try {
    const { data } = await api.get('/auth/employees');
    return data;
  } catch (err) {
    console.error('fetchEmployees error:', err.response?.data || err.message);
    return [];
  }
}

// Expenditures API
export async function fetchExpenditures(employeeId = null) {
  try {
    const params = new URLSearchParams();
    if (employeeId) params.append('employeeId', employeeId);
    
    const { data } = await api.get(`/expenditures?${params.toString()}`);
    return data;
  } catch (err) {
    console.error('fetchExpenditures error:', err.response?.data || err.message);
    throw err;
  }
}

export async function fetchExpendituresSummary() {
  try {
    const { data } = await api.get('/expenditures/summary');
    return data;
  } catch (err) {
    console.error('fetchExpendituresSummary error:', err.response?.data || err.message);
    throw err;
  }
}

export async function createExpenditure(expenditureData) {
  try {
    const { data } = await api.post('/expenditures', expenditureData);
    return data;
  } catch (err) {
    console.error('createExpenditure error:', err.response?.data || err.message);
    throw err;
  }
}

export async function updateExpenditure(expenditureId, updates) {
  try {
    const { data } = await api.patch(`/expenditures/${expenditureId}`, updates);
    return data;
  } catch (err) {
    console.error('updateExpenditure error:', err.response?.data || err.message);
    throw err;
  }
}

export async function clearExpenditure(expenditureId) {
  try {
    const { data } = await api.patch(`/expenditures/${expenditureId}/clear`);
    return data;
  } catch (err) {
    console.error('clearExpenditure error:', err.response?.data || err.message);
    throw err;
  }
}

export async function deleteExpenditure(expenditureId) {
  try {
    const { data } = await api.delete(`/expenditures/${expenditureId}`);
    return data;
  } catch (err) {
    console.error('deleteExpenditure error:', err.response?.data || err.message);
    throw err;
  }
}

export async function createTask(taskData) {
  try {
    const { data } = await api.post('/tasks', taskData);
    return data;
  } catch (err) {
    console.error('createTask error:', err.response?.data || err.message);
    // Extract error message from response
    const errorMessage = err.response?.data?.error || err.response?.data?.message || err.message || 'Failed to create task';
    const error = new Error(errorMessage);
    error.response = err.response;
    throw error;
  }
}

// Leave Management API functions
export async function createLeaveRequest(leaveData) {
  try {
    const { data } = await api.post('/leaves', leaveData);
    return data;
  } catch (err) {
    console.error('createLeaveRequest error:', err.response?.data || err.message);
    throw err;
  }
}

export async function fetchLeaveRequests(filters = {}) {
  try {
    const params = new URLSearchParams();
    if (filters.status) params.append('status', filters.status);
    if (filters.employee_id) params.append('employee_id', filters.employee_id);
    if (filters.start_date) params.append('start_date', filters.start_date);
    if (filters.end_date) params.append('end_date', filters.end_date);
    
    const queryString = params.toString();
    const url = `/leaves${queryString ? `?${queryString}` : ''}`;
    const { data } = await api.get(url);
    return data;
  } catch (err) {
    console.error('fetchLeaveRequests error:', err.response?.data || err.message);
    throw err;
  }
}

export async function fetchPendingLeaveRequests() {
  try {
    const { data } = await api.get('/leaves/pending');
    return data;
  } catch (err) {
    console.error('fetchPendingLeaveRequests error:', err.response?.data || err.message);
    throw err;
  }
}

export async function reviewLeaveRequest(leaveId, action, reviewNotes = null) {
  try {
    const { data } = await api.put(`/leaves/${leaveId}/review`, {
      action,
      review_notes: reviewNotes
    });
    return data;
  } catch (err) {
    console.error('reviewLeaveRequest error:', err.response?.data || err.message);
    throw err;
  }
}

export async function fetchLeaveHistory(employeeId = null) {
  try {
    const params = new URLSearchParams();
    if (employeeId) params.append('employee_id', employeeId);
    
    const queryString = params.toString();
    const url = `/leaves/history${queryString ? `?${queryString}` : ''}`;
    const { data } = await api.get(url);
    return data;
  } catch (err) {
    console.error('fetchLeaveHistory error:', err.response?.data || err.message);
    throw err;
  }
}

// Holiday Management API functions
export async function fetchHolidays(filters = {}) {
  try {
    const params = new URLSearchParams();
    if (filters.year) params.append('year', filters.year);
    if (filters.month) params.append('month', filters.month);
    if (filters.start_date) params.append('start_date', filters.start_date);
    if (filters.end_date) params.append('end_date', filters.end_date);
    
    const queryString = params.toString();
    const url = `/holidays${queryString ? `?${queryString}` : ''}`;
    const { data } = await api.get(url);
    return data;
  } catch (err) {
    console.error('fetchHolidays error:', err.response?.data || err.message);
    throw err;
  }
}

export async function createHoliday(holidayData) {
  try {
    const { data } = await api.post('/holidays', holidayData);
    return data;
  } catch (err) {
    console.error('createHoliday error:', err.response?.data || err.message);
    throw err;
  }
}

export async function updateHoliday(holidayId, holidayData) {
  try {
    const { data } = await api.put(`/holidays/${holidayId}`, holidayData);
    return data;
  } catch (err) {
    console.error('updateHoliday error:', err.response?.data || err.message);
    throw err;
  }
}

export async function deleteHoliday(holidayId) {
  try {
    const { data } = await api.delete(`/holidays/${holidayId}`);
    return data;
  } catch (err) {
    console.error('deleteHoliday error:', err.response?.data || err.message);
    throw err;
  }
}

