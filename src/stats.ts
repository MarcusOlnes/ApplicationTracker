import { STATUSES } from "./types";
import type { ApplicationStatus, JobApplication } from "./types";

// --- Status groups ---------------------------------------------------------

export const PRE_APPLY_STATUSES: readonly ApplicationStatus[] = ["Planned"];

export const INTERVIEW_STATUSES: readonly ApplicationStatus[] = [
  "Interview 1",
  "Interview 2",
  "Technical Case",
  "Final Interview",
];

export const TERMINAL_STATUSES: readonly ApplicationStatus[] = [
  "Accepted",
  "Rejected",
  "Ghosted",
  "Withdrawn",
];

/** Statuses that mean the employer actually responded. */
export const RESPONSE_STATUSES: readonly ApplicationStatus[] = [
  "Screening",
  ...INTERVIEW_STATUSES,
  "Offer",
  "Accepted",
  "Rejected",
];

export const OFFER_STATUSES: readonly ApplicationStatus[] = ["Offer", "Accepted"];

export function statusIndex(status: ApplicationStatus): number {
  return STATUSES.indexOf(status);
}

/** True if the application's history ever touched one of the given statuses. */
export function everReached(
  app: JobApplication,
  statuses: readonly ApplicationStatus[],
): boolean {
  return app.statusHistory.some((entry) => statuses.includes(entry.status));
}

export function isSubmitted(app: JobApplication): boolean {
  return app.statusHistory.some((entry) => !PRE_APPLY_STATUSES.includes(entry.status));
}

export function isActive(app: JobApplication): boolean {
  return isSubmitted(app) && !TERMINAL_STATUSES.includes(app.status);
}

// --- Dashboard stats --------------------------------------------------------

export interface DashboardStats {
  total: number;
  active: number;
  interviews: number;
  offers: number;
  rejections: number;
  /** Offers accepted / offers received. Null when no offers yet. */
  acceptanceRate: number | null;
  /** Applications with any employer response / applications submitted. */
  responseRate: number | null;
  /** Mean days from applied date to first employer response. */
  avgDaysToResponse: number | null;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function daysToFirstResponse(app: JobApplication): number | null {
  if (app.appliedDate === null) return null;
  const appliedAt = Date.parse(`${app.appliedDate}T00:00:00Z`);
  if (Number.isNaN(appliedAt)) return null;
  const response = app.statusHistory.find((entry) =>
    RESPONSE_STATUSES.includes(entry.status),
  );
  if (response === undefined) return null;
  const respondedAt = Date.parse(response.changedAt);
  if (Number.isNaN(respondedAt) || respondedAt < appliedAt) return null;
  return (respondedAt - appliedAt) / DAY_MS;
}

export function computeStats(applications: JobApplication[]): DashboardStats {
  const submitted = applications.filter(isSubmitted);
  const offers = applications.filter((app) => everReached(app, OFFER_STATUSES));
  // An offer counts as accepted via the Accepted status or the explicit
  // offerResponse field — the form records either depending on how the user
  // logs it. Scoped to offers so the rate can never exceed 100%.
  const accepted = offers.filter(
    (app) => everReached(app, ["Accepted"]) || app.offerResponse === "Accepted",
  );
  const responded = submitted.filter((app) => everReached(app, RESPONSE_STATUSES));

  const responseDays = submitted
    .map(daysToFirstResponse)
    .filter((days): days is number => days !== null);

  return {
    total: applications.length,
    active: applications.filter(isActive).length,
    interviews: applications.filter((app) => everReached(app, INTERVIEW_STATUSES)).length,
    offers: offers.length,
    rejections: applications.filter((app) => everReached(app, ["Rejected"])).length,
    acceptanceRate: offers.length > 0 ? accepted.length / offers.length : null,
    responseRate: submitted.length > 0 ? responded.length / submitted.length : null,
    avgDaysToResponse:
      responseDays.length > 0
        ? responseDays.reduce((sum, days) => sum + days, 0) / responseDays.length
        : null,
  };
}

// --- Sankey flow data ---------------------------------------------------------

export interface SankeyData {
  nodes: { id: string }[];
  links: { source: string; target: string; value: number }[];
}

/**
 * Aggregate per-application stage transitions into Sankey nodes/links.
 * Each application contributes the distinct post-apply stages it ever reached,
 * ordered by the canonical pipeline (monotonically increasing status index),
 * which guarantees the graph is acyclic no matter what the stored history
 * looks like — a hard requirement of the Sankey layout. Node ids are always
 * fixed status names, never user-entered text.
 */
export function computeSankeyData(applications: JobApplication[]): SankeyData {
  // Interview rounds collapse into one "Interview" node — separate per-round
  // nodes add columns whose thin bands weave across the wide ones.
  const stageOf = (status: ApplicationStatus): string =>
    INTERVIEW_STATUSES.includes(status) ? "Interview" : status;
  const pipeline = (id: string): number =>
    id === "Interview" ? statusIndex("Interview 1") : statusIndex(id as ApplicationStatus);

  const counts = new Map<string, number>();
  for (const app of applications) {
    const stages: string[] = [
      ...new Set(
        app.statusHistory
          .map((entry) => entry.status)
          .filter((status) => !PRE_APPLY_STATUSES.includes(status))
          .map(stageOf),
      ),
    ].sort((a, b) => pipeline(a) - pipeline(b));
    if (app.offerResponse === "Declined" && stages[stages.length - 1] === "Offer") {
      stages.push("Declined");
    }
    for (let i = 1; i < stages.length; i++) {
      const key = `${stages[i - 1]}→${stages[i]}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  const nodes = new Set<string>();
  const links = [...counts].map(([key, value]) => {
    const [source, target] = key.split("→");
    nodes.add(source);
    nodes.add(target);
    return { source, target, value };
  });
  // Vertical order within each column (rendered with sort="input"): Rejected
  // at the very top so its wide band hugs the top edge, the pipeline through
  // the middle, offer outcomes below it, and Ghosted along the bottom. Links
  // are sorted the same way — nivo keeps links in input order at each node,
  // so without this bands exit at first-seen order and cross each other.
  const order = (id: string) => {
    if (id === "Rejected") return -1;
    if (id === "Declined") return statusIndex("Accepted") + 0.5;
    return pipeline(id);
  };
  links.sort((a, b) => order(a.target) - order(b.target) || order(a.source) - order(b.source));
  return {
    nodes: [...nodes].sort((a, b) => order(a) - order(b)).map((id) => ({ id })),
    links,
  };
}

// --- Display formatting -----------------------------------------------------

export function formatDate(isoDate: string | null): string {
  if (isoDate === null) return "—";
  const time = Date.parse(`${isoDate}T00:00:00`);
  if (Number.isNaN(time)) return "—";
  return new Date(time).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatPercent(ratio: number | null): string {
  if (ratio === null) return "—";
  return `${Math.round(ratio * 100)}%`;
}

export function formatDays(days: number | null): string {
  if (days === null) return "—";
  const rounded = Math.round(days * 10) / 10;
  return `${rounded} ${rounded === 1 ? "day" : "days"}`;
}
