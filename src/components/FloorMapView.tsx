import { useMemo, useState } from 'react';
import { Layers, Plus, Route, Users } from 'lucide-react';
import {
  DispatchTask,
  formatDistance,
  PatientRecord,
  RemoteRound,
  ZONE_LIST,
  ZONE_META,
  ZoneId,
} from '../types/hospital';
import { getZoneCounts } from '../lib/hospitalService';
import { CareStageText, DispatchStatusText } from './StatusText';

interface FloorMapViewProps {
  patients: PatientRecord[];
  dispatches: DispatchTask[];
  rounds: RemoteRound[];
  onBatchZone: (zoneId: ZoneId) => Promise<void>;
  onQuickDispatchFromZone: (zoneId: ZoneId) => void;
  busy: boolean;
}

export function FloorMapView({
  patients,
  dispatches,
  rounds,
  onBatchZone,
  onQuickDispatchFromZone,
  busy,
}: FloorMapViewProps) {
  const [selectedZone, setSelectedZone] = useState<ZoneId>('ward_a');

  const zoneCounts = useMemo(
    () => getZoneCounts(patients, dispatches, rounds),
    [patients, dispatches, rounds],
  );

  const activeRoutes = useMemo(() => {
    const map = new Map<string, { origin: ZoneId; dest: ZoneId; count: number; hasBatched: boolean }>();
    dispatches
      .filter((d) => d.status !== 'delivered' && d.status !== 'cancelled' && d.originZone !== d.destinationZone)
      .forEach((d) => {
        const key = `${d.originZone}__${d.destinationZone}`;
        const prev = map.get(key);
        map.set(key, {
          origin: d.originZone,
          dest: d.destinationZone,
          count: (prev?.count ?? 0) + 1,
          hasBatched: Boolean(prev?.hasBatched || d.batchId),
        });
      });
    return Array.from(map.values());
  }, [dispatches]);

  const zonePatients = patients.filter((p) => p.zoneId === selectedZone && p.careStage !== 'discharged');
  const zoneDispatches = dispatches.filter(
    (d) =>
      (d.originZone === selectedZone || d.destinationZone === selectedZone) &&
      d.status !== 'delivered' &&
      d.status !== 'cancelled',
  );
  const queuedOriginCount = dispatches.filter(
    (d) => d.originZone === selectedZone && d.status === 'queued',
  ).length;
  const zoneRounds = rounds.filter(
    (r) => r.zoneId === selectedZone && r.status !== 'resolved' && r.status !== 'cancelled',
  );

  const meta = ZONE_META[selectedZone];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#14212B]">
            Level 2 floor map
          </h1>
          <p className="text-sm text-[#52606D] mt-1">
            Inspect active corridor traffic between wings and batch pending pickups before dispatching a porter.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs text-[#52606D]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-0.5 bg-[#0F6A6E]" />
            Batched route
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-0.5 border-t border-dashed border-[#A16207]" />
            Unbatched request
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Interactive SVG Architectural Floor Plan */}
        <div className="xl:col-span-8 bg-white border border-[#E2E8EC] rounded-xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <span className="text-xs font-medium text-[#52606D]">
              St. Jude General · Main Level 2 Schematic
            </span>
            <span className="text-xs font-mono tabular-nums text-[#52606D]">
              {activeRoutes.length} active corridor routes
            </span>
          </div>

          <div className="w-full overflow-x-auto">
            <svg
              viewBox="0 0 820 420"
              className="w-full min-w-[620px] h-auto select-none"
              role="img"
              aria-label="Interactive hospital level 2 floor plan showing active dispatch routes"
            >
              {/* Subtle outer corridor floor */}
              <rect
                x="14"
                y="14"
                width="792"
                height="392"
                rx="12"
                fill="#F7F9FA"
                stroke="#E2E8EC"
                strokeWidth="1.5"
              />
              {/* Main east-west spine corridor */}
              <rect x="34" y="182" width="752" height="68" rx="6" fill="#EDF2F4" />
              <text
                x="56"
                y="221"
                fill="#64748B"
                fontSize="10"
                fontFamily="IBM Plex Mono, monospace"
                letterSpacing="0.06em"
              >
                MAIN SPINE CORRIDOR
              </text>
              <text
                x="612"
                y="221"
                fill="#64748B"
                fontSize="10"
                fontFamily="IBM Plex Mono, monospace"
                letterSpacing="0.06em"
              >
                QUIET TRANSFER LANE
              </text>

              {/* Zone Blocks */}
              {ZONE_LIST.map((zoneId) => {
                const z = ZONE_META[zoneId];
                const counts = zoneCounts[zoneId];
                const isSelected = selectedZone === zoneId;
                const totalLoad = counts.pendingOut + counts.pendingIn + counts.rounds;

                return (
                  <g
                    key={zoneId}
                    onClick={() => setSelectedZone(zoneId)}
                    className="cursor-pointer transition-opacity"
                  >
                    <rect
                      x={z.x}
                      y={z.y}
                      width={z.w}
                      height={z.h}
                      rx="8"
                      fill={isSelected ? '#EAF3F3' : '#FFFFFF'}
                      stroke={isSelected ? '#0F6A6E' : totalLoad >= 3 ? '#D9A441' : '#CBD5DC'}
                      strokeWidth={isSelected ? 2 : 1.25}
                    />
                    <text
                      x={z.x + 14}
                      y={z.y + (z.h < 60 ? 22 : 28)}
                      fill="#14212B"
                      fontSize={z.h < 60 ? 12 : 13.5}
                      fontWeight="600"
                      fontFamily="Plus Jakarta Sans, sans-serif"
                    >
                      {z.shortLabel}
                    </text>
                    <text
                      x={z.x + 14}
                      y={z.y + (z.h < 60 ? 37 : 46)}
                      fill="#52606D"
                      fontSize="11"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {z.rooms}
                    </text>
                    {z.h >= 60 && (
                      <>
                        <text
                          x={z.x + 14}
                          y={z.y + z.h - 32}
                          fill="#14212B"
                          fontSize="11.5"
                          fontFamily="IBM Plex Mono, monospace"
                        >
                          {counts.patients} patients · {counts.rounds} rounds
                        </text>
                        <text
                          x={z.x + 14}
                          y={z.y + z.h - 14}
                          fill={counts.pendingOut + counts.pendingIn > 0 ? '#0F6A6E' : '#64748B'}
                          fontSize="11"
                          fontFamily="IBM Plex Mono, monospace"
                        >
                          {counts.pendingOut} out · {counts.pendingIn} in
                        </text>
                      </>
                    )}
                  </g>
                );
              })}

              {/* Live Active Dispatch Route Arcs */}
              {activeRoutes.map((route) => {
                const a = ZONE_META[route.origin];
                const b = ZONE_META[route.dest];
                const x1 = a.x + a.w / 2;
                const y1 = a.y + a.h / 2;
                const x2 = b.x + b.w / 2;
                const y2 = b.y + b.h / 2;
                const mx = (x1 + x2) / 2;
                const my = (y1 + y2) / 2 - 22;

                return (
                  <g key={`${route.origin}-${route.dest}`} className="pointer-events-none">
                    <path
                      d={`M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`}
                      fill="none"
                      stroke={route.hasBatched ? '#0F6A6E' : '#A16207'}
                      strokeWidth={Math.min(3.5, 1.75 + route.count * 0.6)}
                      strokeDasharray={route.hasBatched ? undefined : '6 5'}
                      opacity="0.88"
                    />
                    <circle cx={mx} cy={(y1 + y2) / 2 - 11} r="10" fill="#FFFFFF" stroke={route.hasBatched ? '#0F6A6E' : '#A16207'} strokeWidth="1.5" />
                    <text
                      x={mx}
                      y={(y1 + y2) / 2 - 7}
                      textAnchor="middle"
                      fill="#14212B"
                      fontSize="10"
                      fontWeight="600"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {route.count}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Selected Zone Inspector Panel */}
        <div className="xl:col-span-4 bg-white border border-[#E2E8EC] rounded-xl overflow-hidden">
          <div className="p-6 border-b border-[#E2E8EC]">
            <p className="text-xs text-[#52606D] mb-1">
              {meta.wing} · {meta.rooms}
            </p>
            <h2 className="text-xl font-bold text-[#14212B]">{meta.label}</h2>

            <div className="grid grid-cols-3 gap-4 mt-5 pt-4 border-t border-[#E2E8EC]">
              <div>
                <p className="text-xs text-[#52606D]">Patients</p>
                <p className="text-lg font-semibold font-mono tabular-nums text-[#14212B]">
                  {zonePatients.length}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#52606D]">Dispatches</p>
                <p className="text-lg font-semibold font-mono tabular-nums text-[#0F6A6E]">
                  {zoneDispatches.length}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#52606D]">Rounds</p>
                <p className="text-lg font-semibold font-mono tabular-nums text-[#A16207]">
                  {zoneRounds.length}
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => onQuickDispatchFromZone(selectedZone)}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F6A6E] hover:bg-[#0B5255] rounded-lg transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Create dispatch from {meta.shortLabel}</span>
              </button>
              {queuedOriginCount >= 2 && (
                <button
                  type="button"
                  onClick={() => onBatchZone(selectedZone)}
                  disabled={busy}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-[#0F6A6E] bg-[#EAF3F3] hover:bg-[#dceaea] disabled:opacity-60 rounded-lg transition-colors"
                >
                  <Layers className="w-4 h-4" />
                  <span>Batch {queuedOriginCount} queued outgoing tasks</span>
                </button>
              )}
            </div>
          </div>

          <div className="divide-y divide-[#E2E8EC]">
            <div className="p-5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#14212B] mb-3">
                <Users className="w-3.5 h-3.5 text-[#52606D]" />
                <span>Active patients in zone</span>
              </div>
              {zonePatients.length === 0 ? (
                <p className="text-xs text-[#52606D]">No active bedside patients assigned here.</p>
              ) : (
                <div className="space-y-3">
                  {zonePatients.map((p) => (
                    <div key={p.id} className="flex items-start justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-medium text-[#14212B]">
                          <span className="font-mono tabular-nums">{p.bedCode}</span> · {p.displayLabel}
                        </p>
                        <p className="text-[#52606D] truncate mt-0.5">{p.nextAction}</p>
                      </div>
                      <CareStageText stage={p.careStage} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="p-5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#14212B] mb-3">
                <Route className="w-3.5 h-3.5 text-[#52606D]" />
                <span>Open corridor tasks</span>
              </div>
              {zoneDispatches.length === 0 ? (
                <p className="text-xs text-[#52606D]">No pending pickups or deliveries for this zone.</p>
              ) : (
                <div className="space-y-3">
                  {zoneDispatches.map((d) => (
                    <div key={d.id} className="flex items-start justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-medium text-[#14212B] truncate">{d.title}</p>
                        <p className="text-[#52606D] mt-0.5 font-mono tabular-nums">
                          {ZONE_META[d.originZone].shortLabel} → {ZONE_META[d.destinationZone].shortLabel} · {formatDistance(d.savedMeters)}
                        </p>
                      </div>
                      <DispatchStatusText status={d.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
