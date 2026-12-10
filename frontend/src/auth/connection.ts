// What the API client needs from the session: the token to send, and who to tell
// when the backend refuses it. The session sets both (session.tsx).

type TokenSource = () => Promise<string | null>;

let tokenSource: TokenSource = async () => null;
let onRefused: () => void = () => {};

export function connectSession(source: TokenSource, refused: () => void) {
  tokenSource = source;
  onRefused = refused;
}

export function currentToken(): Promise<string | null> {
  return tokenSource();
}

/** The backend refused the token: the session has ended (R66). */
export function sessionRefused() {
  onRefused();
}
