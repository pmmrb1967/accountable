// Initials for the user menu's button (spec sign-in.md).

const first = (word: string) => [...word][0]?.toUpperCase() ?? "";

/**
 * From a display name, the first letters of its first and last words: "Sam
 * Rivera" is "SR", "Jo" is "J". From an email, the first letters of the part
 * before the @ and of what follows a dot in it: "sam.rivera@…" is "SR".
 */
export function initials(displayName: string): string {
  const text = displayName.trim();
  const at = text.indexOf("@");
  const words = at > 0 ? text.slice(0, at).split(".") : text.split(/\s+/);
  const parts = words.filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return first(parts[0]);
  return first(parts[0]) + first(parts[parts.length - 1]);
}
