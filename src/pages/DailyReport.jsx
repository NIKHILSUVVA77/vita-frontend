import { useState, useEffect } from 'react';
import { fetchDailyReports, createDailyReport, updateDailyReport, deleteDailyReport, fetchEmployees } from '../services/api.js';

export default function DailyReport() {
  const [user, setUser] = useState(null);
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingReport, setEditingReport] = useState(null);
  const [viewingReport, setViewingReport] = useState(null);
  const [projects, setProjects] = useState([]);
  
  // Form state
  const [formData, setFormData] = useState({
    reportDate: new Date().toISOString().split('T')[0],
    projectId: '',
    projectName: '',
    taskDescription: '',
    timeSpentHours: 0,
    timeSpentMinutes: 0
  });
  const [formError, setFormError] = useState('');

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    if (storedUser) {
      try {
        const parsedUser = JSON.parse(storedUser);
        setUser(parsedUser);
      } catch (e) {
        console.error('Error parsing user:', e);
      }
    }
    loadReports();
    loadProjects();
  }, []);

  const loadProjects = async () => {
    try {
      // Try to fetch projects from API
      const baseURL = import.meta.env.VITE_API_BASE || 'http://localhost:4000/api/v1';
      const response = await fetch(`${baseURL}/projects`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      if (response.ok) {
        const data = await response.json();
        setProjects(data || []);
      }
    } catch (error) {
      console.error('Error loading projects:', error);
    }
  };

  const loadReports = async () => {
    try {
      setLoading(true);
      const data = await fetchDailyReports();
      setReports(data || []);
    } catch (error) {
      console.error('Error loading reports:', error);
      setReports([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    // Validation
    if (!formData.taskDescription.trim()) {
      setFormError('Task description is required');
      return;
    }

    if (formData.timeSpentHours === 0 && formData.timeSpentMinutes === 0) {
      setFormError('Please enter time spent');
      return;
    }

    if (formData.timeSpentMinutes < 0 || formData.timeSpentMinutes >= 60) {
      setFormError('Minutes must be between 0 and 59');
      return;
    }

    try {
      if (editingReport) {
        // When editing, use snake_case for backend API
        const updateData = {
          task_description: formData.taskDescription,
          time_spent_hours: formData.timeSpentHours,
          time_spent_minutes: formData.timeSpentMinutes,
          project_id: null,
          project_name: formData.projectName || null
        };
        await updateDailyReport(editingReport.id, updateData);
      } else {
        // For new reports, use camelCase for backend API
        const createData = {
          reportDate: new Date().toISOString().split('T')[0],
          taskDescription: formData.taskDescription,
          timeSpentHours: formData.timeSpentHours,
          timeSpentMinutes: formData.timeSpentMinutes,
          projectId: null,
          projectName: formData.projectName || null
        };
        await createDailyReport(createData);
      }
      
      // Success - close form and reload reports
      setShowForm(false);
      setEditingReport(null);
      resetForm();
      loadReports();
    } catch (error) {
      console.error('Error saving report:', error);
      setFormError(error.response?.data?.error || 'Failed to save report');
    }
  };

  const resetForm = () => {
    setFormData({
      reportDate: new Date().toISOString().split('T')[0],
      projectId: '',
      projectName: '',
      taskDescription: '',
      timeSpentHours: 0,
      timeSpentMinutes: 0
    });
    setFormError('');
  };

  const handleEdit = (report) => {
    setEditingReport(report);
    setFormData({
      reportDate: report.reportDate,
      projectId: report.projectId || '',
      projectName: report.projectName || '',
      taskDescription: report.taskDescription,
      timeSpentHours: report.timeSpentHours || 0,
      timeSpentMinutes: report.timeSpentMinutes || 0
    });
    setShowForm(true);
  };


  const handleDelete = async (report) => {
    const today = new Date().toISOString().split('T')[0];
    const reportDate = new Date(report.reportDate).toISOString().split('T')[0];
    
    if (reportDate !== today) {
      alert('You can only delete reports from the same day');
      return;
    }

    if (!window.confirm('Are you sure you want to delete this report?')) {
      return;
    }

    try {
      await deleteDailyReport(report.id);
      loadReports();
    } catch (error) {
      alert(error.response?.data?.error || 'Failed to delete report');
    }
  };

  const formatTime = (hours, minutes) => {
    const totalMinutes = hours * 60 + minutes;
    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;
    return `${h}h ${m}m`;
  };

  const canEdit = (report) => {
    const today = new Date().toISOString().split('T')[0];
    const reportDate = new Date(report.reportDate).toISOString().split('T')[0];
    return reportDate === today;
  };

  if (loading) {
    return (
      <div style={{ padding: '24px', textAlign: 'center' }}>
        <div>Loading...</div>
      </div>
    );
  }

  return (
    <div style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <h1 style={{ fontSize: '28px', fontWeight: 600, margin: 0 }}>Daily Work Report</h1>
        {!editingReport && (
          <button
            onClick={() => {
              resetForm();
              setEditingReport(null);
              setShowForm(true);
            }}
            style={{
              padding: '10px 20px',
              backgroundColor: '#3b82f6',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: 500
            }}
          >
            + New Report
          </button>
        )}
      </div>

      {showForm && (
        <div style={{
          backgroundColor: 'white',
          padding: '24px',
          borderRadius: '12px',
          marginBottom: '24px',
          boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
        }}>
          <h2 style={{ fontSize: '20px', fontWeight: 600, marginBottom: '20px' }}>
            {editingReport ? 'Edit Report' : 'Create New Report'}
          </h2>
          
          <form onSubmit={handleSubmit}>
            {!editingReport && (
              <div style={{ marginBottom: '16px', maxWidth: '200px' }}>
                <label style={{ display: 'block', marginBottom: '6px', fontSize: '12px', fontWeight: 500 }}>
                  Date *
                </label>
                <input
                  type="date"
                  value={new Date().toISOString().split('T')[0]}
                  disabled
                  required
                  style={{
                    width: '100%',
                    padding: '6px 8px',
                    border: '1px solid #d1d5db',
                    borderRadius: '6px',
                    fontSize: '13px',
                    backgroundColor: '#f3f4f6',
                    cursor: 'not-allowed'
                  }}
                />
              </div>
            )}

            <div style={{ marginBottom: '16px', maxWidth: '300px' }}>
              <label style={{ display: 'block', marginBottom: '6px', fontSize: '12px', fontWeight: 500 }}>
                Project Name
              </label>
              <input
                type="text"
                value={formData.projectName}
                onChange={(e) => setFormData({ ...formData, projectName: e.target.value })}
                placeholder="Enter project name"
                style={{
                  width: '100%',
                  padding: '6px 8px',
                  border: '1px solid #d1d5db',
                  borderRadius: '6px',
                  fontSize: '13px'
                }}
              />
            </div>

            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500 }}>
                Task / Work Description *
              </label>
              <textarea
                value={formData.taskDescription}
                onChange={(e) => setFormData({ ...formData, taskDescription: e.target.value })}
                required
                rows={4}
                placeholder="Describe the work you did..."
                style={{
                  width: '100%',
                  padding: '10px',
                  border: '1px solid #d1d5db',
                  borderRadius: '8px',
                  fontSize: '14px',
                  fontFamily: 'inherit',
                  resize: 'vertical'
                }}
              />
            </div>

            <div style={{ display: 'flex', gap: '12px', marginBottom: '16px', alignItems: 'flex-end' }}>
              <div style={{ maxWidth: '120px', marginRight: '16px' }}>
                <label style={{ display: 'block', marginBottom: '6px', fontSize: '12px', fontWeight: 500 }}>
                  Hours
                </label>
                <input
                  type="number"
                  min="0"
                  max="24"
                  value={formData.timeSpentHours}
                  onChange={(e) => setFormData({ ...formData, timeSpentHours: parseFloat(e.target.value) || 0 })}
                  style={{
                    width: '100%',
                    padding: '6px 8px',
                    border: '1px solid #d1d5db',
                    borderRadius: '6px',
                    fontSize: '13px'
                  }}
                />
              </div>

              <div style={{ maxWidth: '120px' }}>
                <label style={{ display: 'block', marginBottom: '6px', fontSize: '12px', fontWeight: 500 }}>
                  Minutes
                </label>
                <input
                  type="number"
                  min="0"
                  max="59"
                  value={formData.timeSpentMinutes}
                  onChange={(e) => setFormData({ ...formData, timeSpentMinutes: parseInt(e.target.value) || 0 })}
                  style={{
                    width: '100%',
                    padding: '6px 8px',
                    border: '1px solid #d1d5db',
                    borderRadius: '6px',
                    fontSize: '13px'
                  }}
                />
              </div>
            </div>

            {formError && (
              <div style={{
                padding: '12px',
                backgroundColor: '#fef2f2',
                color: '#dc2626',
                borderRadius: '8px',
                marginBottom: '16px',
                fontSize: '14px'
              }}>
                {formError}
              </div>
            )}

            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => {
                  setShowForm(false);
                  setEditingReport(null);
                  resetForm();
                }}
                style={{
                  padding: '10px 20px',
                  backgroundColor: '#f3f4f6',
                  color: '#374151',
                  border: 'none',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  fontSize: '14px',
                  fontWeight: 500
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                style={{
                  padding: '10px 20px',
                  backgroundColor: '#3b82f6',
                  color: 'white',
                  border: 'none',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  fontSize: '14px',
                  fontWeight: 500
                }}
              >
                {editingReport ? 'Update' : 'Submit'} Report
              </button>
            </div>
          </form>
        </div>
      )}

      {!editingReport && (
        <div style={{
          backgroundColor: 'white',
          borderRadius: '12px',
          overflow: 'hidden',
          boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
        }}>
          <div style={{ padding: '20px', borderBottom: '1px solid #e5e7eb' }}>
            <h2 style={{ fontSize: '20px', fontWeight: 600, margin: 0 }}>My Reports</h2>
          </div>

          {reports.length === 0 ? (
          <div style={{ padding: '40px', textAlign: 'center', color: '#6b7280' }}>
            No reports submitted yet. Click "New Report" to create one.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ backgroundColor: '#f9fafb' }}>
                  <th style={{ padding: '12px', textAlign: 'left', fontSize: '14px', fontWeight: 600, borderBottom: '2px solid #e5e7eb' }}>Date</th>
                  <th style={{ padding: '12px', textAlign: 'left', fontSize: '14px', fontWeight: 600, borderBottom: '2px solid #e5e7eb' }}>Project</th>
                  <th style={{ padding: '12px', textAlign: 'left', fontSize: '14px', fontWeight: 600, borderBottom: '2px solid #e5e7eb' }}>Task Description</th>
                  <th style={{ padding: '12px', textAlign: 'left', fontSize: '14px', fontWeight: 600, borderBottom: '2px solid #e5e7eb' }}>Time Spent</th>
                  <th style={{ padding: '12px', textAlign: 'center', fontSize: '14px', fontWeight: 600, borderBottom: '2px solid #e5e7eb' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {reports.map(report => (
                  <tr key={report.id} style={{ borderBottom: '1px solid #e5e7eb' }}>
                    <td style={{ padding: '12px', fontSize: '14px' }}>
                      {new Date(report.reportDate).toLocaleDateString()}
                    </td>
                    <td style={{ padding: '12px', fontSize: '14px' }}>
                      {report.projectName || 'N/A'}
                    </td>
                    <td style={{ padding: '12px', fontSize: '14px', maxWidth: '400px' }}>
                      <div style={{
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                      }}>
                        {report.taskDescription}
                      </div>
                    </td>
                    <td style={{ padding: '12px', fontSize: '14px' }}>
                      {formatTime(report.timeSpentHours, report.timeSpentMinutes)}
                    </td>
                    <td style={{ padding: '12px', textAlign: 'center' }}>
                      <button
                        onClick={() => handleEdit(report)}
                        style={{
                          padding: '6px 12px',
                          backgroundColor: '#f59e0b',
                          color: 'white',
                          border: 'none',
                          borderRadius: '6px',
                          cursor: 'pointer',
                          fontSize: '12px'
                        }}
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          )}
        </div>
      )}

      {/* View Report Modal */}
      {viewingReport && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000
        }}
        onClick={() => setViewingReport(null)}
        >
          <div style={{
            backgroundColor: 'white',
            borderRadius: '12px',
            padding: '24px',
            width: '90%',
            maxWidth: '600px',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
            maxHeight: '80vh',
            overflowY: 'auto'
          }}
          onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h2 style={{ fontSize: '20px', fontWeight: 600, margin: 0 }}>Report Details</h2>
              <button
                onClick={() => setViewingReport(null)}
                style={{
                  background: 'none',
                  border: 'none',
                  fontSize: '24px',
                  cursor: 'pointer',
                  color: '#6b7280',
                  padding: '0',
                  width: '30px',
                  height: '30px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                ×
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label style={{ fontSize: '14px', fontWeight: 600, color: '#6b7280', display: 'block', marginBottom: '4px' }}>
                  Date
                </label>
                <div style={{ fontSize: '16px', color: '#111827' }}>
                  {new Date(viewingReport.reportDate).toLocaleDateString()}
                </div>
              </div>

              <div>
                <label style={{ fontSize: '14px', fontWeight: 600, color: '#6b7280', display: 'block', marginBottom: '4px' }}>
                  Project
                </label>
                <div style={{ fontSize: '16px', color: '#111827' }}>
                  {viewingReport.projectName || 'N/A'}
                </div>
              </div>

              <div>
                <label style={{ fontSize: '14px', fontWeight: 600, color: '#6b7280', display: 'block', marginBottom: '4px' }}>
                  Task / Work Description
                </label>
                <div style={{ 
                  fontSize: '16px', 
                  color: '#111827',
                  padding: '12px',
                  backgroundColor: '#f9fafb',
                  borderRadius: '8px',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word'
                }}>
                  {viewingReport.taskDescription}
                </div>
              </div>

              <div>
                <label style={{ fontSize: '14px', fontWeight: 600, color: '#6b7280', display: 'block', marginBottom: '4px' }}>
                  Time Spent
                </label>
                <div style={{ fontSize: '16px', color: '#111827' }}>
                  {formatTime(viewingReport.timeSpentHours, viewingReport.timeSpentMinutes)}
                  <span style={{ fontSize: '14px', color: '#6b7280', marginLeft: '8px' }}>
                    ({viewingReport.timeSpentHours || 0} hours, {viewingReport.timeSpentMinutes || 0} minutes)
                  </span>
                </div>
              </div>

              <div>
                <label style={{ fontSize: '14px', fontWeight: 600, color: '#6b7280', display: 'block', marginBottom: '4px' }}>
                  Created At
                </label>
                <div style={{ fontSize: '14px', color: '#6b7280' }}>
                  {viewingReport.createdAt ? new Date(viewingReport.createdAt).toLocaleString() : 'N/A'}
                </div>
              </div>

              {viewingReport.updatedAt && viewingReport.updatedAt !== viewingReport.createdAt && (
                <div>
                  <label style={{ fontSize: '14px', fontWeight: 600, color: '#6b7280', display: 'block', marginBottom: '4px' }}>
                    Last Updated
                  </label>
                  <div style={{ fontSize: '14px', color: '#6b7280' }}>
                    {new Date(viewingReport.updatedAt).toLocaleString()}
                  </div>
                </div>
              )}
            </div>

            <div style={{ marginTop: '24px', display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
              {canEdit(viewingReport) && (
                <button
                  onClick={() => {
                    handleEdit(viewingReport);
                    setViewingReport(null);
                  }}
                  style={{
                    padding: '10px 20px',
                    backgroundColor: '#10b981',
                    color: 'white',
                    border: 'none',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    fontSize: '14px',
                    fontWeight: 500
                  }}
                >
                  Edit & Save
                </button>
              )}
              <button
                onClick={() => setViewingReport(null)}
                style={{
                  padding: '10px 20px',
                  backgroundColor: '#f3f4f6',
                  color: '#374151',
                  border: 'none',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  fontSize: '14px',
                  fontWeight: 500
                }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

