import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { CreateOpenLoop, OpenLoop, UpdateOpenLoop } from "@shared/schema";

const KEY = ["/api/open-loops"];

export function useOpenLoops() {
  const query = useQuery<OpenLoop[]>({ queryKey: KEY });
  const invalidate = () => queryClient.invalidateQueries({ queryKey: KEY });

  const create = useMutation({
    mutationFn: async (data: CreateOpenLoop) =>
      (await apiRequest("POST", "/api/open-loops", data)).json() as Promise<OpenLoop>,
    onSuccess: invalidate,
  });

  const update = useMutation({
    mutationFn: async ({ id, ...patch }: UpdateOpenLoop & { id: number }) =>
      (await apiRequest("PATCH", `/api/open-loops/${id}`, patch)).json() as Promise<OpenLoop>,
    onSuccess: invalidate,
  });

  const remove = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/open-loops/${id}`);
    },
    onSuccess: invalidate,
  });

  return { loops: query.data ?? [], isLoading: query.isLoading, error: query.error, create, update, remove };
}
