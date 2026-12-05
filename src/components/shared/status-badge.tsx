import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  Ban,
  FileSearch,
  ShieldCheck,
  CircleDot,
} from "lucide-react";

import type { Tone as DsTone } from "@/components/ds/badge";
import { Badge } from "@/components/ui/badge";
import { cn, humanizeEnum } from "@/lib/utils";

type Tone = DsTone;

/**
 * Single source of truth for how every workflow state is coloured and worded
 * across the platform. One map means a SUSPENDED agency looks identical on
 * the public verification page, the admin table and the member dashboard.
 */
const STATUS_MAP: Record<string, { tone: Tone; label?: string; icon?: React.ElementType }> = {
  // Agency / membership
  ACTIVE: { tone: "success", icon: CheckCircle2 },
  PENDING: { tone: "warning", icon: Clock },
  SUSPENDED: { tone: "danger", icon: Ban },
  TERMINATED: { tone: "danger", icon: XCircle },
  EXPIRED: { tone: "neutral", icon: XCircle },
  RENEWAL_DUE: { tone: "warning", label: "Renewal due", icon: Clock },
  RENEWAL_PENDING: { tone: "info", label: "Renewal pending", icon: Clock },

  // Good standing
  GOOD_STANDING: { tone: "success", label: "Good standing", icon: ShieldCheck },
  ATTENTION_REQUIRED: { tone: "warning", label: "Attention required", icon: AlertTriangle },
  UNDER_REVIEW: { tone: "info", label: "Under review", icon: FileSearch },

  // Applications
  DRAFT: { tone: "neutral", icon: CircleDot },
  SUBMITTED: { tone: "info", icon: Clock },
  DOCUMENTS_REQUIRED: { tone: "warning", label: "Documents required", icon: AlertTriangle },
  INTERVIEW_REQUIRED: { tone: "warning", label: "Interview required", icon: Clock },
  EXECUTIVE_REVIEW: { tone: "info", label: "Executive review", icon: FileSearch },
  APPROVED: { tone: "success", icon: CheckCircle2 },
  REJECTED: { tone: "danger", icon: XCircle },
  WITHDRAWN: { tone: "neutral", icon: XCircle },

  // Documents
  PENDING_REVIEW: { tone: "warning", label: "Pending review", icon: Clock },
  VERIFIED: { tone: "success", icon: CheckCircle2 },

  // Policies
  PUBLISHED: { tone: "success", icon: CheckCircle2 },
  SUPERSEDED: { tone: "neutral" },
  ARCHIVED: { tone: "neutral" },

  // Announcement priority
  URGENT: { tone: "danger", icon: AlertTriangle },
  IMPORTANT: { tone: "warning" },
  GENERAL: { tone: "info" },
  INFORMATION: { tone: "neutral" },

  // Complaints
  EVIDENCE_REQUESTED: { tone: "warning", label: "Evidence requested" },
  INVESTIGATION: { tone: "info" },
  HEARING: { tone: "info" },
  DECISION_PENDING: { tone: "warning", label: "Decision pending" },
  RESOLVED: { tone: "success", icon: CheckCircle2 },
  CLOSED: { tone: "neutral" },
  DISMISSED: { tone: "neutral" },

  // Severity
  LOW: { tone: "neutral" },
  MEDIUM: { tone: "info" },
  HIGH: { tone: "warning" },
  CRITICAL: { tone: "danger", icon: AlertTriangle },

  // Disciplinary
  NOTICE: { tone: "info" },
  FIRST_WARNING: { tone: "warning", label: "First warning" },
  FINAL_WARNING: { tone: "danger", label: "Final warning" },
  TEMPORARY_SUSPENSION: { tone: "danger", label: "Temporary suspension" },
  MEMBERSHIP_TERMINATION: { tone: "danger", label: "Termination" },
  APPEALED: { tone: "info" },
  OVERTURNED: { tone: "success" },
  SERVED: { tone: "neutral" },

  // Meetings & votes
  SCHEDULED: { tone: "info", icon: Clock },
  IN_PROGRESS: { tone: "warning", label: "In progress" },
  COMPLETED: { tone: "success", icon: CheckCircle2 },
  CANCELLED: { tone: "neutral" },
  POSTPONED: { tone: "warning" },
  OPEN: { tone: "success", icon: CircleDot },
  ATTENDING: { tone: "success" },
  NOT_ATTENDING: { tone: "neutral", label: "Not attending" },
  MAYBE: { tone: "warning" },
  NO_RESPONSE: { tone: "neutral", label: "No response" },

  // Payments
  PAID: { tone: "success", icon: CheckCircle2 },
  UNPAID: { tone: "danger" },
  REFUNDED: { tone: "neutral" },
};

export function getStatusPresentation(status: string | null | undefined): {
  label: string;
  tone: Tone;
} {
  if (!status) return { label: "—", tone: "neutral" };
  const config = STATUS_MAP[status] ?? { tone: "neutral" as Tone };
  return {
    label: config.label ?? humanizeEnum(status),
    tone: config.tone,
  };
}

export function StatusBadge({
  status,
  showIcon = true,
  className,
}: {
  status: string | null | undefined;
  showIcon?: boolean;
  className?: string;
}) {
  if (!status) return <Badge variant="neutral">—</Badge>;

  const config = STATUS_MAP[status] ?? { tone: "neutral" as Tone };
  const Icon = config.icon;

  return (
    <Badge variant={config.tone} className={cn(className)}>
      {showIcon && Icon && <Icon className="size-3" aria-hidden="true" />}
      {config.label ?? humanizeEnum(status)}
    </Badge>
  );
}

/** Compact yes/no pill used for the good-standing column. */
export function BooleanBadge({
  value,
  trueLabel = "Yes",
  falseLabel = "No",
}: {
  value: boolean;
  trueLabel?: string;
  falseLabel?: string;
}) {
  return (
    <Badge variant={value ? "success" : "danger"}>
      {value ? (
        <CheckCircle2 className="size-3" aria-hidden="true" />
      ) : (
        <XCircle className="size-3" aria-hidden="true" />
      )}
      {value ? trueLabel : falseLabel}
    </Badge>
  );
}
