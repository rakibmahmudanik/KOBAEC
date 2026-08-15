"use client";

import Link from "next/link";
import { Bell, LogOut, User as UserIcon, Settings, Check } from "lucide-react";
import { signOut } from "next-auth/react";

import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { initials, relativeTime, humanizeEnum } from "@/lib/utils";

export type NotificationItem = {
  id: string;
  title: string;
  body: string | null;
  actionUrl: string | null;
  createdAt: Date | string;
  readAt: Date | string | null;
};

export function Topbar({
  user,
  notifications,
  unreadCount,
  settingsHref,
  children,
}: {
  user: { name: string; email: string; avatarUrl: string | null; systemRole: string };
  notifications: NotificationItem[];
  unreadCount: number;
  settingsHref: string;
  /** Slot for a page-level control such as global search. */
  children?: React.ReactNode;
}) {
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-border bg-card/95 px-4 backdrop-blur lg:px-6">
      <div className="min-w-0 flex-1">{children}</div>

      <NotificationDropdown notifications={notifications} unreadCount={unreadCount} />

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="flex items-center gap-2 rounded-full p-0.5 transition-colors hover:bg-accent"
            aria-label="Account menu"
          >
            <Avatar className="size-8">
              {user.avatarUrl && <AvatarImage src={user.avatarUrl} alt="" />}
              <AvatarFallback>{initials(user.name)}</AvatarFallback>
            </Avatar>
          </button>
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end" className="w-60">
          <div className="px-2.5 py-2">
            <p className="truncate text-sm font-medium">{user.name}</p>
            <p className="truncate text-xs text-muted-foreground">{user.email}</p>
            <Badge variant="secondary" className="mt-1.5">
              {humanizeEnum(user.systemRole)}
            </Badge>
          </div>

          <DropdownMenuSeparator />

          <DropdownMenuItem asChild>
            <Link href="/account">
              <UserIcon />
              My account
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href={settingsHref}>
              <Settings />
              Settings
            </Link>
          </DropdownMenuItem>

          <DropdownMenuSeparator />

          <DropdownMenuItem destructive onSelect={() => void signOut({ callbackUrl: "/" })}>
            <LogOut />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  );
}

function NotificationDropdown({
  notifications,
  unreadCount,
}: {
  notifications: NotificationItem[];
  unreadCount: number;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={
          unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"
        }>
          <Bell className="size-4" />
          {unreadCount > 0 && (
            <span className="absolute right-1 top-1 flex size-4 items-center justify-center rounded-full bg-destructive text-[9px] font-bold text-destructive-foreground">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between px-3 py-2.5">
          <DropdownMenuLabel className="p-0 text-sm text-foreground">
            Notifications
          </DropdownMenuLabel>
          {unreadCount > 0 && (
            <form action="/api/notifications/read-all" method="post">
              <button
                type="submit"
                className="flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                <Check className="size-3" />
                Mark all read
              </button>
            </form>
          )}
        </div>

        <DropdownMenuSeparator className="m-0" />

        {notifications.length === 0 ? (
          <p className="px-3 py-8 text-center text-sm text-muted-foreground">
            You are all caught up.
          </p>
        ) : (
          <ul className="max-h-96 overflow-y-auto">
            {notifications.map((n) => (
              <li key={n.id}>
                <Link
                  href={n.actionUrl ?? "#"}
                  className="flex gap-2.5 border-b border-border px-3 py-2.5 last:border-0 hover:bg-accent"
                >
                  <span
                    className={
                      n.readAt
                        ? "mt-1.5 size-1.5 shrink-0 rounded-full bg-transparent"
                        : "mt-1.5 size-1.5 shrink-0 rounded-full bg-primary"
                    }
                    aria-hidden="true"
                  />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium leading-snug">{n.title}</span>
                    {n.body && (
                      <span className="mt-0.5 line-clamp-2 block text-xs text-muted-foreground">
                        {n.body}
                      </span>
                    )}
                    <span className="mt-1 block text-[11px] text-muted-foreground">
                      {relativeTime(n.createdAt)}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}

        <DropdownMenuSeparator className="m-0" />
        <Link
          href="/notifications"
          className="block px-3 py-2.5 text-center text-xs font-medium text-primary hover:underline"
        >
          View all notifications
        </Link>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
