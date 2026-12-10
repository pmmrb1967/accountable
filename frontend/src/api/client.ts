import { currentToken, sessionRefused } from "../auth/connection";
import { todayISO } from "../lib/dates";

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

function detailMessage(detail: unknown): string {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((d: { loc?: (string | number)[]; msg?: string }) => {
        const field = d.loc?.filter((p) => p !== "body").join(" ");
        return field ? `${field}: ${d.msg}` : (d.msg ?? "");
      })
      .join("; ");
  }
  return "Something went wrong";
}

/**
 * Calls the backend. Every request carries the signed-in person's token (spec R65)
 * and the browser's local date (spec concern 11). A refused token ends the session.
 */
export async function api<T>(
  method: string,
  path: string,
  body?: unknown,
): Promise<T> {
  const sep = path.includes("?") ? "&" : "?";
  const headers: Record<string, string> = {};
  const token = await currentToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const resp = await fetch(`/api${path}${sep}today=${todayISO()}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (resp.status === 401) sessionRefused();
  if (resp.status === 204) return undefined as T;
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new ApiError(detailMessage(data.detail), resp.status);
  return data as T;
}
