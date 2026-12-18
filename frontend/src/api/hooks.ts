import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { api } from "./client";
import type {
  Activity,
  ActivityInput,
  Contact,
  ContactDetail,
  ContactImpact,
  ContactInput,
  ContactStatus,
  CopilotStatus,
  Dashboard,
  Deal,
  DealDetail,
  DealImpact,
  DealInput,
  Me,
  Organization,
  OrganizationDetail,
  OrganizationImpact,
  OrganizationInput,
  OrganizationRow,
  SearchResults,
  Stage,
} from "./types";

// Queries

export const useOrganizations = () =>
  useQuery({
    queryKey: ["organizations"],
    queryFn: () => api<OrganizationRow[]>("GET", "/organizations"),
  });

export const useOrganization = (id: number) =>
  useQuery({
    queryKey: ["organization", id],
    queryFn: () => api<OrganizationDetail>("GET", `/organizations/${id}`),
  });

export const useContacts = (status?: ContactStatus) =>
  useQuery({
    queryKey: ["contacts", status ?? "all"],
    queryFn: () =>
      api<Contact[]>(
        "GET",
        status ? `/contacts?status=${status}` : "/contacts",
      ),
  });

export const useContact = (id: number) =>
  useQuery({
    queryKey: ["contact", id],
    queryFn: () => api<ContactDetail>("GET", `/contacts/${id}`),
  });

export const useDeals = () =>
  useQuery({
    queryKey: ["deals"],
    queryFn: () => api<Deal[]>("GET", "/deals"),
  });

export const useDeal = (id: number) =>
  useQuery({
    queryKey: ["deal", id],
    queryFn: () => api<DealDetail>("GET", `/deals/${id}`),
  });

export const useActivity = (id: number | null) =>
  useQuery({
    queryKey: ["activity", id],
    queryFn: () => api<Activity>("GET", `/activities/${id}`),
    enabled: id !== null,
  });

export const useCopilotStatus = () =>
  useQuery({
    queryKey: ["copilot"],
    queryFn: () => api<CopilotStatus>("GET", "/copilot"),
    staleTime: Infinity,
  });

export const useDashboard = () =>
  useQuery({
    queryKey: ["dashboard"],
    queryFn: () => api<Dashboard>("GET", "/dashboard"),
  });

export const useMe = () =>
  useQuery({
    queryKey: ["me"],
    queryFn: () => api<Me>("GET", "/me"),
    staleTime: Infinity,
  });

/** Matches for the top bar's search; the last results stay (as placeholder data) while the next load. */
export const useSearch = (text: string) =>
  useQuery({
    queryKey: ["search", text],
    queryFn: () =>
      api<SearchResults>("GET", `/search?q=${encodeURIComponent(text)}`),
    enabled: text.trim() !== "",
    placeholderData: keepPreviousData,
  });

type ImpactKind = "organizations" | "contacts" | "deals";
type ImpactOf<K> = K extends "organizations"
  ? OrganizationImpact
  : K extends "contacts"
    ? ContactImpact
    : DealImpact;

export const useDeleteImpact = <K extends ImpactKind>(
  kind: K,
  id: number | null,
) =>
  useQuery({
    queryKey: ["impact", kind, id],
    queryFn: () => api<ImpactOf<K>>("GET", `/${kind}/${id}/delete-impact`),
    enabled: id !== null,
    staleTime: 0,
    gcTime: 0,
  });

// Mutations. Small data: every change refreshes everything, so all screens show it
// at once (spec, Data flow).

function useChange<V, R>(fn: (vars: V) => Promise<R>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    // Refresh in the background: the form can close as soon as the save succeeds.
    onSettled: () => {
      void qc.invalidateQueries();
    },
  });
}

export const useCreateOrganization = () =>
  useChange((body: OrganizationInput) =>
    api<Organization>("POST", "/organizations", body),
  );
export const useUpdateOrganization = () =>
  useChange(({ id, ...body }: Partial<OrganizationInput> & { id: number }) =>
    api<Organization>("PATCH", `/organizations/${id}`, body),
  );
export const useDeleteOrganization = () =>
  useChange((id: number) => api<void>("DELETE", `/organizations/${id}`));

export const useCreateContact = () =>
  useChange((body: ContactInput) => api<Contact>("POST", "/contacts", body));
export const useUpdateContact = () =>
  useChange(({ id, ...body }: Partial<ContactInput> & { id: number }) =>
    api<Contact>("PATCH", `/contacts/${id}`, body),
  );
export const useDeleteContact = () =>
  useChange((id: number) => api<void>("DELETE", `/contacts/${id}`));

export const useCreateDeal = () =>
  useChange((body: DealInput) => api<Deal>("POST", "/deals", body));
export const useUpdateDeal = () =>
  useChange(({ id, ...body }: Partial<DealInput> & { id: number }) =>
    api<Deal>("PATCH", `/deals/${id}`, body),
  );
export const useDeleteDeal = () =>
  useChange((id: number) => api<void>("DELETE", `/deals/${id}`));
export const useMoveDeal = () =>
  useChange(
    ({
      id,
      ...body
    }: {
      id: number;
      stage: Stage;
      before_id: number | null;
      after_id: number | null;
    }) => api<Deal>("POST", `/deals/${id}/move`, body),
  );

export const useCreateActivity = () =>
  useChange((body: ActivityInput) =>
    api<Activity>("POST", "/activities", body),
  );
export const useUpdateActivity = () =>
  useChange(({ id, ...body }: Partial<ActivityInput> & { id: number }) =>
    api<Activity>("PATCH", `/activities/${id}`, body),
  );
export const useDeleteActivity = () =>
  useChange((id: number) => api<void>("DELETE", `/activities/${id}`));
