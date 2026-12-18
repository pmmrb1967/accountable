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

/** One request with the signed-in person's token (spec R65) and the browser's
 * local date (spec concern 11). A refused token ends the session (R66). */
async function send(
  method: string,
  path: string,
  body?: unknown,
): Promise<Response> {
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
  return resp;
}

async function refusal(resp: Response): Promise<ApiError> {
  const data = await resp.json().catch(() => ({}));
  return new ApiError(detailMessage(data.detail), resp.status);
}

/** Calls the backend and returns its JSON answer. */
export async function api<T>(
  method: string,
  path: string,
  body?: unknown,
): Promise<T> {
  const resp = await send(method, path, body);
  if (resp.status === 204) return undefined as T;
  if (!resp.ok) throw await refusal(resp);
  return (await resp.json().catch(() => ({}))) as T;
}

/** POSTs to a route that answers with one JSON event per line, as they happen
 * (the Copilot), and calls `onEvent` with each. */
export async function apiStream(
  path: string,
  body: unknown,
  onEvent: (event: unknown) => void,
): Promise<void> {
  const resp = await send("POST", path, body);
  if (!resp.ok) throw await refusal(resp);
  if (!resp.body) return;
  const reader = resp.body.pipeThrough(new TextDecoderStream()).getReader();
  let pending = "";
  const emit = (line: string) => {
    if (line.trim()) onEvent(JSON.parse(line));
  };
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    const lines = (pending + value).split("\n");
    pending = lines.pop() ?? "";
    lines.forEach(emit);
  }
  emit(pending);
}
