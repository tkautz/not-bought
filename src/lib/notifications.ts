const NOTIFICATION_KEY = 'notbought-notifications';
const NOTIFICATION_TIME_KEY = 'notbought-notification-time';

export function isNotificationsSupported(): boolean {
  return 'Notification' in window;
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isNotificationsSupported()) return 'unsupported';
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (!isNotificationsSupported()) return false;
  const result = await Notification.requestPermission();
  return result === 'granted';
}

export function isNotificationsEnabled(): boolean {
  return localStorage.getItem(NOTIFICATION_KEY) === 'true';
}

export function setNotificationsEnabled(enabled: boolean): void {
  localStorage.setItem(NOTIFICATION_KEY, String(enabled));
  if (enabled) {
    scheduleReminder();
  }
}

export function getNotificationTime(): string {
  return localStorage.getItem(NOTIFICATION_TIME_KEY) || '20:00';
}

export function setNotificationTime(time: string): void {
  localStorage.setItem(NOTIFICATION_TIME_KEY, time);
  if (isNotificationsEnabled()) {
    scheduleReminder();
  }
}

export function sendNotification(title: string, body: string): void {
  if (!isNotificationsSupported() || Notification.permission !== 'granted') return;

  try {
    new Notification(title, {
      body,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-96.png',
      tag: 'notbought-reminder',
    });
  } catch {
    // Service worker notifications would go here in production
  }
}

let reminderTimeout: ReturnType<typeof setTimeout> | null = null;

export function scheduleReminder(): void {
  if (reminderTimeout) {
    clearTimeout(reminderTimeout);
  }

  if (!isNotificationsEnabled()) return;

  const time = getNotificationTime();
  const [hours, minutes] = time.split(':').map(Number);

  const now = new Date();
  const target = new Date();
  target.setHours(hours, minutes, 0, 0);

  if (target <= now) {
    target.setDate(target.getDate() + 1);
  }

  const ms = target.getTime() - now.getTime();

  reminderTimeout = setTimeout(() => {
    sendNotification(
      'NotBought Reminder',
      'Did you resist any temptations today? Log your savings!'
    );
    // Schedule next day
    scheduleReminder();
  }, ms);
}
