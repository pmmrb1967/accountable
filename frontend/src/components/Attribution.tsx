import type { Authored } from "../api/types";
import { formatStamp } from "../lib/dates";
import "../styles/attribution.css";

/** Who added a record and who last changed it, under its details (spec R80). The
 * last part is left out until someone changes the record. */
export function Attribution({ record }: { record: Authored }) {
  return (
    <p className="attribution">
      Added by {record.created_by_name} on {formatStamp(record.created_at)}
      {record.updated_by_name && (
        <>
          {" · "}Last changed by {record.updated_by_name} on{" "}
          {formatStamp(record.updated_at)}
        </>
      )}
    </p>
  );
}
