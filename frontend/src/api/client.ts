import axios from 'axios';
import { SchedulePayload } from '../types';

const rawApiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
const API_BASE_URL = rawApiUrl.replace(/\/+$/, '');

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Auth API
export const authApi = {
  register: (data: { name?: string; email: string; password?: string }) => api.post('/auth/register', data),
  login: (data: { email: string; password?: string }) => api.post('/auth/login', data),
  googleAuth: (data: any) => api.post('/auth/google', data),
};

// Senders API
export const senderApi = {
  getSenders: () => api.get('/senders'),
  createSender: (data: any) => api.post('/senders', data),
  createDemoEtherealSender: () => api.post('/senders/ethereal'),
  deleteSender: (id: string) => api.delete(`/senders/${id}`),
};

// Emails API
export const emailApi = {
  scheduleEmails: (data: SchedulePayload) => api.post('/emails/schedule', data),
  getScheduledEmails: () => api.get('/emails/scheduled'),
  getSentEmails: () => api.get('/emails/sent'),
  cancelEmail: (id: string) => api.delete(`/emails/${id}`),
  sendNowEmail: (id: string) => api.post(`/emails/${id}/send-now`),
  retryFailedEmail: (id: string) => api.post(`/emails/${id}/retry`),
};
