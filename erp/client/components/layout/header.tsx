'use client';

import { Bell, Menu, BellOff, CheckCheck, BellRing, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useNotifications } from '@/contexts/NotificationContext';
import { formatDistanceToNow } from 'date-fns';
import { toast } from 'sonner';

export function Header({ onMenuClick, className }: { onMenuClick?: () => void; className?: string }) {
  const { notifications, unreadCount, markAsRead, markAllAsRead, deleteNotification, pushEnabled, enablePush, disablePush } = useNotifications();

  const handlePushToggle = async () => {
    if (pushEnabled) {
      await disablePush();
    } else {
      await enablePush();
    }
  };

  return (
    <header className={`flex h-16 items-center gap-4 border-b bg-card px-4 md:px-6 shrink-0 ${className || ''}`}>
      {onMenuClick && (
        <Button variant="ghost" size="icon" className="lg:hidden" onClick={onMenuClick}>
          <Menu className="h-5 w-5" />
        </Button>
      )}
      <div className="flex-1" />

      {/* Push Notifications Toggle */}
      {typeof window !== 'undefined' && window.isSecureContext && (
        <Button
          variant="ghost"
          size="icon"
          className={`relative outline-none ${pushEnabled ? 'text-primary' : 'text-muted-foreground'}`}
          onClick={handlePushToggle}
          title={pushEnabled ? 'Push notifications enabled — click to disable' : 'Enable push notifications'}
        >
          {pushEnabled ? <BellRing className="h-5 w-5" /> : <BellOff className="h-5 w-5" />}
          {pushEnabled && (
            <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-green-500 border-2 border-background" />
          )}
        </Button>
      )}

      {/* In-App Notification Bell */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="relative outline-none">
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && (
              <Badge className="absolute -right-1 -top-1 h-5 w-5 rounded-full p-0 text-xs flex items-center justify-center bg-primary text-primary-foreground animate-pulse">
                {unreadCount > 9 ? '9+' : unreadCount}
              </Badge>
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-[350px] p-0">
          <div className="flex items-center justify-between p-4 border-b">
            <DropdownMenuLabel className="p-0 font-bold text-base">Notifications</DropdownMenuLabel>
            {unreadCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                className="h-8 text-xs text-primary hover:text-primary/80 px-2"
                onClick={(e) => { e.preventDefault(); markAllAsRead(); }}
              >
                <CheckCheck className="h-3 w-3 mr-1" /> Mark all as read
              </Button>
            )}
          </div>
          <div className="max-h-[400px] overflow-y-auto">
            {notifications.length > 0 ? (
              notifications.map((notification) => (
                <DropdownMenuItem
                  key={notification.id}
                  className={`flex flex-col items-start gap-1 p-4 cursor-pointer border-b last:border-0 hover:bg-muted/50 transition-colors ${!notification.isRead ? 'bg-primary/5' : ''}`}
                  onClick={() => markAsRead(notification.id)}
                >
                  <div className="flex items-start justify-between w-full gap-2 group">
                    <span className={`text-sm ${!notification.isRead ? 'font-bold' : 'font-medium'}`}>
                      {notification.title}
                    </span>
                    <div className="flex items-center gap-2">
                      {!notification.isRead && (
                        <div className="h-2 w-2 rounded-full bg-primary mt-1.5 shrink-0" />
                      )}
                      <button
                        className="opacity-0 group-hover:opacity-100 transition-opacity p-1 hover:bg-destructive/10 rounded text-muted-foreground hover:text-destructive shrink-0"
                        onClick={(e) => {
                          e.stopPropagation(); // prevent clicking the row which marks as read
                          deleteNotification(notification.id);
                        }}
                        title="Delete notification"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <span className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                    {notification.message}
                  </span>
                  <span className="text-[10px] text-muted-foreground/60 mt-1">
                    {formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true })}
                  </span>
                </DropdownMenuItem>
              ))
            ) : (
              <div className="flex flex-col items-center justify-center p-8 text-center gap-2">
                <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center">
                  <BellOff className="h-6 w-6 text-muted-foreground/40" />
                </div>
                <p className="text-sm text-muted-foreground">All caught up!</p>
                <p className="text-xs text-muted-foreground/60">No new notifications to show.</p>
              </div>
            )}
          </div>
          {notifications.length > 0 && (
            <div className="p-2 border-t text-center">
              <Button
                variant="ghost"
                size="sm"
                className="w-full text-xs text-muted-foreground hover:text-foreground"
                onClick={() => { window.location.href = '/dashboard/notifications'; }}
              >
                View all notifications
              </Button>
            </div>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  );
}
