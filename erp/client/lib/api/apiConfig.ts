/**
 * Centralized API configuration for the EduSphere ERP Client
 */

const isProd = typeof window !== 'undefined' ? window.location.hostname !== 'localhost' : process.env.NODE_ENV === 'production';

// Use environment variable if provided, otherwise fallback to deployed backend placeholder or local backend
const defaultApiUrl = isProd 
    ? 'https://edusphere-backend-production.up.railway.app/api/v1' 
    : 'http://localhost:5003/api/v1';

const rawApiUrl = (process.env.NEXT_PUBLIC_API_URL || defaultApiUrl).replace(/\/$/, '');
export const API_BASE_URL = rawApiUrl;

/**
 * Derived server base URL (removing /api/v1 suffix)
 * Useful for static file serving (e.g., logos, uploads) and WebSockets
 */
export const SERVER_BASE_URL = rawApiUrl.replace(/\/api\/v1$/, '');

export const CONFIG_KEYS = {
    SCHOOL_NAME: 'school_name',
    SCHOOL_LOGO: 'school_logo',
    SCHOOL_START_TIME: 'school_start_time',
};
