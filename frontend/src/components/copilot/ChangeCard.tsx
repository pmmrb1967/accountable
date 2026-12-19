import { useQueryClient } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { useRef, useState } from "react";
import { Link } from "react-router";
import { api } from "../../api/client";
import {
  useActivity,
  useContacts,
  useDeals,
  useOrganizations,
} from "../../api/hooks";
import { StageTag, StatusTag } from "../bits";
import {
  apiPath,
  currentRecord,
  describe,
  matchProposal,
  recordLink,
  type Description,
  type Matched,
  type Records,
  type Shown,
} from "./allowed";
import type { Card, CardState } from "./conversation";

function Value({ value }: { value: Shown }) {
  if (value.stage) return <StageTag stage={value.stage} />;
  if (value.status) return <StatusTag status={value.status} />;
  return <span>{value.text}</span>;
}

/** The records the card's words need, or null while any is loading. */
function useRecords(matched: Matched | null): Records | null {
  const organizations = useOrganizations();
  const contacts = useContacts();
  const deals = useDeals();
  const activityId =
    matched?.kind === "activity" && matched.method === "PATCH"
      ? matched.id
      : null;
  const activity = useActivity(activityId);
  if (!organizations.data || !contacts.data || !deals.data) return null;
  if (activityId !== null && activity.isPending) return null;
  return {
    organizations: organizations.data,
    contacts: contacts.data,
    deals: deals.data,
    activity: activity.data,
  };
}

function Outcome({ state, link }: { state: CardState; link: string | null }) {
  switch (state.status) {
    case "confirmed":
      return (
        <p className="change-outcome done">
          <Check size={15} aria-hidden />
          Done
          {link && <Link to={link}>Open it</Link>}
        </p>
      );
    case "cancelled":
      return <p className="change-outcome">Cancelled</p>;
    case "failed":
      return (
        <p className="change-outcome failed">Couldn't save: {state.detail}</p>
      );
    case "dropped":
      return (
        <p className="change-outcome">
          The Copilot stopped before it finished, so this change was dropped.
          Ask again to get it back.
        </p>
      );
    default:
      return null;
  }
}

/** One proposed change, which is made only when the person confirms it (R91), and
 * only once the Copilot has finished the question it belongs to. */
export function ChangeCard({
  card,
  onSettle,
  waiting = false,
}: {
  card: Card;
  onSettle: (state: CardState, words: Description) => void;
  /** The Copilot is still working on the card's question. */
  waiting?: boolean;
}) {
  const { proposal, state } = card;
  const matched = matchProposal(proposal);
  const records = useRecords(matched);
  const queryClient = useQueryClient();
  const sent = useRef(false);
  const [sending, setSending] = useState(false);

  if (!matched)
    return (
      <div className="change-card">
        <p className="change-note">The Copilot can't make this change.</p>
      </div>
    );
  // A settled card keeps the words it was settled with: the record has changed
  // since, or may be gone.
  let words = card.words;
  if (!words) {
    if (!records)
      return (
        <div className="change-card">
          <p className="change-note">Checking…</p>
        </div>
      );
    if (matched.method === "PATCH" && !currentRecord(matched, records))
      return (
        <div className="change-card">
          <p className="change-note">
            Can't find {matched.kind} {matched.id}, so there's nothing to
            change.
          </p>
        </div>
      );
    words = describe(proposal, matched, records);
  }
  const { title, lines } = words;
  const shown = words;

  const confirm = async () => {
    if (sent.current) return; // sent once, however many clicks
    sent.current = true;
    setSending(true);
    try {
      const result = await api(
        matched.method,
        apiPath(proposal),
        proposal.body,
      );
      onSettle({ status: "confirmed", result }, shown);
    } catch (error) {
      onSettle({ status: "failed", detail: (error as Error).message }, shown);
    } finally {
      void queryClient.invalidateQueries();
    }
  };

  const savedLink =
    state.status === "confirmed"
      ? recordLink(
          matched.kind,
          matched.method === "PATCH" && matched.kind !== "activity"
            ? { id: matched.id }
            : state.result,
        )
      : null;

  return (
    <div className="change-card">
      <p className="change-title">{title}</p>
      <ul className="change-lines">
        {lines.map((line) => (
          <li key={line.label}>
            <span className="change-label">{line.label}:</span>{" "}
            {line.from && (
              <>
                <Value value={line.from} /> →{" "}
              </>
            )}
            <Value value={line.to} />
          </li>
        ))}
      </ul>
      {state.status === "pending" ? (
        <div className="change-actions">
          <button
            type="button"
            className="btn btn-primary btn-small"
            disabled={sending || waiting}
            onClick={() => void confirm()}
          >
            Confirm
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-small"
            disabled={sending}
            onClick={() => onSettle({ status: "cancelled" }, shown)}
          >
            Cancel
          </button>
        </div>
      ) : (
        <Outcome state={state} link={savedLink} />
      )}
    </div>
  );
}
