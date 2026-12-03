import type { PermissionKey } from "@/lib/permissions";
import type { IconName } from "@/lib/icons";

export type NavItem = {
  label: string;
  href: string;
  /**
   * Icon name, resolved to a component by the sidebar. A component reference
   * cannot cross the server/client boundary — only the key travels.
   */
  icon: IconName;
  /** Item is hidden unless the user holds at least one of these. */
  permissions?: PermissionKey[];
  /** Key the layout uses to inject a live count badge. */
  badgeKey?:
    | "unreadMessages"
    | "pendingPolicies"
    | "openComplaints"
    | "pendingApplications"
    | "pendingRenewals"
    | "openAppeals";
};

export type NavSection = { title?: string; items: NavItem[] };

/** KOBAEC back-office navigation. */
export const ADMIN_NAV: NavSection[] = [
  {
    items: [
      { label: "Dashboard", href: "/admin", icon: "LayoutDashboard" },
      {
        label: "Member agencies",
        href: "/admin/members",
        icon: "Building2",
        permissions: ["members.view"],
      },
      {
        label: "Applications",
        href: "/admin/applications",
        icon: "FileCheck2",
        permissions: ["applications.view"],
        badgeKey: "pendingApplications",
      },
      {
        label: "Renewals",
        href: "/admin/renewals",
        icon: "CalendarClock",
        permissions: ["payments.view"],
        badgeKey: "pendingRenewals",
      },
      {
        label: "Finance",
        href: "/admin/finance",
        icon: "Wallet",
        permissions: ["finance.view"],
      },
    ],
  },
  {
    title: "Governance",
    items: [
      {
        label: "Policies",
        href: "/admin/policies",
        icon: "ScrollText",
        permissions: ["policies.view"],
      },
      {
        label: "Announcements",
        href: "/admin/announcements",
        icon: "Megaphone",
        permissions: ["announcements.view"],
      },
      {
        label: "Documents",
        href: "/admin/documents",
        icon: "FolderOpen",
        permissions: ["documents.view"],
      },
      {
        label: "Meetings",
        href: "/admin/meetings",
        icon: "CalendarDays",
        permissions: ["meetings.view"],
      },
      {
        label: "Voting",
        href: "/admin/votes",
        icon: "Vote",
        permissions: ["votes.view"],
      },
    ],
  },
  {
    title: "Compliance",
    items: [
      {
        label: "Complaints",
        href: "/admin/complaints",
        icon: "AlertOctagon",
        permissions: ["complaints.view.all"],
        badgeKey: "openComplaints",
      },
      {
        label: "Disciplinary",
        href: "/admin/disciplinary",
        icon: "ShieldAlert",
        permissions: ["disciplinary.view"],
        badgeKey: "openAppeals",
      },
    ],
  },
  {
    title: "Communication",
    items: [
      {
        label: "Messages",
        href: "/admin/messages",
        icon: "MessagesSquare",
        permissions: ["messages.send"],
        badgeKey: "unreadMessages",
      },
      {
        label: "Discussions",
        href: "/admin/discussions",
        icon: "MessageCircle",
        permissions: ["discussions.post"],
      },
    ],
  },
  {
    title: "Knowledge",
    items: [
      {
        label: "Universities",
        href: "/admin/universities",
        icon: "GraduationCap",
        permissions: ["universities.view"],
      },
      {
        label: "Visa knowledge",
        href: "/admin/visa",
        icon: "Plane",
        permissions: ["visa.view"],
      },
      {
        label: "Student register",
        href: "/admin/students",
        icon: "Users",
        permissions: ["members.view"],
      },
    ],
  },
  {
    title: "Administration",
    items: [
      {
        label: "Reports",
        href: "/admin/reports",
        icon: "BarChart3",
        permissions: ["reports.view"],
      },
      {
        label: "Users & roles",
        href: "/admin/users",
        icon: "Users",
        permissions: ["users.view"],
      },
      {
        label: "Executive committee",
        href: "/admin/executive",
        icon: "UserCog",
        permissions: ["executive.manage"],
      },
      {
        label: "Audit log",
        href: "/admin/audit",
        icon: "History",
        permissions: ["audit.view"],
      },
      {
        label: "Settings",
        href: "/admin/settings",
        icon: "Settings",
        permissions: ["settings.view"],
      },
    ],
  },
];

/** Member agency portal navigation grouped per redesign architecture. */
export const PORTAL_NAV: NavSection[] = [
  {
    title: "Agency",
    items: [
      { label: "Dashboard", href: "/portal", icon: "LayoutDashboard" },
      { label: "Agency profile", href: "/portal/agency", icon: "Building" },
      {
        label: "Staff accounts",
        href: "/portal/staff",
        icon: "Users",
        permissions: ["agency.staff.manage"],
      },
      {
        label: "Documents",
        href: "/portal/documents",
        icon: "FolderOpen",
        permissions: ["documents.view"],
      },
      { label: "Students", href: "/portal/students", icon: "Users" },
    ],
  },
  {
    title: "Membership",
    items: [
      { label: "Overview", href: "/portal/membership", icon: "BadgeCheck" },
      {
        label: "Renew membership",
        href: "/portal/membership/renew",
        icon: "CalendarClock",
        permissions: ["membership.renew"],
      },
      {
        label: "Certificate",
        href: "/portal/membership/certificate",
        icon: "BadgeCheck",
      },
    ],
  },
  {
    title: "Standards",
    items: [
      {
        label: "Policies",
        href: "/portal/policies",
        icon: "ScrollText",
        permissions: ["policies.view"],
        badgeKey: "pendingPolicies",
      },
      { label: "Compliance", href: "/portal/compliance", icon: "ShieldAlert" },
      { label: "Complaints", href: "/portal/complaints", icon: "AlertOctagon" },
    ],
  },
  {
    title: "Community",
    items: [
      {
        label: "Announcements",
        href: "/portal/announcements",
        icon: "Megaphone",
        permissions: ["announcements.view"],
      },
      { label: "Discussions", href: "/portal/discussions", icon: "MessageCircle" },
      { label: "Meetings", href: "/portal/meetings", icon: "CalendarDays" },
      { label: "Voting", href: "/portal/votes", icon: "Vote" },
      {
        label: "Messages",
        href: "/portal/messages",
        icon: "MessagesSquare",
        badgeKey: "unreadMessages",
      },
    ],
  },
  {
    title: "Resources",
    items: [
      { label: "Universities", href: "/portal/universities", icon: "GraduationCap" },
      { label: "Visa guides", href: "/portal/visa", icon: "Plane" },
    ],
  },
];

/** Public marketing navigation. */
export const PUBLIC_NAV = [
  { label: "Home", href: "/" },
  { label: "About", href: "/about" },
  { label: "Executive committee", href: "/executive-committee" },
  { label: "Members", href: "/members" },
  { label: "News", href: "/news" },
  { label: "Policies", href: "/policies" },
  { label: "Verify member", href: "/verify" },
  { label: "Contact", href: "/contact" },
] as const;

/** Strips items the user may not see. */
export function filterNav(
  sections: NavSection[],
  permissions: Set<string>,
): NavSection[] {
  return sections
    .map((section) => ({
      ...section,
      items: section.items.filter(
        (item) =>
          !item.permissions || item.permissions.some((p) => permissions.has(p)),
      ),
    }))
    .filter((section) => section.items.length > 0);
}

/** Adapts filtered navigation sections for kit PortalShell. */
export function toPortalShellGroups(
  sections: NavSection[],
  badges: Partial<Record<NonNullable<NavItem["badgeKey"]>, number>> = {},
) {
  return sections.map((section) => ({
    label: section.title ?? "Workspace",
    links: section.items.map((item) => ({
      href: item.href,
      label: item.label,
      badge: item.badgeKey ? badges[item.badgeKey] : undefined,
    })),
  }));
}
