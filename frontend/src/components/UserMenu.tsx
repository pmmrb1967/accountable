import * as Menu from "@radix-ui/react-dropdown-menu";
import { Check, LogOut, Monitor, Moon, Sun } from "lucide-react";
import { useMe } from "../api/hooks";
import { useSession } from "../auth/session";
import { initials } from "../lib/initials";
import { useMode, type Choice } from "../lib/theme";

const THEMES: { choice: Choice; label: string; Icon: typeof Sun }[] = [
  { choice: "light", label: "Light", Icon: Sun },
  { choice: "dark", label: "Dark", Icon: Moon },
  { choice: "system", label: "System", Icon: Monitor },
];

/** The signed-in person's menu, at the far right of the top bar (spec R75). */
export function UserMenu() {
  const { data: me } = useMe();
  const { signOut } = useSession();
  const { choice, setChoice } = useMode();
  const name = me?.display_name ?? "";
  return (
    <Menu.Root>
      <Menu.Trigger asChild>
        <button
          type="button"
          className="user-button"
          aria-label={name ? `Account menu, ${name}` : "Account menu"}
        >
          {name && initials(name)}
        </button>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content className="user-menu" align="end" sideOffset={8}>
          {me && (
            <div className="user-who">
              {me.name && <p className="user-name">{me.name}</p>}
              <p className={me.name ? "user-email" : "user-name"}>{me.email}</p>
            </div>
          )}
          <Menu.Group className="user-group">
            <Menu.Label className="user-label">Theme</Menu.Label>
            <Menu.RadioGroup
              value={choice}
              onValueChange={(value) => setChoice(value as Choice)}
            >
              {THEMES.map(({ choice: c, label, Icon }) => (
                <Menu.RadioItem key={c} value={c} className="user-item">
                  <Icon size={16} aria-hidden />
                  {label}
                  <Menu.ItemIndicator className="user-tick">
                    <Check size={16} aria-hidden />
                  </Menu.ItemIndicator>
                </Menu.RadioItem>
              ))}
            </Menu.RadioGroup>
          </Menu.Group>
          <Menu.Item className="user-item" onSelect={() => void signOut()}>
            <LogOut size={16} aria-hidden />
            Sign out
          </Menu.Item>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
