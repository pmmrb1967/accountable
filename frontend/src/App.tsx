import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider, createBrowserRouter } from "react-router";
import { Toaster } from "sonner";
import { SessionProvider, useSession } from "./auth/session";
import { ApiError } from "./api/client";
import { AppShell } from "./components/AppShell";
import { CopilotProvider } from "./components/copilot/CopilotContext";
import { Loading } from "./components/bits";
import { ThemeProvider, useMode } from "./lib/theme";
import { ContactPage } from "./pages/ContactPage";
import { Contacts } from "./pages/Contacts";
import { Dashboard } from "./pages/Dashboard";
import { DealPage } from "./pages/DealPage";
import { Deals } from "./pages/Deals";
import { NotFound } from "./pages/NotFound";
import { OrganizationPage } from "./pages/OrganizationPage";
import { Organizations } from "./pages/Organizations";
import { Pipeline } from "./pages/Pipeline";
import { SignIn } from "./pages/SignIn";

const router = createBrowserRouter([
  {
    element: <AppShell />,
    children: [
      { path: "/", element: <Dashboard /> },
      { path: "/organizations", element: <Organizations /> },
      { path: "/organizations/:id", element: <OrganizationPage /> },
      { path: "/contacts", element: <Contacts /> },
      { path: "/contacts/:id", element: <ContactPage /> },
      { path: "/deals", element: <Deals /> },
      { path: "/deals/:id", element: <DealPage /> },
      { path: "/pipeline", element: <Pipeline /> },
      { path: "*", element: <NotFound /> },
    ],
  },
]);

// Coming back to the tab reloads the data, so teammates' changes show (spec R84).
// A refused token ends the session at once, so it isn't worth retrying.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: true,
      retry: (failures, error) =>
        failures < 1 && !(error instanceof ApiError && error.status === 401),
    },
  },
});

/** Sonner draws its own colors, so it gets the mode as well as the tokens. */
function Toasts() {
  const { mode } = useMode();
  return <Toaster position="bottom-right" theme={mode} />;
}

/** Signed out, every address shows the sign-in screen and keeps the address, so
 * the page asked for opens once signed in (spec R63). */
export function SessionGate() {
  const { status } = useSession();
  if (status === "loading") return <Loading />;
  if (status === "error")
    return (
      <p className="load-error">
        Accountable can't reach its server. Check your connection and reload.
      </p>
    );
  if (status === "signed-out") return <SignIn />;
  // Inside the signed-in tree: signing out drops the conversation (R67).
  return (
    <CopilotProvider>
      <RouterProvider router={router} />
    </CopilotProvider>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <SessionProvider>
          <SessionGate />
        </SessionProvider>
        <Toasts />
      </QueryClientProvider>
    </ThemeProvider>
  );
}
