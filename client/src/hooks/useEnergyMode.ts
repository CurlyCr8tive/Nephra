import { useMutation } from "@tanstack/react-query";
import { ENERGY_MODES, type EnergyMode } from "@shared/schema";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, queryClient } from "@/lib/queryClient";

export const ENERGY_MODE_LABELS: Record<EnergyMode, { label: string; hint: string }> = {
  essential: { label: "Essential", hint: "Just the basics, for low-energy days" },
  standard: { label: "Standard", hint: "The usual view" },
  detailed: { label: "Detailed", hint: "Everything, including trend analysis" },
};

export function useEnergyMode() {
  const { user } = useAuth();
  const raw = (user as { energyMode?: string | null } | null)?.energyMode;
  const mode: EnergyMode = (ENERGY_MODES as readonly string[]).includes(raw ?? "") ? (raw as EnergyMode) : "standard";

  const setMode = useMutation({
    mutationFn: async (energyMode: EnergyMode) =>
      (await apiRequest("PUT", "/api/me/preferences", { energyMode })).json(),
    onMutate: async (energyMode) => {
      // Show the new mode immediately; the server confirms in the background.
      queryClient.setQueryData(["/api/user"], (old: any) => (old ? { ...old, energyMode } : old));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["/api/user"] }),
  });

  return { mode, setMode };
}
