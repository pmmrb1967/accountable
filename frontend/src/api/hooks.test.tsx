import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { fakeApi } from "../test/render";
import * as hooks from "./hooks";

function wrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  };
}

async function load(useHook: () => { data?: unknown; isSuccess: boolean }) {
  const { result } = renderHook(useHook, wrapper());
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  return result.current.data;
}

describe("queries", () => {
  it.each([
    ["organizations", () => hooks.useOrganizations(), "/organizations"],
    ["an organization", () => hooks.useOrganization(3), "/organizations/3"],
    ["all contacts", () => hooks.useContacts(), "/contacts"],
    ["a contact", () => hooks.useContact(4), "/contacts/4"],
    ["deals", () => hooks.useDeals(), "/deals"],
    ["a deal", () => hooks.useDeal(5), "/deals/5"],
    ["the dashboard", () => hooks.useDashboard(), "/dashboard"],
    ["the signed-in person", () => hooks.useMe(), "/me"],
    [
      "an organization's delete impact",
      () => hooks.useDeleteImpact("organizations", 3),
      "/organizations/3/delete-impact",
    ],
  ])("loads %s", async (_name, useHook, path) => {
    fakeApi({ [`GET ${path}`]: { loaded: path } });
    expect(await load(useHook)).toEqual({ loaded: path });
  });

  it("searches for the text typed, encoded (R71)", async () => {
    fakeApi({
      "GET /search": (_body: unknown, url: URL) => ({
        q: url.searchParams.get("q"),
      }),
    });
    expect(await load(() => hooks.useSearch("Acme & Co"))).toEqual({
      q: "Acme & Co",
    });
  });

  it("doesn't search for blank text", () => {
    const { calls } = fakeApi({});
    const { result } = renderHook(() => hooks.useSearch("  "), wrapper());
    expect(result.current.fetchStatus).toBe("idle");
    expect(calls).toEqual([]);
  });

  it("loads contacts with a status", async () => {
    const { calls } = fakeApi({
      "GET /contacts": (_body: unknown, url: URL) => [
        { status: url.searchParams.get("status") },
      ],
    });
    expect(await load(() => hooks.useContacts("customer"))).toEqual([
      { status: "customer" },
    ]);
    expect(calls).toHaveLength(1);
  });

  it("doesn't ask for a delete impact until there is a record", () => {
    const { calls } = fakeApi({});
    const { result } = renderHook(
      () => hooks.useDeleteImpact("deals", null),
      wrapper(),
    );
    expect(result.current.fetchStatus).toBe("idle");
    expect(calls).toEqual([]);
  });
});

describe("mutations", () => {
  const cases: [
    string,
    () => { mutateAsync: (v: never) => Promise<unknown> },
    unknown,
    string,
    unknown,
  ][] = [
    [
      "creates an organization",
      hooks.useCreateOrganization,
      { name: "Acme" },
      "POST /organizations",
      { name: "Acme" },
    ],
    [
      "updates an organization",
      hooks.useUpdateOrganization,
      { id: 1, name: "Acme" },
      "PATCH /organizations/1",
      { name: "Acme" },
    ],
    [
      "deletes an organization",
      hooks.useDeleteOrganization,
      1,
      "DELETE /organizations/1",
      undefined,
    ],
    [
      "creates a contact",
      hooks.useCreateContact,
      { name: "Maya" },
      "POST /contacts",
      { name: "Maya" },
    ],
    [
      "updates a contact",
      hooks.useUpdateContact,
      { id: 2, status: "customer" },
      "PATCH /contacts/2",
      { status: "customer" },
    ],
    [
      "deletes a contact",
      hooks.useDeleteContact,
      2,
      "DELETE /contacts/2",
      undefined,
    ],
    [
      "creates a deal",
      hooks.useCreateDeal,
      { name: "Big", value: 10 },
      "POST /deals",
      { name: "Big", value: 10 },
    ],
    [
      "updates a deal",
      hooks.useUpdateDeal,
      { id: 3, value: 20 },
      "PATCH /deals/3",
      { value: 20 },
    ],
    ["deletes a deal", hooks.useDeleteDeal, 3, "DELETE /deals/3", undefined],
    [
      "moves a deal",
      hooks.useMoveDeal,
      { id: 3, stage: "won", before_id: 4, after_id: null },
      "POST /deals/3/move",
      { stage: "won", before_id: 4, after_id: null },
    ],
    [
      "logs an activity",
      hooks.useCreateActivity,
      { description: "Called" },
      "POST /activities",
      { description: "Called" },
    ],
    [
      "updates an activity",
      hooks.useUpdateActivity,
      { id: 5, done: true },
      "PATCH /activities/5",
      { done: true },
    ],
    [
      "deletes an activity",
      hooks.useDeleteActivity,
      5,
      "DELETE /activities/5",
      undefined,
    ],
  ];

  it.each(cases)("%s", async (_name, useHook, vars, route, body) => {
    const { calls } = fakeApi({ [route]: undefined });
    const { result } = renderHook(useHook, wrapper());
    await result.current.mutateAsync(vars as never);
    const [method, path] = route.split(" ");
    expect(calls).toEqual([{ method, path, body }]);
  });

  it("refreshes every screen after a change", async () => {
    const { calls } = fakeApi({
      "GET /deals": [],
      "DELETE /deals/3": undefined,
    });
    const { wrapper: Wrapper } = wrapper();
    const deals = renderHook(() => hooks.useDeals(), { wrapper: Wrapper });
    await waitFor(() => expect(deals.result.current.isSuccess).toBe(true));
    const remove = renderHook(() => hooks.useDeleteDeal(), {
      wrapper: Wrapper,
    });
    await remove.result.current.mutateAsync(3);
    await waitFor(() =>
      expect(calls.filter((c) => c.method === "GET")).toHaveLength(2),
    );
  });
});
