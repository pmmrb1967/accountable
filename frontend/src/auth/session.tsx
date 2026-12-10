// The signed-in session (spec R63–R67). Until there is one, the app shows the
// sign-in screen in place of every page, at the address that was asked for.
import { useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { authFor, loadConfig } from "./config";
import { connectSession } from "./connection";
import type { AppConfig, AuthClient, SignInMode } from "./types";

export type SessionStatus = "loading" | "signed-out" | "signed-in" | "error";

export interface Session {
  status: SessionStatus;
  mode: SignInMode | null;
  /** The backend refused the token, so the person has to sign in again (R66). */
  ended: boolean;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
}

export const SessionContext = createContext<Session | null>(null);

interface Props {
  children: ReactNode;
  /** Stand-ins for tests: how to read the config and make the sign-in client. */
  load?: () => Promise<AppConfig>;
  makeClient?: (config: AppConfig) => Promise<AuthClient>;
}

export function SessionProvider({
  children,
  load = loadConfig,
  makeClient = authFor,
}: Props) {
  const queryClient = useQueryClient();
  const client = useRef<AuthClient | null>(null);
  // Signing out on purpose isn't a session that ended by itself.
  const leaving = useRef(false);
  const [status, setStatus] = useState<SessionStatus>("loading");
  const [mode, setMode] = useState<SignInMode | null>(null);
  const [ended, setEnded] = useState(false);

  // Nothing signed-in may outlive the session: the cached data goes too (R67).
  const endSession = useCallback(
    (byRefusal: boolean) => {
      queryClient.clear();
      setEnded(byRefusal);
      setStatus("signed-out");
    },
    [queryClient],
  );

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const config = await load();
        const auth = await makeClient(config);
        if (!live) return;
        client.current = auth;
        connectSession(
          () => auth.token(),
          () => {
            void auth.signOut();
            endSession(true);
          },
        );
        auth.onSignedOut(() => {
          if (!leaving.current) endSession(true);
        });
        setMode(config.sign_in);
        setStatus((await auth.token()) ? "signed-in" : "signed-out");
      } catch {
        if (live) setStatus("error");
      }
    })();
    return () => {
      live = false;
    };
  }, [load, makeClient, endSession]);

  const signIn = useCallback(async (email: string, password: string) => {
    await client.current?.signIn(email, password);
    setEnded(false);
    setStatus("signed-in");
  }, []);

  const signOut = useCallback(async () => {
    leaving.current = true;
    try {
      await client.current?.signOut();
    } finally {
      leaving.current = false;
      endSession(false);
    }
  }, [endSession]);

  const value = useMemo(
    () => ({ status, mode, ended, signIn, signOut }),
    [status, mode, ended, signIn, signOut],
  );
  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession needs a SessionProvider");
  return session;
}
