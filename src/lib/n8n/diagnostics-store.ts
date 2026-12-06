import { scrubSensitiveData } from "@/lib/security/scrub";
import type { WorkflowExecutionResult } from "@/types/domain";

export interface DiagnosticsLogEntry extends WorkflowExecutionResult {
  id: string;
  companyId: string;
  actorUserId: string | null;
}

const MAX_ENTRIES_PER_COMPANY = 100;

const globalStore = globalThis as unknown as {
  __smarthireDiagLogs?: Map<string, DiagnosticsLogEntry[]>;
};

function getMap(): Map<string, DiagnosticsLogEntry[]> {
  if (!globalStore.__smarthireDiagLogs) {
    globalStore.__smarthireDiagLogs = new Map();
  }
  return globalStore.__smarthireDiagLogs;
}

export function recordDiagnosticsEntry(
  companyId: string,
  actorUserId: string | null,
  result: WorkflowExecutionResult
): void {
  const map = getMap();
  const list = map.get(companyId) || [];
  list.unshift({
    ...result,
    body: scrubSensitiveData(result.body),
    id: crypto.randomUUID(),
    companyId,
    actorUserId,
  });
  if (list.length > MAX_ENTRIES_PER_COMPANY) {
    list.length = MAX_ENTRIES_PER_COMPANY;
  }
  map.set(companyId, list);
}

export function getDiagnosticsEntries(companyId: string): DiagnosticsLogEntry[] {
  return getMap().get(companyId) || [];
}

export function clearDiagnosticsEntries(companyId: string): void {
  getMap().delete(companyId);
}
