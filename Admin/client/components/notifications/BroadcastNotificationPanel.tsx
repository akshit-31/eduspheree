'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { Send, Loader2 } from 'lucide-react';
import { apiClient } from '@/lib/api';

export function BroadcastNotificationPanel() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [targetType, setTargetType] = useState('ALL');
  const [targetRole, setTargetRole] = useState('TEACHER');

  const handleBroadcast = async () => {
    if (!title.trim() || !message.trim()) {
      toast({ title: 'Error', description: 'Title and message are required', variant: 'destructive' });
      return;
    }
    setLoading(true);
    try {
      await apiClient.post('/admin/notifications/broadcast', {
        title,
        message,
        targetType,
        ...(targetType === 'ROLE' ? { targetRole } : {}),
      });
      toast({ title: 'Success', description: 'Broadcast sent successfully!' });
      setTitle('');
      setMessage('');
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to send broadcast', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Broadcast Push Notification</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <Label>Title</Label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full border rounded p-2 mt-1"
            placeholder="Notification Title"
          />
        </div>
        <div>
          <Label>Message</Label>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full border rounded p-2 mt-1 min-h-[100px]"
            placeholder="Notification body text..."
          />
        </div>
        <div>
          <Label>Target Audience</Label>
          <RadioGroup value={targetType} onValueChange={setTargetType} className="flex gap-4 mt-2">
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="ALL" id="target-all" />
              <Label htmlFor="target-all">All Users (Across Schools)</Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="ROLE" id="target-role" />
              <Label htmlFor="target-role">Specific Role</Label>
            </div>
          </RadioGroup>
        </div>

        {targetType === 'ROLE' && (
          <div>
            <Label>Select Role</Label>
            <select
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              className="w-full border rounded p-2 mt-1 bg-background"
            >
              <option value="TEACHER">Teachers</option>
              <option value="STUDENT">Students</option>
              <option value="PARENT">Parents</option>
            </select>
          </div>
        )}

        <Button onClick={handleBroadcast} disabled={loading || !title || !message} className="w-full mt-4">
          {loading ? <Loader2 className="animate-spin mr-2" /> : <Send className="w-4 h-4 mr-2" />}
          Send Broadcast
        </Button>
      </CardContent>
    </Card>
  );
}
