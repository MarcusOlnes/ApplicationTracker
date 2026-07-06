import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useApplications } from "./store";
import { computeStats, formatDate, formatDays, formatPercent } from "./stats";
import StatusBadge from "./StatusBadge";
import Sankey from "./Sankey";

function StatTile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="text-sm text-slate-500">{label}</div>
      <div className="mt-1 text-2xl font-semibold text-slate-900">{value}</div>
      {hint !== undefined && <div className="mt-1 text-xs text-slate-400">{hint}</div>}
    </div>
  );
}

export default function Dashboard() {
  const applications = useApplications();
  const stats = useMemo(() => computeStats(applications), [applications]);
  const recent = applications.slice(0, 5);

  if (applications.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
        <h1 className="text-xl font-semibold">Welcome to Application Tracker</h1>
        <p className="mt-2 text-sm text-slate-500">
          Track your job applications and see how your search is going.
        </p>
        <Link
          to="/applications"
          className="mt-6 inline-block rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
        >
          Add your first application
        </Link>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>

      <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatTile label="Total applications" value={String(stats.total)} />
        <StatTile label="Active" value={String(stats.active)} hint="Submitted, still in play" />
        <StatTile
          label="Interviews"
          value={String(stats.interviews)}
          hint="Reached any interview stage"
        />
        <StatTile label="Offers" value={String(stats.offers)} />
        <StatTile label="Rejections" value={String(stats.rejections)} />
        <StatTile
          label="Acceptance rate"
          value={formatPercent(stats.acceptanceRate)}
          hint="Offers accepted / received"
        />
        <StatTile
          label="Response rate"
          value={formatPercent(stats.responseRate)}
          hint="Responses / submitted"
        />
        <StatTile
          label="Avg time to response"
          value={formatDays(stats.avgDaysToResponse)}
          hint="From applied date"
        />
      </div>

      <div className="mt-10">
        <h2 className="text-lg font-semibold">Application flow</h2>
        <p className="mt-1 text-sm text-slate-500">
          How your applications move between stages — hover a band for counts.
        </p>
        <div className="mt-3">
          <Sankey applications={applications} />
        </div>
      </div>

      <div className="mt-10">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-semibold">Recent applications</h2>
          <Link to="/applications" className="text-sm text-slate-500 hover:text-slate-900">
            View all →
          </Link>
        </div>
        <ul className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
          {recent.map((app) => (
            <li key={app.id} className="flex items-center justify-between gap-4 px-4 py-3">
              <div className="min-w-0">
                <div className="truncate text-sm font-medium text-slate-900">
                  {app.company}
                  <span className="font-normal text-slate-500"> — {app.position}</span>
                </div>
                <div className="text-xs text-slate-400">
                  Applied {formatDate(app.appliedDate)}
                </div>
              </div>
              <StatusBadge status={app.status} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
