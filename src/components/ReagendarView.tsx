import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Calendar,
  ChevronDown,
  MessageSquare,
  Phone,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { MEDS } from '../data/defaults';
import type { ConsultationRow, PatientCase } from '../types';
import {
  addMinutesToNow,
  formatShortWeekdayDateBr,
  getTodayMeta,
  norm,
  parseConsultationDateTime,
} from '../utils/helpers';
import { getDoctorSlotsForDate } from './ConsultationModals';

export type ReagendarOrigin = 'Pedido do paciente' | 'Horário fechado';
export type ReagendarItemStatus =
  | 'A contatar'
  | 'Contato em andamento'
  | 'Sem resposta'
  | 'Reagendada';

export interface ReagendarQueueItem {
  id: string;
  patientId: string | null;
  consultationId?: string;
  bucket: '2h' | 'hoje' | 'proximos';
  timeBadge: string;
  patientName: string;
  origin: ReagendarOrigin;
  scheduleLabel: string;
  doctorName: string;
  status: ReagendarItemStatus;
  createdOrder: number;
}

interface ReagendarViewProps {
  patients: PatientCase[];
  consultations: ConsultationRow[];
  onOpenPatientChat: (patientId: string) => void;
  onOpenNegotiation: (patientId: string) => void;
  onStartCall: (patient: PatientCase) => void;
  onUpdateConsultation?: (rowId: string, patch: Partial<ConsultationRow>) => void;
  onToast: (msg: string) => void;
}

function formatRelativeTimeBadge(dataStr: string, horaStr: string, now: Date): string {
  const dt = parseConsultationDateTime(dataStr, horaStr);
  if (!dt) return `às ${horaStr}`;
  const diffMin = Math.round((dt.getTime() - now.getTime()) / 60_000);
  if (diffMin > 0 && diffMin < 120) {
    if (diffMin < 60) return `em ${diffMin} min`;
    const h = Math.floor(diffMin / 60);
    const m = diffMin % 60;
    return m > 0 ? `em ${h}h ${m}min` : `em ${h}h`;
  }
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const dtStart = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()).getTime();
  const diffDays = Math.round((dtStart - todayStart) / 86_400_000);
  if (diffDays === 0) return `hoje às ${horaStr}`;
  if (diffDays === 1) return `amanhã às ${horaStr}`;
  if (diffDays > 1) return `${formatShortWeekdayDateBr(dt).split(',')[0]} às ${horaStr}`;
  return `ontem às ${horaStr}`;
}

function buildInitialQueue(
  patients: PatientCase[],
  consultations: ConsultationRow[]
): ReagendarQueueItem[] {
  const now = new Date();
  const reagPatients = patients.filter(
    (p) => p.key === 'reagendamento' || p.status === 'Reagendada'
  );
  const urgentPatient =
    reagPatients.find((p) => {
      const dt = parseConsultationDateTime(p.data, p.hora);
      if (!dt) return false;
      const diff = (dt.getTime() - now.getTime()) / 60_000;
      return diff > 0 && diff < 120;
    }) ||
    reagPatients[1] ||
    reagPatients[0] ||
    patients[0] ||
    null;

  const urgentDt = urgentPatient
    ? parseConsultationDateTime(urgentPatient.data, urgentPatient.hora)
    : null;
  const fallbackUrgent = addMinutesToNow(57, now);
  const urgentScheduleLabel = urgentPatient && urgentDt
    ? `${formatShortWeekdayDateBr(urgentDt)} às ${urgentPatient.hora}`
    : fallbackUrgent.shortWeekdayLabel;
  const urgentTimeBadge = urgentPatient && urgentDt
    ? formatRelativeTimeBadge(urgentPatient.data, urgentPatient.hora, now)
    : 'em 57 min';

  const tomorrowDate = new Date(now);
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const inTwoDaysDate = new Date(now);
  inTwoDaysDate.setDate(inTwoDaysDate.getDate() + 2);
  const tomShort = formatShortWeekdayDateBr(tomorrowDate);
  const day2Short = formatShortWeekdayDateBr(inTwoDaysDate);
  const day2Weekday = day2Short.split(',')[0];

  const extraSeeds: Array<{
    patientName: string;
    timeBadge: string;
    scheduleLabel: string;
    doctorName: string;
    origin: ReagendarOrigin;
    linkedPatient?: PatientCase;
  }> = [
    {
      patientName: 'Maria Jose de Lira Dias',
      timeBadge: 'amanhã às 11:00',
      scheduleLabel: `${tomShort} às 11:00`,
      doctorName: MEDS[3] || 'Dr. Otávio Linhares',
      origin: 'Horário fechado',
      linkedPatient: reagPatients[14] || reagPatients[0],
    },
    {
      patientName: 'Carlos Eduardo Mendonça',
      timeBadge: 'amanhã às 14:20',
      scheduleLabel: `${tomShort} às 14:20`,
      doctorName: MEDS[1] || 'Dr. Marcos Albuquerque',
      origin: 'Horário fechado',
      linkedPatient: reagPatients[15] || reagPatients[2],
    },
    {
      patientName: 'Fernanda Beatriz Nogueira',
      timeBadge: `${day2Weekday} às 09:40`,
      scheduleLabel: `${day2Short} às 09:40`,
      doctorName: MEDS[0] || 'Dra. Helena Vasconcelos',
      origin: 'Pedido do paciente',
      linkedPatient: reagPatients[3],
    },
    {
      patientName: 'Rafael Henrique Costa',
      timeBadge: `${day2Weekday} às 15:00`,
      scheduleLabel: `${day2Short} às 15:00`,
      doctorName: MEDS[2] || 'Dra. Paula Rezende',
      origin: 'Horário fechado',
      linkedPatient: reagPatients[10],
    },
  ];

  const items: ReagendarQueueItem[] = [
    {
      id: 'reag_urgent_1',
      patientId: urgentPatient?.id || null,
      bucket: '2h',
      timeBadge: urgentTimeBadge,
      patientName: urgentPatient?.nome || 'Camila Pereira de Farias Monteiro',
      origin: 'Pedido do paciente',
      scheduleLabel: urgentScheduleLabel,
      doctorName: urgentPatient?.medico || MEDS[0] || 'Dra. Helena Vasconcelos',
      status: 'A contatar',
      createdOrder: 1,
    },
  ];

  extraSeeds.forEach((seed, idx) => {
    const matchedConsult = consultations[idx];
    items.push({
      id: `reag_next_${idx + 1}`,
      patientId: seed.linkedPatient?.id || matchedConsult?.pid || null,
      consultationId: matchedConsult?.id,
      bucket: 'proximos',
      timeBadge: seed.timeBadge,
      patientName: seed.patientName,
      origin: seed.origin,
      scheduleLabel: seed.scheduleLabel,
      doctorName: seed.doctorName,
      status: 'A contatar',
      createdOrder: idx + 2,
    });
  });

  reagPatients
    .filter((p) => p.id !== urgentPatient?.id)
    .slice(0, 4)
    .forEach((p, idx) => {
      const dt = parseConsultationDateTime(p.data, p.hora);
      const diffMin = dt ? Math.round((dt.getTime() - now.getTime()) / 60_000) : 200;
      const bucket: ReagendarQueueItem['bucket'] =
        diffMin > 0 && diffMin < 120
          ? '2h'
          : dt &&
              dt.getFullYear() === now.getFullYear() &&
              dt.getMonth() === now.getMonth() &&
              dt.getDate() === now.getDate() &&
              diffMin >= 120
            ? 'hoje'
            : 'proximos';
      items.push({
        id: `reag_sim_${p.id}`,
        patientId: p.id,
        bucket,
        timeBadge: formatRelativeTimeBadge(p.data, p.hora, now),
        patientName: p.nome,
        origin: idx % 2 === 0 ? 'Pedido do paciente' : 'Horário fechado',
        scheduleLabel: dt
          ? `${formatShortWeekdayDateBr(dt)} às ${p.hora}`
          : `${p.data.replaceAll('-', '/')} às ${p.hora}`,
        doctorName: p.medico,
        status: 'A contatar',
        createdOrder: 10 + idx,
      });
    });

  return items;
}

export function ReagendarView({
  patients,
  consultations,
  onOpenPatientChat,
  onOpenNegotiation,
  onStartCall,
  onUpdateConsultation,
  onToast,
}: ReagendarViewProps) {
  const { todayKey, todayBr } = getTodayMeta();
  const [items, setItems] = useState<ReagendarQueueItem[]>(() =>
    buildInitialQueue(patients, consultations)
  );
  const [searchText, setSearchText] = useState('');
  const [doctorSearch, setDoctorSearch] = useState('');
  const [originFilter, setOriginFilter] = useState<'todas' | ReagendarOrigin>('todas');
  const [sortOrder, setSortOrder] = useState<'antigas' | 'urgentes' | 'medico'>('antigas');
  const [kpiFilter, setKpiFilter] = useState<
    'todos' | '2h' | 'hoje' | 'proximos' | 'sem_resposta' | 'reagendadas'
  >('todos');
  const [openStatusId, setOpenStatusId] = useState<string | null>(null);
  const [openCallId, setOpenCallId] = useState<string | null>(null);
  const [rescheduleItem, setRescheduleItem] = useState<ReagendarQueueItem | null>(null);
  const [reschedDoc, setReschedDoc] = useState<string>(MEDS[0]);
  const [reschedDate, setReschedDate] = useState<string>(todayKey);
  const [reschedHora, setReschedHora] = useState<string>('10:00');
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const kpis = useMemo(() => {
    const active = items.filter((i) => i.status !== 'Reagendada');
    return {
      less2h: active.filter((i) => i.bucket === '2h').length,
      today: active.filter((i) => i.bucket === 'hoje').length,
      upcoming: active.filter((i) => i.bucket === 'proximos').length,
      noAnswer: active.filter((i) => i.status === 'Sem resposta').length,
      rescheduledToday: items.filter((i) => i.status === 'Reagendada').length,
    };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = norm(searchText.trim());
    const docQ = norm(doctorSearch.trim());
    const list = items.filter((item) => {
      if (kpiFilter === '2h' && (item.bucket !== '2h' || item.status === 'Reagendada')) return false;
      if (kpiFilter === 'hoje' && (item.bucket !== 'hoje' || item.status === 'Reagendada')) return false;
      if (kpiFilter === 'proximos' && (item.bucket !== 'proximos' || item.status === 'Reagendada'))
        return false;
      if (kpiFilter === 'sem_resposta' && item.status !== 'Sem resposta') return false;
      if (kpiFilter === 'reagendadas' && item.status !== 'Reagendada') return false;
      if (kpiFilter === 'todos' && item.status === 'Reagendada') return false;

      if (originFilter !== 'todas' && item.origin !== originFilter) return false;
      if (docQ && !norm(item.doctorName).includes(docQ)) return false;
      if (
        q &&
        !norm(item.patientName).includes(q) &&
        !norm(item.doctorName).includes(q) &&
        !norm(item.scheduleLabel).includes(q)
      ) {
        return false;
      }
      return true;
    });

    return list.slice().sort((a, b) => {
      if (sortOrder === 'medico') return a.doctorName.localeCompare(b.doctorName, 'pt-BR');
      if (sortOrder === 'urgentes') {
        const score = (x: ReagendarQueueItem) => (x.bucket === '2h' ? 0 : x.bucket === 'hoje' ? 1 : 2);
        return score(a) - score(b) || a.createdOrder - b.createdOrder;
      }
      return a.createdOrder - b.createdOrder;
    });
  }, [items, kpiFilter, originFilter, doctorSearch, searchText, sortOrder]);

  const group2h = filteredItems.filter((i) => i.bucket === '2h');
  const groupNext = filteredItems.filter((i) => i.bucket !== '2h');

  const resolvePatientForItem = (item: ReagendarQueueItem): PatientCase => {
    const existing = item.patientId ? patients.find((p) => p.id === item.patientId) : undefined;
    if (existing) return existing;
    const base = patients[0];
    return {
      ...base,
      id: item.patientId || item.id,
      nome: item.patientName,
      medico: item.doctorName,
      hora: item.scheduleLabel.split('às ')[1] || base.hora,
      data: todayBr,
    };
  };

  const handleOpenReschedule = (item: ReagendarQueueItem) => {
    if (item.patientId && patients.some((p) => p.id === item.patientId)) {
      onOpenNegotiation(item.patientId);
      return;
    }
    setReschedDoc(MEDS.includes(item.doctorName) ? item.doctorName : MEDS[0]);
    setReschedDate(todayKey);
    setReschedHora('10:00');
    setRescheduleItem(item);
  };

  const handleConfirmInlineReschedule = () => {
    if (!rescheduleItem) return;
    setItems((prev) =>
      prev.map((it) =>
        it.id === rescheduleItem.id
          ? {
              ...it,
              status: 'Reagendada',
              doctorName: reschedDoc,
              scheduleLabel: `${reschedDate.split('-').reverse().slice(0, 2).join('/')} às ${reschedHora}`,
            }
          : it
      )
    );
    if (rescheduleItem.consultationId && onUpdateConsultation) {
      onUpdateConsultation(rescheduleItem.consultationId, {
        medico: reschedDoc,
        hora: reschedHora,
        status: 'Reagendada',
      });
    }
    onToast(
      `Consulta de ${rescheduleItem.patientName} reagendada para ${reschedDate.split('-').reverse().join('/')} às ${reschedHora}.`
    );
    setRescheduleItem(null);
  };

  const handleOpenChat = (item: ReagendarQueueItem) => {
    const targetId = item.patientId || patients[0]?.id;
    if (targetId) {
      onOpenPatientChat(targetId);
      onToast(`ClickChat aberto para ${item.patientName}.`);
    }
  };

  const handleChangeStatus = (itemId: string, nextStatus: ReagendarItemStatus) => {
    setItems((prev) =>
      prev.map((it) => (it.id === itemId ? { ...it, status: nextStatus } : it))
    );
    setOpenStatusId(null);
    onToast(`Status atualizado para "${nextStatus}".`);
  };

  const handleUndoRequest = (item: ReagendarQueueItem) => {
    setItems((prev) => prev.filter((it) => it.id !== item.id));
    onToast(`Pedido de reagendamento de ${item.patientName} desfeito.`);
  };

  const availableSlots = useMemo(
    () => getDoctorSlotsForDate(reschedDoc, reschedDate).slots,
    [reschedDoc, reschedDate]
  );

  const renderCard = (item: ReagendarQueueItem, urgent: boolean) => (
    <article
      key={item.id}
      className={`rounded-2xl border p-4 md:px-5 md:py-4 bg-[var(--surface)] space-y-2.5 transition-colors ${
        urgent ? 'border-rose-400' : 'border-[var(--line)]'
      }`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
            urgent
              ? 'border-rose-300 bg-rose-50 text-rose-600 dark:border-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
              : 'border-[var(--line)] bg-[var(--surface-2)] text-[var(--muted)]'
          }`}
        >
          {item.timeBadge}
        </span>

        <strong className="text-[14px] font-bold text-[var(--ink)]">{item.patientName}</strong>

        <span
          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
            item.origin === 'Pedido do paciente'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
              : 'border-rose-300 bg-rose-50 text-rose-600 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300'
          }`}
        >
          {item.origin}
        </span>
      </div>

      <p className="text-xs text-[var(--muted)]">
        Consulta {item.scheduleLabel} · {item.doctorName}
      </p>

      <div>
        <span
          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
            item.status === 'Sem resposta'
              ? 'border-amber-300 bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
              : item.status === 'Reagendada'
                ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                : item.status === 'Contato em andamento'
                  ? 'border-sky-300 bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300'
                  : 'border-[var(--line)] bg-[var(--surface-2)] text-[var(--muted)]'
          }`}
        >
          {item.status}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="button"
          onClick={() => handleOpenReschedule(item)}
          className="rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] px-3.5 py-1.5 text-xs font-semibold hover:brightness-105 whitespace-nowrap"
        >
          Reagendar
        </button>

        <button
          type="button"
          onClick={() => handleOpenChat(item)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] hover:border-[var(--accent)] whitespace-nowrap"
        >
          <MessageSquare className="h-3.5 w-3.5 text-[var(--muted)]" />
          ClickChat
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setOpenCallId((prev) => (prev === item.id ? null : item.id));
              setOpenStatusId(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] hover:border-[var(--accent)] whitespace-nowrap"
          >
            <Phone className="h-3.5 w-3.5 text-[var(--muted)]" />
            Ligar
            <ChevronDown className="h-3 w-3 text-[var(--muted)]" />
          </button>
          {openCallId === item.id && (
            <div className="absolute left-0 top-full mt-1 w-48 rounded-xl border border-[var(--line)] bg-[var(--surface)] shadow-xl py-1 z-20 text-xs">
              <button
                type="button"
                onClick={() => {
                  setOpenCallId(null);
                  onStartCall(resolvePatientForItem(item));
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-[var(--surface-2)] font-semibold"
              >
                Discar pelo sistema
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpenCallId(null);
                  handleChangeStatus(item.id, 'Sem resposta');
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-[var(--surface-2)] text-[var(--muted)]"
              >
                Registrar sem resposta
              </button>
            </div>
          )}
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setOpenStatusId((prev) => (prev === item.id ? null : item.id));
              setOpenCallId(null);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[var(--muted)] hover:text-[var(--ink)] whitespace-nowrap"
          >
            Mudar status
            <ChevronDown className="h-3 w-3" />
          </button>
          {openStatusId === item.id && (
            <div className="absolute left-0 top-full mt-1 w-48 rounded-xl border border-[var(--line)] bg-[var(--surface)] shadow-xl py-1 z-20 text-xs">
              {(
                ['A contatar', 'Contato em andamento', 'Sem resposta', 'Reagendada'] as ReagendarItemStatus[]
              ).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => handleChangeStatus(item.id, st)}
                  className={`w-full text-left px-3 py-1.5 hover:bg-[var(--surface-2)] ${
                    item.status === st ? 'font-bold text-[var(--accent)]' : ''
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          )}
        </div>

        {item.origin === 'Pedido do paciente' && (
          <button
            type="button"
            onClick={() => handleUndoRequest(item)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[var(--muted)] hover:text-[var(--danger)] whitespace-nowrap"
          >
            <RotateCcw className="h-3 w-3" />
            Desfazer pedido
          </button>
        )}
      </div>
    </article>
  );

  return (
    <div className="max-w-[1380px] mx-auto space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-[var(--ink)]">A reagendar</h1>
          <p className="text-xs md:text-sm text-[var(--muted)] mt-0.5">
            Consultas futuras em horário que o médico não tem mais aberto na agenda.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setKpiFilter((f) => (f === '2h' ? 'todos' : '2h'));
              onToast(
                kpis.less2h > 0
                  ? `${kpis.less2h} consulta(s) urgente(s) em menos de 2h para reagendar.`
                  : 'Nenhuma consulta urgente nas próximas 2h.'
              );
            }}
            aria-label="Alertas urgentes"
            className="relative h-9 w-9 rounded-xl border border-[var(--line)] bg-[var(--surface)] grid place-items-center text-[var(--muted)] hover:text-[var(--ink)] hover:border-[var(--accent)]"
          >
            <Bell className="h-4 w-4" />
            {kpis.less2h > 0 && (
              <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-rose-500" />
            )}
          </button>

          <label className="relative flex items-center">
            <Search className="h-3.5 w-3.5 text-[var(--muted)] absolute left-3 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Buscar..."
              className="w-44 sm:w-56 rounded-xl border border-[var(--line)] bg-[var(--surface)] pl-8 pr-11 py-1.5 text-xs focus:outline-none focus:border-[var(--accent)]"
            />
            <span className="absolute right-2 rounded border border-[var(--line)] bg-[var(--surface-2)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--muted)] pointer-events-none">
              ⌘K
            </span>
          </label>
        </div>
      </div>

      {/* 5 KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {(
          [
            { key: '2h', label: 'Em menos de 2h', value: kpis.less2h, danger: true },
            { key: 'hoje', label: 'Ainda hoje', value: kpis.today, danger: false },
            { key: 'proximos', label: 'Próximos dias', value: kpis.upcoming, danger: false },
            { key: 'sem_resposta', label: 'Sem resposta', value: kpis.noAnswer, danger: false },
            {
              key: 'reagendadas',
              label: 'Reagendadas hoje',
              value: kpis.rescheduledToday,
              danger: false,
            },
          ] as const
        ).map((card) => {
          const active = kpiFilter === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => setKpiFilter((f) => (f === card.key ? 'todos' : card.key))}
              className={`text-left rounded-2xl border bg-[var(--surface)] px-4 py-3.5 transition-colors ${
                active
                  ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]'
                  : 'border-[var(--line)] hover:border-[var(--accent)]'
              }`}
            >
              <span className="block text-xs text-[var(--muted)] font-medium">{card.label}</span>
              <strong
                className={`font-display text-2xl font-bold block mt-1 tabular-nums ${
                  card.danger ? 'text-rose-600 dark:text-rose-400' : 'text-[var(--ink)]'
                }`}
              >
                {card.value}
              </strong>
            </button>
          );
        })}
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {kpiFilter !== 'todos' && (
          <button
            type="button"
            onClick={() => setKpiFilter('todos')}
            className="mr-auto inline-flex items-center gap-1 rounded-xl border border-[var(--accent)] bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--accent)]"
          >
            Mostrar todos
            <X className="h-3.5 w-3.5" />
          </button>
        )}

        <label className="relative">
          <Search className="h-3.5 w-3.5 text-[var(--muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={doctorSearch}
            onChange={(e) => setDoctorSearch(e.target.value)}
            placeholder="Todos os médicos"
            aria-label="Filtrar por médico"
            className="w-48 rounded-xl border border-[var(--line)] bg-[var(--surface)] pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:border-[var(--accent)]"
          />
        </label>

        <select
          value={originFilter}
          onChange={(e) => setOriginFilter(e.target.value as 'todas' | ReagendarOrigin)}
          aria-label="Filtrar por origem"
          className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
        >
          <option value="todas">Todas as origens</option>
          <option value="Pedido do paciente">Pedido do paciente</option>
          <option value="Horário fechado">Horário fechado</option>
        </select>

        <select
          value={sortOrder}
          onChange={(e) => setSortOrder(e.target.value as 'antigas' | 'urgentes' | 'medico')}
          aria-label="Ordenar lista"
          className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
        >
          <option value="antigas">Mais antigas primeiro</option>
          <option value="urgentes">Mais urgentes primeiro</option>
          <option value="medico">Por médico (A-Z)</option>
        </select>
      </div>

      {/* Grouped Lists */}
      {group2h.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="text-sm font-bold text-[var(--ink)]">
            Próximas 2h · <span className="text-[var(--muted)] font-normal">{group2h.length}</span>
          </h2>
          <div className="space-y-2.5">{group2h.map((item) => renderCard(item, true))}</div>
        </section>
      )}

      {groupNext.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="text-sm font-bold text-[var(--ink)]">
            Próximos dias ·{' '}
            <span className="text-[var(--muted)] font-normal">{groupNext.length}</span>
          </h2>
          <div className="space-y-2.5">{groupNext.map((item) => renderCard(item, false))}</div>
        </section>
      )}

      {filteredItems.length === 0 && (
        <div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--surface)] p-8 text-center text-xs text-[var(--muted)]">
          Nenhuma consulta encontrada para os filtros selecionados.
        </div>
      )}

      {/* Inline Reschedule Modal for cards without NegotiationModal link */}
      {rescheduleItem && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setRescheduleItem(null);
          }}
        >
          <div className="w-full max-w-[420px] rounded-2xl border border-[var(--line)] bg-[var(--surface)] shadow-2xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-[var(--ink)]">Reagendar consulta</h3>
                <p className="text-xs text-[var(--muted)] mt-0.5">{rescheduleItem.patientName}</p>
              </div>
              <button
                type="button"
                onClick={() => setRescheduleItem(null)}
                aria-label="Fechar"
                className="h-7 w-7 rounded-lg border border-[var(--line)] grid place-items-center"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="font-semibold text-[var(--ink)]">Novo médico</span>
                <select
                  value={reschedDoc}
                  onChange={(e) => setReschedDoc(e.target.value)}
                  className="w-full rounded-xl border border-[var(--line)] bg-[var(--surface-2)] px-3 py-2"
                >
                  {MEDS.map((doc) => (
                    <option key={doc} value={doc}>
                      {doc}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="font-semibold text-[var(--ink)]">Nova data</span>
                <div className="relative">
                  <Calendar className="h-3.5 w-3.5 text-[var(--muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="date"
                    value={reschedDate}
                    onChange={(e) => setReschedDate(e.target.value)}
                    className="w-full rounded-xl border border-[var(--line)] bg-[var(--surface-2)] pl-8 pr-3 py-2"
                  />
                </div>
              </label>

              <div className="space-y-1">
                <span className="font-semibold text-[var(--ink)] block">Horário disponível</span>
                <div className="grid grid-cols-4 gap-1.5">
                  {availableSlots.slice(0, 8).map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setReschedHora(slot)}
                      className={`rounded-lg border py-1.5 font-mono-num font-semibold ${
                        reschedHora === slot
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'border-[var(--line)] bg-[var(--surface-2)]'
                      }`}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--line)]">
              <button
                type="button"
                onClick={() => setRescheduleItem(null)}
                className="rounded-xl border border-[var(--line)] px-3.5 py-2 text-xs font-semibold"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmInlineReschedule}
                className="rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] px-4 py-2 text-xs font-semibold hover:brightness-105"
              >
                Confirmar reagendamento
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
