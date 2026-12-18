import { Sparkles } from "lucide-react";
import "../../styles/copilot.css";
import { useCopilot } from "./CopilotContext";

export const PANEL_ID = "copilot-panel";

/** The top bar's Copilot pill, which opens and closes the panel (R86). */
export function CopilotButton() {
  const { open, setOpen } = useCopilot();
  return (
    <button
      type="button"
      className={`btn btn-secondary copilot-button${open ? " open" : ""}`}
      aria-expanded={open}
      aria-controls={PANEL_ID}
      onClick={() => setOpen(!open)}
    >
      <Sparkles size={16} aria-hidden />
      {/* Shown from 1280px; below that only the icon, and still the name. */}
      <span className="copilot-label">Copilot</span>
    </button>
  );
}
