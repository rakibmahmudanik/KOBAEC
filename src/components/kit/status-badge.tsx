import { cn } from "./cn";

export const tones = {
  success: "bg-success-soft text-success-ink",
  warning: "bg-warning-soft text-warning-ink",
  danger: "bg-danger-soft text-danger-ink",
  info: "bg-info-soft text-info-ink",
  neutral: "bg-muted text-muted-foreground",
} as const;
export type Tone = keyof typeof tones;

// Aligned with enum keys in prisma/schema.prisma and src/components/shared/status-badge.tsx.
const statusConfig: Record<string, { tone: Tone; label?: string }> = {
  // Agency / membership
  ACTIVE: { tone: "success" },
  PENDING: { tone: "warning" },
  SUSPENDED: { tone: "danger" },
  TERMINATED: { tone: "danger" },
  EXPIRED: { tone: "neutral" },
  RENEWAL_DUE: { tone: "warning", label: "Renewal due" },
  RENEWAL_PENDING: { tone: "info", label: "Renewal pending" },

  // Membership types
  GENERAL: { tone: "info" },
  ASSOCIATE: { tone: "neutral" },
  FOUNDING: { tone: "info" },
  HONORARY: { tone: "neutral" },

  // Good standing
  GOOD_STANDING: { tone: "success", label: "Good standing" },
  ATTENTION_REQUIRED: { tone: "warning", label: "Attention required" },
  UNDER_REVIEW: { tone: "info", label: "Under review" },

  // Applications
  DRAFT: { tone: "neutral" },
  SUBMITTED: { tone: "info" },
  DOCUMENTS_REQUIRED: { tone: "warning", label: "Documents required" },
  INTERVIEW_REQUIRED: { tone: "warning", label: "Interview required" },
  EXECUTIVE_REVIEW: { tone: "info", label: "Executive review" },
  APPROVED: { tone: "success" },
  REJECTED: { tone: "danger" },
  WITHDRAWN: { tone: "neutral" },

  // Documents
  PENDING_REVIEW: { tone: "warning", label: "Pending review" },
  VERIFIED: { tone: "success" },

  // Policies
  PUBLISHED: { tone: "success" },
  SUPERSEDED: { tone: "neutral" },
  ARCHIVED: { tone: "neutral" },

  // Announcement priority
  URGENT: { tone: "danger" },
  IMPORTANT: { tone: "warning" },
  INFORMATION: { tone: "neutral" },

  // Complaints
  EVIDENCE_REQUESTED: { tone: "warning", label: "Evidence requested" },
  INVESTIGATION: { tone: "info" },
  HEARING: { tone: "info" },
  DECISION_PENDING: { tone: "warning", label: "Decision pending" },
  RESOLVED: { tone: "success" },
  CLOSED: { tone: "neutral" },
  DISMISSED: { tone: "neutral" },

  // Severity
  LOW: { tone: "neutral" },
  MEDIUM: { tone: "info" },
  HIGH: { tone: "warning" },
  CRITICAL: { tone: "danger" },

  // Disciplinary & appeals
  NOTICE: { tone: "info" },
  FIRST_WARNING: { tone: "warning", label: "First warning" },
  FINAL_WARNING: { tone: "danger", label: "Final warning" },
  TEMPORARY_SUSPENSION: { tone: "danger", label: "Temporary suspension" },
  MEMBERSHIP_TERMINATION: { tone: "danger", label: "Termination" },
  APPEALED: { tone: "info" },
  OVERTURNED: { tone: "success" },
  SERVED: { tone: "neutral" },
  HEARING_SCHEDULED: { tone: "info", label: "Hearing scheduled" },

  // Meetings, votes & RSVPs
  SCHEDULED: { tone: "info" },
  IN_PROGRESS: { tone: "warning", label: "In progress" },
  COMPLETED: { tone: "success" },
  CANCELLED: { tone: "neutral" },
  POSTPONED: { tone: "warning" },
  OPEN: { tone: "success" },
  ATTENDING: { tone: "success" },
  NOT_ATTENDING: { tone: "neutral", label: "Not attending" },
  MAYBE: { tone: "warning" },
  NO_RESPONSE: { tone: "neutral", label: "No response" },

  // Payments
  PAID: { tone: "success" },
  UNPAID: { tone: "danger" },
  REFUNDED: { tone: "neutral" },
  NOT_SUBMITTED: { tone: "neutral", label: "Not submitted" },
};

export function StatusBadge({ status, label }: { status: string | null | undefined; label?: string }) {
  if (!status) {
    return (
      <span className={cn("inline-flex items-center rounded-sm px-2 py-0.5 text-caption font-medium", tones.neutral)}>
        {label ?? "—"}
      </span>
    );
  }
  const config = statusConfig[status];
  const text = label ?? config?.label ?? status.charAt(0) + status.slice(1).toLowerCase().replaceAll("_", " ");
  return (
    <span className={cn("inline-flex items-center rounded-sm px-2 py-0.5 text-caption font-medium", tones[config?.tone ?? "neutral"])}>
      {text}
    </span>
  );
}
