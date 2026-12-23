"use client";
import { ApiError, type ApiClient, type DateRange, type QuoteInput, type TargetArea } from "@ctv/contracts";
import { toast } from "@ctv/ui";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./index";

export const keys = {
  session: ["session"] as const,
  dashboard: (r: DateRange) => ["dashboard", r] as const,
  campaigns: ["campaigns"] as const,
  drafts: ["drafts"] as const,
  creatives: ["creatives"] as const,
  storm: ["storm"] as const,
  leads: ["leads"] as const,
  billing: ["billing"] as const,
  business: ["business"] as const,
  admin: ["admin"] as const,
};

export const errorMessage = (e: unknown) =>
  e instanceof Error ? e.message : "Something went wrong. Please try again.";

export const useSession = () =>
  useQuery({ queryKey: keys.session, queryFn: () => api.auth.session(), staleTime: 60_000 });
export const useDashboard = (range: DateRange) =>
  useQuery({
    queryKey: keys.dashboard(range),
    queryFn: () => api.dashboard.get(range),
    placeholderData: keepPreviousData,
  });
/** Poll only while the provider owes us an answer. */
export const useCampaigns = () =>
  useQuery({
    queryKey: keys.campaigns,
    queryFn: () => api.campaigns.list(),
    refetchInterval: (q) => (q.state.data?.some((c) => c.status === "submitted_to_provider") ? 3_000 : false),
  });
export const useCampaign = (id: string) =>
  useQuery({
    queryKey: [...keys.campaigns, id],
    queryFn: () => api.campaigns.get({ id }),
    refetchInterval: (q) => (q.state.data?.status === "submitted_to_provider" ? 3_000 : false),
  });
export const useDrafts = () => useQuery({ queryKey: keys.drafts, queryFn: () => api.campaigns.drafts() });
export const useProviders = () =>
  useQuery({ queryKey: ["providers"], queryFn: () => api.providers.list(), staleTime: 300_000 });
export const useAudiences = (providerId: string) =>
  useQuery({
    queryKey: ["audiences", providerId],
    queryFn: () => api.providers.audiences({ providerId }),
    enabled: Boolean(providerId),
  });
export const useCreatives = () =>
  useQuery({
    queryKey: keys.creatives,
    queryFn: () => api.creatives.list(),
    refetchInterval: (q) =>
      q.state.data?.some((c) => c.status === "queued" || c.status === "rendering") ? 1_500 : false,
  });
export const useTemplates = () =>
  useQuery({ queryKey: ["templates"], queryFn: () => api.creatives.templates(), staleTime: Infinity });
export const useVoices = () =>
  useQuery({ queryKey: ["voices"], queryFn: () => api.creatives.voices(), staleTime: Infinity });
export const useAssets = () => useQuery({ queryKey: ["assets"], queryFn: () => api.assets.list() });
export const useTerritories = () =>
  useQuery({ queryKey: ["territories"], queryFn: () => api.geo.territories() });
export const useAreaSummary = (include: TargetArea[], exclude: TargetArea[]) =>
  useQuery({
    queryKey: ["area", include, exclude],
    queryFn: () => api.geo.summarize({ include, exclude }),
    placeholderData: keepPreviousData,
    enabled: include.length > 0,
  });
export const useQuote = (input: QuoteInput | null) =>
  useQuery({
    queryKey: ["quote", input],
    queryFn: () => api.campaigns.quote(input!),
    enabled: input !== null,
    placeholderData: keepPreviousData,
  });
export const useStorm = () =>
  useQuery({ queryKey: keys.storm, queryFn: () => api.storm.get(), refetchInterval: 60_000 });
export const useLeads = () => useQuery({ queryKey: keys.leads, queryFn: () => api.leads.list() });
export const useBilling = () => useQuery({ queryKey: keys.billing, queryFn: () => api.billing.get() });
export const useBusiness = () => useQuery({ queryKey: keys.business, queryFn: () => api.business.get() });
export const useTeam = () => useQuery({ queryKey: ["team"], queryFn: () => api.business.team() });
export const useAdmin = () => useQuery({ queryKey: keys.admin, queryFn: () => api.admin.overview() });

interface ActionOptions<O> {
  success?: string | ((output: O) => string);
  /** Set false when the caller shows the error inline. */
  toastError?: boolean;
  onSuccess?: (output: O) => void;
}
/**
 * Runs any API call as a mutation, then refreshes server data. Invalidating everything is deliberate:
 * one action often changes several screens (a won lead moves the dashboard), and only mounted queries refetch.
 */
export function useAction<I, O>(
  call: (client: ApiClient, input: I) => Promise<O>,
  opts: ActionOptions<O> = {},
) {
  const qc = useQueryClient();
  return useMutation<O, unknown, I>({
    mutationFn: (input) => call(api, input),
    onSuccess: async (output) => {
      if (opts.success) toast.success(typeof opts.success === "string" ? opts.success : opts.success(output));
      opts.onSuccess?.(output);
      await qc.invalidateQueries();
    },
    onError: (e) => {
      if (opts.toastError !== false) toast.error(errorMessage(e));
      if (e instanceof ApiError && e.code === "unauthenticated")
        void qc.invalidateQueries({ queryKey: keys.session });
    },
  });
}
