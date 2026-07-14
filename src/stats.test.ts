import { describe, expect, it } from "vitest";
import type { JobApplication, StatusChange } from "./types";
import { computeSankeyData, computeStats } from "./stats";

let counter = 0;

function makeApp(
  history: StatusChange[],
  overrides: Partial<JobApplication> = {},
): JobApplication {
  counter += 1;
  const current = history[history.length - 1];
  return {
    id: `00000000-0000-4000-8000-${String(counter).padStart(12, "0")}`,
    company: `Company ${counter}`,
    position: "Dev",
    deadline: null,
    applicationLink: null,
    appliedDate: null,
    status: current.status,
    offerResponse: null,
    notes: "",
    tags: [],
    statusHistory: history,
    createdAt: history[0].changedAt,
    updatedAt: current.changedAt,
    ...overrides,
  };
}

describe("computeStats", () => {
  it("returns nulls and zeros for an empty list", () => {
    const stats = computeStats([]);
    expect(stats.total).toBe(0);
    expect(stats.acceptanceRate).toBeNull();
    expect(stats.responseRate).toBeNull();
    expect(stats.avgDaysToResponse).toBeNull();
  });

  it("computes the full scenario correctly", () => {
    const apps = [
      // Applied → Interview 1: active, interviewed, responded in 4 days
      makeApp(
        [
          { status: "Applied", changedAt: "2026-06-01T10:00:00Z" },
          { status: "Interview 1", changedAt: "2026-06-05T10:00:00Z" },
        ],
        { appliedDate: "2026-06-01" },
      ),
      // Applied → Screening → Offer: active, offer, responded in 3 days
      makeApp(
        [
          { status: "Applied", changedAt: "2026-05-01T09:00:00Z" },
          { status: "Screening", changedAt: "2026-05-04T09:00:00Z" },
          { status: "Offer", changedAt: "2026-05-20T09:00:00Z" },
        ],
        { appliedDate: "2026-05-01" },
      ),
      // Applied → Rejected: not active, no interview, rejection
      makeApp([
        { status: "Applied", changedAt: "2026-04-01T09:00:00Z" },
        { status: "Rejected", changedAt: "2026-04-10T09:00:00Z" },
      ]),
      // Planned only: not submitted, not active
      makeApp([{ status: "Planned", changedAt: "2026-06-10T09:00:00Z" }]),
      // Applied → Ghosted: submitted but no employer response
      makeApp([
        { status: "Applied", changedAt: "2026-03-01T09:00:00Z" },
        { status: "Ghosted", changedAt: "2026-04-15T09:00:00Z" },
      ]),
    ];

    const stats = computeStats(apps);
    expect(stats.total).toBe(5);
    expect(stats.active).toBe(2);
    expect(stats.interviews).toBe(1);
    expect(stats.offers).toBe(1);
    expect(stats.rejections).toBe(1);
    // 1 offer, 0 accepted
    expect(stats.acceptanceRate).toBe(0);
    // 4 submitted, 3 with a response (ghosted doesn't count)
    expect(stats.responseRate).toBe(3 / 4);
    // Only the two apps with appliedDate count; times are fractional days
    // from midnight UTC: (4 + 10/24 + 3 + 9/24) / 2
    expect(stats.avgDaysToResponse).toBeCloseTo((4 + 10 / 24 + 3 + 9 / 24) / 2, 5);
  });

  it("counts accepted offers in the acceptance rate", () => {
    const apps = [
      makeApp([
        { status: "Applied", changedAt: "2026-05-01T09:00:00Z" },
        { status: "Offer", changedAt: "2026-05-10T09:00:00Z" },
        { status: "Accepted", changedAt: "2026-05-12T09:00:00Z" },
      ]),
      makeApp([
        { status: "Applied", changedAt: "2026-05-01T09:00:00Z" },
        { status: "Offer", changedAt: "2026-05-15T09:00:00Z" },
      ]),
    ];
    expect(computeStats(apps).acceptanceRate).toBe(0.5);
  });
});

describe("computeSankeyData", () => {
  it("returns no nodes or links for an empty list", () => {
    expect(computeSankeyData([])).toEqual({ nodes: [], links: [] });
  });

  it("aggregates transitions across applications", () => {
    const apps = [
      makeApp([
        { status: "Applied", changedAt: "2026-05-01T09:00:00Z" },
        { status: "Rejected", changedAt: "2026-05-10T09:00:00Z" },
      ]),
      makeApp([
        { status: "Applied", changedAt: "2026-05-02T09:00:00Z" },
        { status: "Rejected", changedAt: "2026-05-12T09:00:00Z" },
      ]),
      makeApp([
        { status: "Applied", changedAt: "2026-05-03T09:00:00Z" },
        { status: "Interview 1", changedAt: "2026-05-15T09:00:00Z" },
      ]),
    ];
    const { nodes, links } = computeSankeyData(apps);
    expect(nodes.map((n) => n.id).sort()).toEqual(["Applied", "Interview", "Rejected"]);
    expect(links).toContainEqual({ source: "Applied", target: "Rejected", value: 2 });
    expect(links).toContainEqual({ source: "Applied", target: "Interview", value: 1 });
  });

  it("collapses interview rounds into a single Interview node", () => {
    const apps = [
      makeApp([
        { status: "Applied", changedAt: "2026-05-01T09:00:00Z" },
        { status: "Interview 1", changedAt: "2026-05-08T09:00:00Z" },
        { status: "Interview 2", changedAt: "2026-05-15T09:00:00Z" },
        { status: "Technical Case", changedAt: "2026-05-20T09:00:00Z" },
        { status: "Offer", changedAt: "2026-05-25T09:00:00Z" },
      ]),
    ];
    expect(computeSankeyData(apps).links).toEqual([
      { source: "Applied", target: "Interview", value: 1 },
      { source: "Interview", target: "Offer", value: 1 },
    ]);
  });

  it("orders stages canonically and ignores pre-apply and repeated statuses", () => {
    // History stored out of order and with a repeat; Planned must not appear.
    const apps = [
      makeApp([
        { status: "Planned", changedAt: "2026-04-01T09:00:00Z" },
        { status: "Interview 1", changedAt: "2026-05-10T09:00:00Z" },
        { status: "Applied", changedAt: "2026-05-01T09:00:00Z" },
        { status: "Interview 1", changedAt: "2026-05-12T09:00:00Z" },
      ]),
    ];
    expect(computeSankeyData(apps).links).toEqual([
      { source: "Applied", target: "Interview", value: 1 },
    ]);
  });

  it("adds a Declined node only when an offer was declined", () => {
    const declined = makeApp(
      [
        { status: "Applied", changedAt: "2026-05-01T09:00:00Z" },
        { status: "Offer", changedAt: "2026-05-10T09:00:00Z" },
      ],
      { offerResponse: "Declined" },
    );
    const accepted = makeApp([
      { status: "Applied", changedAt: "2026-05-01T09:00:00Z" },
      { status: "Offer", changedAt: "2026-05-10T09:00:00Z" },
      { status: "Accepted", changedAt: "2026-05-12T09:00:00Z" },
    ]);
    const { links } = computeSankeyData([declined, accepted]);
    expect(links).toContainEqual({ source: "Offer", target: "Declined", value: 1 });
    expect(links).toContainEqual({ source: "Offer", target: "Accepted", value: 1 });
    // The accepted app must not also flow to Declined.
    expect(links.filter((l) => l.target === "Declined")).toHaveLength(1);
  });
});
