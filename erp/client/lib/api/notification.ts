import client from './client';

export const notificationAPI = {
  // ─── In-app Notifications ──────────────────────────────────────────────────
  /** GET /notifications — main fetch (used by NotificationContext) */
  getNotifications: async () => {
    const response = await client.get('/notifications');
    return response.data;
  },
  markAsRead: async (id: string) => {
    const response = await client.put(`/notifications/${id}/read`);
    return response.data;
  },
  markAllAsRead: async () => {
    const response = await client.put('/notifications/mark-all-read');
    return response.data;
  },
  deleteNotification: async (id: string) => {
    const response = await client.delete(`/notifications/${id}`);
    return response.data;
  },

  // ─── Web Push ──────────────────────────────────────────────────────────────
  getVapidPublicKey: async (): Promise<string | null> => {
    try {
      const response = await client.get('/notifications/vapid-public-key');
      return response.data.publicKey || null;
    } catch {
      return null;
    }
  },
  subscribePush: async (subscription: { endpoint: string; p256dh: string; auth: string; userAgent?: string }) => {
    const response = await client.post('/notifications/push-subscribe', subscription);
    return response.data;
  },
  unsubscribePush: async (endpoint: string) => {
    const response = await client.delete('/notifications/push-unsubscribe', { data: { endpoint } });
    return response.data;
  },
  getPushStatus: async () => {
    try {
      const response = await client.get('/notifications/push-status');
      return response.data;
    } catch {
      return { isSubscribed: false };
    }
  },
};
