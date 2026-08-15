import {
  AlertOctagon,
  BadgeCheck,
  BarChart3,
  Building,
  Building2,
  CalendarClock,
  CalendarDays,
  FileCheck2,
  FolderOpen,
  GraduationCap,
  History,
  LayoutDashboard,
  Megaphone,
  MessageCircle,
  MessagesSquare,
  Plane,
  ScrollText,
  Settings,
  ShieldAlert,
  UserCog,
  Users,
  Vote,
  Wallet,
} from "lucide-react";

/**
 * Navigation icon registry.
 *
 * A React component cannot be serialised across the server/client boundary —
 * passing one as a prop from a Server Component to a Client Component throws
 * "Functions cannot be passed directly to Client Components", and only in a
 * production build, which makes it an easy one to ship by accident.
 *
 * So `navigation.ts` carries icon *names* (plain strings, trivially
 * serialisable) and the client-side sidebar resolves them here.
 */
export const NAV_ICONS = {
  AlertOctagon,
  BadgeCheck,
  BarChart3,
  Building,
  Building2,
  CalendarClock,
  CalendarDays,
  FileCheck2,
  FolderOpen,
  GraduationCap,
  History,
  LayoutDashboard,
  Megaphone,
  MessageCircle,
  MessagesSquare,
  Plane,
  ScrollText,
  Settings,
  ShieldAlert,
  UserCog,
  Users,
  Vote,
  Wallet,
} as const;

export type IconName = keyof typeof NAV_ICONS;
