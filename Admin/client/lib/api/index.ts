import apiClient from './client';

// ============================================
// TYPES
// ============================================

export interface School {
  id: string;
  code: string;
  name: string;
  email: string;
  phone?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  isActive: boolean;
  deploymentStatus: 'PROVISIONING' | 'DEPLOYING' | 'ACTIVE' | 'SUSPENDED' | 'TERMINATED' | 'MAINTENANCE';
  dbHost?: string;
  dbName?: string;
  dbUser?: string;
  databaseUrl?: string;
  databaseName?: string;
  subscription?: Subscription;
  studentCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSchoolData {
  code: string;
  name: string;
  email: string;
  phone?: string;
  address?: string;
  databaseUrl: string;
  subscriptionPlanId: string;
  adminName: string;
  adminEmail: string;
  adminPassword: string;
}

export interface UpdateSchoolData {
  name?: string;
  email?: string;
  phone?: string;
  address?: string;
  isActive?: boolean;
}

export interface Subscription {
  id: string;
  schoolId: string;
  planId?: string;
  planType?: string;
  plan?: SubscriptionPlan;
  school?: School;
  status: 'TRIAL' | 'ACTIVE' | 'PAST_DUE' | 'EXPIRED' | 'CANCELLED';
  startDate: string;
  endDate: string;
  billingCycle: 'MONTHLY' | 'QUARTERLY' | 'YEARLY';
  amount?: number;
  pricePerMonth?: number;
  maxStudents?: number;
  maxTeachers?: number;
  features?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  description?: string;
  maxStudents: number;
  maxTeachers: number;
  features: string[];
  monthlyPrice: number;
  yearlyPrice: number;
  isActive: boolean;
}

export interface CreateSubscriptionData {
  schoolId: string;
  planId: string;
  billingCycle: 'MONTHLY' | 'YEARLY';
  startDate: string;
  endDate: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  schoolId?: string;
  school?: School;
  subscriptionId: string;
  subscription?: Subscription;
  amount: number;
  totalAmount?: number;
  status: 'PENDING' | 'PAID' | 'OVERDUE' | 'CANCELLED' | 'REFUNDED';
  dueDate: string;
  paymentDate?: string;
  paymentMethod?: string;
  createdAt: string;
}

export interface Payment {
  id: string;
  invoiceId: string;
  invoice?: Invoice;
  amount: number;
  paymentMethod: string;
  transactionId?: string;
  status: 'SUCCESS' | 'FAILED' | 'REFUNDED';
  paidAt: string;
  createdAt: string;
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: 'SUPER_ADMIN' | 'SUPPORT_ADMIN';
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateAdminUserData {
  name: string;
  email: string;
  password: string;
  role: 'SUPER_ADMIN' | 'SUPPORT_ADMIN';
}

export interface UpdateAdminUserData {
  name?: string;
  email?: string;
  role?: 'SUPER_ADMIN' | 'SUPPORT_ADMIN';
  isActive?: boolean;
}

export interface Analytics {
  totalSchools: number;
  activeSchools: number;
  totalSubscriptions: number;
  activeSubscriptions: number;
  totalRevenue: number;
  monthlyRevenue: number;
  totalStudents: number;
  recentSchools: School[];
  revenueChart: {
    month: string;
    revenue: number;
  }[];
  subscriptionDistribution: {
    plan: string;
    count: number;
  }[];
  schoolsGrowth: {
    month: string;
    count: number;
  }[];
}

export interface ActivityLog {
  id: string;
  schoolId?: string;
  action: string;
  description: string;
  performedBy: string;
  actorEmail?: string;
  createdAt: string;
}

export interface UsageStats {
  totalStudents: number;
  totalTeachers: number;
  totalClasses: number;
  storageUsed: number;
  apiCallsThisMonth: number;
}

// ============================================
// HELPERS — Normalize backend responses
// ============================================

/**
 * Maps backend school object (with `schoolCode`) to frontend
 * school object (with `code`), plus normalizes deployment status.
 */
function normalizeSchool(raw: any): School {
  return {
    ...raw,
    code: raw.schoolCode ?? raw.code ?? '',
    // Normalize subscription for display
    subscription: raw.subscription
      ? {
          ...raw.subscription,
          amount: raw.subscription.amount ?? raw.subscription.pricePerMonth ?? 0,
          plan: raw.subscription.plan ?? {
            name: raw.subscription.planType ?? 'N/A',
          },
        }
      : undefined,
  };
}

/**
 * Maps backend activity log to frontend format.
 */
function normalizeActivityLog(raw: any): ActivityLog {
  return {
    id: raw.id,
    schoolId: raw.schoolId,
    action: raw.action ?? '',
    description: raw.description ?? '',
    performedBy: raw.actorEmail ?? raw.performedBy ?? 'System',
    actorEmail: raw.actorEmail,
    createdAt: raw.createdAt,
  };
}

/**
 * Maps backend usage stats `{ students, teachers, staff }` to
 * the frontend shape.
 */
function normalizeUsageStats(raw: any): UsageStats {
  return {
    totalStudents: raw.totalStudents ?? raw.students ?? 0,
    totalTeachers: raw.totalTeachers ?? raw.teachers ?? 0,
    totalClasses: raw.totalClasses ?? raw.classes ?? 0,
    storageUsed: raw.storageUsed ?? 0,
    apiCallsThisMonth: raw.apiCallsThisMonth ?? 0,
  };
}

// ============================================
// Schools API
// ============================================

export const schoolAPI = {
  // Get all schools
  getAll: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
  }): Promise<{ schools: School[]; total: number }> => {
    const response = await apiClient.get('/schools', { params });
    const data = response.data;

    if (Array.isArray(data)) {
      const schools = data.map(normalizeSchool);
      return { schools, total: schools.length };
    }

    // If wrapped object
    const items = data.schools ?? data.items ?? [];
    const schools = items.map(normalizeSchool);
    return { schools, total: data.total ?? schools.length };
  },

  // Get school by ID
  getById: async (id: string): Promise<School> => {
    const response = await apiClient.get(`/schools/${id}`);
    return normalizeSchool(response.data);
  },

  // Create new school
  create: async (data: CreateSchoolData): Promise<School> => {
    // Map frontend field names to backend DTO
    const payload = {
      schoolCode: data.code.toUpperCase().replace(/[^A-Z0-9_-]/g, ''),
      name: data.name,
      email: data.email,
      phone: data.phone || '0000000000',
      address: data.address,
      databaseUrl: data.databaseUrl,
    };
    const response = await apiClient.post('/schools', payload);
    return normalizeSchool(response.data);
  },

  // Update school
  update: async (id: string, data: UpdateSchoolData): Promise<School> => {
    const response = await apiClient.patch(`/schools/${id}`, data);
    return normalizeSchool(response.data);
  },

  // Delete school
  delete: async (id: string): Promise<void> => {
    await apiClient.delete(`/schools/${id}`);
  },

  // Activate school — backend uses PATCH, not POST
  activate: async (id: string): Promise<School> => {
    const response = await apiClient.patch(`/schools/${id}/activate`);
    return normalizeSchool(response.data);
  },

  // Deactivate school — backend uses PATCH, not POST
  deactivate: async (id: string): Promise<School> => {
    const response = await apiClient.patch(`/schools/${id}/deactivate`);
    return normalizeSchool(response.data);
  },

  // Get school activity logs
  getActivityLogs: async (id: string): Promise<ActivityLog[]> => {
    try {
      const response = await apiClient.get(`/schools/${id}/activity-logs`);
      const data = response.data;
      if (Array.isArray(data)) {
        return data.map(normalizeActivityLog);
      }
      return [];
    } catch {
      return []; // Gracefully return empty if endpoint not found
    }
  },

  // Get school usage stats
  getUsageStats: async (id: string): Promise<UsageStats> => {
    try {
      const response = await apiClient.get(`/schools/${id}/usage-stats`);
      return normalizeUsageStats(response.data);
    } catch {
      return { totalStudents: 0, totalTeachers: 0, totalClasses: 0, storageUsed: 0, apiCallsThisMonth: 0 };
    }
  },

  // Export schools as CSV
  exportCSV: async (): Promise<void> => {
    const { schools } = await schoolAPI.getAll();
    const headers = ['School Code', 'Name', 'Email', 'Phone', 'Address', 'Status', 'Deployment', 'Created At'];
    const rows = schools.map((s) => [
      s.code,
      s.name,
      s.email,
      s.phone || '',
      (s.address || '').replace(/,/g, ';'),
      s.isActive ? 'Active' : 'Inactive',
      s.deploymentStatus,
      new Date(s.createdAt).toLocaleDateString(),
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.map((cell) => `"${cell}"`).join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `schools_export_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  },

  // Export school database as Excel
  exportDatabase: async (id: string, options?: { type?: string, classId?: string }): Promise<void> => {
    const params = new URLSearchParams();
    if (options?.type) params.append('type', options.type);
    if (options?.classId) params.append('classId', options.classId);
    
    const response = await apiClient.get(`/schools/${id}/export-data?${params.toString()}`, {
      responseType: 'blob'
    });
    const blob = new Blob([response.data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = URL.createObjectURL(blob);
    
    // Try to get filename from content-disposition header if available, otherwise use a fallback
    let filename = `school_${id}_database_backup.xlsx`;
    const contentDisposition = response.headers['content-disposition'];
    if (contentDisposition) {
      const match = contentDisposition.match(/filename="(.+)"/);
      if (match && match[1]) {
        filename = match[1];
      }
    }
    
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  },

  // Tenant Proxy Data Endpoints
  getStudents: async (id: string): Promise<any[]> => {
    const response = await apiClient.get(`/schools/${id}/data/students`);
    return response.data;
  },

  getTeachers: async (id: string): Promise<any[]> => {
    const response = await apiClient.get(`/schools/${id}/data/teachers`);
    return response.data;
  },

  getClasses: async (id: string): Promise<any[]> => {
    const response = await apiClient.get(`/schools/${id}/data/classes`);
    return response.data;
  },

  getFees: async (id: string): Promise<any> => {
    const response = await apiClient.get(`/schools/${id}/data/fees`);
    return response.data;
  },

  getAttendance: async (id: string): Promise<any[]> => {
    const response = await apiClient.get(`/schools/${id}/data/attendance`);
    return response.data;
  },
};

// ============================================
// Subscriptions API
// ============================================

export const subscriptionAPI = {
  // Get all subscriptions
  getAll: async (params?: {
    page?: number;
    limit?: number;
    status?: string;
  }): Promise<{ subscriptions: Subscription[]; total: number }> => {
    const response = await apiClient.get('/subscriptions', { params });
    const data = response.data;
    
    const normalizeSub = (sub: any) => ({
      ...sub,
      amount: sub.amount ?? sub.pricePerMonth ?? 0,
      plan: sub.plan ?? { name: sub.planType ?? 'N/A' },
      school: sub.school ? { ...sub.school, code: sub.school.schoolCode ?? sub.school.code ?? '' } : undefined,
    });

    if (Array.isArray(data)) {
      return { subscriptions: data.map(normalizeSub), total: data.length };
    }
    
    const items = data.subscriptions ?? data.items ?? [];
    return { subscriptions: items.map(normalizeSub), total: data.total ?? items.length };
  },

  getById: async (id: string): Promise<Subscription> => {
    const response = await apiClient.get(`/subscriptions/${id}`);
    const sub = response.data;
    return {
      ...sub,
      amount: sub.amount ?? sub.pricePerMonth ?? 0,
      plan: sub.plan ?? { name: sub.planType ?? 'N/A' },
      school: sub.school ? { ...sub.school, code: sub.school.schoolCode ?? sub.school.code ?? '' } : undefined,
    };
  },

  // Create subscription
  create: async (data: CreateSubscriptionData): Promise<Subscription> => {
    const response = await apiClient.post('/subscriptions', data);
    return response.data;
  },

  // Update subscription
  update: async (
    id: string,
    data: Partial<CreateSubscriptionData>
  ): Promise<Subscription> => {
    const response = await apiClient.patch(`/subscriptions/${id}`, data);
    return response.data;
  },

  // Cancel subscription
  cancel: async (id: string): Promise<Subscription> => {
    const response = await apiClient.patch(`/subscriptions/${id}/cancel`);
    return response.data;
  },

  // Renew subscription
  renew: async (id: string, endDate: string): Promise<Subscription> => {
    const response = await apiClient.patch(`/subscriptions/${id}/renew`, {
      endDate,
    });
    return response.data;
  },

  // Get subscription plans
  getPlans: async (): Promise<SubscriptionPlan[]> => {
    const response = await apiClient.get('/subscriptions/plans');
    return response.data;
  },
};

// ============================================
// Invoices API
// ============================================

export const invoiceAPI = {
  getAll: async (params?: {
    page?: number;
    limit?: number;
    status?: string;
  }): Promise<{ invoices: Invoice[]; total: number }> => {
    const response = await apiClient.get('/invoices', { params });
    const data = response.data;

    const normalizeInvoice = (inv: any) => ({
      ...inv,
      amount: inv.totalAmount ?? inv.amount ?? 0,
      school: inv.school ?? inv.subscription?.school,
    });

    if (Array.isArray(data)) {
      return { invoices: data.map(normalizeInvoice), total: data.length };
    }
    
    const items = data.invoices ?? data.items ?? [];
    return { invoices: items.map(normalizeInvoice), total: data.total ?? items.length };
  },

  getById: async (id: string): Promise<Invoice> => {
    const response = await apiClient.get(`/invoices/${id}`);
    const inv = response.data;
    return {
      ...inv,
      amount: inv.totalAmount ?? inv.amount ?? 0,
      school: inv.school ?? inv.subscription?.school,
    };
  },

  getBySchool: async (schoolId: string): Promise<Invoice[]> => {
    const response = await apiClient.get(`/schools/${schoolId}/invoices`);
    const data = response.data;
    
    const normalizeInvoice = (inv: any) => ({
      ...inv,
      amount: inv.totalAmount ?? inv.amount ?? 0,
      school: inv.school ?? inv.subscription?.school,
    });
    
    return Array.isArray(data) ? data.map(normalizeInvoice) : [];
  },

  // Mark invoice as paid
  markAsPaid: async (
    id: string,
    paymentData: {
      paymentMethod: string;
      transactionId?: string;
    }
  ): Promise<Invoice> => {
    const invoice = await invoiceAPI.getById(id);
    const response = await apiClient.post(
      `/payments`,
      {
        ...paymentData,
        invoiceId: id,
        amount: invoice.amount
      }
    );
    return response.data;
  },

  // Get payment history
  getPayments: async (params?: {
    page?: number;
    limit?: number;
  }): Promise<{ payments: Payment[]; total: number }> => {
    const response = await apiClient.get('/payments', { params });
    if (Array.isArray(response.data)) {
      return { payments: response.data, total: response.data.length };
    }
    return response.data;
  },

  // Export invoices
  exportInvoices: async (params?: {
    startDate?: string;
    endDate?: string;
    status?: string;
  }): Promise<Blob> => {
    const response = await apiClient.get('/invoices/export', {
      params,
      responseType: 'blob',
    });
    return response.data;
  },
};

// ============================================
// Admin Users API
// ============================================

export const adminUserAPI = {
  // Get all admin users
  getAll: async (params?: {
    page?: number;
    limit?: number;
    role?: string;
  }): Promise<{ users: AdminUser[]; total: number }> => {
    const response = await apiClient.get('/admin-users', { params });
    if (Array.isArray(response.data)) {
      return { users: response.data, total: response.data.length };
    }
    return response.data;
  },

  // Get admin user by ID
  getById: async (id: string): Promise<AdminUser> => {
    const response = await apiClient.get(`/admin-users/${id}`);
    return response.data;
  },

  // Create admin user
  create: async (data: CreateAdminUserData): Promise<AdminUser> => {
    const response = await apiClient.post('/admin-users', data);
    return response.data;
  },

  // Update admin user
  update: async (id: string, data: UpdateAdminUserData): Promise<AdminUser> => {
    const response = await apiClient.patch(`/admin-users/${id}`, data);
    return response.data;
  },

  // Delete admin user
  delete: async (id: string): Promise<void> => {
    await apiClient.delete(`/admin-users/${id}`);
  },

  // Activate admin user
  activate: async (id: string): Promise<AdminUser> => {
    const response = await apiClient.patch(`/admin-users/${id}/activate`);
    return response.data;
  },

  // Deactivate admin user
  deactivate: async (id: string): Promise<AdminUser> => {
    const response = await apiClient.patch(`/admin-users/${id}/deactivate`);
    return response.data;
  },
};

// ============================================
// Profile API
// ============================================

export const profileAPI = {
  // Get profile
  getProfile: async (): Promise<AdminUser> => {
    const response = await apiClient.get('/profile');
    return response.data;
  },

  // Update profile
  updateProfile: async (data: {
    name: string;
    email: string;
  }): Promise<AdminUser> => {
    const response = await apiClient.patch('/profile', data);
    return response.data;
  },

  // Change password
  changePassword: async (data: {
    currentPassword: string;
    newPassword: string;
  }): Promise<{ message: string }> => {
    const response = await apiClient.patch('/profile/password', data);
    return response.data;
  },
};

// ============================================
// Analytics API
// ============================================

export const analyticsAPI = {
  // Get dashboard analytics — normalizes the nested backend response
  getDashboard: async (): Promise<Analytics> => {
    const response = await apiClient.get('/analytics/dashboard');
    const data = response.data;

    // Backend returns { overview: {...}, monthlyRevenue: [...] }
    // Frontend needs flat structure with additional fields
    const overview = data.overview ?? data;

    // Also fetch recent schools for the dashboard table
    let recentSchools: School[] = [];
    try {
      const schoolsRes = await apiClient.get('/schools');
      const rawSchools = Array.isArray(schoolsRes.data) ? schoolsRes.data : (schoolsRes.data.items ?? []);
      recentSchools = rawSchools.map(normalizeSchool).slice(0, 5);
    } catch {
      // Ignore if schools fetch fails
    }

    return {
      totalSchools: overview.totalSchools ?? 0,
      activeSchools: overview.activeSchools ?? 0,
      totalSubscriptions: overview.totalSubscriptions ?? 0,
      activeSubscriptions: overview.activeSubscriptions ?? 0,
      totalRevenue: overview.totalRevenue ?? 0,
      monthlyRevenue: (data.monthlyRevenue ?? []).reduce(
        (sum: number, r: any) => sum + (r.revenue ?? 0),
        0
      ),
      totalStudents: overview.totalStudents ?? 0,
      recentSchools,
      revenueChart: data.monthlyRevenue ?? data.revenueChart ?? [],
      subscriptionDistribution: data.subscriptionDistribution ?? [],
      schoolsGrowth: data.schoolsGrowth ?? [],
    };
  },

  // Get revenue analytics
  getRevenue: async (params?: {
    startDate?: string;
    endDate?: string;
    groupBy?: 'day' | 'week' | 'month' | 'year';
  }): Promise<{ month: string; revenue: number }[]> => {
    const response = await apiClient.get('/analytics/dashboard');
    return response.data.monthlyRevenue ?? response.data.revenueChart ?? [];
  },

  // Get schools growth
  getSchoolsGrowth: async (params?: {
    startDate?: string;
    endDate?: string;
  }): Promise<{ month: string; count: number }[]> => {
    const response = await apiClient.get('/analytics/dashboard');
    return response.data.schoolsGrowth ?? [];
  },

  // Get student enrollment trends
  getStudentTrends: async (params?: {
    startDate?: string;
    endDate?: string;
  }): Promise<{ month: string; count: number }[]> => {
    const response = await apiClient.get('/analytics/dashboard');
    return response.data.schoolsGrowth ?? [];
  },

  // Get subscription distribution
  getSubscriptionDistribution: async (): Promise<
    { plan: string; count: number }[]
  > => {
    const response = await apiClient.get('/analytics/dashboard');
    return response.data.subscriptionDistribution ?? [];
  },
};

// Export all APIs
export { authAPI } from './auth';
export { default as apiClient } from './client';
