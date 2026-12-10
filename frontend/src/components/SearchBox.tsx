import * as Popover from "@radix-ui/react-popover";
import { Command } from "cmdk";
import { Building2, Handshake, Search, User } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useNavigate } from "react-router";
import { useSearch } from "../api/hooks";
import { StageTag } from "./bits";

/** How long after the last key the search asks the API (spec search.md). */
export const SEARCH_DELAY_MS = 150;

function useSettled(text: string): string {
  const [settled, setSettled] = useState(text);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(text), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text]);
  return settled;
}

/** True when a key press is meant for a field, not for the page. */
function typingInField(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
  );
}

/** Finds any organization, contact or deal by part of its name (R71–R74). */
export function SearchBox() {
  const navigate = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const query = useSettled(text.trim());
  const { data, isPlaceholderData } = useSearch(query);

  // "/" anywhere outside a field puts the cursor in the box (R71).
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "/" || typingInField(event.target)) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      input.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const go = (to: string) => {
    setText("");
    setOpen(false);
    input.current?.blur();
    navigate(to);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      setOpen(false);
      event.preventDefault();
    }
  };

  const showing = open && text.trim() !== "" && data !== undefined;
  // The last results stay on screen while the next load, but they belong to an
  // earlier search: never list them, so Enter can't open one (R73).
  const current = isPlaceholderData || query !== text.trim() ? undefined : data;
  const found = current
    ? current.organizations.length +
      current.contacts.length +
      current.deals.length
    : 0;

  return (
    <Command label="Search" shouldFilter={false} className="search">
      <Popover.Root open={showing} onOpenChange={setOpen}>
        <Popover.Anchor asChild>
          <div className="search-box">
            <Search size={16} aria-hidden className="search-icon" />
            <Command.Input
              ref={input}
              value={text}
              onValueChange={(value) => {
                setText(value);
                setOpen(true);
              }}
              onFocus={() => setOpen(true)}
              onKeyDown={onKeyDown}
              placeholder="Search"
            />
          </div>
        </Popover.Anchor>
        <Popover.Content
          className="search-pop"
          align="start"
          sideOffset={6}
          onOpenAutoFocus={(event) => event.preventDefault()}
          onInteractOutside={(event) => {
            // A click in the box itself keeps the dropdown open.
            if (input.current?.contains(event.target as Node))
              event.preventDefault();
          }}
        >
          <Command.List>
            {!current && <p className="search-empty">Searching…</p>}
            {current && found === 0 && (
              <p className="search-empty">Nothing matches "{query}"</p>
            )}
            {current && current.organizations.length > 0 && (
              <Command.Group heading="Organizations">
                {current.organizations.map((o) => (
                  <Command.Item
                    key={o.id}
                    value={`organization-${o.id}`}
                    onSelect={() => go(`/organizations/${o.id}`)}
                  >
                    <Building2 size={15} aria-hidden />
                    <span className="search-name">{o.name}</span>
                    {o.industry && (
                      <span className="search-detail">{o.industry}</span>
                    )}
                  </Command.Item>
                ))}
              </Command.Group>
            )}
            {current && current.contacts.length > 0 && (
              <Command.Group heading="Contacts">
                {current.contacts.map((c) => (
                  <Command.Item
                    key={c.id}
                    value={`contact-${c.id}`}
                    onSelect={() => go(`/contacts/${c.id}`)}
                  >
                    <User size={15} aria-hidden />
                    <span className="search-name">{c.name}</span>
                    {c.organization_name && (
                      <span className="search-detail">
                        {c.organization_name}
                      </span>
                    )}
                  </Command.Item>
                ))}
              </Command.Group>
            )}
            {current && current.deals.length > 0 && (
              <Command.Group heading="Deals">
                {current.deals.map((d) => (
                  <Command.Item
                    key={d.id}
                    value={`deal-${d.id}`}
                    onSelect={() => go(`/deals/${d.id}`)}
                  >
                    <Handshake size={15} aria-hidden />
                    <span className="search-name">{d.name}</span>
                    {d.organization_name && (
                      <span className="search-detail">
                        {d.organization_name}
                      </span>
                    )}
                    <StageTag stage={d.stage} />
                  </Command.Item>
                ))}
              </Command.Group>
            )}
          </Command.List>
        </Popover.Content>
      </Popover.Root>
    </Command>
  );
}
