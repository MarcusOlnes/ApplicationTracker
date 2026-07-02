export const STATUSES = [
  "Wishlist",
  "Planned",
  "Applied",
  "Screening",
  "Interview 1",
  "Interview 2",
  "Technical Case",
  "Final Interview",
  "Offer",
  "Accepted",
  "Rejected",
  "Ghosted",
  "Withdrawn",
] as const;

export type ApplicationStatus = (typeof STATUSES)[number];

export type OfferResponse = "Accepted" | "Declined";

export interface StatusChange {
  status: ApplicationStatus;
  changedAt: string; // ISO timestamp
}

export interface JobApplication {
  id: string;
  company: string;
  position: string;
  deadline: string | null; // YYYY-MM-DD
  applicationLink: string | null;
  appliedDate: string | null; // YYYY-MM-DD
  status: ApplicationStatus;
  offerResponse: OfferResponse | null;
  notes: string;
  tags: string[];
  statusHistory: StatusChange[];
  createdAt: string; // ISO timestamp
  updatedAt: string; // ISO timestamp
}

export type ApplicationInput = Omit<
  JobApplication,
  "id" | "statusHistory" | "createdAt" | "updatedAt"
>;
