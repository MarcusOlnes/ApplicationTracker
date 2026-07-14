import { useMemo, useState } from "react";
import { STATUSES } from "./types";
import type { ApplicationInput, ApplicationStatus, JobApplication } from "./types";
import { applicationStore, useApplications } from "./store";
import { formatDate, statusIndex } from "./stats";
import ApplicationForm from "./ApplicationForm";
import StatusBadge from "./StatusBadge";

type SortKey = "newest" | "oldest" | "deadline" | "applied" | "status";

const SORT_LABELS: Record<SortKey, string> = {
  newest: "Newest first",
  oldest: "Oldest first",
  deadline: "Deadline",
  applied: "Applied date",
  status: "Status",
};

const controlClass =
  "rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-slate-500 focus:outline-none";

function compareNullableDates(a: string | null, b: string | null): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1; // undated entries sink to the bottom
  if (b === null) return -1;
  return a.localeCompare(b);
}

export default function Applications() {
  const applications = useApplications();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | "all">("all");
  const [tagFilter, setTagFilter] = useState("all");
  const allTags = useMemo(
    () => [...new Set(applications.flatMap((app) => app.tags))].sort(),
    [applications],
  );
  const [sort, setSort] = useState<SortKey>("newest");
  const [appliedFrom, setAppliedFrom] = useState("");
  const [appliedTo, setAppliedTo] = useState("");
  const [editing, setEditing] = useState<JobApplication | "new" | null>(null);

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    const filtered = applications.filter((app) => {
      if (statusFilter !== "all" && app.status !== statusFilter) return false;
      if (tagFilter !== "all" && !app.tags.includes(tagFilter)) return false;
      if (
        query !== "" &&
        !app.company.toLowerCase().includes(query) &&
        !app.position.toLowerCase().includes(query)
      ) {
        return false;
      }
      if (appliedFrom !== "" && (app.appliedDate === null || app.appliedDate < appliedFrom)) {
        return false;
      }
      if (appliedTo !== "" && (app.appliedDate === null || app.appliedDate > appliedTo)) {
        return false;
      }
      return true;
    });
    const sorted = [...filtered];
    switch (sort) {
      case "newest":
        sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        break;
      case "oldest":
        sorted.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
        break;
      case "deadline":
        sorted.sort((a, b) => compareNullableDates(a.deadline, b.deadline));
        break;
      case "applied":
        sorted.sort((a, b) => compareNullableDates(a.appliedDate, b.appliedDate));
        break;
      case "status":
        sorted.sort((a, b) => statusIndex(a.status) - statusIndex(b.status));
        break;
    }
    return sorted;
  }, [applications, search, statusFilter, tagFilter, sort, appliedFrom, appliedTo]);

  function handleSave(input: ApplicationInput) {
    const saved =
      editing === "new"
        ? applicationStore.create(input)
        : editing !== null
          ? applicationStore.update(editing.id, input)
          : null;
    // null means the store rejected the input (or the application cap is
    // reached) — keep the form open instead of silently discarding it.
    if (saved === null) {
      window.alert("The application could not be saved. Check the fields and try again.");
      return;
    }
    setEditing(null);
  }

  function handleDelete(app: JobApplication) {
    if (window.confirm(`Delete the application for ${app.position} at ${app.company}?`)) {
      applicationStore.remove(app.id);
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Applications</h1>
        <button
          onClick={() => setEditing("new")}
          className="rounded-md bg-slate-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-slate-700"
        >
          New application
        </button>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <input
          type="search"
          placeholder="Search company or position…"
          className={`${controlClass} w-64`}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <select
          className={controlClass}
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value as ApplicationStatus | "all")}
          aria-label="Filter by status"
        >
          <option value="all">All statuses</option>
          {STATUSES.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
        {allTags.length > 0 && (
          <select
            className={controlClass}
            value={tagFilter}
            onChange={(event) => setTagFilter(event.target.value)}
            aria-label="Filter by tag"
          >
            <option value="all">All tags</option>
            {allTags.map((tag) => (
              <option key={tag} value={tag}>
                {tag}
              </option>
            ))}
          </select>
        )}
        <select
          className={controlClass}
          value={sort}
          onChange={(event) => setSort(event.target.value as SortKey)}
          aria-label="Sort by"
        >
          {(Object.keys(SORT_LABELS) as SortKey[]).map((key) => (
            <option key={key} value={key}>
              Sort: {SORT_LABELS[key]}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-1 text-sm text-slate-500">
          Applied
          <input
            type="date"
            className={controlClass}
            value={appliedFrom}
            onChange={(event) => setAppliedFrom(event.target.value)}
            aria-label="Applied from"
          />
          –
          <input
            type="date"
            className={controlClass}
            value={appliedTo}
            onChange={(event) => setAppliedTo(event.target.value)}
            aria-label="Applied to"
          />
        </label>
        <span className="ml-auto text-sm text-slate-400">
          {visible.length} of {applications.length}
        </span>
      </div>

      <div className="mt-4">
        {visible.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
            No applications match. Add one with “New application”.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Company</th>
                  <th className="px-4 py-3 font-medium">Position</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Applied</th>
                  <th className="px-4 py-3 font-medium">Deadline</th>
                  <th className="px-4 py-3 font-medium">Tags</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visible.map((app) => (
                  <tr key={app.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {app.applicationLink !== null ? (
                        <a
                          href={app.applicationLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline decoration-slate-300 underline-offset-2 hover:decoration-slate-500"
                        >
                          {app.company}
                        </a>
                      ) : (
                        app.company
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{app.position}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={app.status} />
                    </td>
                    <td className="px-4 py-3 tabular-nums text-slate-600">
                      {formatDate(app.appliedDate)}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-slate-600">
                      {formatDate(app.deadline)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {app.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        onClick={() => setEditing(app)}
                        className="rounded px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(app)}
                        className="rounded px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editing !== null && (
        <ApplicationForm
          initial={editing === "new" ? null : editing}
          onSave={handleSave}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
