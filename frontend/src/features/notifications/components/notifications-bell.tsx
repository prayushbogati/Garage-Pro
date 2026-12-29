'use client';

import * as React from 'react';
import { Bell, BellOff, CheckCheck, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { BsDate } from '@/components/shared/bs-date';
import { Skeleton } from '@/components/shared/skeletons';
import { useToast } from '@/hooks/use-toast';
import { getErrorMessage, normaliseError } from '@/lib/api/errors';
import { cn } from '@/lib/utils';
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
  useUnreadNotificationCount,
} from '../api/hooks';
import {
  NOTIFICATIONS_MAX_LIMIT,
  NOTIFICATIONS_PAGE_SIZE,
  notificationTypeLabel,
  type NotificationItem,
} from '../schemas/notification';

export interface NotificationsBellProps {
  /** `light` sits on the admin header, `brand` on the red customer/mechanic header. */
  variant?: 'light' | 'brand';
}

export function NotificationsBell({ variant = 'light' }: NotificationsBellProps) {
  const [open, setOpen] = React.useState(false);
  const [limit, setLimit] = React.useState(NOTIFICATIONS_PAGE_SIZE);
  const { toast } = useToast();

  const unreadQuery = useUnreadNotificationCount();
  const notificationsQuery = useNotifications({ limit, enabled: open });
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();

  const unreadCount = unreadQuery.data?.count ?? 0;
  const capped = unreadQuery.data?.capped ?? false;
  const items = notificationsQuery.data?.data ?? [];
  const meta = notificationsQuery.data?.meta;
  const canLoadMore = Boolean(meta?.hasNext) && limit < NOTIFICATIONS_MAX_LIMIT && items.length > 0;

  const triggerClass =
    variant === 'brand'
      ? 'text-primary-foreground hover:bg-white/10 focus-visible:ring-primary-foreground/50'
      : 'text-foreground hover:bg-accent focus-visible:ring-ring/40';

  function showError(err: unknown, title: string) {
    const error = normaliseError(err);
    toast({
      title,
      description: getErrorMessage(error.code, error.message),
      variant: 'destructive',
    });
  }

  function handleRead(item: NotificationItem) {
    if (item.readAt || markRead.isPending) return;
    markRead.mutate(item.id, {
      onError: (err) => showError(err, 'Could not update notification'),
    });
  }

  function handleMarkAll() {
    if (unreadCount === 0 || markAll.isPending) return;
    markAll.mutate(undefined, {
      onError: (err) => showError(err, 'Could not mark notifications as read'),
    });
  }

  const badgeLabel = capped ? `${unreadCount}+` : String(unreadCount);

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setLimit(NOTIFICATIONS_PAGE_SIZE);
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={unreadCount > 0 ? `Notifications, ${badgeLabel} unread` : 'Notifications'}
          className={cn(
            'relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2',
            triggerClass
          )}
        >
          <Bell aria-hidden="true" className="h-5 w-5" strokeWidth={1.75} />
          {unreadCount > 0 && (
            <span
              aria-hidden="true"
              className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold leading-none text-destructive-foreground"
            >
              {capped ? '99+' : unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>
      </PopoverTrigger>

      <PopoverContent align="end" sideOffset={8} className="w-[360px] p-0">
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-foreground">Notifications</h2>
            {unreadCount > 0 && (
              <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-[11px] font-semibold leading-none text-destructive">
                {badgeLabel} unread
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={handleMarkAll}
            disabled={unreadCount === 0 || markAll.isPending}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-primary transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-40"
          >
            <CheckCheck aria-hidden="true" className="h-3.5 w-3.5" />
            Mark all as read
          </button>
        </div>

        {notificationsQuery.isPending ? (
          <div className="space-y-3 px-4 py-4" aria-label="Loading notifications">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="space-y-2">
                <Skeleton height="0.9rem" width="65%" />
                <Skeleton height="0.8rem" width="90%" />
              </div>
            ))}
          </div>
        ) : notificationsQuery.isError ? (
          <div className="flex flex-col items-center gap-3 px-4 py-8 text-center">
            <p className="text-sm text-muted-foreground">
              {getErrorMessage(
                normaliseError(notificationsQuery.error).code,
                'Could not load notifications.'
              )}
            </p>
            <Button variant="outline" size="sm" onClick={() => void notificationsQuery.refetch()}>
              <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
              Try Again
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
            <span
              aria-hidden="true"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-muted text-muted-foreground"
            >
              <BellOff className="h-4 w-4" />
            </span>
            <p className="text-sm font-semibold text-foreground">You&apos;re all caught up</p>
            <p className="text-xs text-muted-foreground">
              New updates about your requests, invoices and account will appear here.
            </p>
          </div>
        ) : (
          <>
            <ul className="max-h-[360px] overflow-y-auto">
              {items.map((item) => {
                const unread = !item.readAt;
                const pendingRead = markRead.isPending && markRead.variables === item.id;
                return (
                  <li key={item.id} className="border-b border-border/70 last:border-b-0">
                    <button
                      type="button"
                      onClick={() => handleRead(item)}
                      disabled={!unread || pendingRead}
                      className={cn(
                        'flex w-full items-start gap-3 px-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/40',
                        unread ? 'bg-accent/40 hover:bg-accent/70' : 'hover:bg-muted/50'
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          'mt-1.5 h-2 w-2 shrink-0 rounded-full',
                          unread ? 'bg-primary' : 'bg-transparent'
                        )}
                      />
                      <span className="min-w-0 flex-1 space-y-1">
                        <span className="flex items-center justify-between gap-2">
                          <span
                            className={cn(
                              'truncate text-xs font-semibold uppercase tracking-wide',
                              unread ? 'text-primary' : 'text-muted-foreground'
                            )}
                          >
                            {notificationTypeLabel(item.type)}
                          </span>
                          <span className="shrink-0 text-[11px] text-muted-foreground">
                            <BsDate date={item.createdAt} />
                          </span>
                        </span>
                        <span
                          className={cn(
                            'block text-sm leading-snug',
                            unread ? 'font-semibold text-foreground' : 'font-medium text-foreground'
                          )}
                        >
                          {item.title}
                        </span>
                        <span className="block text-xs leading-snug text-muted-foreground">
                          {item.body}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>

            {(canLoadMore || capped) && (
              <div className="border-t border-border px-4 py-2.5 text-center">
                {canLoadMore ? (
                  <button
                    type="button"
                    onClick={() =>
                      setLimit((current) => Math.min(current + 10, NOTIFICATIONS_MAX_LIMIT))
                    }
                    className="rounded-md px-3 py-1 text-xs font-semibold text-primary transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                  >
                    Load more
                  </button>
                ) : (
                  <span className="text-[11px] text-muted-foreground">
                    Showing the latest {NOTIFICATIONS_MAX_LIMIT} notifications
                  </span>
                )}
              </div>
            )}
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}
