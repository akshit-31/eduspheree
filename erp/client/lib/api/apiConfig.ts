/**
 * Centralized API configuration for the EduSphere ERP Client
 */

const rawApiUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api/v1').replace(/\/$/, '');
export const API_BASE_URL = rawApiUrl;

/**
 * Derived server base URL (removing /api suffix)
 * Useful for static file serving (e.g., logos, uploads)
 */
export const SERVER_BASE_URL = rawApiUrl.replace(/\/api\/v1$/, '');

export const CONFIG_KEYS = {
    SCHOOL_NAME: 'school_name',
    SCHOOL_LOGO: 'school_logo',
    SCHOOL_START_TIME: 'school_start_time',
};
