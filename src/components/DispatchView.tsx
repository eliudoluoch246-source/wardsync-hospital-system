import { useMemo, useState } from 'react';
import { Check, Layers, Plus, Sparkles, X } from 'lucide-react';
import {
  DISPATCH_CATEGORY_LABELS,
  DISPATCH_STATUS_LABELS,
  DispatchCategory,
  dispatchInputSchema,
  DispatchPriority,
  DispatchStatus,
  DispatchTask,
  formatDistance,
  formatTimestamp,
  PRIORITY_LABELS,
  ZONE_LIST,
  ZONE_META,
  ZoneId,
} from '../types/hospital';
import { DispatchStatusText, PriorityText } from './StatusText';

interface DispatchViewProps {
  dispatches: DispatchTask[];
  isAdmin: boolean;
  staffName: string;
  initialOriginZone?: ZoneId | null;
  onClearInitialOrigin?: () => void;
  onCreateDispatch: (data: {
    title: string;
    category: DispatchCategory;
    originZone: ZoneId;
    destinationZone: ZoneId;
    patientMrn: string;
    priority: DispatchPriority;
  }) => Promise<void>;
  onUpdateStatus: (dispatchId: string, status: DispatchStatus, assignedToName: string) => Promise<void>;
  onBatchConsolidate: (tasks: DispatchTask[], assignedToName: string) => Promise<string>;
}

export function DispatchView({
  dispatches,
  isAdmin,
  staffName,
  initialOriginZone,
  onClearInitialOrigin,
  onCreateDispatch,
  onUpdateStatus,
  onBatchConsolidate,
}: DispatchViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | DispatchStatus>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [modalOpen, setModalOpen] = useState(Boolean(initialOriginZone));
  const [formError, setFormError] = useState<string | null>(null);
  const [batchNotice, setBatchNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    title: '',
    category: 'specimen_pickup' as DispatchCategory,
    originZone: (initialOriginZone ?? 'ward_a') as ZoneId,
    destinationZone: 'lab' as ZoneId,
    patientMrn: '',
    priority: 'routine' as DispatchPriority,
  });

  const filtered = useMemo(() => {
    return dispatches.filter((d) => {
      if (statusFilter !== 'all' && d.status !== statusFilter) return false;
      return true;
    });
  }, [dispatches, statusFilter]);

  const queuedDispatches = useMemo(
    () => dispatches.filter((d) => d.status === 'queued'),
    [dispatches],
  );

  // Find largest same-route cluster among queued tasks
  const recommendedCluster = useMemo(() => {
    const groups = new Map<string, DispatchTask[]>();
    queuedDispatches.forEach((d) => {
      const key = `${d.originZone}__${d.destinationZone}`;
      groups.set(key, [...(groups.get(key) ?? []), d]);
    });
    let best: DispatchTask[] = [];
    groups.forEach((list) => {
      if (list.length >= 2 && list.length > best.length) best = list;
    });
    return best;
  }, [queuedDispatches]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleBatchSelected = async () => {
    const targets = dispatches.filter((d) => selectedIds.includes(d.id) && d.status === 'queued');
    if (targets.length < 2) {
      setBatchNotice('Select at least 2 queued dispatches to combine into a single porter trip.');
      return;
    }
    setBusy(true);
    setBatchNotice(null);
    try {
      const batchId = await onBatchConsolidate(targets, staffName);
      setSelectedIds([]);
      setBatchNotice(`Combined ${targets.length} tasks into single run ${batchId}.`);
    } catch (err) {
      setBatchNotice(err instanceof Error ? err.message : 'Unable to consolidate tasks.');
    } finally {
      setBusy(false);
    }
  };

  const handleAutoGroup = async () => {
    if (recommendedCluster.length < 2) return;
    setBusy(true);
    setBatchNotice(null);
    try {
      const batchId = await onBatchConsolidate(recommendedCluster, staffName);
      setSelectedIds([]);
      setBatchNotice(
        `Auto-grouped ${recommendedCluster.length} matching corridor tasks into run ${batchId}.`,
      );
    } catch (err) {
      setBatchNotice(err instanceof Error ? err.message : 'Unable to auto-group tasks.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = dispatchInputSchema.safeParse({
      ...form,
      patientMrn: form.patientMrn.trim().toUpperCase(),
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Please review dispatch fields.');
      return;
    }
    setBusy(true);
    try {
      await onCreateDispatch(parsed.data);
      setModalOpen(false);
      onClearInitialOrigin?.();
      setForm({
        title: '',
        category: 'specimen_pickup',
        originZone: 'ward_a',
        destinationZone: 'lab',
        patientMrn: '',
        priority: 'routine',
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to create dispatch.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#14212B]">
            Consolidated dispatch queue
          </h1>
          <p className="text-sm text-[#52606D] mt-1">
            Eliminate redundant single-item corridor trips by grouping pickups and deliveries sharing the same route.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F6A6E] hover:bg-[#0B5255] rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>New dispatch</span>
        </button>
      </div>

      {/* Auto-Consolidation Suggestion Banner */}
      {recommendedCluster.length >= 2 && (
        <div className="bg-[#EAF3F3] border border-[#C6DFDF] rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[#14212B]">
              {recommendedCluster.length} queued tasks share the route{' '}
              {ZONE_META[recommendedCluster[0].originZone].shortLabel} to{' '}
              {ZONE_META[recommendedCluster[0].destinationZone].shortLabel}
            </p>
            <p className="text-xs text-[#52606D] mt-0.5">
              Bundle them into one porter run to eliminate {recommendedCluster.length - 1} redundant corridor trip{recommendedCluster.length - 1 > 1 ? 's' : ''}.
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={handleAutoGroup}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0F6A6E] hover:bg-[#0B5255] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Auto-group same route</span>
          </button>
        </div>
      )}

      {batchNotice && (
        <div className="px-4 py-3 bg-white border border-[#E2E8EC] rounded-lg text-sm text-[#0F6A6E] flex items-center justify-between gap-3">
          <span>{batchNotice}</span>
          <button
            type="button"
            onClick={() => setBatchNotice(null)}
            className="text-xs text-[#52606D] hover:text-[#14212B]"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Segmented Status Filters + Batch Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EBF0F2] rounded-lg w-fit">
          {(['all', 'queued', 'batched', 'en_route', 'delivered'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-white text-[#14212B] shadow-xs'
                  : 'text-[#52606D] hover:text-[#14212B]'
              }`}
            >
              {st === 'all' ? 'All tasks' : DISPATCH_STATUS_LABELS[st]}
            </button>
          ))}
        </div>

        {selectedIds.length > 0 && (
          <button
            type="button"
            disabled={busy || selectedIds.length < 2}
            onClick={handleBatchSelected}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#14212B] hover:bg-[#1e3140] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Consolidate {selectedIds.length} selected</span>
          </button>
        )}
      </div>

      {/* Dispatch Table */}
      <div className="bg-white border border-[#E2E8EC] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E8EC] text-xs font-medium text-[#52606D] bg-[#F7F9FA]">
                <th className="py-3 pl-5 pr-2 w-10">
                  <span className="sr-only">Select</span>
                </th>
                <th className="py-3 px-3">Task & Category</th>
                <th className="py-3 px-3 whitespace-nowrap">Corridor route</th>
                <th className="py-3 px-3 whitespace-nowrap">Priority</th>
                <th className="py-3 px-3 whitespace-nowrap">Batch / Status</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Saved</th>
                <th className="py-3 px-5 text-right whitespace-nowrap">Advance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8EC] text-sm">
              {filtered.map((d) => {
                const isQueued = d.status === 'queued';
                const isTerminal = d.status === 'delivered' || d.status === 'cancelled';
                const locked = isTerminal && !isAdmin;
                const checked = selectedIds.includes(d.id);

                return (
                  <tr
                    key={d.id}
                    className={`transition-colors ${
                      checked ? 'bg-[#EAF3F3]/45' : 'hover:bg-[#F7F9FA]/60'
                    }`}
                  >
                    <td className="py-3.5 pl-5 pr-2">
                      {isQueued ? (
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSelect(d.id)}
                          aria-label={`Select ${d.title}`}
                          className="rounded border-[#CBD5DC] text-[#0F6A6E] focus:ring-[#0F6A6E]"
                        />
                      ) : (
                        <span className="text-[#CBD5DC]">—</span>
                      )}
                    </td>
                    <td className="py-3.5 px-3">
                      <p className="font-medium text-[#14212B]">{d.title}</p>
                      <p className="text-xs text-[#52606D] mt-0.5 flex flex-wrap items-center gap-x-1.5">
                        <span>{DISPATCH_CATEGORY_LABELS[d.category]}</span>
                        {d.patientMrn && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">{d.patientMrn}</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{formatTimestamp(d.updatedAt)}</span>
                      </p>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap text-[#14212B]">
                      {ZONE_META[d.originZone].shortLabel} → {ZONE_META[d.destinationZone].shortLabel}
                    </td>
                    <td className="py-3.5 px-3 text-xs">
                      <PriorityText priority={d.priority} />
                    </td>
                    <td className="py-3.5 px-3 text-xs">
                      <DispatchStatusText status={d.status} />
                      {d.batchId && (
                        <p className="font-mono tabular-nums text-[#52606D] mt-0.5">
                          {d.batchId}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums whitespace-nowrap text-[#0F6A6E]">
                      {formatDistance(d.savedMeters)}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      {!locked ? (
                        <div className="inline-flex items-center gap-1.5">
                          {(d.status === 'queued' || d.status === 'batched') && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => onUpdateStatus(d.id, 'en_route', staffName)}
                              className="px-2.5 py-1.5 text-xs font-medium text-[#14212B] bg-[#F7F9FA] hover:bg-[#EAF3F3] border border-[#E2E8EC] rounded-md transition-colors"
                            >
                              Start run
                            </button>
                          )}
                          {d.status === 'en_route' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => onUpdateStatus(d.id, 'delivered', staffName)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-[#1E754E] hover:bg-[#175e3e] rounded-md transition-colors"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Mark delivered
                            </button>
                          )}
                          {!isTerminal && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => onUpdateStatus(d.id, 'cancelled', d.assignedToName || staffName)}
                              className="px-2 py-1.5 text-xs text-[#52606D] hover:text-[#B91C1C] transition-colors"
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-[#52606D]">Completed</span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-sm text-[#52606D]">
                    No dispatches match this filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Dispatch Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-[#14212B]/40 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8EC] rounded-xl w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E2E8EC] flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#14212B]">New corridor dispatch</h2>
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  onClearInitialOrigin?.();
                }}
                className="p-1 text-[#52606D] hover:text-[#14212B]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#52606D] mb-1">
                  Task title
                </label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="E.g. Specimen vials pickup from Rm 203-A"
                  className="w-full px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg focus:outline-none focus:border-[#0F6A6E]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#52606D] mb-1">Category</label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value as DispatchCategory })
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg bg-white focus:outline-none focus:border-[#0F6A6E]"
                  >
                    {Object.entries(DISPATCH_CATEGORY_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#52606D] mb-1">Priority</label>
                  <select
                    value={form.priority}
                    onChange={(e) =>
                      setForm({ ...form, priority: e.target.value as DispatchPriority })
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg bg-white focus:outline-none focus:border-[#0F6A6E]"
                  >
                    {Object.entries(PRIORITY_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#52606D] mb-1">
                    Origin zone
                  </label>
                  <select
                    value={form.originZone}
                    onChange={(e) => setForm({ ...form, originZone: e.target.value as ZoneId })}
                    className="w-full px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg bg-white focus:outline-none focus:border-[#0F6A6E]"
                  >
                    {ZONE_LIST.map((z) => (
                      <option key={z} value={z}>
                        {ZONE_META[z].label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#52606D] mb-1">
                    Destination zone
                  </label>
                  <select
                    value={form.destinationZone}
                    onChange={(e) =>
                      setForm({ ...form, destinationZone: e.target.value as ZoneId })
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg bg-white focus:outline-none focus:border-[#0F6A6E]"
                  >
                    {ZONE_LIST.map((z) => (
                      <option key={z} value={z}>
                        {ZONE_META[z].label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#52606D] mb-1">
                  Patient MRN (optional)
                </label>
                <input
                  value={form.patientMrn}
                  onChange={(e) => setForm({ ...form, patientMrn: e.target.value.toUpperCase() })}
                  placeholder="SJ-2041"
                  className="w-full px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg font-mono focus:outline-none focus:border-[#0F6A6E]"
                />
              </div>

              {formError && (
                <p className="text-xs text-[#B91C1C]" role="alert">
                  {formError}
                </p>
              )}

              <div className="pt-3 flex items-center justify-end gap-3 border-t border-[#E2E8EC]">
                <button
                  type="button"
                  onClick={() => {
                    setModalOpen(false);
                    onClearInitialOrigin?.();
                  }}
                  className="px-4 py-2 text-sm font-medium text-[#52606D] hover:text-[#14212B]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 text-sm font-medium text-white bg-[#0F6A6E] hover:bg-[#0B5255] disabled:opacity-60 rounded-lg transition-colors"
                >
                  {busy ? 'Creating…' : 'Queue dispatch'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
