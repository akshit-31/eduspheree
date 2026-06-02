'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { notificationAPI } from '@/lib/api/notification';
import { registerPushNotifications, unregisterPushNotifications, isPushEnabled, extractSubscriptionKeys } from '@/lib/push';
import { useSocket } from './SocketContext';
import { useAuth } from './auth-context';
import { toast } from 'sonner';

interface Notification {
  id: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
}

interface NotificationContextType {
  notifications: Notification[];
  unreadCount: number;
  pushEnabled: boolean;
  fetchNotifications: () => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
  enablePush: () => Promise<boolean>;
  disablePush: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextType>({
  notifications: [],
  unreadCount: 0,
  pushEnabled: false,
  fetchNotifications: async () => {},
  markAsRead: async () => {},
  markAllAsRead: async () => {},
  deleteNotification: async () => {},
  enablePush: async () => false,
  disablePush: async () => {},
});

export const useNotifications = () => useContext(NotificationContext);

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [pushEnabled, setPushEnabled] = useState(false);
  const { socket } = useSocket();
  const { user } = useAuth();

  const fetchNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const data = await notificationAPI.getNotifications();
      if (data.success) {
        setNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount ?? (data.notifications || []).filter((n: Notification) => !n.isRead).length);
      }
    } catch (error) {
      console.error('Error fetching notifications:', error);
    }
  }, [user]);

  // Initial fetch
  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  // Check push status on mount
  useEffect(() => {
    if (!user) return;
    isPushEnabled().then(setPushEnabled);
  }, [user]);

  // Real-time socket notifications
  useEffect(() => {
    if (!socket) return;

    const handleNewNotification = (notification: Notification) => {
      setNotifications((prev) => [notification, ...prev].slice(0, 50));
      setUnreadCount((prev) => prev + 1);

      toast(notification.title, {
        description: notification.message,
        action: {
          label: 'Mark as read',
          onClick: () => markAsRead(notification.id),
        },
      });
    };

    // Support both event name casings for safety
    socket.on('new_notification', handleNewNotification);
    socket.on('NEW_NOTIFICATION', handleNewNotification);

    return () => {
      socket.off('new_notification', handleNewNotification);
      socket.off('NEW_NOTIFICATION', handleNewNotification);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socket]);

  // ─── Actions ─────────────────────────────────────────────────────────────

  const markAsRead = async (id: string) => {
    try {
      const data = await notificationAPI.markAsRead(id);
      if (data.success) {
        setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
        setUnreadCount((prev) => Math.max(0, prev - 1));
      }
    } catch (error) {
      console.error('Error marking as read:', error);
    }
  };

  const markAllAsRead = async () => {
    try {
      const data = await notificationAPI.markAllAsRead();
      if (data.success) {
        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
        setUnreadCount(0);
      }
    } catch (error) {
      console.error('Error marking all as read:', error);
    }
  };

  const deleteNotification = async (id: string) => {
    try {
      await notificationAPI.deleteNotification(id);
      setNotifications((prev) => {
        const notif = prev.find((n) => n.id === id);
        if (notif && !notif.isRead) {
          setUnreadCount((c) => Math.max(0, c - 1));
        }
        return prev.filter((n) => n.id !== id);
      });
    } catch (error) {
      console.error('Error deleting notification:', error);
    }
  };

  const enablePush = async (): Promise<boolean> => {
    try {
      const vapidKey = await notificationAPI.getVapidPublicKey();
      if (!vapidKey) {
        toast.error('Push notifications are not configured on this server');
        return false;
      }
      
      const sub = await registerPushNotifications(vapidKey);
      
      const keys = extractSubscriptionKeys(sub);
      await notificationAPI.subscribePush({ ...keys, userAgent: navigator.userAgent });
      setPushEnabled(true);
      toast.success('Push notifications enabled! ✓');
      return true;
    } catch (err: any) {
      console.error('Enable push failed:', err);
      
      if (err.message === 'SECURE_CONTEXT_REQUIRED') {
        toast.error('Push notifications require a secure (HTTPS) connection or localhost');
      } else if (err.message === 'PERMISSION_DENIED') {
        toast.error('Permission blocked by browser settings. Please allow notifications.');
      } else if (err.message === 'SW_NOT_SUPPORTED' || err.message === 'PUSH_NOT_SUPPORTED') {
        toast.error('Push notifications are not supported by your browser');
      } else {
        toast.error('Failed to enable push notifications');
      }
      
      return false;
    }
  };

  const disablePush = async () => {
    try {
      const registration = await navigator.serviceWorker.getRegistration('/sw.js');
      const sub = await registration?.pushManager.getSubscription();
      if (sub) {
        await notificationAPI.unsubscribePush(sub.endpoint);
        await unregisterPushNotifications();
      }
      setPushEnabled(false);
      toast.success('Push notifications disabled');
    } catch (err) {
      console.error('Disable push failed:', err);
    }
  };

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        pushEnabled,
        fetchNotifications,
        markAsRead,
        markAllAsRead,
        deleteNotification,
        enablePush,
        disablePush,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
};
