'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowUpRight, BellRing, Calendar, Check, CheckCheck, CheckCircle, FileText, Info, Plus, RefreshCw, Send, Settings, X } from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '@/components/layout/DashboardLayout';
import CreateNotificationModal from '@/components/forms/CreateNotificationModal';
import { authService } from '@/services/auth';
import { notificationService, type NotificationData } from '@/services/notification';
import styles from './notifications.module.css';

type Filter = 'all' | 'unread' | 'important';

const icons: Record<NotificationData['type'], typeof Info> = {
  success: CheckCircle, warning: AlertCircle, error: AlertCircle, task: FileText, meeting: Calendar, system: Settings, info: Info,
};

const isToday = (value: string) => new Date(value).toDateString() === new Date().toDateString();

export default function NotificationsPage() {
  const roles = authService.getUserFromToken()?.roles ?? [];
  const canCreate = roles.some(role => role === 'Admin' || role === 'ProjectManager' || role === 'Client');
  const [notifications, setNotifications] = useState<NotificationData[]>([]);
  const [filter, setFilter] = useState<Filter>('all');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    setLoadError('');
    try {
      const response = await notificationService.getNotifications(false, 100);
      setNotifications(response.notifications);
      notificationService.cacheNotifications(response.notifications);
      return true;
    } catch {
      const cached = notificationService.getCachedNotifications();
      setNotifications(cached);
      setLoadError(cached.length ? 'Live notifications are unavailable, so you are seeing saved ones.' : 'Could not load notifications.');
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    return notificationService.subscribeToUpdates(incoming => {
      setNotifications(current => [incoming, ...current]);
      toast.success(incoming.title);
    });
  }, [load]);

  async function refresh() {
    setRefreshing(true);
    if (await load()) toast.success('Up to date');
    setRefreshing(false);
  }

  async function markRead(id: string) {
    try {
      await notificationService.markAsRead(id);
      setNotifications(current => current.map(item => item.id === id ? { ...item, isRead: true } : item));
    } catch { toast.error('Could not mark it as read'); }
  }

  async function markAllRead() {
    try {
      await notificationService.markAllAsRead();
      setNotifications(current => current.map(item => ({ ...item, isRead: true })));
      toast.success('All caught up');
    } catch { toast.error('Could not mark everything as read'); }
  }

  async function dismiss(id: string) {
    try {
      await notificationService.dismissNotification(id);
      setNotifications(current => current.filter(item => item.id !== id));
    } catch { toast.error('Could not dismiss it'); }
  }

  async function sendTest() {
    try {
      const sent = await notificationService.createTestNotification({
        title: 'Test notification', message: 'This is how a HiCaptain update looks.', type: 'info', category: 'test', priority: 'normal',
      });
      setNotifications(current => [sent, ...current]);
    } catch { toast.error('Could not send a test notification'); }
  }

  const unread = notifications.filter(item => !item.isRead).length;
  const important = notifications.filter(item => item.priority === 'high').length;
  const groups = useMemo(() => {
    const visible = notifications.filter(item => filter === 'unread' ? !item.isRead : filter === 'important' ? item.priority === 'high' : true);
    return [
      { label: 'Today', items: visible.filter(item => isToday(item.createdAt)) },
      { label: 'Earlier', items: visible.filter(item => !isToday(item.createdAt)) },
    ].filter(group => group.items.length);
  }, [notifications, filter]);

  const tabs: { id: Filter; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: notifications.length },
    { id: 'unread', label: 'Unread', count: unread },
    { id: 'important', label: 'Important', count: important },
  ];

  return <DashboardLayout><div className={styles.page}>
    <header className={styles.heading}>
      <div>
        <span className={styles.kicker}>STAY IN THE LOOP</span>
        <h1>Notifications</h1>
        <p>{unread ? `${unread} unread update${unread === 1 ? '' : 's'} across your projects.` : 'You are all caught up.'}</p>
      </div>
      <div className={styles.actions}>
        {canCreate && <button type="button" className={styles.primary} onClick={() => setCreating(true)}><Plus size={16} /> New notification</button>}
        <button type="button" onClick={() => void refresh()} disabled={refreshing} aria-label="Refresh notifications"><RefreshCw size={15} className={refreshing ? styles.spin : ''} /> Refresh</button>
        {unread > 0 && <button type="button" onClick={() => void markAllRead()}><CheckCheck size={15} /> Mark all read</button>}
        <button type="button" onClick={() => void sendTest()}><Send size={15} /> Send a test</button>
      </div>
    </header>

    <div className={styles.tabs} role="tablist" aria-label="Filter notifications">
      {tabs.map(tab => <button key={tab.id} type="button" role="tab" aria-selected={filter === tab.id} className={filter === tab.id ? styles.activeTab : ''} onClick={() => setFilter(tab.id)}>
        {tab.label}<span>{tab.count}</span>
      </button>)}
    </div>

    {loadError && <div className={styles.error} role="alert">{loadError} <button type="button" onClick={() => void refresh()}>Try again</button></div>}

    {loading ? <div className={styles.skeletons} aria-label="Loading notifications">{[0, 1, 2].map(key => <div key={key} className={styles.skeleton} />)}</div>
      : !groups.length ? <div className={styles.empty}>
        <span><BellRing size={26} /></span>
        <h2>{filter === 'all' ? 'Nothing here yet' : `No ${filter} notifications`}</h2>
        <p>Task changes, meetings and approvals from your AI teammates will show up here.</p>
      </div>
      : groups.map(group => <section key={group.label} className={styles.group} aria-label={group.label}>
        <h2>{group.label}</h2>
        <ul>
          {group.items.map(item => {
            const Icon = icons[item.type] ?? Info;
            return <li key={item.id} className={`${styles.item} ${item.isRead ? '' : styles.unread}`}>
              <span className={`${styles.icon} ${styles[`type-${item.type}`] ?? ''}`} aria-hidden="true"><Icon size={18} /></span>
              <div className={styles.body}>
                <div className={styles.titleRow}>
                  <strong>{item.title}</strong>
                  {item.priority === 'high' && <span className={styles.badge}>Important</span>}
                </div>
                <p>{item.message}</p>
                <small>{notificationService.formatTimeAgo(item.createdAt)}{item.category ? ` · ${item.category}` : ''}</small>
              </div>
              <div className={styles.itemActions}>
                {item.actionUrl?.startsWith('/') && <Link href={item.actionUrl} aria-label={`Open ${item.title}`}><ArrowUpRight size={16} /></Link>}
                {!item.isRead && <button type="button" onClick={() => void markRead(item.id)} aria-label={`Mark ${item.title} as read`}><Check size={16} /></button>}
                <button type="button" onClick={() => void dismiss(item.id)} aria-label={`Dismiss ${item.title}`}><X size={16} /></button>
              </div>
            </li>;
          })}
        </ul>
      </section>)}

    {creating && <CreateNotificationModal isOpen={creating} onClose={() => setCreating(false)} onNotificationCreated={() => { setCreating(false); void load(); }} />}
  </div></DashboardLayout>;
}
