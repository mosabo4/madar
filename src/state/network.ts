import { computed } from "@preact/signals";
import { agentsNow, byHand, whoDid, type AgentState } from "../core/agents";
import type { Commit } from "../github/types";
import { acts, config, memory, past } from "./central";

/** Who works on the memory, as far as what they left behind proves it. Nothing here is guessed. */
export const network = computed<AgentState[]>(() =>
  agentsNow(
    memory.value,
    acts.value.list,
    config.value.owners,
    past.value?.past ? new Date(`${past.value.past}T23:59:59Z`) : new Date(),
    config.value.active_days,
  ),
);
export const agentState = (id: string): AgentState | undefined => network.value.find((a) => a.rec.id === id);
/** The one who made a change, in a word a person reads: an assistant, the owner, or the name that stands in the history. */
export function doerOf(c: Commit): { id: string; name: string; here: boolean } {
  const m = memory.value,
    who = whoDid(m, c, config.value.owners);
  return { id: who, name: who === "owner" ? "أنت" : (m.records.get(who)?.title ?? c.author), here: byHand(c) };
}
