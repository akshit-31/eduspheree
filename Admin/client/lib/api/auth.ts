import apiClient from './client';

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterData {
  name: string;
  email: string;
  password: string;
  role?: 'SUPER_ADMIN' | 'SUPPORT_ADMIN';
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
  createdAt: string;
  lastLogin?: string;
}

export interface AuthResponse {
  user: AdminUser;
  accessToken: string;
  refreshToken?: string;
}

export const authAPI = {
  // Admin login
  login: async (credentials: LoginCredentials): Promise<AuthResponse> => {
    const response = await apiClient.post('/auth/login', credentials);
    if (response.data.accessToken) {
      localStorage.setItem('admin_auth_token', response.data.accessToken);
      localStorage.setItem('admin_user', JSON.stringify(response.data.user));
    }
    return response.data;
  },

  // Admin registration
  register: async (data: RegisterData): Promise<AuthResponse> => {
    const response = await apiClient.post('/auth/register', data);
    if (response.data.accessToken) {
      localStorage.setItem('admin_auth_token', response.data.accessToken);
      localStorage.setItem('admin_user', JSON.stringify(response.data.user));
    }
    return response.data;
  },

  // Logout
  logout: (): void => {
    localStorage.removeItem('admin_auth_token');
    localStorage.removeItem('admin_user');
  },

  // Get current user — tries server-side verification via /profile,
  // falls back to localStorage if the endpoint doesn't exist yet
  getCurrentUser: async (): Promise<AdminUser> => {
    try {
      const response = await apiClient.get('/profile');
      const data = response.data;
      // Normalize firstName/lastName → name
      const user: AdminUser = {
        id: data.id,
        name: data.name || `${data.firstName || ''} ${data.lastName || ''}`.trim(),
        email: data.email,
        role: data.role,
        isActive: data.isActive,
        createdAt: data.createdAt,
        lastLogin: data.lastLogin,
      };
      return user;
    } catch {
      // Fallback to localStorage
      const userStr = localStorage.getItem('admin_user');
      if (userStr) return JSON.parse(userStr);
      throw new Error('No user found');
    }
  },

  // Check if authenticated
  isAuthenticated: (): boolean => {
    return !!localStorage.getItem('admin_auth_token');
  },
};
