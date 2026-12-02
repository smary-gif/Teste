import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Bell,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  FolderOpen,
  Link2,
  MessageCircle,
  MessageSquare,
  Pause,
  Phone,
  Play,
  RefreshCw,
  Search,
  User,
  UserCheck,
  X,
} from 'lucide-react';
import { MEDS } from '../data/defaults';
import type { PatientCase } from '../types';
import { buildConsultationLinks } from './ConsultationModals';
import { norm, nowTime } from '../utils/helpers';

export type LiveColumnId =
  | 'confirmadas'
  | 'medico_ausente'
  | 'paciente_ausente'
  | 'sala_vazia'
  | 'em_consulta'
  | 'anteriores';

export interface LiveCardEntry {
  id: string;
  patient: PatientCase;
  col: LiveColumnId;
  badgeText: string;
  badgeTone: 'green' | 'amber' | 'sky';
  presenceText?: string;
  waitText?: string;
  waitUrgent?: boolean;
  durationMin?: number;
  startTime?: string;
  endTime?: string;
  receivedAt: string;
  doctorBanner: string;
  initialToleranceSec: number;
}

interface CrmLiveViewProps {
  patients: PatientCase[];
  onOpenPatientChat: (patientId: string) => void;
  onOpenDoctorChat: (patient: PatientCase) => void;
  onOpenNegotiation?: (patientId: string) => void;
  onStartCall?: (patient: PatientCase) => void;
  onOpenQuickSim?: (deptKey?: string, patientId?: string) => void;
  onToast?: (msg: string) => void;
}

function formatMinSec(totalSec: number): string {
  const abs = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(abs / 60);
  const s = abs % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function addMinutesStr(hhmm: string, mins: number): string {
  const [h, m] = hhmm.split(':').map((n) => parseInt(n, 10));
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const total = h * 60 + m + mins;
  const nh = Math.floor((total % (24 * 60)) / 60);
  const nm = total % 60;
  return `${String(nh).padStart(2, '0')}:${String(nm).padStart(2, '0')}`;
}

function buildInitialLiveQueue(patients: PatientCase[]): LiveCardEntry[] {
  const nonMeds = patients.filter((p) => !p.isMed);
  const entries: LiveCardEntry[] = [];
  const used = new Set<string>();

  const pickBy = (pred: (p: PatientCase) => boolean): PatientCase | undefined => {
    const found = nonMeds.find((p) => !used.has(p.id) && pred(p));
    if (found) used.add(found.id);
    return found;
  };

  // Seed active "Meu atendimento" lead first (nao_acessa)
  const pNaoAcessa1 =
    pickBy((p) => p.key === 'andamento' && p.sc.id === 'nao_acessa') ||
    pickBy((p) => p.key === 'andamento');
  if (pNaoAcessa1) {
    entries.push({
      id: `live-${pNaoAcessa1.id}`,
      patient: pNaoAcessa1,
      col: 'paciente_ausente',
      badgeText: 'Aguardando',
      badgeTone: 'amber',
      presenceText: 'Médico na sala · aguardando',
      waitText: 'Médico esperando há 10 min',
      waitUrgent: true,
      receivedAt: '08:29',
      doctorBanner: 'Médico na sala',
      initialToleranceSec: 621,
    });
  }

  // Second patient not accessed
  const pNaoAcessa2 =
    pickBy((p) => p.key === 'andamento' && p.sc.id === 'quer_remarcar') ||
    pickBy((p) => p.key === 'reagendamento');
  if (pNaoAcessa2) {
    entries.push({
      id: `live-${pNaoAcessa2.id}`,
      patient: pNaoAcessa2,
      col: 'paciente_ausente',
      badgeText: 'Aguardando',
      badgeTone: 'amber',
      presenceText: 'Médico na sala · paciente saiu',
      waitText: 'Médico esperando há menos de 1 min',
      waitUrgent: false,
      receivedAt: '08:47',
      doctorBanner: 'Médico aguardando na sala',
      initialToleranceSec: 55,
    });
  }

  // Doctor hasn't accessed cases
  const pMedAus1 =
    pickBy((p) => p.key === 'andamento' && p.sc.id === 'atrasado_medico') ||
    pickBy((p) => p.key === 'andamento');
  if (pMedAus1) {
    entries.push({
      id: `live-${pMedAus1.id}`,
      patient: pMedAus1,
      col: 'medico_ausente',
      badgeText: 'Aguardando',
      badgeTone: 'amber',
      presenceText: 'Paciente na sala · médico saiu',
      waitText: 'Paciente esperando há 7 min',
      waitUrgent: false,
      receivedAt: '08:22',
      doctorBanner: 'Médico ainda não entrou',
      initialToleranceSec: 420,
    });
  }

  const pMedAus2 = pickBy((p) => p.key === 'andamento');
  if (pMedAus2) {
    entries.push({
      id: `live-${pMedAus2.id}`,
      patient: pMedAus2,
      col: 'medico_ausente',
      badgeText: 'Aguardando',
      badgeTone: 'amber',
      presenceText: 'Paciente na sala · aguardando médico',
      waitText: 'Paciente esperando há 4 min',
      waitUrgent: false,
      receivedAt: '08:26',
      doctorBanner: 'Médico ainda não entrou',
      initialToleranceSec: 240,
    });
  }

  // Seed "Consulta em andamento" cards
  const inProgressSeeds = nonMeds.filter(
    (p) => !used.has(p.id) && p.key === 'andamento' && p.crm === 'Em andamento'
  );
  inProgressSeeds.forEach((p, idx) => {
    used.add(p.id);
    const start = p.hora || '08:41';
    entries.push({
      id: `live-${p.id}`,
      patient: p,
      col: 'em_consulta',
      badgeText: 'Consulta iniciada',
      badgeTone: 'green',
      presenceText: 'Paciente e médico na sala',
      durationMin: 6 + idx * 2,
      startTime: start,
      endTime: addMinutesStr(start, 18),
      receivedAt: start,
      doctorBanner: 'Consulta em andamento',
      initialToleranceSec: 0,
    });
  });

  // Fallback so "Consulta em andamento" always has visible active sessions
  if (!entries.some((e) => e.col === 'em_consulta')) {
    const pEm1 = pickBy((p) => p.key === 'confirmacao' || p.key === 'agendamento');
    if (pEm1) {
      entries.push({
        id: `live-${pEm1.id}`,
        patient: pEm1,
        col: 'em_consulta',
        badgeText: 'Consulta iniciada',
        badgeTone: 'green',
        presenceText: 'Paciente e médico na sala',
        durationMin: 6,
        startTime: '08:41',
        endTime: '08:59',
        receivedAt: '08:41',
        doctorBanner: 'Consulta em andamento',
        initialToleranceSec: 0,
      });
    }
  }

  // Seed "Anteriores" (recent history)
  const histSeeds = nonMeds.filter((p) => !used.has(p.id) && p.key === 'geral').slice(0, 3);
  histSeeds.forEach((p, idx) => {
    used.add(p.id);
    entries.push({
      id: `live-${p.id}`,
      patient: p,
      col: 'anteriores',
      badgeText: 'Provavelmente finalizada',
      badgeTone: 'amber',
      durationMin: 9 + idx * 3,
      receivedAt: p.hora || '08:15',
      doctorBanner: 'Histórico recente',
      initialToleranceSec: 0,
    });
  });

  // Confirmed upcoming consultations from remaining patients
  nonMeds.forEach((p, idx) => {
    if (used.has(p.id)) return;
    if (p.key === 'confirmacao' || p.key === 'agendamento' || p.key === 'reagendamento') {
      used.add(p.id);
      entries.push({
        id: `live-${p.id}`,
        patient: p,
        col: 'confirmadas',
        badgeText: idx % 2 === 0 ? 'Confirmou na véspera' : 'Confirmou às 7h',
        badgeTone: 'green',
        receivedAt: '07:00',
        doctorBanner: 'Agenda confirmada',
        initialToleranceSec: 0,
      });
    }
  });

  return entries;
}

export function CrmLiveView({
  patients,
  onOpenPatientChat,
  onOpenDoctorChat,
  onOpenNegotiation,
  onStartCall,
  onOpenQuickSim,
  onToast,
}: CrmLiveViewProps) {
  const [entries, setEntries] = useState<LiveCardEntry[]>(() => buildInitialLiveQueue(patients));
  const [distributionOn, setDistributionOn] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(() =>
    new Date().toLocaleTimeString('pt-BR', { hour12: false })
  );
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [doctorFilter, setDoctorFilter] = useState('Todos');
  const [scopeFilter, setScopeFilter] = useState<'todas' | 'primeira' | 'recorrencia'>('todas');
  const [scopeMenuOpen, setScopeMenuOpen] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const scopeDropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!scopeMenuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (scopeDropdownRef.current && !scopeDropdownRef.current.contains(e.target as Node)) {
        setScopeMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [scopeMenuOpen]);

  // "Meu atendimento" automatic delegation states
  const [activeCaseId, setActiveCaseId] = useState<string | null>(() => {
    const firstAlert = entries.find(
      (e) => e.col === 'paciente_ausente' || e.col === 'medico_ausente'
    );
    return firstAlert?.id ?? null;
  });
  const [retryQueueIds, setRetryQueueIds] = useState<string[]>([]);
  const [resolvedIds, setResolvedIds] = useState<string[]>(['resolved_seed_1']);
  const [elapsedTick, setElapsedTick] = useState(0);

  // Sync newly added patients if patients array changes
  useEffect(() => {
    setEntries((prev) => {
      const existingPatientIds = new Set(prev.map((e) => e.patient.id));
      const fresh = buildInitialLiveQueue(patients).filter(
        (e) => !existingPatientIds.has(e.patient.id)
      );
      return fresh.length ? [...prev, ...fresh] : prev;
    });
  }, [patients]);

  // Real-time 1s tolerance clock
  useEffect(() => {
    if (!distributionOn) return;
    const timer = window.setInterval(() => {
      setElapsedTick((t) => t + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [distributionOn]);

  // Automatic delegation when distribution is ON and no case is active
  useEffect(() => {
    if (!distributionOn || activeCaseId !== null) return;
    const nextPending = entries.find(
      (e) =>
        !resolvedIds.includes(e.id) &&
        !retryQueueIds.includes(e.id) &&
        (e.col === 'paciente_ausente' || e.col === 'medico_ausente')
    );
    if (!nextPending) return;
    const timer = window.setTimeout(() => {
      setActiveCaseId(nextPending.id);
      onToast?.(`Caso delegado automaticamente: ${nextPending.patient.first}`);
    }, 900);
    return () => window.clearTimeout(timer);
  }, [distributionOn, activeCaseId, entries, resolvedIds, retryQueueIds, onToast]);

  const allDoctors = useMemo(() => {
    const s = new Set<string>(MEDS);
    patients.forEach((p) => {
      if (p.medico) s.add(p.medico);
    });
    return Array.from(s).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [patients]);

  const filteredEntries = useMemo(() => {
    const q = norm(query.trim());
    return entries.filter((e) => {
      if (q && !norm(`${e.patient.nome} ${e.patient.medico} ${e.patient.tel}`).includes(q)) {
        return false;
      }
      if (doctorFilter !== 'Todos' && e.patient.medico !== doctorFilter) {
        return false;
      }
      if (scopeFilter === 'primeira' && !norm(e.patient.tipo).includes('primeir')) {
        return false;
      }
      if (scopeFilter === 'recorrencia' && !norm(e.patient.tipo).includes('recorr')) {
        return false;
      }
      return true;
    });
  }, [entries, query, doctorFilter, scopeFilter]);

  const activeCase = useMemo(() => {
    if (!activeCaseId) return null;
    return entries.find((e) => e.id === activeCaseId && !resolvedIds.includes(e.id)) || null;
  }, [entries, activeCaseId, resolvedIds]);

  const retryCases = useMemo(
    () =>
      retryQueueIds
        .map((id) => entries.find((e) => e.id === id))
        .filter((x): x is LiveCardEntry => Boolean(x)),
    [retryQueueIds, entries]
  );

  const urgentAlerts = useMemo(
    () =>
      entries.filter(
        (e) =>
          !resolvedIds.includes(e.id) &&
          (e.col === 'medico_ausente' || e.col === 'paciente_ausente')
      ),
    [entries, resolvedIds]
  );

  const handleResolution = (outcome: 'entering' | 'no_answer' | 'reschedule') => {
    if (!activeCase) return;
    const target = activeCase;

    if (outcome === 'entering') {
      const start = nowTime();
      setResolvedIds((prev) => (prev.includes(target.id) ? prev : [...prev, target.id]));
      setRetryQueueIds((prev) => prev.filter((id) => id !== target.id));
      setEntries((prev) =>
        prev.map((e) =>
          e.id === target.id
            ? {
                ...e,
                col: 'em_consulta',
                badgeText: 'Consulta iniciada',
                badgeTone: 'green',
                presenceText: 'Paciente e médico na sala',
                waitText: undefined,
                durationMin: 1,
                startTime: start,
                endTime: addMinutesStr(start, 18),
              }
            : e
        )
      );
      setActiveCaseId(null);
      onToast?.(`${target.patient.first} entrou na sala! Movido para Consulta em andamento.`);
      return;
    }

    if (outcome === 'no_answer') {
      setRetryQueueIds((prev) => (prev.includes(target.id) ? prev : [...prev, target.id]));
      setActiveCaseId(null);
      onToast?.(`${target.patient.first} movido para "Religar (também seus)".`);
      return;
    }

    // Reschedule
    setResolvedIds((prev) => (prev.includes(target.id) ? prev : [...prev, target.id]));
    setRetryQueueIds((prev) => prev.filter((id) => id !== target.id));
    setEntries((prev) =>
      prev.map((e) =>
        e.id === target.id
          ? {
              ...e,
              col: 'confirmadas',
              badgeText: 'Reagendamento solicitado',
              badgeTone: 'amber',
              presenceText: undefined,
              waitText: undefined,
            }
          : e
      )
    );
    setActiveCaseId(null);
    if (onOpenNegotiation) {
      onOpenNegotiation(target.patient.id);
    } else if (onOpenQuickSim) {
      onOpenQuickSim('reagendamento', target.patient.id);
    }
    onToast?.(`Abrindo reagendamento para ${target.patient.nome}.`);
  };

  const handleRefresh = () => {
    setLastUpdated(new Date().toLocaleTimeString('pt-BR', { hour12: false }));
    onToast?.('Consultas ao vivo atualizadas.');
  };

  const totalAttempts = resolvedIds.length - 1 + retryQueueIds.length;
  const userResolvedCount = Math.max(1, resolvedIds.length);
  const recoveryPct =
    totalAttempts > 0 ? Math.round(((resolvedIds.length - 1) / totalAttempts) * 100) : 0;

  const scopeLabelMap: Record<'todas' | 'primeira' | 'recorrencia', string> = {
    todas: 'Todas as consultas',
    primeira: 'Primeira consulta',
    recorrencia: 'Recorrência',
  };

  const LIVE_COLUMNS: Array<{
    id: LiveColumnId;
    kicker: string;
    title: string;
    icon: 'check' | 'alert' | 'empty' | 'pulse' | 'history';
  }> = [
    { id: 'confirmadas', kicker: 'Próximas', title: 'Confirmadas', icon: 'check' },
    { id: 'medico_ausente', kicker: 'Agora', title: 'Médico não acessou', icon: 'alert' },
    {
      id: 'paciente_ausente',
      kicker: 'Agora · tolerância de 5 min',
      title: 'Paciente não acessou',
      icon: 'alert',
    },
    { id: 'sala_vazia', kicker: 'Agora', title: 'Sala vazia', icon: 'empty' },
    { id: 'em_consulta', kicker: 'Agora', title: 'Consulta em andamento', icon: 'pulse' },
    { id: 'anteriores', kicker: 'Histórico', title: 'Anteriores', icon: 'history' },
  ];

  return (
    <div className="space-y-3.5">
      {/* Toolbar */}
      <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <button
              type="button"
              onClick={handleRefresh}
              className="inline-flex items-center gap-1.5 text-[var(--muted)] hover:text-[var(--ink)] font-mono-num"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Última atualização às {lastUpdated}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setDistributionOn((v) => !v);
                onToast?.(
                  distributionOn
                    ? 'Recebimento automático pausado.'
                    : 'Distribuição automática ligada.'
                );
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold hover:border-[var(--accent)]"
            >
              {distributionOn ? (
                <Pause className="h-3.5 w-3.5 text-[var(--muted)]" />
              ) : (
                <Play className="h-3.5 w-3.5 text-emerald-600" />
              )}
              <span>{distributionOn ? 'Pausar recebimento' : 'Retomar recebimento'}</span>
            </button>

            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--muted)]">
              <span
                className={`h-2 w-2 rounded-full ${
                  distributionOn ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
              />
              <span>{distributionOn ? 'Distribuição ligada' : 'Distribuição pausada'}</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 relative">
            {/* Search toggle / input */}
            {searchOpen ? (
              <div className="flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5">
                <Search className="h-3.5 w-3.5 text-[var(--muted)]" />
                <input
                  type="text"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Buscar paciente ou médico..."
                  className="w-44 bg-transparent text-xs focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setSearchOpen(false);
                  }}
                  className="text-[var(--muted)] hover:text-[var(--ink)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                title="Buscar consulta"
                aria-label="Buscar consulta"
                className="h-8 w-8 rounded-xl border border-[var(--line)] grid place-items-center text-[var(--muted)] hover:text-[var(--ink)] hover:border-[var(--accent)]"
              >
                <Search className="h-3.5 w-3.5" />
              </button>
            )}

            <select
              aria-label="Filtrar por médico"
              value={doctorFilter}
              onChange={(e) => setDoctorFilter(e.target.value)}
              className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
            >
              <option value="Todos">Todos os médicos</option>
              {allDoctors.map((doc) => (
                <option key={doc} value={doc}>
                  {doc}
                </option>
              ))}
            </select>

            {/* Custom "Todas as consultas" Dropdown matching screenshot */}
            <div className="relative" ref={scopeDropdownRef}>
              <button
                type="button"
                onClick={() => setScopeMenuOpen((o) => !o)}
                aria-haspopup="listbox"
                aria-expanded={scopeMenuOpen}
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--ink)] hover:border-[var(--accent)] whitespace-nowrap"
              >
                <span>{scopeLabelMap[scopeFilter]}</span>
                <ChevronDown className="h-3.5 w-3.5 text-[var(--muted)]" />
              </button>

              {scopeMenuOpen && (
                <div
                  role="listbox"
                  className="absolute right-0 top-full mt-1.5 z-40 w-48 rounded-2xl border border-[var(--line)] bg-[var(--surface)] shadow-xl p-1.5 space-y-0.5 text-xs"
                >
                  {(
                    [
                      ['todas', 'Todas as consultas'],
                      ['primeira', 'Primeira consulta'],
                      ['recorrencia', 'Recorrência'],
                    ] as const
                  ).map(([val, label]) => {
                    const selected = scopeFilter === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        onClick={() => {
                          setScopeFilter(val);
                          setScopeMenuOpen(false);
                        }}
                        className={`w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition-colors ${
                          selected
                            ? 'border border-[var(--line)] bg-[var(--surface-2)] font-semibold text-[var(--ink)]'
                            : 'text-[var(--ink)] hover:bg-[var(--surface-2)]'
                        }`}
                      >
                        <span className="truncate">{label}</span>
                        {selected && <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Notifications Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                title="Alertas ao vivo"
                aria-label="Alertas ao vivo"
                className="relative h-8 w-8 rounded-xl border border-[var(--line)] grid place-items-center text-[var(--muted)] hover:text-[var(--ink)]"
              >
                <Bell className="h-4 w-4" />
                {urgentAlerts.length > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 min-w-[16px] rounded-full bg-rose-600 text-white text-[10px] font-bold px-1 grid place-items-center">
                    {urgentAlerts.length}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-10 z-30 w-72 rounded-2xl border border-[var(--line)] bg-[var(--surface)] shadow-2xl p-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <strong>Alertas em tempo real ({urgentAlerts.length})</strong>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-[var(--muted)] hover:text-[var(--ink)]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="space-y-1.5 max-h-56 overflow-y-auto">
                    {urgentAlerts.length > 0 ? (
                      urgentAlerts.map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => {
                            setActiveCaseId(a.id);
                            setNotifOpen(false);
                          }}
                          className="w-full text-left rounded-xl border border-[var(--line)] p-2 hover:border-[var(--accent)] space-y-0.5"
                        >
                          <strong className="block truncate">{a.patient.nome}</strong>
                          <span className="text-[11px] text-amber-700 block">
                            {a.waitText || a.presenceText}
                          </span>
                        </button>
                      ))
                    ) : (
                      <p className="text-xs text-[var(--muted)] py-2 text-center">
                        Nenhum alerta pendente no momento.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Active Monitors Cluster (Paciente / Médico) */}
            <div className="hidden xl:flex items-center gap-3 pl-2 border-l border-[var(--line)] text-[11px] text-[var(--muted)]">
              <div className="flex items-center gap-1.5">
                <span>Paciente</span>
                <div className="flex -space-x-1.5">
                  <span className="relative h-7 w-7 rounded-full bg-[#fed7aa] text-[#9a3412] font-bold text-[10px] grid place-items-center border-2 border-[var(--surface)]">
                    CC
                    <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full bg-emerald-500 border border-white" />
                  </span>
                  <span className="relative h-7 w-7 rounded-full bg-[#bae6fd] text-[#0369a1] font-bold text-[10px] grid place-items-center border-2 border-[var(--surface)]">
                    SM
                    <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full bg-emerald-500 border border-white" />
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <span>Médico</span>
                <span className="relative h-7 w-7 rounded-full bg-[#bbf7d0] text-[#14532d] font-bold text-[10px] grid place-items-center border-2 border-[var(--surface)]">
                  IB
                  <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full bg-emerald-500 border border-white" />
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Split: Horizontal Live Columns (Left) + Meu atendimento Automatic Delegation Panel (Right) */}
      <div className="flex flex-col lg:flex-row gap-3.5 items-stretch">
        {/* Left: Horizontally Scrollable Live Columns */}
        <div className="flex-1 min-w-0 flex gap-3 overflow-x-auto pb-2 items-start">
          {LIVE_COLUMNS.map((col) => {
            const colCards = filteredEntries.filter((e) => e.col === col.id);
            return (
              <section
                key={col.id}
                className="w-[285px] sm:w-[295px] shrink-0 rounded-2xl border border-[var(--line)] bg-[var(--surface-2)] p-3 space-y-2.5 min-h-[420px]"
              >
                <div className="space-y-0.5 px-1">
                  <span className="text-[11px] font-medium text-[var(--muted)] block">
                    {col.kicker}
                  </span>
                  <div className="flex items-center gap-2">
                    {col.icon === 'check' ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    ) : col.icon === 'pulse' ? (
                      <Activity className="h-4 w-4 text-emerald-600 shrink-0" />
                    ) : col.icon === 'history' ? (
                      <Clock className="h-4 w-4 text-emerald-600 shrink-0" />
                    ) : col.icon === 'empty' ? (
                      <Clock className="h-4 w-4 text-[var(--ink)] shrink-0" />
                    ) : (
                      <User className="h-4 w-4 text-amber-600 shrink-0" />
                    )}
                    <strong className="text-sm font-bold text-[var(--ink)] truncate">
                      {col.title}
                    </strong>
                    <span className="inline-flex items-center justify-center rounded-md bg-[var(--surface)] border border-[var(--line)] px-2 py-0.5 text-[11px] font-bold font-mono-num text-[var(--muted)]">
                      {colCards.length}
                    </span>
                  </div>
                </div>

                <div className="space-y-2.5 max-h-[600px] overflow-y-auto pr-0.5">
                  {colCards.length > 0 ? (
                    colCards.map((item) => {
                      const p = item.patient;
                      const isExp = expandedId === item.id;
                      const isActive = activeCaseId === item.id;
                      return (
                        <div
                          key={item.id}
                          className={`rounded-xl border bg-[var(--surface)] p-3.5 space-y-2.5 transition-colors ${
                            isActive
                              ? 'border-[#0e5a36] ring-1 ring-[#0e5a36]/20'
                              : 'border-[var(--line)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] text-[var(--muted)]">Paciente</span>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold border whitespace-nowrap ${
                                item.badgeTone === 'green'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : item.badgeTone === 'sky'
                                    ? 'bg-sky-50 text-sky-700 border-sky-200'
                                    : 'bg-amber-50 text-amber-700 border-amber-200'
                              }`}
                            >
                              {item.badgeText}
                            </span>
                          </div>

                          <strong className="text-sm font-bold text-[var(--ink)] block truncate">
                            {p.nome}
                          </strong>

                          <div className="space-y-0.5">
                            <span className="text-[11px] text-[var(--muted)] block">
                              Médico responsável
                            </span>
                            <span className="text-xs font-medium text-[var(--ink)] block truncate">
                              {p.medico}
                            </span>
                          </div>

                          {item.presenceText && (
                            <div className="rounded-lg bg-[var(--surface-2)] px-2.5 py-1.5 flex items-center gap-2 text-[11px] font-medium text-[var(--ink)]">
                              <span
                                className={`h-2 w-2 rounded-full shrink-0 ${
                                  item.badgeTone === 'green' ? 'bg-emerald-500' : 'bg-amber-500'
                                }`}
                              />
                              <span className="truncate">{item.presenceText}</span>
                            </div>
                          )}

                          {col.id === 'em_consulta' && (
                            <div className="space-y-1 text-xs">
                              <div className="flex items-center gap-1.5 text-[var(--ink)] font-medium">
                                <Clock className="h-3.5 w-3.5 text-[var(--muted)] shrink-0" />
                                <span>Em consulta há {item.durationMin ?? 6} min</span>
                              </div>
                              {item.startTime && (
                                <span className="text-[11px] text-[var(--muted)] font-mono-num block">
                                  Início {item.startTime} · término previsto {item.endTime}
                                </span>
                              )}
                            </div>
                          )}

                          {col.id === 'anteriores' && item.durationMin !== undefined && (
                            <span className="text-xs text-[var(--muted)] block">
                              Durou {item.durationMin} min
                            </span>
                          )}

                          {item.waitText && (
                            <div
                              className={`flex items-center gap-1.5 text-xs font-semibold ${
                                item.waitUrgent ? 'text-rose-600' : 'text-amber-600'
                              }`}
                            >
                              <Clock className="h-3.5 w-3.5 shrink-0" />
                              <span>{item.waitText}</span>
                            </div>
                          )}

                          {/* Paciente & Médico 4-icon rows */}
                          <div className="pt-2 border-t border-[var(--line)] space-y-1.5 text-[11px] text-[var(--muted)]">
                            <div className="flex items-center justify-between gap-2">
                              <span>Paciente</span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => onOpenPatientChat(p.id)}
                                  title="Chat ClickChat do paciente"
                                  className="h-6 w-6 rounded-md grid place-items-center hover:bg-[var(--surface-2)] hover:text-[#0e5a36]"
                                >
                                  <MessageSquare className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onOpenNegotiation?.(p.id)}
                                  title="Detalhes / Negociação"
                                  className="h-6 w-6 rounded-md grid place-items-center hover:bg-[var(--surface-2)] hover:text-[#0e5a36]"
                                >
                                  <User className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onOpenPatientChat(p.id)}
                                  title="WhatsApp do paciente"
                                  className="h-6 w-6 rounded-md grid place-items-center hover:bg-[var(--surface-2)] hover:text-[#0e5a36]"
                                >
                                  <MessageCircle className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (onStartCall) {
                                      onStartCall(p);
                                    } else {
                                      onToast?.(`Ligando para ${p.nome} (${p.tel})...`);
                                    }
                                  }}
                                  title={`Ligar para ${p.tel}`}
                                  className="h-6 w-6 rounded-md grid place-items-center hover:bg-[var(--surface-2)] hover:text-[#0e5a36]"
                                >
                                  <Phone className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-2">
                              <span>Médico</span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => onOpenDoctorChat(p)}
                                  title="Chat com o médico"
                                  className="h-6 w-6 rounded-md grid place-items-center hover:bg-[var(--surface-2)] hover:text-[#0e5a36]"
                                >
                                  <MessageSquare className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onOpenDoctorChat(p)}
                                  title="Perfil do médico"
                                  className="h-6 w-6 rounded-md grid place-items-center hover:bg-[var(--surface-2)] hover:text-[#0e5a36]"
                                >
                                  <User className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onOpenDoctorChat(p)}
                                  title="WhatsApp do médico"
                                  className="h-6 w-6 rounded-md grid place-items-center hover:bg-[var(--surface-2)] hover:text-[#0e5a36]"
                                >
                                  <MessageCircle className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onToast?.(`Contato iniciado com ${p.medico} às ${nowTime()}.`)
                                  }
                                  title="Ligar para médico"
                                  className="h-6 w-6 rounded-md grid place-items-center hover:bg-[var(--surface-2)] hover:text-[#0e5a36]"
                                >
                                  <Phone className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>

                          {isExp && (
                            <div className="rounded-lg bg-[var(--surface-2)] border border-[var(--line)] p-2.5 space-y-2 text-[11px]">
                              <div className="font-mono-num text-[var(--muted)] space-y-0.5">
                                <div>
                                  {p.proc} · {p.tipo} · consulta {p.hora}
                                </div>
                                <div>{p.tel}</div>
                              </div>
                              <div className="flex items-center gap-1.5">
                                {(col.id === 'medico_ausente' || col.id === 'paciente_ausente') && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveCaseId(item.id);
                                      onToast?.(
                                        `${p.first} delegado para o painel "Meu atendimento".`
                                      );
                                    }}
                                    className="flex-1 rounded-lg bg-[#0e5a36] text-white py-1.5 px-2 font-semibold inline-flex items-center justify-center gap-1"
                                  >
                                    <UserCheck className="h-3 w-3" />
                                    <span>Atender agora</span>
                                  </button>
                                )}
                                {onOpenNegotiation && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenNegotiation(p.id)}
                                    className="rounded-lg border border-[var(--line)] bg-[var(--surface)] py-1.5 px-2 font-semibold inline-flex items-center gap-1 hover:border-[var(--accent)]"
                                  >
                                    <FolderOpen className="h-3 w-3" />
                                    <span>CRM</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          )}

                          <button
                            type="button"
                            onClick={() => setExpandedId(isExp ? null : item.id)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0e5a36] hover:underline"
                          >
                            <span>{isExp ? 'Ver menos' : 'Ver mais'}</span>
                            <ChevronDown
                              className={`h-3.5 w-3.5 transition-transform ${
                                isExp ? 'rotate-180' : ''
                              }`}
                            />
                          </button>
                        </div>
                      );
                    })
                  ) : (
                    <div className="py-12 px-4 text-center text-xs text-[var(--muted)]">
                      Nenhuma consulta.
                    </div>
                  )}
                </div>
              </section>
            );
          })}
        </div>

        {/* Right: "Meu atendimento" Automatic Delegation Recovery Panel */}
        <aside className="w-full lg:w-[345px] shrink-0 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <strong className="text-sm font-bold text-[var(--ink)]">Meu atendimento</strong>
              <span className="text-xs text-[var(--muted)] font-medium">
                {activeCase && activeCase.col === 'medico_ausente'
                  ? 'Médico não acessou'
                  : 'Paciente não acessou'}
              </span>
            </div>

            {activeCase ? (
              (() => {
                const p = activeCase.patient;
                const liveSec = activeCase.initialToleranceSec + elapsedTick;
                const overTolerance = liveSec > 300;
                const overSec = Math.max(0, liveSec - 300);
                const links = buildConsultationLinks(p.proc);
                return (
                  <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-3.5 space-y-3">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-[var(--muted)] font-mono-num">
                        Recebido às {activeCase.receivedAt}
                      </span>
                      <span className="rounded-full bg-[var(--surface-2)] border border-[var(--line)] px-2.5 py-0.5 font-medium text-[var(--muted)] truncate max-w-[155px]">
                        {activeCase.doctorBanner}
                      </span>
                    </div>

                    <div>
                      <strong className="text-base font-bold text-[var(--ink)] block">
                        {p.first}
                      </strong>
                      <span className="text-xs text-[var(--muted)] block mt-0.5">
                        {p.medico} · consulta {p.hora}
                      </span>
                    </div>

                    {/* Tolerância Bar */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[var(--muted)]">Tolerância</span>
                        <span
                          className={`font-bold font-mono-num ${
                            overTolerance ? 'text-rose-600' : 'text-amber-600'
                          }`}
                        >
                          {overTolerance
                            ? `estourou há ${formatMinSec(overSec)}`
                            : `restam ${formatMinSec(300 - liveSec)}`}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-[var(--surface-2)] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            overTolerance ? 'bg-rose-600' : 'bg-amber-500'
                          }`}
                          style={{
                            width: `${Math.min(100, Math.round((liveSec / 300) * 100))}%`,
                          }}
                        />
                      </div>
                    </div>

                    {/* Ligar CTA + 3 Quick Icons */}
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          if (onStartCall) {
                            onStartCall(p);
                          } else {
                            onToast?.(`Ligando para ${p.nome} (${p.tel})...`);
                          }
                        }}
                        className="flex-1 h-9 rounded-xl bg-[#15803d] text-white text-xs font-bold flex items-center justify-center gap-1.5 hover:brightness-110 whitespace-nowrap"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        <span>Ligar {p.tel.replace('+55', '').trim()}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenPatientChat(p.id)}
                        title="Abrir chat do paciente"
                        className="h-9 w-8 rounded-xl border border-[var(--line)] grid place-items-center text-[var(--muted)] hover:text-[#0e5a36] hover:border-[#0e5a36] shrink-0"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenDoctorChat(p)}
                        title="Falar com o médico"
                        className="h-9 w-8 rounded-xl border border-[var(--line)] grid place-items-center text-[var(--muted)] hover:text-[#0e5a36] hover:border-[#0e5a36] shrink-0"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(links.consulta);
                          onToast?.(`Link da consulta de ${p.first} copiado!`);
                        }}
                        title="Copiar link da consulta"
                        className="h-9 w-8 rounded-xl border border-[var(--line)] grid place-items-center text-[var(--muted)] hover:text-[#0e5a36] hover:border-[#0e5a36] shrink-0"
                      >
                        <Link2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {/* Resultado do contato */}
                    <div className="space-y-1.5 pt-1">
                      <span className="text-xs text-[var(--muted)] block">
                        Resultado do contato
                      </span>
                      <div className="grid grid-cols-3 gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleResolution('entering')}
                          className="rounded-xl border border-[var(--line)] bg-[var(--surface)] py-2 px-1.5 text-[11px] font-semibold text-[var(--ink)] hover:border-emerald-600 hover:text-emerald-700 whitespace-nowrap"
                        >
                          Está entrando
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResolution('no_answer')}
                          className="rounded-xl border border-[var(--line)] bg-[var(--surface)] py-2 px-1.5 text-[11px] font-semibold text-[var(--ink)] hover:border-amber-600 hover:text-amber-700 whitespace-nowrap"
                        >
                          Não atendeu
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResolution('reschedule')}
                          className="rounded-xl border border-[var(--line)] bg-[var(--surface)] py-2 px-1.5 text-[11px] font-semibold text-[var(--ink)] hover:border-[#0e5a36] hover:text-[#0e5a36] whitespace-nowrap"
                        >
                          Remarcar
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })()
            ) : (
              <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface-2)]/40 p-4 space-y-1.5">
                <strong className="text-xs font-bold text-[var(--ink)] block">
                  Nenhum caso com você agora
                </strong>
                <p className="text-xs text-[var(--muted)] leading-relaxed">
                  Quando um paciente passar do horário sem entrar na sala, o caso chega aqui com um
                  aviso.
                </p>
              </div>
            )}

            {/* Religar (também seus) */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center gap-1.5 text-xs">
                <strong className="text-[var(--ink)]">Religar (também seus)</strong>
                <span className="text-[var(--muted)] font-mono-num">
                  · {retryCases.length}
                </span>
              </div>

              {retryCases.length === 0 ? (
                <p className="text-xs text-[var(--muted)]">Nada para religar.</p>
              ) : (
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {retryCases.map((rc) => (
                    <div
                      key={rc.id}
                      className="rounded-xl border border-[var(--line)] bg-[var(--surface-2)]/60 p-2.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <strong className="block truncate">{rc.patient.first}</strong>
                        <span className="text-[11px] text-[var(--muted)] block truncate">
                          {rc.patient.tel} · {rc.patient.hora}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveCaseId(rc.id)}
                        className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-semibold hover:border-[#0e5a36] shrink-0"
                      >
                        Religar
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Footer KPI */}
          <div className="pt-3 border-t border-[var(--line)] flex items-center justify-between gap-2 text-xs">
            <span className="text-[var(--muted)]">
              Hoje: <strong className="text-[var(--ink)] font-mono-num">{userResolvedCount}</strong>{' '}
              resolvidos
            </span>
            <span
              title="Percentual de atendimentos recuperados em relação às tentativas de ligação"
              className="text-[var(--muted)] border-b border-dotted border-[var(--muted)] font-mono-num"
            >
              Taxa de recuperação {recoveryPct}%
            </span>
          </div>
        </aside>
      </div>
    </div>
  );
}
