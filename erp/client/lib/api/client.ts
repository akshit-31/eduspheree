import axios from 'axios';
import { toast } from 'sonner';
import { API_BASE_URL } from './apiConfig';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true, // Crucial for HttpOnly cookies
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to normalize paths, attach Authorization header, and attach CSRF token
apiClient.interceptors.request.use(
  (config) => {
    // Normalize URL to prevent double /api prefix
    if (config.url && config.url.startsWith('/api/')) {
      config.url = config.url.replace(/^\/api/, '');
    }

    // Attach JWT token from localStorage to support cross-domain authentications
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }

    // SEC-6: Attach CSRF token for mutation requests
    const method = config.method?.toUpperCase();
    if (method && !['GET', 'HEAD', 'OPTIONS'].includes(method)) {
      const csrfToken = typeof document !== 'undefined'
        ? document.cookie.split('; ').find(c => c.startsWith('csrf_token='))?.split('=')[1]
        : undefined;
      if (csrfToken) {
        config.headers['X-CSRF-Token'] = csrfToken;
      }
    }
    
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor to handle errors and retries
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config;
    const status = error.response?.status;
    
    // Global 401 Unauthorized Handling (Session Expired)
    if (status === 401 && typeof window !== 'undefined') {
      const isLoginRequest = config?.url?.includes('/auth/login') || config?.url?.includes('/login');
      if (window.location.pathname !== '/login' && !isLoginRequest) {
        // Clear local cache
        localStorage.removeItem('user');
        localStorage.removeItem('token');
        window.location.href = '/login?reason=session_expired';
      }
      return Promise.reject(error);
    }

    // RETRY LOGIC: Retry on 5xx errors (server failure) up to 3 times — ONLY for safe GET requests
    const isSafeMethod = config?.method?.toUpperCase() === 'GET';
    if (isSafeMethod && status >= 500 && (!config.__retryCount || config.__retryCount < 3)) {
      config.__retryCount = (config.__retryCount || 0) + 1;
      
      // Exponential backoff delay (1s, 2s, 3s)
      const delay = config.__retryCount * 1000;
      await new Promise(resolve => setTimeout(resolve, delay));
      
      console.warn(`[API_RETRY]: Retrying ${config.url} (Attempt ${config.__retryCount}) due to status ${status}`);
      return apiClient(config);
    }

    // Global 5xx / Network Error Handling for UX
    if (!status || status >= 500) {
      console.error('[API_FATAL_ERROR]:', {
        endpoint: config?.url,
        message: error.message,
        status: status || 'NETWORK_FAILURE'
      });
      
      // Global notification for 5xx/Network errors
      if (typeof window !== 'undefined') {
        const message = !status ? 'Network connection failed' : 'Internal server error';
        toast.error(`${message}. Please try again later.`);
      }
    }

    return Promise.reject(error);
  }
);

export default apiClient;
