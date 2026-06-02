/**
 * Utility: converts a URL-safe base64 VAPID public key to Uint8Array
 * required by the PushManager subscription API.
 */
function urlBase64ToUint8Array(base64String: string): ArrayBuffer {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray.buffer as ArrayBuffer;
}

/**
 * Register the service worker and subscribe to Web Push.
 * Returns the PushSubscription object, or throws a specific error message.
 */
export async function registerPushNotifications(vapidPublicKey: string): Promise<PushSubscription> {
  if (typeof window === 'undefined') throw new Error('Not available on server');
  
  if (!window.isSecureContext) {
    throw new Error('SECURE_CONTEXT_REQUIRED');
  }
  
  if (!('serviceWorker' in navigator)) {
    throw new Error('SW_NOT_SUPPORTED');
  }
  if (!('PushManager' in window)) {
    throw new Error('PUSH_NOT_SUPPORTED');
  }

  try {
    const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    await navigator.serviceWorker.ready;

    // Check current permission
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      throw new Error('PERMISSION_DENIED');
    }

    const sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
    });

    return sub;
  } catch (err: any) {
    console.error('[Push] Registration failed:', err);
    throw err;
  }
}

/**
 * Unsubscribe from Web Push and unregister the service worker subscription.
 */
export async function unregisterPushNotifications(): Promise<boolean> {
  if (!('serviceWorker' in navigator)) return false;
  try {
    const reg = await navigator.serviceWorker.getRegistration('/sw.js');
    if (!reg) return false;
    const sub = await reg.pushManager.getSubscription();
    if (sub) await sub.unsubscribe();
    return true;
  } catch (err) {
    console.error('[Push] Unsubscription failed:', err);
    return false;
  }
}

/**
 * Check if push notifications are currently enabled.
 */
export async function isPushEnabled(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return false;
  if (Notification.permission !== 'granted') return false;
  try {
    const reg = await navigator.serviceWorker.getRegistration('/sw.js');
    if (!reg) return false;
    const sub = await reg.pushManager.getSubscription();
    return !!sub;
  } catch {
    return false;
  }
}

/**
 * Extract the raw keys from a PushSubscription for sending to the server.
 */
export function extractSubscriptionKeys(sub: PushSubscription): { endpoint: string; p256dh: string; auth: string } {
  const rawKey = sub.getKey('p256dh');
  const rawAuth = sub.getKey('auth');
  const p256dh = rawKey ? btoa(String.fromCharCode(...new Uint8Array(rawKey))) : '';
  const auth = rawAuth ? btoa(String.fromCharCode(...new Uint8Array(rawAuth))) : '';
  return { endpoint: sub.endpoint, p256dh, auth };
}
