import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";

function Placeholder() {
  const [status, setStatus] = useState("…");
  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((d) => setStatus(d.status));
  }, []);
  return <h1>Accountable API: {status}</h1>;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Placeholder />
  </StrictMode>,
);
