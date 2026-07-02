import type { ApplicationStatus } from "./types";

const BADGE_CLASSES: Record<ApplicationStatus, string> = {
  Wishlist: "bg-slate-100 text-slate-600",
  Planned: "bg-slate-200 text-slate-700",
  Applied: "bg-blue-100 text-blue-800",
  Screening: "bg-cyan-100 text-cyan-800",
  "Interview 1": "bg-violet-100 text-violet-800",
  "Interview 2": "bg-violet-100 text-violet-800",
  "Technical Case": "bg-violet-100 text-violet-800",
  "Final Interview": "bg-violet-100 text-violet-800",
  Offer: "bg-amber-100 text-amber-800",
  Accepted: "bg-green-100 text-green-800",
  Rejected: "bg-red-100 text-red-800",
  Ghosted: "bg-slate-100 text-slate-500",
  Withdrawn: "bg-orange-100 text-orange-800",
};

export default function StatusBadge({ status }: { status: ApplicationStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${BADGE_CLASSES[status]}`}
    >
      {status}
    </span>
  );
}
