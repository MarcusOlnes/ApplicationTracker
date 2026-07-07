import { useState } from "react";
import type { FormEvent } from "react";
import { STATUSES } from "./types";
import type { ApplicationInput, ApplicationStatus, JobApplication, OfferResponse } from "./types";
import { clampText, LIMITS, sanitizeUrl } from "./sanitize";

interface ApplicationFormProps {
  initial: JobApplication | null;
  onSave: (input: ApplicationInput) => void;
  onClose: () => void;
}

const inputClass =
  "w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-slate-500 focus:outline-none";
const labelClass = "block text-sm font-medium text-slate-700";

export default function ApplicationForm({ initial, onSave, onClose }: ApplicationFormProps) {
  const [company, setCompany] = useState(initial?.company ?? "");
  const [position, setPosition] = useState(initial?.position ?? "");
  const [status, setStatus] = useState<ApplicationStatus>(initial?.status ?? "Applied");
  const [appliedDate, setAppliedDate] = useState(initial?.appliedDate ?? "");
  const [deadline, setDeadline] = useState(initial?.deadline ?? "");
  const [link, setLink] = useState(initial?.applicationLink ?? "");
  const [tags, setTags] = useState(initial?.tags.join(", ") ?? "");
  const [offerResponse, setOfferResponse] = useState<OfferResponse | "">(
    initial?.offerResponse ?? "",
  );
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [error, setError] = useState<string | null>(null);

  const showOfferResponse = status === "Offer" || status === "Accepted";

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    // Validate the same way the store will sanitize, so values that collapse
    // to empty (e.g. control characters only) fail here with a message
    // instead of being rejected silently on save.
    if (
      clampText(company, LIMITS.company).trim() === "" ||
      clampText(position, LIMITS.position).trim() === ""
    ) {
      setError("Company and position are required.");
      return;
    }
    const trimmedLink = link.trim();
    if (trimmedLink !== "" && sanitizeUrl(trimmedLink) === null) {
      setError("The application link must be a valid http(s) URL.");
      return;
    }
    onSave({
      company,
      position,
      status,
      appliedDate: appliedDate === "" ? null : appliedDate,
      deadline: deadline === "" ? null : deadline,
      applicationLink: trimmedLink === "" ? null : trimmedLink,
      tags: tags.split(",").map((tag) => tag.trim()).filter((tag) => tag !== ""),
      offerResponse: showOfferResponse && offerResponse !== "" ? offerResponse : null,
      notes,
    });
  }

  return (
    <div
      className="fixed inset-0 z-10 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4 sm:p-8"
      // Close only when the press starts on the overlay itself — a click uses
      // the mouseup target, so drag-selecting text in a field and releasing
      // over the overlay would otherwise close the form and lose the input.
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl"
      >
        <h2 className="text-lg font-semibold">
          {initial === null ? "New application" : "Edit application"}
        </h2>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className={labelClass} htmlFor="company">
              Company *
            </label>
            <input
              id="company"
              className={inputClass}
              value={company}
              maxLength={LIMITS.company}
              onChange={(event) => setCompany(event.target.value)}
              autoFocus
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="position">
              Position *
            </label>
            <input
              id="position"
              className={inputClass}
              value={position}
              maxLength={LIMITS.position}
              onChange={(event) => setPosition(event.target.value)}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="status">
              Status
            </label>
            <select
              id="status"
              className={inputClass}
              value={status}
              onChange={(event) => setStatus(event.target.value as ApplicationStatus)}
            >
              {STATUSES.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>
          {showOfferResponse && (
            <div>
              <label className={labelClass} htmlFor="offerResponse">
                Offer response
              </label>
              <select
                id="offerResponse"
                className={inputClass}
                value={offerResponse}
                onChange={(event) => setOfferResponse(event.target.value as OfferResponse | "")}
              >
                <option value="">—</option>
                <option value="Accepted">Accepted</option>
                <option value="Declined">Declined</option>
              </select>
            </div>
          )}
          <div>
            <label className={labelClass} htmlFor="appliedDate">
              Applied date
            </label>
            <input
              id="appliedDate"
              type="date"
              className={inputClass}
              value={appliedDate}
              onChange={(event) => setAppliedDate(event.target.value)}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="deadline">
              Deadline
            </label>
            <input
              id="deadline"
              type="date"
              className={inputClass}
              value={deadline}
              onChange={(event) => setDeadline(event.target.value)}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass} htmlFor="link">
              Application link
            </label>
            <input
              id="link"
              type="url"
              placeholder="https://…"
              className={inputClass}
              value={link}
              maxLength={LIMITS.link}
              onChange={(event) => setLink(event.target.value)}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass} htmlFor="tags">
              Tags <span className="font-normal text-slate-400">(comma-separated)</span>
            </label>
            <input
              id="tags"
              placeholder="frontend, internship"
              className={inputClass}
              value={tags}
              onChange={(event) => setTags(event.target.value)}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass} htmlFor="notes">
              Notes
            </label>
            <textarea
              id="notes"
              rows={3}
              className={inputClass}
              value={notes}
              maxLength={LIMITS.notes}
              onChange={(event) => setNotes(event.target.value)}
            />
          </div>
        </div>

        {error !== null && <p className="mt-3 text-sm text-red-600">{error}</p>}

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md px-4 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-md bg-slate-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-slate-700"
          >
            {initial === null ? "Add application" : "Save changes"}
          </button>
        </div>
      </form>
    </div>
  );
}
