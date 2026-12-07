import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  ArrowUpRight,
  BarChart3,
  Bot,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Coins,
  Copy,
  Download,
  FileEdit,
  FileText,
  History,
  Home,
  Info,
  LayoutGrid,
  Lightbulb,
  MapPin,
  MessageSquare,
  MoreVertical,
  Receipt,
  RefreshCw,
  Repeat,
  Search,
  Settings,
  SlidersHorizontal,
  Stethoscope,
  Target,
  User,
  UserCog,
  UserPlus,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { MEDS } from '../data/defaults';
import type { AppView, ConsultationRow } from '../types';
import {
  getTodayMeta,
  initials,
  norm,
  nowTime,
  pad,
  resolveEffectiveConsultationStatus,
} from '../utils/helpers';
import {
  buildConsultationLinks,
  CancelConsultationModal,
  ChangeDoctorModal,
  ChangeStatusModal,
  type ChatTargetOption,
  ForwardLinkModal,
  getDoctorSlotsForDate,
  HistoryModal,
  InvoiceModal,
  ReagendarModal,
} from './ConsultationModals';
import {
  ConsultationDetailsModal,
  resolveConsultationClinicalMeta,
} from './ConsultationDetailsModal';
import { PrescriptionViewerModal } from './PrescriptionViewerModal';
import { getConsultationTone, StatusBadge } from './StatusBadge';

export type ConsultMenuKey =
  | 'home'
  | 'todas'
  | 'acompanhar'
  | 'agendadas'
  | 'historico'
  | 'prontuarios'
  | 'anamnese'
  | 'dashboard'
  | 'medicos'
  | 'crm_pipeline'
  | 'cms'
  | 'financeiro'
  | 'estrategia';

export type ConsultTipoFilter = 'todos' | 'primeira' | 'recorrente';

interface ConsultationsViewProps {
  rows: ConsultationRow[];
  chatTargets?: ChatTargetOption[];
  onUpdateRow?: (
    rowId: string,
    patch: Partial<ConsultationRow>,
    opts?: {
      evtText?: string;
      markPractice?: string;
      chatMessage?: { patientId: string; text: string; label: string };
    }
  ) => void;
  onForwardToChat?: (
    patientId: string,
    text: string,
    label: string,
    openChat?: boolean
  ) => void;
  onStartConfirmTour: () => void;
  onAccessChat: (patientId: string) => void;
  onAccessChatRow?: (row: ConsultationRow) => void;
  onOpenNegotiation?: (row: ConsultationRow) => void;
  onForwardRowRecipe?: (row: ConsultationRow, text: string, label: string) => void;
  onGoView: (view: AppView) => void;
  onOpenQuickSim?: (deptKey?: string, patientId?: string) => void;
  operatorName?: string;
  onToast: (msg: string) => void;
}

const MENU_META: Record<
  ConsultMenuKey,
  { breadcrumb: string; title: string; subtitle: string }
> = {
  home: {
    breadcrumb: 'Home / Dashboard',
    title: 'Início · Painel de Consultas',
    subtitle: 'Visão geral do expediente médico, anamneses pendentes e acessos rápidos.',
  },
  todas: {
    breadcrumb: 'Home / Consultas / Todas as consultas',
    title: 'Consultas',
    subtitle: 'Gerencie todas as consultas, seus status e dados referentes aos agendamentos.',
  },
  acompanhar: {
    breadcrumb: 'Home / Consultas / Acompanhar',
    title: 'Acompanhar Consultas em Tempo Real',
    subtitle: 'Monitore pacientes confirmados, anamneses pendentes e acessos à sala médica.',
  },
  agendadas: {
    breadcrumb: 'Home / Consultas / Consultas Agendadas',
    title: 'Consultas Agendadas',
    subtitle: 'Agenda de consultas confirmadas e reagendadas para acompanhamento ativo (4.1 a 4.4).',
  },
  historico: {
    breadcrumb: 'Home / Consultas / Histórico de consultas',
    title: 'Histórico de Consultas',
    subtitle: 'Consultas realizadas, não realizadas (faltas) e reagendamentos concluídos.',
  },
  prontuarios: {
    breadcrumb: 'Home / Consultas / Prontuários',
    title: 'Prontuários e Registros Clínicos',
    subtitle: 'Verifique preenchimento clínico pré-consulta e registros do paciente.',
  },
  anamnese: {
    breadcrumb: 'Home / Consultas / Anamnese',
    title: 'Anamnese Pré-Consulta',
    subtitle: 'Monitore e valide preenchimentos de primeira anamnese e recorrência antes da sala.',
  },
  dashboard: {
    breadcrumb: 'Home / Dashboard',
    title: 'Consulta Médica',
    subtitle: 'Indicadores de volume de consultas, receita médica, agendadas por hora e status.',
  },
  medicos: {
    breadcrumb: 'Home / Médicos',
    title: 'Médicos',
    subtitle: 'Gerencie a lista de médicos disponíveis para atendimento.',
  },
  crm_pipeline: {
    breadcrumb: 'Home / CRM / Pipeline',
    title: 'Pipeline',
    subtitle: 'Acompanhe o funil de consultas médicas do agendamento ao atendimento.',
  },
  cms: {
    breadcrumb: 'Home / CMS / Mapa',
    title: 'CMS · Mapa',
    subtitle: 'Mapa de cobertura por estado, prazos de entrega e regras operacionais.',
  },
  financeiro: {
    breadcrumb: 'Home / Financeiro / Estornos',
    title: 'Estornos',
    subtitle: 'Acompanhe e execute as solicitações de estorno dos pacientes.',
  },
  estrategia: {
    breadcrumb: 'Home / Estratégia / Risco de falta',
    title: 'Estratégia · Risco de falta',
    subtitle:
      'Monitoramento preventivo de no-show por confirmação pendente, anamnese e proximidade do horário.',
  },
};

function matchesTipoFilter(rowTipo: string, filter: ConsultTipoFilter): boolean {
  if (filter === 'todos') return true;
  const t = norm(rowTipo);
  if (filter === 'primeira') return t.includes('primeir');
  if (filter === 'recorrente') {
    return t.includes('recorr') || t.includes('retorn') || t.includes('consulta medica');
  }
  return true;
}

function getTipoDisplay(rowTipo: string): {
  main: string;
  sub: string;
  kind: 'primeira' | 'recorrente';
} {
  const t = norm(rowTipo);
  if (t.includes('primeir')) {
    return { main: 'Primeira', sub: '1ª vez', kind: 'primeira' };
  }
  return { main: 'Recorrência', sub: '2ª vez', kind: 'recorrente' };
}

export function ConsultationsView({
  rows: rawRows,
  chatTargets = [],
  onUpdateRow,
  onForwardToChat,
  onStartConfirmTour,
  onAccessChat,
  onAccessChatRow,
  onOpenNegotiation,
  onForwardRowRecipe,
  onGoView,
  onOpenQuickSim,
  operatorName = 'Stephanye Mary',
  onToast,
}: ConsultationsViewProps) {
  const rows = useMemo(
    () =>
      rawRows.map((r) => ({
        ...r,
        status: resolveEffectiveConsultationStatus(r.status, r.dateKey || r.dataBr, r.hora),
      })),
    [rawRows]
  );
  const { today, todayKey } = getTodayMeta();
  const [activeMenu, setActiveMenu] = useState<ConsultMenuKey>('todas');
  const [consultasOpen, setConsultasOpen] = useState(true);
  const [insightIdx, setInsightIdx] = useState(0);
  const [quickAccessPage, setQuickAccessPage] = useState<0 | 1>(0);
  const [homePeriodFilter, setHomePeriodFilter] = useState<'hoje' | '7d' | 'mes'>('hoje');
  const kpiStripRef = useRef<HTMLDivElement>(null);
  const [openGroups, setOpenGroups] = useState<{
    dashboard: boolean;
    medicos: boolean;
    crm: boolean;
    cms: boolean;
    financeiro: boolean;
    estrategia: boolean;
  }>({
    dashboard: false,
    medicos: false,
    crm: false,
    cms: false,
    financeiro: false,
    estrategia: false,
  });

  const toggleGroup = (key: keyof typeof openGroups) => {
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const [tagStatus, setTagStatus] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('todos');
  const [doctorFilter, setDoctorFilter] = useState<string>('todos');
  const [tipoFilter, setTipoFilter] = useState<ConsultTipoFilter>('todos');
  const [anamneseFilter, setAnamneseFilter] = useState<'todos' | 'ok' | 'pendente'>('todos');
  const [filterOpen, setFilterOpen] = useState(false);

  const [panelOpen, setPanelOpen] = useState(false);
  const [day, setDay] = useState<string | null>(null);
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [applied, setApplied] = useState<{ day: string; start: string; end: string } | null>(null);
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [rowMenuId, setRowMenuId] = useState<string | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; right: number }>({ top: 0, right: 24 });
  const [query, setQuery] = useState('');

  const [card4Mode, setCard4Mode] = useState<'Não realizada' | 'Cancelada' | 'Pendente'>(
    'Não realizada'
  );
  const [card4DropdownOpen, setCard4DropdownOpen] = useState(false);

  type ModalKind =
    | 'reagendar'
    | 'medico'
    | 'status'
    | 'link_consulta'
    | 'link_convidado'
    | 'nf'
    | 'historico'
    | 'cancelar';
  const [activeModal, setActiveModal] = useState<{ type: ModalKind; rowId: string } | null>(null);

  const [acompanharFilter, setAcompanharFilter] = useState<'todos' | 'sem_anamnese' | 'com_chat'>(
    'todos'
  );
  const [historicoFilter, setHistoricoFilter] = useState<
    'todos' | 'Realizada' | 'Não realizada' | 'Reagendada' | 'Cancelada'
  >('todos');
  const [prontuarioId, setProntuarioId] = useState<string | null>(rows[0]?.id || null);
  const [checkedAnamnese, setCheckedAnamnese] = useState<Record<string, boolean>>({});

  // Subviews interactive state (Médicos, CRM Pipeline, CMS Mapa, Financeiro Estorno, Estratégia Risco)
  const [showAllDocAvail, setShowAllDocAvail] = useState(true);
  const [docAvailOpen, setDocAvailOpen] = useState<Record<string, boolean>>({});
  const [docSearch, setDocSearch] = useState('');
  const [crmTab, setCrmTab] = useState<'ativos' | 'arquivados'>('ativos');
  const [crmSearch, setCrmSearch] = useState('');
  const [crmSortDesc, setCrmSortDesc] = useState(true);
  const [pipelinePopId, setPipelinePopId] = useState<string | null>(null);
  const [recipeModalRow, setRecipeModalRow] = useState<ConsultationRow | null>(null);
  const [detailModalRow, setDetailModalRow] = useState<ConsultationRow | null>(null);
  const pipelineScrollRef = useRef<HTMLDivElement>(null);
  const [mapRegionFilter, setMapRegionFilter] = useState<string>('Todas');
  const [estornoTab, setEstornoTab] = useState<'consulta' | 'orcamento'>('consulta');
  const [estornoSearch, setEstornoSearch] = useState('');
  const [estornoFilterOpen, setEstornoFilterOpen] = useState(false);
  const [estornoStatusFilter, setEstornoStatusFilter] = useState<
    'todos' | 'Pendente' | 'Estornado' | 'Recusado'
  >('todos');
  const [estornoMenuRowId, setEstornoMenuRowId] = useState<string | null>(null);
  const [estornoDetails, setEstornoDetails] = useState<
    Record<
      string,
      {
        status: 'Pendente' | 'Estornado' | 'Recusado';
        valorEstorno: string;
        tipo: string;
        solicitadoPor: string;
        devolucao: string;
        dataSol: string;
      }
    >
  >({});
  const [tipoDropdownOpen, setTipoDropdownOpen] = useState(false);
  const [riskFilter, setRiskFilter] = useState<'todos' | 'alto' | 'medio' | 'baixo'>('todos');

  const qNorm = norm(query.trim());

  const allDoctors = useMemo(() => {
    const set = new Set<string>(MEDS);
    rows.forEach((r) => {
      if (r.medico?.trim()) set.add(r.medico.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [rows]);

  const getEffectiveAnamnese = (r: ConsultationRow) =>
    checkedAnamnese[r.id] !== undefined ? checkedAnamnese[r.id] : r.anamnese;

  const baseRowsForMenu = useMemo(() => {
    const applyCommonFilters = (list: ConsultationRow[]) =>
      list.filter((r) => {
        if (doctorFilter !== 'todos' && r.medico !== doctorFilter) return false;
        if (!matchesTipoFilter(r.tipo, tipoFilter)) return false;
        if (anamneseFilter === 'ok' && !getEffectiveAnamnese(r)) return false;
        if (anamneseFilter === 'pendente' && getEffectiveAnamnese(r)) return false;
        if (
          applied &&
          !(r.dateKey === applied.day && r.hora >= applied.start && r.hora <= applied.end)
        ) {
          return false;
        }
        return true;
      });

    if (activeMenu === 'todas') {
      return applyCommonFilters(
        rows.filter((r) => {
          if (statusFilter !== 'todos') return r.status === statusFilter;
          if (tagStatus) return r.status === 'Confirmada';
          return true;
        })
      );
    }
    if (activeMenu === 'acompanhar') {
      return applyCommonFilters(
        rows.filter((r) => {
          if (r.status !== 'Confirmada' && r.status !== 'Reagendada') return false;
          if (acompanharFilter === 'sem_anamnese') return !getEffectiveAnamnese(r);
          if (acompanharFilter === 'com_chat') return Boolean(r.pid);
          return true;
        })
      );
    }
    if (activeMenu === 'agendadas') {
      return applyCommonFilters(
        rows
          .filter((r) => r.status === 'Confirmada' || r.status === 'Reagendada')
          .slice()
          .sort((a, b) => `${a.dateKey} ${a.hora}`.localeCompare(`${b.dateKey} ${b.hora}`))
      );
    }
    if (activeMenu === 'historico') {
      return applyCommonFilters(
        rows.filter((r) => {
          const isHist =
            r.status === 'Realizada' ||
            r.status === 'Não realizada' ||
            r.status === 'Reagendada' ||
            r.status === 'Cancelada';
          if (!isHist) return false;
          if (historicoFilter !== 'todos') return r.status === historicoFilter;
          return true;
        })
      );
    }
    if (
      activeMenu === 'anamnese' ||
      activeMenu === 'prontuarios' ||
      activeMenu === 'financeiro' ||
      activeMenu === 'estrategia'
    ) {
      return applyCommonFilters(rows);
    }
    return applyCommonFilters(rows);
  }, [
    rows,
    activeMenu,
    tagStatus,
    statusFilter,
    doctorFilter,
    tipoFilter,
    anamneseFilter,
    applied,
    acompanharFilter,
    historicoFilter,
    checkedAnamnese,
  ]);

  const filteredRows = useMemo(
    () =>
      baseRowsForMenu.filter(
        (r) =>
          !qNorm ||
          norm(r.nome).includes(qNorm) ||
          norm(r.medico).includes(qNorm) ||
          norm(r.proc).includes(qNorm)
      ),
    [baseRowsForMenu, qNorm]
  );

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const slice = filteredRows.slice((safePage - 1) * pageSize, safePage * pageSize);

  const stats = useMemo(() => {
    const freeSlots = allDoctors.reduce(
      (sum, m) => sum + getDoctorSlotsForDate(m, todayKey).slots.length,
      0
    );
    return {
      freeSlots,
      conf: rows.filter((r) => r.status === 'Confirmada' || r.status === 'Reagendada').length,
      reag: rows.filter((r) => r.status === 'Reagendada').length,
      real: rows.filter((r) => r.status === 'Realizada').length,
      nao: rows.filter((r) => r.status === 'Não realizada').length,
      canc: rows.filter((r) => r.status === 'Cancelada').length,
      pend: rows.filter((r) => r.status === 'Pendente').length,
      semAnamnese: rows.filter((r) => !getEffectiveAnamnese(r)).length,
    };
  }, [allDoctors, rows, todayKey, checkedAnamnese]);

  const activeFilterCount =
    (tagStatus && statusFilter === 'todos' ? 1 : 0) +
    (statusFilter !== 'todos' ? 1 : 0) +
    (doctorFilter !== 'todos' ? 1 : 0) +
    (tipoFilter !== 'todos' ? 1 : 0) +
    (anamneseFilter !== 'todos' ? 1 : 0) +
    (applied ? 1 : 0);

  const year = today.getFullYear();
  const month = today.getMonth();
  const firstDow = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthNames = [
    'Janeiro',
    'Fevereiro',
    'Março',
    'Abril',
    'Maio',
    'Junho',
    'Julho',
    'Agosto',
    'Setembro',
    'Outubro',
    'Novembro',
    'Dezembro',
  ];

  const selectMenu = (menu: ConsultMenuKey) => {
    setActiveMenu(menu);
    setPage(1);
    setRowMenuId(null);
    setFilterOpen(false);
    setPanelOpen(false);
    if (
      menu === 'todas' ||
      menu === 'acompanhar' ||
      menu === 'agendadas' ||
      menu === 'historico' ||
      menu === 'prontuarios' ||
      menu === 'anamnese'
    ) {
      setConsultasOpen(true);
    }
  };

  const handleApplyDate = () => {
    if (!day || !start || !end) {
      onToast('Escolha o dia e os dois horários.');
      return;
    }
    setApplied({ day, start, end });
    setPanelOpen(false);
    setPage(1);
  };

  const jumpToFilteredTodas = (opts: {
    status?: string;
    doctor?: string;
    tipo?: ConsultTipoFilter;
    anam?: 'todos' | 'ok' | 'pendente';
  }) => {
    setActiveMenu('todas');
    setConsultasOpen(true);
    setTagStatus(false);
    setStatusFilter(opts.status ?? 'todos');
    if (opts.doctor !== undefined) setDoctorFilter(opts.doctor);
    if (opts.tipo !== undefined) setTipoFilter(opts.tipo);
    if (opts.anam !== undefined) setAnamneseFilter(opts.anam);
    setPage(1);
  };

  const selectedProntuario =
    filteredRows.find((r) => r.id === prontuarioId) || filteredRows[0] || rows[0] || null;
  const modalRow = activeModal ? rows.find((r) => r.id === activeModal.rowId) || null : null;

  const openRowMenu = (rowId: string, btnEl: HTMLButtonElement) => {
    if (rowMenuId === rowId) {
      setRowMenuId(null);
      return;
    }
    const rect = btnEl.getBoundingClientRect();
    const estMenuHeight = 365;
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const top =
      spaceBelow >= estMenuHeight
        ? rect.bottom + 6
        : Math.max(12, rect.top - estMenuHeight - 6);
    const right = Math.max(12, window.innerWidth - rect.right);
    setMenuPos({ top, right });
    setRowMenuId(rowId);
  };

  const meta = MENU_META[activeMenu];

  const isTableView =
    activeMenu === 'todas' ||
    activeMenu === 'acompanhar' ||
    activeMenu === 'agendadas' ||
    activeMenu === 'historico';

  return (
    <div className="max-w-[1460px] mx-auto space-y-4">
      <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] overflow-hidden grid grid-cols-1 lg:grid-cols-[228px_minmax(0,1fr)] shadow-xs">
        {/* Left Navigation matching ClickCannabis Consultas ERP */}
        <nav
          aria-label="Menu interno de consultas"
          className="border-b lg:border-b-0 lg:border-r border-[var(--line)] px-3 py-4 flex flex-col gap-1.5 text-[13px] bg-[var(--surface)]"
        >
          <button
            type="button"
            onClick={() => selectMenu('home')}
            className={`flex items-center gap-3 text-left px-3 py-2.5 rounded-xl font-medium transition-colors ${
              activeMenu === 'home'
                ? 'bg-[var(--accent-soft)] font-semibold text-[var(--ink)]'
                : 'hover:bg-[var(--surface-2)] text-[var(--muted)] hover:text-[var(--ink)]'
            }`}
          >
            <Home
              className={`h-4 w-4 shrink-0 ${
                activeMenu === 'home' ? 'text-[var(--accent)]' : 'text-[var(--muted)]'
              }`}
            />
            <span>Home</span>
          </button>

          {/* Consultas Accordion */}
          <div>
            <button
              type="button"
              onClick={() => setConsultasOpen((o) => !o)}
              aria-expanded={consultasOpen}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl font-medium transition-colors ${
                ['todas', 'acompanhar', 'agendadas', 'historico', 'prontuarios', 'anamnese'].includes(
                  activeMenu
                )
                  ? 'bg-[var(--surface-2)] font-semibold text-[var(--ink)]'
                  : 'text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]'
              }`}
            >
              <span className="inline-flex items-center gap-3">
                <FileText
                  className={`h-4 w-4 shrink-0 ${
                    [
                      'todas',
                      'acompanhar',
                      'agendadas',
                      'historico',
                      'prontuarios',
                      'anamnese',
                    ].includes(activeMenu)
                      ? 'text-[var(--accent)]'
                      : 'text-[var(--muted)]'
                  }`}
                />
                <span>Consultas</span>
              </span>
              {consultasOpen ? (
                <ChevronDown className="h-3.5 w-3.5 text-[var(--muted)]" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 text-[var(--muted)]" />
              )}
            </button>

            {consultasOpen && (
              <div className="ml-5 pl-3 border-l border-[var(--line)] flex flex-col gap-0.5 my-1 text-xs">
                {(
                  [
                    ['todas', 'Todas as consultas', 'todas-consultas'],
                    ['acompanhar', 'Acompanhar', undefined],
                    ['agendadas', 'Consultas Agendadas', undefined],
                    ['historico', 'Histórico de consultas', undefined],
                    ['prontuarios', 'Prontuários', undefined],
                    ['anamnese', 'Anamnese', undefined],
                  ] as Array<[ConsultMenuKey, string, string | undefined]>
                ).map(([key, label, coachId]) => {
                  const isActive = activeMenu === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      data-coach={coachId}
                      onClick={() => selectMenu(key)}
                      className={`text-left px-2.5 py-1.5 rounded-r-lg transition-colors ${
                        isActive
                          ? 'bg-[var(--surface-2)] font-semibold text-[var(--ink)]'
                          : 'text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Dashboard Accordion */}
          <div>
            <button
              type="button"
              onClick={() => {
                selectMenu('dashboard');
                toggleGroup('dashboard');
              }}
              aria-expanded={openGroups.dashboard}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl font-medium transition-colors ${
                activeMenu === 'dashboard'
                  ? 'bg-[var(--accent-soft)] font-semibold text-[var(--ink)]'
                  : 'text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]'
              }`}
            >
              <span className="inline-flex items-center gap-3">
                <BarChart3
                  className={`h-4 w-4 shrink-0 ${
                    activeMenu === 'dashboard' ? 'text-[var(--accent)]' : 'text-[var(--muted)]'
                  }`}
                />
                <span>Dashboard</span>
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 text-[var(--muted)] transition-transform ${
                  openGroups.dashboard ? 'rotate-180' : ''
                }`}
              />
            </button>
            {openGroups.dashboard && (
              <div className="ml-5 pl-3 border-l border-[var(--line)] flex flex-col gap-0.5 my-1 text-xs">
                <button
                  type="button"
                  onClick={() => selectMenu('dashboard')}
                  className={`text-left px-2.5 py-1.5 rounded-r-lg transition-colors ${
                    activeMenu === 'dashboard'
                      ? 'bg-[var(--surface-2)] font-semibold text-[var(--ink)]'
                      : 'text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]'
                  }`}
                >
                  Indicadores Gerais
                </button>
              </div>
            )}
          </div>

          {/* Médicos Accordion -> Agenda dos Médicos */}
          <div>
            <button
              type="button"
              onClick={() => {
                selectMenu('medicos');
                toggleGroup('medicos');
              }}
              aria-expanded={openGroups.medicos}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl font-medium transition-colors ${
                activeMenu === 'medicos'
                  ? 'bg-[var(--accent-soft)] font-semibold text-[var(--ink)]'
                  : 'text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]'
              }`}
            >
              <span className="inline-flex items-center gap-3">
                <Stethoscope
                  className={`h-4 w-4 shrink-0 ${
                    activeMenu === 'medicos' ? 'text-[var(--accent)]' : 'text-[var(--muted)]'
                  }`}
                />
                <span>Médicos</span>
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 text-[var(--muted)] transition-transform ${
                  openGroups.medicos ? 'rotate-180' : ''
                }`}
              />
            </button>
            {openGroups.medicos && (
              <div className="ml-5 pl-3 border-l border-[var(--line)] flex flex-col gap-0.5 my-1 text-xs">
                <button
                  type="button"
                  onClick={() => selectMenu('medicos')}
                  className={`text-left px-2.5 py-1.5 rounded-r-lg transition-colors ${
                    activeMenu === 'medicos'
                      ? 'bg-[var(--surface-2)] font-semibold text-[var(--ink)]'
                      : 'text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]'
                  }`}
                >
                  Agenda dos Médicos
                </button>
              </div>
            )}
          </div>

          {/* CRM Accordion -> Pipeline */}
          <div>
            <button
              type="button"
              onClick={() => {
                selectMenu('crm_pipeline');
                toggleGroup('crm');
              }}
              aria-expanded={openGroups.crm}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl font-medium transition-colors ${
                activeMenu === 'crm_pipeline'
                  ? 'bg-[var(--accent-soft)] font-semibold text-[var(--ink)]'
                  : 'text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]'
              }`}
            >
              <span className="inline-flex items-center gap-3">
                <LayoutGrid
                  className={`h-4 w-4 shrink-0 ${
                    activeMenu === 'crm_pipeline' ? 'text-[var(--accent)]' : 'text-[var(--muted)]'
                  }`}
                />
                <span>CRM</span>
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 text-[var(--muted)] transition-transform ${
                  openGroups.crm ? 'rotate-180' : ''
                }`}
              />
            </button>
            {openGroups.crm && (
              <div className="ml-5 pl-3 border-l border-[var(--line)] flex flex-col gap-0.5 my-1 text-xs">
                <button
                  type="button"
                  onClick={() => selectMenu('crm_pipeline')}
                  className={`text-left px-2.5 py-1.5 rounded-r-lg transition-colors ${
                    activeMenu === 'crm_pipeline'
                      ? 'bg-[var(--surface-2)] font-semibold text-[var(--ink)]'
                      : 'text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]'
                  }`}
                >
                  Pipeline
                </button>
              </div>
            )}
          </div>

          {/* CMS Accordion -> Mapa */}
          <div>
            <button
              type="button"
              onClick={() => {
                selectMenu('cms');
                toggleGroup('cms');
              }}
              aria-expanded={openGroups.cms}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl font-medium transition-colors ${
                activeMenu === 'cms'
                  ? 'bg-[var(--accent-soft)] font-semibold text-[var(--ink)]'
                  : 'text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]'
              }`}
            >
              <span className="inline-flex items-center gap-3">
                <FileEdit
                  className={`h-4 w-4 shrink-0 ${
                    activeMenu === 'cms' ? 'text-[var(--accent)]' : 'text-[var(--muted)]'
                  }`}
                />
                <span>CMS</span>
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 text-[var(--muted)] transition-transform ${
                  openGroups.cms ? 'rotate-180' : ''
                }`}
              />
            </button>
            {openGroups.cms && (
              <div className="ml-5 pl-3 border-l border-[var(--line)] flex flex-col gap-0.5 my-1 text-xs">
                <button
                  type="button"
                  onClick={() => selectMenu('cms')}
                  className={`text-left px-2.5 py-1.5 rounded-r-lg transition-colors ${
                    activeMenu === 'cms'
                      ? 'bg-[var(--surface-2)] font-semibold text-[var(--ink)]'
                      : 'text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]'
                  }`}
                >
                  Mapa
                </button>
              </div>
            )}
          </div>

          {/* Financeiro Accordion -> Estorno */}
          <div>
            <button
              type="button"
              onClick={() => {
                selectMenu('financeiro');
                toggleGroup('financeiro');
              }}
              aria-expanded={openGroups.financeiro}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl font-medium transition-colors ${
                activeMenu === 'financeiro'
                  ? 'bg-[var(--accent-soft)] font-semibold text-[var(--ink)]'
                  : 'text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]'
              }`}
            >
              <span className="inline-flex items-center gap-3">
                <Coins
                  className={`h-4 w-4 shrink-0 ${
                    activeMenu === 'financeiro' ? 'text-[var(--accent)]' : 'text-[var(--muted)]'
                  }`}
                />
                <span>Financeiro</span>
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 text-[var(--muted)] transition-transform ${
                  openGroups.financeiro ? 'rotate-180' : ''
                }`}
              />
            </button>
            {openGroups.financeiro && (
              <div className="ml-5 pl-3 border-l border-[var(--line)] flex flex-col gap-0.5 my-1 text-xs">
                <button
                  type="button"
                  onClick={() => selectMenu('financeiro')}
                  className={`text-left px-2.5 py-1.5 rounded-r-lg transition-colors ${
                    activeMenu === 'financeiro'
                      ? 'bg-[var(--surface-2)] font-semibold text-[var(--ink)]'
                      : 'text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]'
                  }`}
                >
                  Estorno
                </button>
              </div>
            )}
          </div>

          {/* Estratégia Accordion -> Risco de falta */}
          <div>
            <button
              type="button"
              onClick={() => {
                selectMenu('estrategia');
                toggleGroup('estrategia');
              }}
              aria-expanded={openGroups.estrategia}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl font-medium transition-colors ${
                activeMenu === 'estrategia'
                  ? 'bg-[var(--accent-soft)] font-semibold text-[var(--ink)]'
                  : 'text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]'
              }`}
            >
              <span className="inline-flex items-center gap-3">
                <Target
                  className={`h-4 w-4 shrink-0 ${
                    activeMenu === 'estrategia' ? 'text-[var(--accent)]' : 'text-[var(--muted)]'
                  }`}
                />
                <span>Estratégia</span>
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 text-[var(--muted)] transition-transform ${
                  openGroups.estrategia ? 'rotate-180' : ''
                }`}
              />
            </button>
            {openGroups.estrategia && (
              <div className="ml-5 pl-3 border-l border-[var(--line)] flex flex-col gap-0.5 my-1 text-xs">
                <button
                  type="button"
                  onClick={() => selectMenu('estrategia')}
                  className={`text-left px-2.5 py-1.5 rounded-r-lg transition-colors ${
                    activeMenu === 'estrategia'
                      ? 'bg-[var(--surface-2)] font-semibold text-[var(--ink)]'
                      : 'text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]'
                  }`}
                >
                  Risco de falta
                </button>
              </div>
            )}
          </div>

          <div className="mt-auto pt-3 border-t border-[var(--line)] space-y-1.5 text-xs">
            {onOpenQuickSim && (
              <button
                type="button"
                onClick={() => onOpenQuickSim('confirmacao')}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-xl border border-[var(--line)] bg-[var(--surface-2)] hover:border-[var(--accent)] font-semibold text-left"
              >
                <Bot className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                <span>Simular Confirmação</span>
              </button>
            )}
            <button
              type="button"
              onClick={onStartConfirmTour}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] font-semibold text-left hover:brightness-105"
            >
              <ClipboardCheck className="h-3.5 w-3.5 shrink-0" />
              <span>Passo a passo Confirmação</span>
            </button>
          </div>
        </nav>

        {/* Main Content */}
        <section className="p-4 md:p-6 space-y-4 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-[var(--muted)]">{meta.breadcrumb}</p>
            <div className="flex items-center gap-2 flex-wrap">
              {activeMenu !== 'todas' && activeMenu !== 'home' && (
                <button
                  type="button"
                  onClick={() => selectMenu('todas')}
                  className="rounded-xl border border-[var(--line)] bg-[var(--surface-2)] px-3 py-1.5 text-xs font-semibold hover:border-[var(--accent)] whitespace-nowrap"
                >
                  Ir para Todas as consultas
                </button>
              )}
              {activeMenu !== 'financeiro' && activeMenu !== 'home' && (
                <button
                  type="button"
                  aria-disabled="true"
                  title="Somente ADM pode alterar a agenda"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--muted)] opacity-80 cursor-default whitespace-nowrap"
                >
                  <Settings className="h-3.5 w-3.5 text-[var(--muted)]" />
                  <span>Configurar agenda</span>
                </button>
              )}
            </div>
          </div>

          {activeMenu !== 'home' && (
            <div>
              <h1 className="text-2xl font-bold text-[var(--ink)]">{meta.title}</h1>
              <p className="text-xs text-[var(--muted)] mt-0.5">{meta.subtitle}</p>
            </div>
          )}

          {/* 4 Clickable KPI Cards (shown on Consultas views) */}
          {!['home', 'dashboard', 'medicos', 'crm_pipeline', 'cms', 'financeiro', 'estrategia'].includes(
            activeMenu
          ) && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <button
                type="button"
                onClick={() => selectMenu('medicos')}
                title="Ver horários livres de todos os médicos"
                className="text-left rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3.5 hover:border-[var(--accent)] transition-colors"
              >
                <strong className="font-display text-2xl tabular-nums block text-[var(--ink)]">
                  {stats.freeSlots}
                </strong>
                <span className="text-xs font-medium text-[var(--muted)] block mt-0.5">
                  Horários livres
                </span>
                <span className="text-[11px] text-[var(--muted)] block font-mono-num mt-1">
                  Atualizado às {nowTime()}
                </span>
              </button>

              <button
                type="button"
                onClick={() => jumpToFilteredTodas({ status: 'Confirmada' })}
                title="Filtrar consultas confirmadas"
                className="text-left rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3.5 hover:border-[var(--accent)] transition-colors"
              >
                <strong className="font-display text-2xl tabular-nums block text-[var(--ink)]">
                  {stats.conf}
                </strong>
                <span className="text-xs font-medium text-[var(--muted)] block mt-0.5">
                  Confirmadas / Reagendadas{' '}
                  <span className="text-[11px] font-mono-num">({stats.reag} reagendadas)</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => jumpToFilteredTodas({ status: 'Realizada' })}
                title="Filtrar consultas realizadas"
                className="text-left rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3.5 hover:border-[var(--accent)] transition-colors"
              >
                <strong className="font-display text-2xl tabular-nums block text-[var(--ink)]">
                  {stats.real}
                </strong>
                <span className="text-xs font-medium text-[var(--muted)] block mt-0.5">
                  Realizadas
                </span>
              </button>

              <div className="relative rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3.5 hover:border-[var(--accent)] transition-colors">
                <button
                  type="button"
                  onClick={() => jumpToFilteredTodas({ status: card4Mode })}
                  className="w-full text-left"
                >
                  <strong className="font-display text-2xl tabular-nums block text-[var(--ink)]">
                    {card4Mode === 'Não realizada'
                      ? stats.nao
                      : card4Mode === 'Cancelada'
                        ? stats.canc
                        : stats.pend}
                  </strong>
                </button>
                <div className="flex items-center justify-between gap-1 mt-0.5">
                  <button
                    type="button"
                    onClick={() => setCard4DropdownOpen((o) => !o)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--muted)] hover:text-[var(--ink)]"
                  >
                    <span>
                      {card4Mode === 'Não realizada'
                        ? 'Não realizadas'
                        : card4Mode === 'Cancelada'
                          ? 'Canceladas'
                          : 'Pendentes'}
                    </span>
                    <ChevronDown className="h-3 w-3" />
                  </button>
                </div>
                {card4DropdownOpen && (
                  <div className="absolute right-2 top-full mt-1 z-30 w-40 rounded-xl border border-[var(--line)] bg-[var(--surface)] shadow-xl p-1 text-xs">
                    {(['Não realizada', 'Cancelada', 'Pendente'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => {
                          setCard4Mode(st);
                          setCard4DropdownOpen(false);
                          jumpToFilteredTodas({ status: st });
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[var(--accent-soft)] font-medium"
                      >
                        {st === 'Não realizada'
                          ? `Não realizadas (${stats.nao})`
                          : st === 'Cancelada'
                            ? `Canceladas (${stats.canc})`
                            : `Pendentes (${stats.pend})`}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* HOME SUBVIEW */}
          {activeMenu === 'home' && (() => {
            const hour = new Date().getHours();
            const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
            const cleanUserName = operatorName.replace(/\s*\([^)]*\)/g, '').trim() || 'Stephanye Mary';
            const longDate = today.toLocaleDateString('pt-BR', {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            });

            const insights = [
              {
                tag: 'PRESENÇA',
                title: 'Monitore a presença!',
                desc: 'Acompanhe a taxa de presença e reduza cancelamentos com confirmações antecipadas.',
              },
              {
                tag: 'ANAMNESE',
                title: 'Valide a anamnese antes da sala!',
                desc: 'Verifique pacientes confirmados com anamnese pendente 2h antes do horário médico.',
              },
              {
                tag: 'REAGENDAMENTO',
                title: 'Recupere pacientes com falta!',
                desc: 'Encaminhe faltas e atrasos rapidamente para reagendamento mantendo a taxa acima de 93%.',
              },
            ];
            const currentInsight = insights[insightIdx % insights.length];

            const quickAccessPages: Array<
              Array<{
                label: string;
                hasIconBadge?: boolean;
                onClick: () => void;
              }>
            > = [
              [
                {
                  label: 'Todas as consultas',
                  hasIconBadge: true,
                  onClick: () => selectMenu('todas'),
                },
                {
                  label: 'Acompanhar',
                  hasIconBadge: true,
                  onClick: () => selectMenu('acompanhar'),
                },
                {
                  label: 'Consultas Agendadas',
                  hasIconBadge: true,
                  onClick: () => selectMenu('agendadas'),
                },
                {
                  label: 'Histórico de consultas',
                  onClick: () => selectMenu('historico'),
                },
                {
                  label: 'Prontuários',
                  onClick: () => selectMenu('prontuarios'),
                },
                {
                  label: 'Anamnese',
                  onClick: () => selectMenu('anamnese'),
                },
                {
                  label: 'Atendimento Inicial',
                  onClick: () =>
                    onOpenQuickSim ? onOpenQuickSim('agendamento') : onGoView('simulacao'),
                },
                {
                  label: 'Consulta médica',
                  onClick: () => selectMenu('medicos'),
                },
                {
                  label: 'Receita e orçamento',
                  onClick: () => selectMenu('crm_pipeline'),
                },
                {
                  label: 'Documentação',
                  onClick: () => onGoView('subsetores'),
                },
              ],
              [
                {
                  label: 'Dashboard',
                  hasIconBadge: true,
                  onClick: () => selectMenu('dashboard'),
                },
                {
                  label: 'Agenda dos Médicos',
                  hasIconBadge: true,
                  onClick: () => selectMenu('medicos'),
                },
                {
                  label: 'Pipeline CRM',
                  hasIconBadge: true,
                  onClick: () => selectMenu('crm_pipeline'),
                },
                {
                  label: 'CMS · Mapa',
                  onClick: () => selectMenu('cms'),
                },
                {
                  label: 'Estornos',
                  onClick: () => selectMenu('financeiro'),
                },
                {
                  label: 'Risco de falta',
                  onClick: () => selectMenu('estrategia'),
                },
                {
                  label: 'Reagendar Consultas',
                  onClick: () => onGoView('reagendar'),
                },
                {
                  label: 'Solicitações',
                  onClick: () => onGoView('solicitacoes'),
                },
                {
                  label: 'Confirmar Rotina',
                  onClick: () => onGoView('confirmacao'),
                },
                {
                  label: 'Operação Simulada',
                  onClick: () => onGoView('simulacao'),
                },
              ],
            ];

            const periodMult =
              homePeriodFilter === 'hoje' ? 1 : homePeriodFilter === '7d' ? 6 : 22;
            const cancVal = 36 + stats.canc + (periodMult > 1 ? periodMult * 18 : 0);
            const faltaVal = 28 + stats.nao + (periodMult > 1 ? periodMult * 14 : 0);
            const presencaPct =
              homePeriodFilter === 'hoje'
                ? '91,6%'
                : homePeriodFilter === '7d'
                  ? '92,4%'
                  : '93,1%';
            const aguardandoVal = 80 + (periodMult > 1 ? periodMult * 12 : 0);
            const tempoMedioVal =
              homePeriodFilter === 'hoje'
                ? '14,84h'
                : homePeriodFilter === '7d'
                  ? '12,40h'
                  : '11,15h';
            const semMotivoVal = homePeriodFilter === 'mes' ? '4' : '—';
            const faltasPermitidasVal = homePeriodFilter === 'mes' ? '3' : '0';

            const homeKpis = [
              {
                val: String(cancVal),
                label: 'Consultas canceladas',
                onClick: () => {
                  setHistoricoFilter('Cancelada');
                  selectMenu('historico');
                },
              },
              {
                val: String(faltaVal),
                label: 'Consultas com falta',
                onClick: () => {
                  setHistoricoFilter('Não realizada');
                  selectMenu('historico');
                },
              },
              {
                val: presencaPct,
                label: 'Taxa de presença',
                onClick: () => selectMenu('dashboard'),
              },
              {
                val: String(aguardandoVal),
                label: 'Pacientes aguardando agendamento',
                onClick: () => selectMenu('crm_pipeline'),
              },
              {
                val: tempoMedioVal,
                label: 'Tempo médio entre pagar e realizar a consulta',
                onClick: () => selectMenu('acompanhar'),
              },
              {
                val: semMotivoVal,
                label: 'Cancelamentos sem motivo registrado',
                onClick: () => selectMenu('estrategia'),
              },
              {
                val: faltasPermitidasVal,
                label: 'Faltas permitidas dentro da meta de 93%',
                onClick: () => selectMenu('estrategia'),
              },
            ];

            return (
              <div className="space-y-6">
                {/* Hero Greeting Banner with Subtle Watermark + Insights Card */}
                <div className="relative rounded-2xl border border-[#e3ece5] bg-gradient-to-r from-[#eef4ef] via-[#f5f8f5] to-[#e9f0ea] p-5 md:p-7 overflow-hidden">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 opacity-[0.06]"
                    style={{
                      backgroundImage:
                        'radial-gradient(circle at 24px 24px, #14532d 1.5px, transparent 1.5px)',
                      backgroundSize: '42px 42px',
                    }}
                  />

                  <div className="relative z-10 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_390px] gap-6 items-center">
                    <div className="space-y-4">
                      <div className="h-14 w-14 rounded-full bg-[#e4f1e7] border-2 border-white shadow-xs grid place-items-center text-base font-semibold text-[#166534]">
                        {initials(cleanUserName)}
                      </div>
                      <div>
                        <h1 className="text-xl md:text-2xl font-medium text-[#111827]">
                          {greeting},{' '}
                          <span className="font-semibold text-[#166534]">{cleanUserName}</span> !
                        </h1>
                        <p className="text-xs text-[#4b5563] mt-1">
                          Como você está? Hoje é{' '}
                          <strong className="font-semibold text-[#111827]">{longDate}.</strong>
                        </p>
                      </div>
                    </div>

                    <div className="rounded-2xl bg-white/95 border border-[var(--line)] p-5 shadow-xs space-y-4">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider uppercase text-[#854d0e]">
                        <Lightbulb className="h-3.5 w-3.5 text-[#a16207]" />
                        <span>INSIGHTS #{currentInsight.tag}</span>
                      </div>

                      <div className="space-y-1.5 min-h-[68px]">
                        <h2 className="text-base font-bold text-[#111827]">
                          {currentInsight.title}
                        </h2>
                        <p className="text-xs text-[#6b7280] leading-relaxed">
                          {currentInsight.desc}
                        </p>
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <div className="flex items-center gap-1.5">
                          {insights.map((ins, i) => (
                            <button
                              key={ins.tag}
                              type="button"
                              aria-label={`Ver insight ${i + 1}`}
                              onClick={() => setInsightIdx(i)}
                              className={`h-1.5 rounded-full transition-all ${
                                insightIdx % insights.length === i
                                  ? 'w-3.5 bg-[#14532d]'
                                  : 'w-1.5 bg-[#d1d5db] hover:bg-[#9ca3af]'
                              }`}
                            />
                          ))}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            aria-label="Insight anterior"
                            onClick={() =>
                              setInsightIdx((i) => (i - 1 + insights.length) % insights.length)
                            }
                            className="h-7 w-7 rounded-lg hover:bg-[var(--surface-2)] grid place-items-center text-[var(--muted)] hover:text-[var(--ink)]"
                          >
                            <ChevronLeft className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label="Próximo insight"
                            onClick={() => setInsightIdx((i) => (i + 1) % insights.length)}
                            className="h-7 w-7 rounded-lg hover:bg-[var(--surface-2)] grid place-items-center text-[var(--muted)] hover:text-[var(--ink)]"
                          >
                            <ChevronRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Acessos rápidos */}
                <div className="space-y-3">
                  <h2 className="text-sm font-semibold text-[var(--ink)]">Acessos rápidos</h2>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                    {quickAccessPages[quickAccessPage].map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        onClick={item.onClick}
                        className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3.5 py-3 text-left flex items-center gap-2.5 text-xs font-medium text-[var(--ink)] hover:border-[var(--accent)] hover:bg-[var(--surface-2)]/50 transition-colors"
                      >
                        {item.hasIconBadge && (
                          <span className="h-7 w-7 rounded-full bg-[#e8f1fb] text-[#2563eb] grid place-items-center shrink-0">
                            <History className="h-3.5 w-3.5" />
                          </span>
                        )}
                        <span className="truncate">{item.label}</span>
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center justify-between pt-0.5">
                    <div className="flex items-center gap-1.5">
                      {[0, 1].map((pg) => (
                        <button
                          key={pg}
                          type="button"
                          aria-label={`Página ${pg + 1} de acessos rápidos`}
                          onClick={() => setQuickAccessPage(pg as 0 | 1)}
                          className={`h-1.5 w-1.5 rounded-full transition-colors ${
                            quickAccessPage === pg ? 'bg-[#14532d]' : 'bg-[#d1d5db]'
                          }`}
                        />
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-label="Acessos rápidos anteriores"
                        onClick={() => setQuickAccessPage((p) => (p === 0 ? 1 : 0))}
                        className="h-7 w-7 rounded-lg border border-[var(--line)] bg-[var(--surface)] grid place-items-center text-[var(--muted)] hover:text-[var(--ink)] hover:border-[var(--accent)]"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Próximos acessos rápidos"
                        onClick={() => setQuickAccessPage((p) => (p === 0 ? 1 : 0))}
                        className="h-7 w-7 rounded-lg border border-[var(--line)] bg-[var(--surface)] grid place-items-center text-[var(--muted)] hover:text-[var(--ink)] hover:border-[var(--accent)]"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Filtrar por + Strip de KPIs */}
                <div className="space-y-3 pt-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[var(--muted)]">Filtrar por:</span>
                    <select
                      aria-label="Filtrar indicadores por período"
                      value={homePeriodFilter}
                      onChange={(e) =>
                        setHomePeriodFilter(e.target.value as 'hoje' | '7d' | 'mes')
                      }
                      className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
                    >
                      <option value="hoje">Hoje</option>
                      <option value="7d">Últimos 7 dias</option>
                      <option value="mes">Este mês</option>
                    </select>
                  </div>

                  <div className="relative">
                    <div
                      ref={kpiStripRef}
                      className="flex gap-3 overflow-x-auto pb-2 scroll-smooth pr-10"
                    >
                      {homeKpis.map((kpi) => (
                        <button
                          key={kpi.label}
                          type="button"
                          onClick={kpi.onClick}
                          className="min-w-[185px] flex-1 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 text-left hover:border-[var(--accent)] transition-colors flex flex-col justify-between gap-4"
                        >
                          <strong className="font-display text-2xl font-bold tabular-nums text-[var(--ink)] block">
                            {kpi.val}
                          </strong>
                          <span className="text-xs text-[var(--muted)] leading-snug block">
                            {kpi.label}
                          </span>
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      aria-label="Rolar indicadores para a direita"
                      onClick={() => {
                        const el = kpiStripRef.current;
                        if (!el) return;
                        if (el.scrollLeft + el.clientWidth >= el.scrollWidth - 20) {
                          el.scrollTo({ left: 0, behavior: 'smooth' });
                        } else {
                          el.scrollBy({ left: 260, behavior: 'smooth' });
                        }
                      }}
                      className="absolute right-1 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full border border-[var(--line)] bg-[var(--surface)] shadow-sm grid place-items-center text-[var(--muted)] hover:text-[var(--ink)] hover:border-[var(--accent)]"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* PRONTUÁRIOS & ANAMNESE SUBVIEWS */}
          {(activeMenu === 'prontuarios' || activeMenu === 'anamnese') && (
            <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_360px] gap-4 items-start">
              <div className="space-y-3 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-bold">
                    {activeMenu === 'anamnese'
                      ? 'Controle de Anamnese Pré-Consulta'
                      : 'Prontuários de pacientes'}
                  </h3>
                  <div className="flex-1" />
                  <select
                    value={anamneseFilter}
                    onChange={(e) => {
                      setAnamneseFilter(e.target.value as 'todos' | 'ok' | 'pendente');
                      setPage(1);
                    }}
                    aria-label="Filtrar por status da anamnese"
                    className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs"
                  >
                    <option value="todos">Todas anamneses</option>
                    <option value="ok">Preenchidas</option>
                    <option value="pendente">Pendentes</option>
                  </select>
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Pesquisar paciente ou médico"
                    aria-label="Pesquisar prontuários"
                    className="w-56 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>

                <div className="overflow-x-auto rounded-xl border border-[var(--line)]">
                  <table className="w-full min-w-[600px] text-xs border-collapse">
                    <thead>
                      <tr className="bg-[var(--surface-2)] text-[var(--muted)] uppercase tracking-wider text-[10px] border-b border-[var(--line)]">
                        <th className="text-left px-3 py-2.5">Paciente</th>
                        <th className="text-left px-3 py-2.5">Médico</th>
                        <th className="text-left px-3 py-2.5">Tipo</th>
                        <th className="text-left px-3 py-2.5">Anamnese</th>
                        <th className="text-right px-3 py-2.5">Ação</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--line)]">
                      {slice.map((r) => {
                        const anamOk = getEffectiveAnamnese(r);
                        const isSel = selectedProntuario?.id === r.id;
                        const tipoInfo = getTipoDisplay(r.tipo);
                        return (
                          <tr
                            key={r.id}
                            onClick={() => setProntuarioId(r.id)}
                            className={`cursor-pointer ${
                              isSel ? 'bg-[var(--accent-soft)]/50' : 'hover:bg-[var(--surface-2)]'
                            }`}
                          >
                            <td className="px-3 py-2.5">
                              <strong className="block">{r.nome}</strong>
                              <span className="text-[11px] text-[var(--muted)] font-mono-num">
                                {r.proc}
                              </span>
                            </td>
                            <td className="px-3 py-2.5">{r.medico}</td>
                            <td className="px-3 py-2.5">{tipoInfo.main}</td>
                            <td className="px-3 py-2.5">
                              <StatusBadge tone={anamOk ? 'ok' : 'bad'}>
                                {anamOk ? 'Preenchida' : 'Não preenchida'}
                              </StatusBadge>
                            </td>
                            <td className="px-3 py-2.5 text-right">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setProntuarioId(r.id);
                                }}
                                className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 font-semibold hover:border-[var(--accent)] whitespace-nowrap"
                              >
                                Abrir ficha
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {selectedProntuario && (
                <aside className="rounded-xl border border-[var(--line)] bg-[var(--surface-2)] p-4 space-y-3 text-xs">
                  <div className="flex items-start justify-between gap-2 pb-2 border-b border-[var(--line)]">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--accent)]">
                        Prontuário Digital · ClickCannabis
                      </span>
                      <h3 className="text-base font-bold mt-0.5">{selectedProntuario.nome}</h3>
                      <p className="text-[11px] text-[var(--muted)] font-mono-num">
                        Prontuário {selectedProntuario.proc}
                      </p>
                    </div>
                    <StatusBadge tone={getEffectiveAnamnese(selectedProntuario) ? 'ok' : 'bad'}>
                      {getEffectiveAnamnese(selectedProntuario) ? 'Preenchida' : 'Pendente'}
                    </StatusBadge>
                  </div>

                  <div className="space-y-1.5">
                    <p>
                      <strong className="text-[var(--muted)]">Médico:</strong>{' '}
                      {selectedProntuario.medico}
                    </p>
                    <p>
                      <strong className="text-[var(--muted)]">Tipo de consulta:</strong>{' '}
                      {getTipoDisplay(selectedProntuario.tipo).main} (
                      {getTipoDisplay(selectedProntuario.tipo).sub})
                    </p>
                    <p>
                      <strong className="text-[var(--muted)]">Agenda:</strong>{' '}
                      <span className="font-mono-num">
                        {selectedProntuario.dataBr} às {selectedProntuario.hora}
                      </span>
                    </p>
                    <p>
                      <strong className="text-[var(--muted)]">Status atual:</strong>{' '}
                      {selectedProntuario.status}
                    </p>
                  </div>

                  <div className="rounded-lg border border-[var(--line)] bg-[var(--surface)] p-3 space-y-1">
                    <strong className="block">Checklist pré-consulta</strong>
                    <p className="text-[var(--muted)] leading-relaxed">
                      {getEffectiveAnamnese(selectedProntuario)
                        ? 'Anamnese preenchida e disponível para avaliação médica antes da entrada em sala.'
                        : 'Anamnese ainda não preenchida. Envie orientação de preenchimento antes do início da consulta.'}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        const nextVal = !getEffectiveAnamnese(selectedProntuario);
                        setCheckedAnamnese((prev) => ({
                          ...prev,
                          [selectedProntuario.id]: nextVal,
                        }));
                        onToast(
                          nextVal
                            ? `Anamnese de ${selectedProntuario.nome} marcada como preenchida.`
                            : `Anamnese de ${selectedProntuario.nome} marcada como pendente.`
                        );
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 font-semibold hover:border-[var(--accent)]"
                    >
                      <ClipboardCheck className="h-3.5 w-3.5 text-[var(--accent)]" />
                      {getEffectiveAnamnese(selectedProntuario)
                        ? 'Marcar pendente'
                        : 'Validar anamnese'}
                    </button>

                    {selectedProntuario.pid ? (
                      <button
                        type="button"
                        onClick={() => onAccessChat(selectedProntuario.pid!)}
                        className="rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] px-3 py-1.5 font-semibold"
                      >
                        Acessar chat
                      </button>
                    ) : (
                      onOpenQuickSim && (
                        <button
                          type="button"
                          onClick={() => onOpenQuickSim('solicitacoes')}
                          className="rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] px-3 py-1.5 font-semibold"
                        >
                          Simular caso clínico
                        </button>
                      )
                    )}
                  </div>
                </aside>
              )}
            </div>
          )}

          {/* DASHBOARD SUBVIEW — CONSULTA MÉDICA (matches Screenshot 1) */}
          {activeMenu === 'dashboard' && (() => {
            const hourBuckets = [
              { label: '9h', count: rows.filter((r) => r.hora < '11:00').length || 12 },
              {
                label: '12h',
                count: rows.filter((r) => r.hora >= '11:00' && r.hora < '14:00').length || 10,
              },
              {
                label: '15h',
                count: rows.filter((r) => r.hora >= '14:00' && r.hora < '17:00').length || 7,
              },
              {
                label: '18h',
                count: rows.filter((r) => r.hora >= '17:00' && r.hora < '20:00').length || 5,
              },
              { label: '21h', count: rows.filter((r) => r.hora >= '20:00').length || 2 },
              { label: '6h', count: 3 },
            ];
            const maxHour = Math.max(...hourBuckets.map((b) => b.count), 1);
            const totalReceitas = Math.max(rows.length, 1);
            const enviadas = stats.real;
            const naoEnviadas = stats.nao;
            const pendentesRec = Math.max(0, totalReceitas - enviadas - naoEnviadas);
            const semStatusCount = rows.filter(
              (r) => r.status === 'Pendente' || r.status === 'Confirmada'
            ).length;
            const maxStatusBar = Math.max(stats.real, stats.nao, semStatusCount, 1);

            return (
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] gap-4">
                  {/* Volume de consultas */}
                  <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 font-semibold text-[var(--muted)]">
                        <FileText className="h-4 w-4" />
                        Volume de consultas
                      </span>
                      <button
                        type="button"
                        onClick={() => selectMenu('todas')}
                        className="inline-flex items-center gap-1 font-semibold text-[var(--accent)] hover:underline"
                      >
                        <ArrowUpRight className="h-3.5 w-3.5" />
                        Ver detalhes
                      </button>
                    </div>

                    <div>
                      <span className="text-[var(--muted)] block">Agendadas</span>
                      <strong className="font-display text-4xl font-bold tabular-nums text-[var(--ink)]">
                        {rows.length}
                      </strong>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <button
                        type="button"
                        onClick={() => jumpToFilteredTodas({ status: 'Realizada' })}
                        className="text-left rounded-xl border border-[var(--line)] bg-[var(--surface-2)] p-3 hover:border-[var(--accent)]"
                      >
                        <span className="text-[11px] text-[var(--muted)] block">Realizadas</span>
                        <strong className="font-display text-xl tabular-nums mt-0.5 block">
                          {stats.real}
                        </strong>
                      </button>
                      <button
                        type="button"
                        onClick={() => jumpToFilteredTodas({ status: 'Confirmada' })}
                        className="text-left rounded-xl border border-[var(--line)] bg-[var(--surface-2)] p-3 hover:border-[var(--accent)]"
                      >
                        <span className="text-[11px] text-[var(--muted)] block">Confirmadas</span>
                        <strong className="font-display text-xl tabular-nums mt-0.5 block">
                          {stats.conf}
                        </strong>
                      </button>
                      <button
                        type="button"
                        onClick={() => jumpToFilteredTodas({ status: 'Pendente' })}
                        className="text-left rounded-xl border border-[var(--line)] bg-[var(--surface-2)] p-3 hover:border-[var(--accent)]"
                      >
                        <span className="text-[11px] text-[var(--muted)] block">Sem status</span>
                        <strong className="font-display text-xl tabular-nums mt-0.5 block">
                          {stats.pend}
                        </strong>
                      </button>
                      <button
                        type="button"
                        onClick={() => jumpToFilteredTodas({ anam: 'pendente' })}
                        className="text-left rounded-xl border border-[var(--line)] bg-[var(--surface-2)] p-3 hover:border-[var(--accent)]"
                      >
                        <span className="text-[11px] text-[var(--muted)] block">
                          Anamnese pendente
                        </span>
                        <strong className="font-display text-xl tabular-nums mt-0.5 block">
                          {stats.semAnamnese}
                        </strong>
                      </button>
                    </div>
                  </div>

                  {/* Receita Médica (Semi-circle gauge) */}
                  <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 flex flex-col justify-between space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 font-semibold text-[var(--muted)]">
                        <Receipt className="h-4 w-4" />
                        Receita Médica
                      </span>
                      <button
                        type="button"
                        onClick={() => selectMenu('prontuarios')}
                        className="inline-flex items-center gap-1 font-semibold text-[var(--accent)] hover:underline"
                      >
                        <ArrowUpRight className="h-3.5 w-3.5" />
                        Ver detalhes
                      </button>
                    </div>

                    <div className="relative mx-auto w-[190px] h-[106px] flex items-end justify-center">
                      <svg viewBox="0 0 200 110" className="w-full h-full overflow-visible">
                        <path
                          d="M 20 98 A 80 80 0 0 1 180 98"
                          fill="none"
                          stroke="#fbc5c5"
                          strokeWidth="22"
                          strokeLinecap="round"
                        />
                        <path
                          d="M 20 98 A 80 80 0 0 1 180 98"
                          fill="none"
                          stroke="#d4f2d8"
                          strokeWidth="22"
                          strokeLinecap="round"
                          strokeDasharray={`${Math.round((enviadas / totalReceitas) * 251)} 251`}
                        />
                      </svg>
                      <div className="absolute bottom-1 text-center">
                        <strong className="font-display text-2xl font-bold block leading-none">
                          {totalReceitas}
                        </strong>
                        <span className="text-[11px] text-[var(--muted)]">Receitas</span>
                      </div>
                    </div>

                    <div className="space-y-1.5 text-[11px]">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-2 text-[var(--muted)]">
                          <span className="h-2.5 w-2.5 rounded-full bg-emerald-200 border border-emerald-400" />
                          Enviada
                        </span>
                        <strong className="font-mono-num">{enviadas}</strong>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-2 text-[var(--muted)]">
                          <span className="h-2.5 w-2.5 rounded-full bg-amber-200 border border-amber-400" />
                          Não enviada
                        </span>
                        <strong className="font-mono-num">{naoEnviadas}</strong>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-2 text-[var(--muted)]">
                          <span className="h-2.5 w-2.5 rounded-full bg-rose-200 border border-rose-400" />
                          Pendente
                        </span>
                        <strong className="font-mono-num">{pendentesRec}</strong>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bottom 2 Charts */}
                <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] gap-4">
                  {/* Agendadas por hora */}
                  <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 space-y-4">
                    <span className="inline-flex items-center gap-2 font-semibold text-[var(--muted)]">
                      <Clock className="h-4 w-4" />
                      Agendadas por hora
                    </span>
                    <div className="h-[190px] flex items-end gap-3 pt-4 border-b border-[var(--line)] pb-2">
                      {hourBuckets.map((b) => (
                        <button
                          key={b.label}
                          type="button"
                          onClick={() => selectMenu('agendadas')}
                          className="flex-1 flex flex-col items-center gap-1.5 group h-full justify-end"
                        >
                          <span className="text-[11px] font-mono-num font-semibold text-[var(--ink)]">
                            {b.count}
                          </span>
                          <div
                            className="w-full max-w-[78px] rounded-t-lg bg-[#c5dcff] dark:bg-[#2a4a78] group-hover:brightness-95 transition-all"
                            style={{ height: `${Math.max(12, Math.round((b.count / maxHour) * 125))}px` }}
                          />
                          <span className="text-[11px] text-[var(--muted)]">{b.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Consultas por status */}
                  <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 space-y-4">
                    <span className="inline-flex items-center gap-2 font-semibold text-[var(--muted)]">
                      <BarChart3 className="h-4 w-4" />
                      Consultas por status
                    </span>
                    <div className="h-[190px] flex items-end gap-4 pt-4 border-b border-[var(--line)] pb-2">
                      {(
                        [
                          {
                            label: 'Aconteceu',
                            count: stats.real,
                            cls: 'bg-[#d4f2d8] dark:bg-[#1e5232]',
                            st: 'Realizada',
                          },
                          {
                            label: 'Não aconteceu',
                            count: stats.nao,
                            cls: 'bg-[#fef2c6] dark:bg-[#5c4814]',
                            st: 'Não realizada',
                          },
                          {
                            label: 'Sem status',
                            count: semStatusCount,
                            cls: 'bg-[#fbc5c5] dark:bg-[#64252c]',
                            st: 'Confirmada',
                          },
                        ] as const
                      ).map((bar) => (
                        <button
                          key={bar.label}
                          type="button"
                          onClick={() => jumpToFilteredTodas({ status: bar.st })}
                          className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end hover:opacity-85"
                        >
                          <span className="text-[11px] font-mono-num font-semibold text-[var(--ink)]">
                            {bar.count}
                          </span>
                          <div
                            className={`w-full max-w-[82px] rounded-t-lg ${bar.cls}`}
                            style={{
                              height: `${Math.max(10, Math.round((bar.count / maxStatusBar) * 125))}px`,
                            }}
                          />
                          <span className="text-[11px] text-[var(--muted)] truncate max-w-full">
                            {bar.label}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* MÉDICOS SUBVIEW (matches Screenshot 2) */}
          {activeMenu === 'medicos' && (() => {
            const crmList = ['23230 - MG', '60312/PR', '43689/BA', '118402/SP', '19420/RJ', '34890/RS'];
            const weekDays = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sab', 'Dom'];
            const qDoc = norm(docSearch.trim());
            const visibleDocs = allDoctors.filter((d) => !qDoc || norm(d).includes(qDoc));

            const handleExportCsv = () => {
              const header = 'ID,Medico,CRM,HorariosHoje,Consultas\n';
              const body = visibleDocs
                .map((d, idx) => {
                  const idNum = 58 + idx * 44;
                  const crm = crmList[idx % crmList.length];
                  const slots = getDoctorSlotsForDate(d, todayKey).slots.join(' | ');
                  const count = rows.filter((r) => r.medico === d).length;
                  return `#${idNum},"${d}","${crm}","${slots}",${count}`;
                })
                .join('\n');
              const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = 'clickcannabis-medicos.csv';
              document.body.appendChild(a);
              a.click();
              a.remove();
              URL.revokeObjectURL(url);
              onToast('Lista de médicos exportada (.csv).');
            };

            return (
              <div className="space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <label className="relative">
                    <Search className="h-3.5 w-3.5 text-[var(--muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={docSearch}
                      onChange={(e) => setDocSearch(e.target.value)}
                      placeholder="Pesquise aqui"
                      aria-label="Pesquisar médico"
                      className="w-60 rounded-xl border border-[var(--line)] bg-[var(--surface)] pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:border-[var(--accent)]"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAllDocAvail((v) => !v);
                      setDocAvailOpen({});
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 font-semibold hover:border-[var(--accent)]"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    Filtrar
                  </button>
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 font-semibold hover:border-[var(--accent)]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Exportar
                  </button>
                </div>

                <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] overflow-hidden">
                  <div className="px-4 py-3 bg-[var(--surface-2)] border-b border-[var(--line)] grid grid-cols-[64px_minmax(0,1fr)_auto] sm:grid-cols-[72px_minmax(0,1fr)_220px_auto] items-center gap-3 font-semibold text-[var(--muted)]">
                    <span>ID</span>
                    <span>Nome</span>
                    <span className="hidden sm:inline">Agenda</span>
                    <button
                      type="button"
                      onClick={() => {
                        setShowAllDocAvail((v) => !v);
                        setDocAvailOpen({});
                      }}
                      className="inline-flex items-center gap-2 text-right font-semibold text-[var(--ink)]"
                    >
                      <span
                        className={`w-8 h-4 rounded-full p-0.5 transition-colors inline-flex items-center ${
                          showAllDocAvail ? 'bg-[var(--accent)] justify-end' : 'bg-gray-300 justify-start'
                        }`}
                      >
                        <span className="h-3 w-3 rounded-full bg-white block" />
                      </span>
                      <span className="hidden md:inline">Ver todas as disponibilidades</span>
                    </button>
                  </div>

                  <div className="divide-y divide-[var(--line)]">
                    {visibleDocs.map((doc, idx) => {
                      const docId = `#${58 + idx * 44}`;
                      const crm = crmList[idx % crmList.length];
                      const isExpanded =
                        docAvailOpen[doc] !== undefined ? docAvailOpen[doc] : showAllDocAvail;
                      const slots = getDoctorSlotsForDate(doc, todayKey).slots;
                      return (
                        <div key={doc} className="p-4 space-y-3">
                          <div className="grid grid-cols-[64px_minmax(0,1fr)_auto] sm:grid-cols-[72px_minmax(0,1fr)_220px_auto] items-center gap-3">
                            <span className="font-mono-num text-[var(--muted)] font-semibold">
                              {docId}
                            </span>

                            <div className="flex items-center gap-3 min-w-0">
                              <span className="h-8 w-8 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] font-bold text-[11px] grid place-items-center shrink-0">
                                {initials(doc)}
                              </span>
                              <div className="min-w-0">
                                <strong className="block truncate text-[var(--ink)] text-[13px]">
                                  {doc}
                                </strong>
                                <span className="text-[11px] text-[var(--muted)] font-mono-num">
                                  CRM: {crm}
                                </span>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                setDocAvailOpen((prev) => ({ ...prev, [doc]: !isExpanded }))
                              }
                              className="hidden sm:inline-flex items-center gap-2 font-semibold text-[var(--accent)]"
                            >
                              <span
                                className={`w-8 h-4 rounded-full p-0.5 transition-colors inline-flex items-center ${
                                  isExpanded
                                    ? 'bg-[var(--accent)] justify-end'
                                    : 'bg-gray-300 justify-start'
                                }`}
                              >
                                <span className="h-3 w-3 rounded-full bg-white block" />
                              </span>
                              <span>
                                {isExpanded ? 'Ocultar disponibilidade' : 'Ver disponibilidade'}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => jumpToFilteredTodas({ doctor: doc })}
                              className="inline-flex items-center gap-1 font-semibold text-[var(--accent)] hover:underline whitespace-nowrap"
                            >
                              Ver perfil <ChevronRight className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          {isExpanded && (
                            <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-2)]/70 p-3.5 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
                              {weekDays.map((wd, wIdx) => {
                                const dayBlocks =
                                  wIdx < 4
                                    ? [
                                        `${slots[0] || '14:00'}-${slots[2] || '18:00'}`,
                                        slots[3] ? `${slots[3]}-22:00` : '',
                                      ].filter(Boolean)
                                    : wIdx === 4
                                      ? ['10:00-13:00', '14:00-17:00']
                                      : wIdx === 5 && idx % 2 === 0
                                        ? ['09:00-12:00']
                                        : [];
                                return (
                                  <div key={wd} className="space-y-1">
                                    <span className="text-[11px] text-[var(--muted)] block font-semibold">
                                      {wd}
                                    </span>
                                    {dayBlocks.length ? (
                                      dayBlocks.map((blk) => (
                                        <span
                                          key={blk}
                                          className="block font-mono-num text-[11px] text-[var(--ink)]"
                                        >
                                          {blk}
                                        </span>
                                      ))
                                    ) : (
                                      <span className="text-[11px] text-[var(--muted)]">—</span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* CRM PIPELINE SUBVIEW (matches Screenshot 9) */}
          {activeMenu === 'crm_pipeline' && (() => {
            const diagnoses = ['Ansiedade', 'Epilepsia', 'Insônia', 'Dores', 'Bipolaridade', 'Alcoolismo'];
            const { todayKey } = getTodayMeta();
            const unscheduledPipelineLeads: Array<
              ConsultationRow & { waitLabel: string; diag: string }
            > = [
              {
                id: 'pipe_aguard_0',
                pid: null,
                nome: 'Fernanda Ribeiro Cavalcanti',
                proc: '#376363',
                medico: '',
                dateKey: todayKey,
                dataBr: 'Sem agendamento',
                hora: 'Sem agendamento',
                tipo: 'Primeira',
                status: 'Aguardando agendamento',
                anamnese: false,
                waitLabel: '+4 semanas',
                diag: 'Ansiedade',
              },
              {
                id: 'pipe_aguard_1',
                pid: null,
                nome: 'Camila Andrade Silva',
                proc: '#376312',
                medico: '',
                dateKey: todayKey,
                dataBr: 'Sem agendamento',
                hora: 'Sem agendamento',
                tipo: 'Primeira',
                status: 'Aguardando agendamento',
                anamnese: false,
                waitLabel: '+4 semanas',
                diag: 'Insônia',
              },
              {
                id: 'pipe_aguard_2',
                pid: null,
                nome: 'Rafael Nogueira Costa',
                proc: '#376288',
                medico: '',
                dateKey: todayKey,
                dataBr: 'Sem agendamento',
                hora: 'Sem agendamento',
                tipo: 'Recorrência',
                status: 'Aguardando agendamento',
                anamnese: false,
                waitLabel: '26 dias',
                diag: 'Dores',
              },
              {
                id: 'pipe_aguard_3',
                pid: null,
                nome: 'Juliana Freitas Lima',
                proc: '#376240',
                medico: '',
                dateKey: todayKey,
                dataBr: 'Sem agendamento',
                hora: 'Sem agendamento',
                tipo: 'Primeira',
                status: 'Aguardando agendamento',
                anamnese: false,
                waitLabel: '21 dias',
                diag: 'Ansiedade',
              },
              {
                id: 'pipe_aguard_4',
                pid: null,
                nome: 'Marcelo Teixeira Rocha',
                proc: '#376195',
                medico: '',
                dateKey: todayKey,
                dataBr: 'Sem agendamento',
                hora: 'Sem agendamento',
                tipo: 'Recorrência',
                status: 'Aguardando agendamento',
                anamnese: false,
                waitLabel: '15 dias',
                diag: 'Epilepsia',
              },
              {
                id: 'pipe_aguard_5',
                pid: null,
                nome: 'Larissa Campos Melo',
                proc: '#376141',
                medico: '',
                dateKey: todayKey,
                dataBr: 'Sem agendamento',
                hora: 'Sem agendamento',
                tipo: 'Primeira',
                status: 'Aguardando agendamento',
                anamnese: false,
                waitLabel: '9 dias',
                diag: 'Insônia',
              },
              {
                id: 'pipe_aguard_6',
                pid: null,
                nome: 'Thiago Ribeiro Alves',
                proc: '#376098',
                medico: '',
                dateKey: todayKey,
                dataBr: 'Sem agendamento',
                hora: 'Sem agendamento',
                tipo: 'Primeira',
                status: 'Aguardando agendamento',
                anamnese: false,
                waitLabel: '5 dias',
                diag: 'Dores',
              },
              {
                id: 'pipe_aguard_7',
                pid: null,
                nome: 'Patrícia Gomes Duarte',
                proc: '#376044',
                medico: '',
                dateKey: todayKey,
                dataBr: 'Sem agendamento',
                hora: 'Sem agendamento',
                tipo: 'Recorrência',
                status: 'Aguardando agendamento',
                anamnese: false,
                waitLabel: '2 dias',
                diag: 'Bipolaridade',
              },
              {
                id: 'pipe_aguard_8',
                pid: null,
                nome: 'Eduardo Martins Pires',
                proc: '#376019',
                medico: '',
                dateKey: todayKey,
                dataBr: 'Sem agendamento',
                hora: 'Sem agendamento',
                tipo: 'Primeira',
                status: 'Aguardando agendamento',
                anamnese: false,
                waitLabel: 'Hoje',
                diag: 'Ansiedade',
              },
              {
                id: 'pipe_aguard_9',
                pid: null,
                nome: 'Bianca Cardoso Lopes',
                proc: '#376005',
                medico: '',
                dateKey: todayKey,
                dataBr: 'Sem agendamento',
                hora: 'Sem agendamento',
                tipo: 'Primeira',
                status: 'Aguardando agendamento',
                anamnese: false,
                waitLabel: 'Hoje',
                diag: 'Alcoolismo',
              },
            ];
            const columns = [
              {
                key: 'aguardando_agendamento',
                title: 'Aguardando Agendamento',
                tag: '#6',
                rows: unscheduledPipelineLeads,
              },
              {
                key: 'agendamento_feito',
                title: 'Agendamento Feito',
                tag: '#7',
                rows: rows.filter((r) => r.status === 'Reagendada' || r.status === 'Pendente'),
              },
              {
                key: 'agendamento_anamnese',
                title: 'Agendamento Anamnese',
                tag: '#8',
                rows: rows.filter((r) => r.status === 'Confirmada' && !getEffectiveAnamnese(r)),
              },
              {
                key: 'aguardando_consulta',
                title: 'Aguardando Consulta',
                tag: '#9',
                rows: rows.filter((r) => r.status === 'Confirmada' && getEffectiveAnamnese(r)),
              },
              {
                key: 'nao_aconteceu',
                title: 'Consulta Não Aconteceu',
                tag: '#29',
                rows: rows.filter((r) => r.status === 'Não realizada' || r.status === 'Cancelada'),
              },
              {
                key: 'consulta_iniciada',
                title: 'Consulta Iniciada',
                tag: '#10',
                rows: rows.filter((r) => r.status === 'Realizada'),
              },
              {
                key: 'consulta_sem_receita',
                title: 'Consulta sem receita',
                tag: '#11',
                rows: rows.filter(
                  (r) =>
                    r.status === 'Realizada' &&
                    !resolveConsultationClinicalMeta({
                      num: r.proc,
                      status: r.status,
                      tipo: r.tipo,
                    }).hasReceita
                ),
              },
            ];
            const qCrm = norm(crmSearch.trim());

            return (
              <div className="space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 font-semibold">
                      Consulta Médica
                      <ChevronDown className="h-3.5 w-3.5 text-[var(--muted)]" />
                    </span>
                    <div className="inline-flex rounded-xl border border-[var(--line)] bg-[var(--surface-2)] p-0.5">
                      <button
                        type="button"
                        onClick={() => setCrmTab('ativos')}
                        className={`px-3 py-1 rounded-lg font-semibold ${
                          crmTab === 'ativos'
                            ? 'bg-[var(--surface)] text-[var(--ink)] shadow-xs'
                            : 'text-[var(--muted)]'
                        }`}
                      >
                        Ativos
                      </button>
                      <button
                        type="button"
                        onClick={() => setCrmTab('arquivados')}
                        className={`px-3 py-1 rounded-lg font-semibold ${
                          crmTab === 'arquivados'
                            ? 'bg-[var(--surface)] text-[var(--ink)] shadow-xs'
                            : 'text-[var(--muted)]'
                        }`}
                      >
                        Arquivados
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <label className="relative">
                      <Search className="h-3.5 w-3.5 text-[var(--muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={crmSearch}
                        onChange={(e) => setCrmSearch(e.target.value)}
                        placeholder="Pesquise por usuário"
                        className="w-52 rounded-xl border border-[var(--line)] bg-[var(--surface)] pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:border-[var(--accent)]"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => setCrmSortDesc((v) => !v)}
                      className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 font-semibold hover:border-[var(--accent)]"
                    >
                      {crmSortDesc ? '↓ Decrescente' : '↑ Crescente'}
                    </button>
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          pipelineScrollRef.current?.scrollBy({ left: -320, behavior: 'smooth' })
                        }
                        aria-label="Passar colunas para a esquerda"
                        title="Passar colunas para a esquerda"
                        className="h-8 w-8 rounded-lg border border-[var(--line)] bg-[var(--surface)] grid place-items-center hover:border-[var(--accent)]"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          pipelineScrollRef.current?.scrollBy({ left: 320, behavior: 'smooth' })
                        }
                        aria-label="Passar colunas para a direita"
                        title="Passar colunas para a direita"
                        className="h-8 w-8 rounded-lg border border-[var(--line)] bg-[var(--surface)] grid place-items-center hover:border-[var(--accent)]"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => onGoView('crm')}
                      className="rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] px-3 py-1.5 font-semibold hover:brightness-105"
                    >
                      Abrir CRM Sala
                    </button>
                  </div>
                </div>

                <div ref={pipelineScrollRef} className="overflow-x-auto pb-2 scroll-smooth">
                  <div className="flex gap-3 min-w-max">
                    {columns.map((col, colIdx) => {
                      let colRows = col.rows.filter(
                        (r) =>
                          !qCrm ||
                          norm(r.nome).includes(qCrm) ||
                          norm(r.proc).includes(qCrm) ||
                          norm(r.medico).includes(qCrm)
                      );
                      if (crmTab === 'arquivados') {
                        colRows = colIdx >= 4 ? colRows : [];
                      }
                      if (!crmSortDesc) {
                        colRows = [...colRows].reverse();
                      }
                      return (
                        <div
                          key={col.key}
                          className="w-[248px] shrink-0 rounded-2xl border border-[var(--line)] bg-[var(--surface-2)] p-2.5 flex flex-col gap-2 min-h-[440px]"
                        >
                          <div className="px-1 py-1">
                            <strong className="text-[13px] block text-[var(--ink)]">
                              {col.title}
                            </strong>
                            <div className="flex items-center justify-between text-[11px] text-[var(--muted)] mt-0.5">
                              <span>{colRows.length} negócios</span>
                              <span className="font-mono-num">{col.tag}</span>
                            </div>
                          </div>

                          <div className="space-y-2 overflow-y-auto max-h-[520px] pr-0.5">
                            {colRows.slice(0, 10).map((r, rIdx) => {
                              const leadMeta = r as ConsultationRow & { waitLabel?: string; diag?: string };
                              const isAwaitingCol = col.key === 'aguardando_agendamento';
                              const diag = leadMeta.diag || diagnoses[(colIdx + rIdx) % diagnoses.length];
                              const popKey = `${col.key}_${r.id}`;
                              const waitBadgeCls =
                                leadMeta.waitLabel === '+4 semanas'
                                  ? 'bg-rose-500/12 text-rose-600 dark:text-rose-300 border-rose-500/30'
                                  : leadMeta.waitLabel && leadMeta.waitLabel.includes('dias')
                                    ? 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30'
                                    : 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
                              return (
                                <div
                                  key={r.id}
                                  className="relative rounded-xl border border-[var(--line)] bg-[var(--surface)] p-2.5 space-y-1.5 shadow-xs hover:border-[var(--accent)] transition-colors"
                                >
                                  <div className="flex items-center justify-between gap-1">
                                    <span className="inline-block rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 px-2 py-0.5 text-[10px] font-semibold">
                                      {diag}
                                    </span>
                                    <div className="flex items-center gap-1">
                                      <span className="font-mono-num text-[10px] text-[var(--muted)]">
                                        {r.proc.replace('#', '')}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setPipelinePopId((prev) =>
                                            prev === popKey ? null : popKey
                                          )
                                        }
                                        aria-label="Opções do card"
                                        className="text-[var(--muted)] hover:text-[var(--ink)] p-0.5 rounded hover:bg-[var(--surface-2)]"
                                      >
                                        <MoreVertical className="h-3.5 w-3.5" />
                                      </button>
                                    </div>
                                  </div>

                                  {pipelinePopId === popKey && (
                                    <>
                                      <div
                                        className="fixed inset-0 z-20"
                                        onClick={() => setPipelinePopId(null)}
                                      />
                                      <div className="absolute right-2 top-8 z-30 w-44 rounded-xl border border-[var(--line)] bg-[var(--surface)] shadow-xl p-1 text-xs">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setPipelinePopId(null);
                                            if (onAccessChatRow) {
                                              onAccessChatRow(r);
                                            } else if (r.pid) {
                                              onAccessChat(r.pid);
                                            } else {
                                              onToast('Abrindo atendimento do paciente...');
                                            }
                                          }}
                                          className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-[var(--accent-soft)] font-semibold text-left"
                                        >
                                          <MessageSquare className="h-3.5 w-3.5 text-[var(--accent)]" />
                                          Abrir chat
                                        </button>
                                      </div>
                                    </>
                                  )}

                                  <div className="flex items-center justify-between gap-2">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (onOpenNegotiation) {
                                          onOpenNegotiation(r);
                                        } else {
                                          setActiveModal({ type: 'historico', rowId: r.id });
                                        }
                                      }}
                                      className="font-bold text-[12px] text-left truncate hover:text-[var(--accent)]"
                                    >
                                      {r.nome}
                                    </button>
                                    {isAwaitingCol ? (
                                      <span
                                        className={`inline-flex items-center rounded-full border px-1.5 py-0.5 text-[9px] font-bold shrink-0 ${waitBadgeCls}`}
                                      >
                                        {leadMeta.waitLabel || '+4 semanas'}
                                      </span>
                                    ) : (
                                      <span className="text-[10px] text-[var(--muted)] shrink-0">
                                        {r.hora}
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-[11px] text-[var(--muted)] truncate">
                                    {isAwaitingCol
                                      ? 'Sem consulta agendada · Entrar em contato p/ agendar'
                                      : r.medico}
                                  </p>
                                </div>
                              );
                            })}
                            {colRows.length === 0 && (
                              <p className="text-center text-[11px] text-[var(--muted)] py-8">
                                Nenhum card nesta coluna.
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* CMS -> MAPA SUBVIEW (somente Mapa) */}
          {activeMenu === 'cms' && (() => {
            const stateMap = [
              { uf: 'SP', name: 'São Paulo', region: 'Sudeste', prazo: '1 a 2 dias úteis', status: 'Entrega Expressa', medicos: 18 },
              { uf: 'RJ', name: 'Rio de Janeiro', region: 'Sudeste', prazo: '2 a 3 dias úteis', status: 'Entrega Expressa', medicos: 11 },
              { uf: 'MG', name: 'Minas Gerais', region: 'Sudeste', prazo: '2 a 4 dias úteis', status: 'Ativo', medicos: 14 },
              { uf: 'PR', name: 'Paraná', region: 'Sul', prazo: '2 a 4 dias úteis', status: 'Ativo', medicos: 9 },
              { uf: 'RS', name: 'Rio Grande do Sul', region: 'Sul', prazo: '3 a 5 dias úteis', status: 'Ativo', medicos: 8 },
              { uf: 'SC', name: 'Santa Catarina', region: 'Sul', prazo: '2 a 4 dias úteis', status: 'Ativo', medicos: 7 },
              { uf: 'DF', name: 'Distrito Federal', region: 'Centro-Oeste', prazo: '2 a 3 dias úteis', status: 'Entrega Expressa', medicos: 6 },
              { uf: 'GO', name: 'Goiás', region: 'Centro-Oeste', prazo: '3 a 5 dias úteis', status: 'Ativo', medicos: 5 },
              { uf: 'BA', name: 'Bahia', region: 'Nordeste', prazo: '4 a 6 dias úteis', status: 'Ativo', medicos: 7 },
              { uf: 'PE', name: 'Pernambuco', region: 'Nordeste', prazo: '4 a 6 dias úteis', status: 'Ativo', medicos: 5 },
              { uf: 'CE', name: 'Ceará', region: 'Nordeste', prazo: '4 a 7 dias úteis', status: 'Ativo', medicos: 4 },
              { uf: 'PA', name: 'Pará', region: 'Norte', prazo: '6 a 9 dias úteis', status: 'Transportadora Aérea', medicos: 3 },
            ];
            const filteredStates = stateMap.filter(
              (s) => mapRegionFilter === 'Todas' || s.region === mapRegionFilter
            );

            return (
              <div className="space-y-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface-2)] px-3 py-1.5 font-semibold text-[var(--ink)]">
                    <MapPin className="h-3.5 w-3.5 text-[var(--accent)]" />
                    Mapa de Cobertura
                  </span>

                  <div className="flex flex-wrap gap-1.5">
                    {['Todas', 'Sudeste', 'Sul', 'Centro-Oeste', 'Nordeste', 'Norte'].map((reg) => (
                      <button
                        key={reg}
                        type="button"
                        onClick={() => setMapRegionFilter(reg)}
                        className={`rounded-lg border px-2.5 py-1 font-semibold ${
                          mapRegionFilter === reg
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                            : 'border-[var(--line)] bg-[var(--surface)] text-[var(--muted)]'
                        }`}
                      >
                        {reg}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                  {filteredStates.map((st) => (
                    <div
                      key={st.uf}
                      className="rounded-xl border border-[var(--line)] bg-[var(--surface-2)] p-3.5 space-y-2 hover:border-[var(--accent)] transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="h-8 w-8 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] font-bold font-mono-num grid place-items-center">
                            {st.uf}
                          </span>
                          <div>
                            <strong className="block text-[var(--ink)]">{st.name}</strong>
                            <span className="text-[11px] text-[var(--muted)]">{st.region}</span>
                          </div>
                        </div>
                        <StatusBadge tone={st.status === 'Entrega Expressa' ? 'ok' : 'info'}>
                          {st.status}
                        </StatusBadge>
                      </div>
                      <div className="flex items-center justify-between text-[11px] pt-1 border-t border-[var(--line)]">
                        <span className="text-[var(--muted)]">Prazo: {st.prazo}</span>
                        <strong className="font-mono-num text-[var(--ink)]">
                          {st.medicos} médicos
                        </strong>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* FINANCEIRO -> ESTORNOS (matches Screenshot 1) */}
          {activeMenu === 'financeiro' && (() => {
            interface EstornoItemRow {
              id: string;
              paymentId: string;
              paciente: string;
              pacienteId: string;
              dataCompra: string;
              valorOrcamento: string;
              valorPago: string;
              metodo: string;
              pid?: string | null;
              rowId?: string;
            }

            const baseConsultaRows: EstornoItemRow[] = [
              {
                id: 'est_275806',
                paymentId: '#275806',
                paciente: 'Rodrigo',
                pacienteId: '#632053',
                dataCompra: '28/11/2026',
                valorOrcamento: 'R$ 50,00',
                valorPago: 'R$ 50,00',
                metodo: 'Pix',
                pid: rows[0]?.pid,
                rowId: rows[0]?.id,
              },
              {
                id: 'est_275805',
                paymentId: '#275805',
                paciente: 'Ana Moreira',
                pacienteId: '#897461',
                dataCompra: '28/11/2026',
                valorOrcamento: 'R$ 50,00',
                valorPago: 'R$ 50,00',
                metodo: 'Pix',
                pid: rows[1]?.pid,
                rowId: rows[1]?.id,
              },
              {
                id: 'est_275799',
                paymentId: '#275799',
                paciente: 'Rafael Stein',
                pacienteId: '#899334',
                dataCompra: '28/11/2026',
                valorOrcamento: 'R$ 50,00',
                valorPago: 'R$ 50,00',
                metodo: 'Pix',
                pid: rows[2]?.pid,
                rowId: rows[2]?.id,
              },
              {
                id: 'est_275798',
                paymentId: '#275798',
                paciente: 'Maicon damacena',
                pacienteId: '#874033',
                dataCompra: '28/11/2026',
                valorOrcamento: 'R$ 50,00',
                valorPago: 'R$ 50,00',
                metodo: 'Pix',
                pid: rows[3]?.pid,
                rowId: rows[3]?.id,
              },
              {
                id: 'est_275797',
                paymentId: '#275797',
                paciente: 'Maria Inês Lameu Vieira Moreno',
                pacienteId: '#583741',
                dataCompra: '28/11/2026',
                valorOrcamento: 'R$ 50,00',
                valorPago: 'R$ 50,00',
                metodo: 'Pix',
                pid: rows[4]?.pid,
                rowId: rows[4]?.id,
              },
              {
                id: 'est_275793',
                paymentId: '#275793',
                paciente: 'WELB',
                pacienteId: '#894786',
                dataCompra: '28/11/2026',
                valorOrcamento: 'R$ 50,00',
                valorPago: 'R$ 50,00',
                metodo: 'Pix',
                pid: rows[5]?.pid,
                rowId: rows[5]?.id,
              },
              {
                id: 'est_275785',
                paymentId: '#275785',
                paciente: 'Marco Antonio da Silva Siqueira Filho',
                pacienteId: '#323553',
                dataCompra: '28/11/2026',
                valorOrcamento: 'R$ 50,00',
                valorPago: 'R$ 50,00',
                metodo: 'Pix',
                pid: rows[6]?.pid,
                rowId: rows[6]?.id,
              },
            ];

            const baseOrcamentoRows: EstornoItemRow[] = [
              {
                id: 'orc_109888',
                paymentId: '#109888',
                paciente: 'Camila Ferreira Santos',
                pacienteId: '#512904',
                dataCompra: '28/11/2026',
                valorOrcamento: 'R$ 380,00',
                valorPago: 'R$ 380,00',
                metodo: 'Pix',
                pid: rows[0]?.pid,
                rowId: rows[0]?.id,
              },
              {
                id: 'orc_109881',
                paymentId: '#109881',
                paciente: 'Lucas Eduardo Ribeiro',
                pacienteId: '#448120',
                dataCompra: '27/11/2026',
                valorOrcamento: 'R$ 540,00',
                valorPago: 'R$ 540,00',
                metodo: 'Cartão',
                pid: rows[1]?.pid,
                rowId: rows[1]?.id,
              },
              {
                id: 'orc_109874',
                paymentId: '#109874',
                paciente: 'Patrícia Gomes Oliveira',
                pacienteId: '#398412',
                dataCompra: '27/11/2026',
                valorOrcamento: 'R$ 290,00',
                valorPago: 'R$ 290,00',
                metodo: 'Pix',
                pid: rows[2]?.pid,
                rowId: rows[2]?.id,
              },
            ];

            const activePool = estornoTab === 'consulta' ? baseConsultaRows : baseOrcamentoRows;
            const qEst = norm(estornoSearch.trim());
            const visibleEstornos = activePool.filter((item) => {
              const detail = estornoDetails[item.id];
              const curStatus = detail?.status || 'Pendente';
              if (estornoStatusFilter !== 'todos' && curStatus !== estornoStatusFilter) {
                return false;
              }
              if (
                qEst &&
                !norm(item.paciente).includes(qEst) &&
                !norm(item.paymentId).includes(qEst) &&
                !norm(item.pacienteId).includes(qEst)
              ) {
                return false;
              }
              return true;
            });

            return (
              <div className="space-y-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex rounded-xl border border-[var(--line)] bg-[var(--surface-2)] p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEstornoTab('consulta');
                        setEstornoMenuRowId(null);
                      }}
                      className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${
                        estornoTab === 'consulta'
                          ? 'bg-[var(--surface)] text-[var(--ink)] shadow-xs'
                          : 'text-[var(--muted)] hover:text-[var(--ink)]'
                      }`}
                    >
                      Estornos de consulta (200916)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEstornoTab('orcamento');
                        setEstornoMenuRowId(null);
                      }}
                      className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${
                        estornoTab === 'orcamento'
                          ? 'bg-[var(--surface)] text-[var(--ink)] shadow-xs'
                          : 'text-[var(--muted)] hover:text-[var(--ink)]'
                      }`}
                    >
                      Estornos de orçamento (109888)
                    </button>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <label className="relative">
                      <Search className="h-3.5 w-3.5 text-[var(--muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={estornoSearch}
                        onChange={(e) => setEstornoSearch(e.target.value)}
                        placeholder="Pesquisar pacientes"
                        aria-label="Pesquisar pacientes nos estornos"
                        className="w-52 rounded-xl border border-[var(--line)] bg-[var(--surface)] pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:border-[var(--accent)]"
                      />
                    </label>

                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setEstornoFilterOpen((o) => !o)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-semibold ${
                          estornoStatusFilter !== 'todos'
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                            : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--accent)]'
                        }`}
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        Filtrar
                      </button>

                      {estornoFilterOpen && (
                        <div className="absolute right-0 top-full mt-2 w-56 rounded-xl border border-[var(--line)] bg-[var(--surface)] shadow-xl p-3 z-30 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-[var(--ink)]">Status do estorno</span>
                            <button
                              type="button"
                              onClick={() => setEstornoFilterOpen(false)}
                              className="text-[var(--muted)] hover:text-[var(--ink)]"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          {(['todos', 'Pendente', 'Estornado', 'Recusado'] as const).map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => {
                                setEstornoStatusFilter(st);
                                setEstornoFilterOpen(false);
                              }}
                              className={`w-full text-left px-2.5 py-1.5 rounded-lg font-medium ${
                                estornoStatusFilter === st
                                  ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                                  : 'hover:bg-[var(--surface-2)]'
                              }`}
                            >
                              {st === 'todos' ? 'Todos' : st}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-2xl border border-[var(--line)] bg-[var(--surface)]">
                  <table className="w-full min-w-[1160px] text-xs border-collapse">
                    <thead>
                      <tr className="bg-[var(--surface-2)]/70 text-[var(--muted)] text-[11px] font-medium border-b border-[var(--line)]">
                        <th className="text-left px-3.5 py-3 whitespace-nowrap">ID pagamento</th>
                        <th className="text-left px-3.5 py-3 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1">
                            Paciente <ArrowUpDown className="h-3 w-3 opacity-60" />
                          </span>
                        </th>
                        <th className="text-left px-3.5 py-3 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1">
                            Data da compra <ArrowUpDown className="h-3 w-3 opacity-60" />
                          </span>
                        </th>
                        <th className="text-left px-3.5 py-3 whitespace-nowrap">Valor do orçamento</th>
                        <th className="text-left px-3.5 py-3 whitespace-nowrap">Valor pago pelo paciente</th>
                        <th className="text-left px-3.5 py-3 whitespace-nowrap">Valor do estorno</th>
                        <th className="text-left px-3.5 py-3 whitespace-nowrap">Tipo</th>
                        <th className="text-left px-3.5 py-3 whitespace-nowrap">Status do estorno</th>
                        <th className="text-left px-3.5 py-3 whitespace-nowrap">Solicitado por</th>
                        <th className="text-left px-3.5 py-3 whitespace-nowrap">
                          <span
                            className="inline-flex items-center gap-1"
                            title="Prazo e forma de devolução ao paciente via Pix"
                          >
                            Devolução ao paciente <Info className="h-3 w-3 opacity-70" />
                          </span>
                        </th>
                        <th className="text-left px-3.5 py-3 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1">
                            Data da solicitação <ArrowUpDown className="h-3 w-3 opacity-60" />
                          </span>
                        </th>
                        <th className="w-10 px-2 py-3" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--line)]">
                      {visibleEstornos.map((item) => {
                        const detail = estornoDetails[item.id];
                        return (
                          <tr key={item.id} className="hover:bg-[var(--surface-2)]/60">
                            <td className="px-3.5 py-3 font-mono-num text-[var(--muted)]">
                              {item.paymentId}
                            </td>
                            <td className="px-3.5 py-3">
                              <div className="flex items-center gap-2.5 min-w-[180px]">
                                <span className="h-7 w-7 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 grid place-items-center shrink-0">
                                  <User className="h-3.5 w-3.5" />
                                </span>
                                <div className="min-w-0">
                                  <strong className="block text-[var(--ink)] font-medium leading-snug">
                                    {item.paciente}
                                  </strong>
                                  <span className="text-[11px] text-[var(--muted)] font-mono-num">
                                    ID: {item.pacienteId}
                                  </span>
                                </div>
                              </div>
                            </td>
                            <td className="px-3.5 py-3 font-mono-num text-[var(--ink)]">
                              {item.dataCompra}
                            </td>
                            <td className="px-3.5 py-3 font-mono-num text-[var(--ink)]">
                              {item.valorOrcamento}
                            </td>
                            <td className="px-3.5 py-3">
                              <span className="block font-mono-num text-[var(--ink)]">
                                {item.valorPago}
                              </span>
                              <span className="block text-[11px] text-[var(--muted)]">
                                {item.metodo}
                              </span>
                            </td>
                            <td className="px-3.5 py-3 font-mono-num text-[var(--muted)]">
                              {detail?.valorEstorno || '-'}
                            </td>
                            <td className="px-3.5 py-3 text-[var(--muted)]">
                              {detail?.tipo || '-'}
                            </td>
                            <td className="px-3.5 py-3">
                              {detail ? (
                                <StatusBadge
                                  tone={
                                    detail.status === 'Estornado'
                                      ? 'ok'
                                      : detail.status === 'Recusado'
                                        ? 'bad'
                                        : 'warn'
                                  }
                                >
                                  {detail.status}
                                </StatusBadge>
                              ) : (
                                <span className="text-[var(--muted)]">-</span>
                              )}
                            </td>
                            <td className="px-3.5 py-3 text-[var(--muted)]">
                              {detail?.solicitadoPor || '-'}
                            </td>
                            <td className="px-3.5 py-3 text-[var(--muted)]">
                              {detail?.devolucao || '-'}
                            </td>
                            <td className="px-3.5 py-3 font-mono-num text-[var(--muted)]">
                              {detail?.dataSol || '-'}
                            </td>
                            <td className="px-2 py-3 text-right relative">
                              <button
                                type="button"
                                onClick={() =>
                                  setEstornoMenuRowId((prev) =>
                                    prev === item.id ? null : item.id
                                  )
                                }
                                aria-label={`Ações de estorno para ${item.paciente}`}
                                className="h-7 w-7 rounded-lg hover:bg-[var(--surface-2)] grid place-items-center text-[var(--muted)] hover:text-[var(--ink)]"
                              >
                                <MoreVertical className="h-3.5 w-3.5" />
                              </button>

                              {estornoMenuRowId === item.id && (
                                <div className="absolute right-4 top-full mt-1 w-56 rounded-xl border border-[var(--line)] bg-[var(--surface)] shadow-xl py-1 z-30 text-left text-xs">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEstornoDetails((prev) => ({
                                        ...prev,
                                        [item.id]: {
                                          status: 'Estornado',
                                          valorEstorno: item.valorPago,
                                          tipo: 'Integral',
                                          solicitadoPor: 'Atendimento',
                                          devolucao: `${item.metodo} (em até 24h)`,
                                          dataSol: item.dataCompra,
                                        },
                                      }));
                                      setEstornoMenuRowId(null);
                                      onToast(`Estorno integral de ${item.paciente} aprovado.`);
                                    }}
                                    className="w-full text-left px-3 py-1.5 hover:bg-[var(--surface-2)] font-semibold text-[var(--accent)]"
                                  >
                                    Aprovar estorno integral ({item.valorPago})
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEstornoDetails((prev) => ({
                                        ...prev,
                                        [item.id]: {
                                          status: 'Recusado',
                                          valorEstorno: 'R$ 0,00',
                                          tipo: 'Regra 2h',
                                          solicitadoPor: 'Atendimento',
                                          devolucao: 'Não aplicável',
                                          dataSol: item.dataCompra,
                                        },
                                      }));
                                      setEstornoMenuRowId(null);
                                      onToast(`Estorno de ${item.paciente} recusado (regra das 2h).`);
                                    }}
                                    className="w-full text-left px-3 py-1.5 hover:bg-[var(--surface-2)] text-[var(--danger)]"
                                  >
                                    Recusar estorno
                                  </button>
                                  {item.rowId && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEstornoMenuRowId(null);
                                        setActiveModal({ type: 'nf', rowId: item.rowId! });
                                      }}
                                      className="w-full text-left px-3 py-1.5 hover:bg-[var(--surface-2)]"
                                    >
                                      Ver Nota Fiscal (R$ 45 + R$ 5)
                                    </button>
                                  )}
                                  {item.pid && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEstornoMenuRowId(null);
                                        onAccessChat(item.pid!);
                                      }}
                                      className="w-full text-left px-3 py-1.5 hover:bg-[var(--surface-2)]"
                                    >
                                      Acessar chat
                                    </button>
                                  )}
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })()}

          {/* ESTRATÉGIA -> RISCO DE FALTA SUBVIEW */}
          {activeMenu === 'estrategia' && (() => {
            const assessed = rows.map((r) => {
              const anamOk = getEffectiveAnamnese(r);
              let risk: 'alto' | 'medio' | 'baixo' = 'baixo';
              let reason = 'Confirmada e anamnese preenchida';
              if (r.status === 'Pendente' && !anamOk) {
                risk = 'alto';
                reason = 'Sem confirmação + Anamnese pendente';
              } else if (r.status === 'Pendente' || !anamOk || r.status === 'Não realizada') {
                risk = r.status === 'Não realizada' ? 'alto' : 'medio';
                reason =
                  r.status === 'Não realizada'
                    ? 'Histórico de não comparecimento'
                    : !anamOk
                      ? 'Anamnese pendente pré-consulta'
                      : 'Aguardando confirmação do paciente';
              }
              return { row: r, risk, reason, anamOk };
            });

            const highCount = assessed.filter((a) => a.risk === 'alto').length;
            const medCount = assessed.filter((a) => a.risk === 'medio').length;
            const lowCount = assessed.filter((a) => a.risk === 'baixo').length;
            const visibleRisk = assessed.filter(
              (a) => riskFilter === 'todos' || a.risk === riskFilter
            );

            return (
              <div className="space-y-4 text-xs">
                <div className="grid sm:grid-cols-3 gap-3">
                  <button
                    type="button"
                    onClick={() => setRiskFilter((f) => (f === 'alto' ? 'todos' : 'alto'))}
                    className={`text-left rounded-xl border p-4 transition-colors ${
                      riskFilter === 'alto'
                        ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/30'
                        : 'border-[var(--line)] bg-[var(--surface-2)] hover:border-rose-400'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-300">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Alto risco de falta
                    </span>
                    <strong className="font-display text-2xl block mt-1">{highCount}</strong>
                    <span className="text-[11px] text-[var(--muted)] block mt-0.5">
                      Priorizar confirmação ativa 4.4 e anamnese
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRiskFilter((f) => (f === 'medio' ? 'todos' : 'medio'))}
                    className={`text-left rounded-xl border p-4 transition-colors ${
                      riskFilter === 'medio'
                        ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/30'
                        : 'border-[var(--line)] bg-[var(--surface-2)] hover:border-amber-400'
                    }`}
                  >
                    <span className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-300">
                      Médio risco de falta
                    </span>
                    <strong className="font-display text-2xl block mt-1">{medCount}</strong>
                    <span className="text-[11px] text-[var(--muted)] block mt-0.5">
                      Lembrete enviado ou anamnese pendente
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRiskFilter((f) => (f === 'baixo' ? 'todos' : 'baixo'))}
                    className={`text-left rounded-xl border p-4 transition-colors ${
                      riskFilter === 'baixo'
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--line)] bg-[var(--surface-2)] hover:border-[var(--accent)]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--accent)]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Baixo risco
                    </span>
                    <strong className="font-display text-2xl block mt-1">{lowCount}</strong>
                    <span className="text-[11px] text-[var(--muted)] block mt-0.5">
                      Confirmada + Anamnese preenchida
                    </span>
                  </button>
                </div>

                <div className="overflow-x-auto rounded-xl border border-[var(--line)]">
                  <table className="w-full min-w-[760px] text-xs border-collapse">
                    <thead>
                      <tr className="bg-[var(--surface-2)] text-[var(--muted)] uppercase tracking-wider text-[10px] border-b border-[var(--line)]">
                        <th className="text-left px-3 py-2.5">Paciente</th>
                        <th className="text-left px-3 py-2.5">Médico & Horário</th>
                        <th className="text-left px-3 py-2.5">Risco de falta</th>
                        <th className="text-left px-3 py-2.5">Fator identificado</th>
                        <th className="text-right px-3 py-2.5">Ação preventiva</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--line)]">
                      {visibleRisk.slice(0, 12).map(({ row: r, risk, reason }) => (
                        <tr key={r.id} className="hover:bg-[var(--surface-2)]">
                          <td className="px-3 py-2.5">
                            <strong className="block">{r.nome}</strong>
                            <span className="text-[11px] text-[var(--muted)] font-mono-num">
                              {r.proc}
                            </span>
                          </td>
                          <td className="px-3 py-2.5">
                            <span className="block">{r.medico}</span>
                            <span className="text-[11px] text-[var(--muted)] font-mono-num">
                              {r.dataBr} às {r.hora}
                            </span>
                          </td>
                          <td className="px-3 py-2.5">
                            <StatusBadge
                              tone={risk === 'alto' ? 'bad' : risk === 'medio' ? 'warn' : 'ok'}
                            >
                              {risk === 'alto'
                                ? 'Alto risco'
                                : risk === 'medio'
                                  ? 'Médio risco'
                                  : 'Baixo risco'}
                            </StatusBadge>
                          </td>
                          <td className="px-3 py-2.5 text-[var(--muted)]">{reason}</td>
                          <td className="px-3 py-2.5 text-right space-x-1.5 whitespace-nowrap">
                            {r.pid && (
                              <button
                                type="button"
                                onClick={() => onAccessChat(r.pid!)}
                                className="rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] px-2.5 py-1 font-semibold hover:brightness-105"
                              >
                                Acessar chat
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setActiveModal({ type: 'reagendar', rowId: r.id })}
                              className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 font-semibold hover:border-[var(--accent)]"
                            >
                              Reagendar
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })()}

          {/* TABLE VIEWS: TODAS / ACOMPANHAR / AGENDADAS / HISTORICO */}
          {isTableView && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-[var(--ink)]">
                  {activeMenu === 'todas' ? 'Todas as consultas' : meta.title}
                </h3>
                <div className="flex-1" />

                <input
                  type="text"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Pesquise pacientes ou médico"
                  aria-label="Pesquise pacientes"
                  className="w-56 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs focus:outline-none focus:border-[var(--accent)]"
                />

                {/* FILTER POPOVER: MÉDICO + TIPO DE CONSULTA + STATUS */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setFilterOpen((o) => !o);
                      setPanelOpen(false);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      filterOpen || doctorFilter !== 'todos' || tipoFilter !== 'todos'
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--accent)]'
                    }`}
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    <span>Filtrar</span>
                    {activeFilterCount > 0 && (
                      <span className="rounded-full bg-[var(--accent)] text-[var(--accent-ink)] px-1.5 py-0.2 text-[10px] font-bold">
                        {activeFilterCount}
                      </span>
                    )}
                  </button>

                  {filterOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-20"
                        onClick={() => {
                          setTipoDropdownOpen(false);
                          setFilterOpen(false);
                        }}
                      />
                      <div className="absolute right-0 top-full mt-2 w-[340px] rounded-2xl border border-[var(--line)] bg-[var(--surface)] shadow-2xl p-4 z-30 space-y-4 text-xs">
                        <div className="flex items-center justify-between">
                          <strong className="text-base font-semibold text-[var(--ink)]">
                            Filtros
                          </strong>
                          <button
                            type="button"
                            onClick={() => {
                              setTipoDropdownOpen(false);
                              setFilterOpen(false);
                            }}
                            aria-label="Fechar filtros"
                            className="h-7 w-7 rounded-lg grid place-items-center text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-2)]"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>

                        <div className="space-y-1.5">
                          <label
                            htmlFor="flt-medico"
                            className="block font-medium text-[var(--ink)]"
                          >
                            Médico
                          </label>
                          <select
                            id="flt-medico"
                            value={doctorFilter}
                            onChange={(e) => {
                              setDoctorFilter(e.target.value);
                              setPage(1);
                            }}
                            className={`w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5 text-xs focus:outline-none focus:border-blue-500 ${
                              doctorFilter === 'todos' ? 'text-[var(--muted)]' : 'text-[var(--ink)]'
                            }`}
                          >
                            <option value="todos">Selecione o médico</option>
                            {allDoctors.map((doc) => (
                              <option key={doc} value={doc}>
                                {doc}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1.5 relative">
                          <span className="block font-medium text-[var(--ink)]">
                            Tipo de consulta
                          </span>
                          <button
                            type="button"
                            onClick={() => setTipoDropdownOpen((o) => !o)}
                            aria-expanded={tipoDropdownOpen}
                            className={`w-full flex items-center justify-between rounded-xl border px-3 py-2.5 text-xs transition-colors ${
                              tipoDropdownOpen
                                ? 'border-blue-500 ring-2 ring-blue-500/20'
                                : 'border-[var(--line)] hover:border-[var(--accent)]'
                            } bg-[var(--surface)]`}
                          >
                            <span
                              className={
                                tipoFilter === 'todos'
                                  ? 'text-[var(--muted)]'
                                  : 'text-[var(--ink)] font-medium'
                              }
                            >
                              {tipoFilter === 'primeira'
                                ? 'Primeira'
                                : tipoFilter === 'recorrente'
                                  ? 'Recorrência'
                                  : 'Selecione o tipo'}
                            </span>
                            <ChevronDown
                              className={`h-3.5 w-3.5 text-[var(--muted)] transition-transform ${
                                tipoDropdownOpen ? 'rotate-180' : ''
                              }`}
                            />
                          </button>

                          {tipoDropdownOpen && (
                            <div className="mt-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] shadow-lg py-1.5 overflow-hidden">
                              {(
                                [
                                  ['primeira', 'Primeira'],
                                  ['recorrente', 'Recorrência'],
                                ] as Array<[ConsultTipoFilter, string]>
                              ).map(([key, label]) => (
                                <button
                                  key={key}
                                  type="button"
                                  onClick={() => {
                                    setTipoFilter((prev) => (prev === key ? 'todos' : key));
                                    setTipoDropdownOpen(false);
                                    setPage(1);
                                  }}
                                  className={`w-full text-left px-3.5 py-2 text-xs transition-colors ${
                                    tipoFilter === key
                                      ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                                      : 'text-[var(--ink)] hover:bg-[var(--surface-2)]'
                                  }`}
                                >
                                  {label}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>

                        {(doctorFilter !== 'todos' || tipoFilter !== 'todos') && (
                          <div className="flex justify-end pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                setDoctorFilter('todos');
                                setTipoFilter('todos');
                                setTipoDropdownOpen(false);
                                setPage(1);
                              }}
                              className="text-[11px] font-semibold text-[var(--muted)] hover:text-[var(--ink)]"
                            >
                              Limpar filtros
                            </button>
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>

                {/* CALENDAR DATE FILTER BUTTON */}
                <div className="relative">
                  <button
                    type="button"
                    data-coach="btn-data"
                    onClick={() => {
                      setPanelOpen((o) => !o);
                      setFilterOpen(false);
                    }}
                    aria-label="Filtrar por data e horário"
                    className={`h-8 w-8 rounded-xl border grid place-items-center transition-colors ${
                      applied
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-[var(--line)] bg-[var(--surface)] hover:border-[var(--accent)]'
                    }`}
                  >
                    <Calendar className="h-4 w-4" />
                  </button>

                  {panelOpen && (
                    <div className="absolute right-0 top-full mt-2 w-[300px] rounded-xl border border-[var(--line)] bg-[var(--surface)] shadow-2xl p-3.5 z-30 space-y-3">
                      <p className="text-xs font-bold">
                        {monthNames[month]} {year}
                      </p>
                      <div className="grid grid-cols-7 gap-1 text-center text-xs">
                        {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d, idx) => (
                          <span key={idx} className="text-[10px] font-bold text-[var(--muted)]">
                            {d}
                          </span>
                        ))}
                        {Array.from({ length: firstDow }).map((_, idx) => (
                          <span key={`empty-${idx}`} />
                        ))}
                        {Array.from({ length: daysInMonth }).map((_, idx) => {
                          const dNum = idx + 1;
                          const key = `${year}-${pad(month + 1)}-${pad(dNum)}`;
                          const isToday = key === todayKey;
                          const isSel = day === key;
                          return (
                            <button
                              key={key}
                              type="button"
                              data-coach={isToday ? 'cal-today' : undefined}
                              onClick={() => setDay(key)}
                              className={`rounded-lg py-1.5 font-mono-num text-xs ${
                                isSel
                                  ? 'bg-[var(--accent)] text-[var(--accent-ink)] font-bold'
                                  : isToday
                                    ? 'border border-[var(--accent)] font-bold'
                                    : 'hover:bg-[var(--surface-2)]'
                              }`}
                            >
                              {dNum}
                            </button>
                          );
                        })}
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <label className="text-[11px] font-semibold text-[var(--muted)] space-y-1">
                          <span>Horário inicial</span>
                          <input
                            id="f-start"
                            type="time"
                            value={start}
                            onChange={(e) => setStart(e.target.value)}
                            className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2 py-1 text-xs text-[var(--ink)]"
                          />
                        </label>
                        <label className="text-[11px] font-semibold text-[var(--muted)] space-y-1">
                          <span>Horário final</span>
                          <input
                            id="f-end"
                            type="time"
                            value={end}
                            onChange={(e) => setEnd(e.target.value)}
                            className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2 py-1 text-xs text-[var(--ink)]"
                          />
                        </label>
                      </div>

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setPanelOpen(false)}
                          className="flex-1 rounded-lg border border-[var(--line)] py-1.5 text-xs font-semibold"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          data-coach="aplicar"
                          onClick={handleApplyDate}
                          className="flex-1 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] py-1.5 text-xs font-semibold"
                        >
                          Aplicar filtro
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* ACTIVE FILTER CHIPS */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {activeMenu === 'todas' && tagStatus && statusFilter === 'todos' && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 font-semibold">
                    Status: Confirmadas
                    <button
                      type="button"
                      data-coach="tag-x"
                      onClick={() => {
                        setTagStatus(false);
                        setPage(1);
                      }}
                      aria-label="Remover filtro Status: Confirmadas"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                )}
                {activeMenu === 'todas' && statusFilter !== 'todos' && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 font-semibold">
                    Status: {statusFilter}
                    <button
                      type="button"
                      onClick={() => {
                        setStatusFilter('todos');
                        setPage(1);
                      }}
                      aria-label="Remover filtro de status"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                )}
                {doctorFilter !== 'todos' && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 font-semibold">
                    Médico: {doctorFilter}
                    <button
                      type="button"
                      onClick={() => {
                        setDoctorFilter('todos');
                        setPage(1);
                      }}
                      aria-label="Remover filtro de médico"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                )}
                {tipoFilter !== 'todos' && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 font-semibold">
                    Tipo:{' '}
                    {tipoFilter === 'primeira' ? 'Primeira vez' : 'Recorrente'}
                    <button
                      type="button"
                      onClick={() => {
                        setTipoFilter('todos');
                        setPage(1);
                      }}
                      aria-label="Remover filtro de tipo de consulta"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                )}
                {anamneseFilter !== 'todos' && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 font-semibold">
                    Anamnese: {anamneseFilter === 'ok' ? 'Preenchida' : 'Pendente'}
                    <button
                      type="button"
                      onClick={() => {
                        setAnamneseFilter('todos');
                        setPage(1);
                      }}
                      aria-label="Remover filtro de anamnese"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                )}
                {applied && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 font-semibold font-mono-num">
                    Data: {applied.day.split('-').reverse().join('/')} · {applied.start} às{' '}
                    {applied.end}
                    <button
                      type="button"
                      onClick={() => setApplied(null)}
                      aria-label="Remover filtro de data"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                )}
                {activeFilterCount === 0 && (
                  <span className="text-[var(--muted)]">
                    Exibindo todas ({filteredRows.length}) — clique em Filtrar para médico ou tipo
                  </span>
                )}
              </div>

              {activeMenu === 'acompanhar' && (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {(
                    [
                      ['todos', 'Todos em acompanhamento'],
                      ['sem_anamnese', 'Anamnese pendente'],
                      ['com_chat', 'Com chat vinculado'],
                    ] as const
                  ).map(([k, label]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => {
                        setAcompanharFilter(k);
                        setPage(1);
                      }}
                      className={`rounded-lg border px-3 py-1 font-semibold ${
                        acompanharFilter === k
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'border-[var(--line)] bg-[var(--surface-2)] text-[var(--muted)]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}

              {activeMenu === 'historico' && (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {(
                    ['todos', 'Realizada', 'Não realizada', 'Reagendada', 'Cancelada'] as const
                  ).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => {
                        setHistoricoFilter(k);
                        setPage(1);
                      }}
                      className={`rounded-lg border px-3 py-1 font-semibold ${
                        historicoFilter === k
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'border-[var(--line)] bg-[var(--surface-2)] text-[var(--muted)]'
                      }`}
                    >
                      {k === 'todos' ? 'Todo histórico' : k}
                    </button>
                  ))}
                </div>
              )}

              {/* MAIN TABLE MATCHING SCREENSHOT & FULL CLICKABILITY */}
              <div className="overflow-x-auto rounded-xl border border-[var(--line)]">
                <table className="w-full min-w-[780px] text-xs border-collapse">
                  <thead>
                    <tr className="bg-[var(--surface-2)] text-[var(--muted)] border-b border-[var(--line)] font-semibold">
                      <th className="text-left px-3 py-2.5">Paciente</th>
                      <th className="text-left px-3 py-2.5">Médico</th>
                      <th className="text-left px-3 py-2.5">Tipo de consulta</th>
                      <th className="text-left px-3 py-2.5">Status</th>
                      <th className="text-left px-3 py-2.5">Data e hora</th>
                      <th className="text-left px-3 py-2.5">Anamnese</th>
                      <th className="px-3 py-2.5"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--line)]">
                    {slice.length ? (
                      slice.map((r) => {
                        const isTarget = r.id === 'rconfirmacao6';
                        const anamOk = getEffectiveAnamnese(r);
                        const tipoInfo = getTipoDisplay(r.tipo);
                        const clinicalMeta = resolveConsultationClinicalMeta({
                          num: r.proc,
                          status: r.status,
                          tipo: r.tipo,
                        });
                        return (
                          <tr key={r.id} className="hover:bg-[var(--surface-2)]/70">
                            <td className="px-3 py-2.5">
                              <button
                                type="button"
                                onClick={() => {
                                  if (onOpenNegotiation) {
                                    onOpenNegotiation(r);
                                  } else {
                                    setActiveModal({ type: 'historico', rowId: r.id });
                                  }
                                }}
                                title="Abrir Negociação do paciente"
                                className="flex items-center gap-2.5 text-left group"
                              >
                                <span className="h-7 w-7 rounded-full bg-[var(--sunk)] text-[var(--accent)] font-bold text-[10px] grid place-items-center shrink-0">
                                  {initials(r.nome)}
                                </span>
                                <div>
                                  <strong className="block group-hover:text-[var(--accent)] transition-colors">
                                    {r.nome}
                                  </strong>
                                  <span className="text-[11px] text-[var(--muted)] font-mono-num">
                                    {r.proc}
                                  </span>
                                </div>
                              </button>
                            </td>

                            <td className="px-3 py-2.5">
                              <div className="flex items-center gap-2 text-left">
                                <span className="h-6 w-6 rounded-full bg-[var(--surface-2)] border border-[var(--line)] text-[var(--muted)] font-bold text-[10px] grid place-items-center shrink-0">
                                  {initials(r.medico)}
                                </span>
                                <span className="truncate max-w-[175px]">{r.medico}</span>
                              </div>
                            </td>

                            <td className="px-3 py-2.5">
                              <div className="inline-flex items-center gap-1.5 text-left">
                                {tipoInfo.kind === 'primeira' ? (
                                  <UserPlus className="h-3.5 w-3.5 text-[var(--muted)] shrink-0" />
                                ) : (
                                  <Repeat className="h-3.5 w-3.5 text-[var(--muted)] shrink-0" />
                                )}
                                <span>
                                  <span className="font-medium block">{tipoInfo.main}</span>
                                  <span className="text-[10px] text-[var(--muted)] block">
                                    {tipoInfo.sub}
                                  </span>
                                </span>
                              </div>
                            </td>

                            <td className="px-3 py-2.5">
                              <StatusBadge tone={getConsultationTone(r.status)}>
                                {r.status}
                              </StatusBadge>
                            </td>

                            <td className="px-3 py-2.5">
                              <span className="font-mono-num whitespace-nowrap">
                                {r.dataBr} às {r.hora}
                              </span>
                            </td>

                            <td className="px-3 py-2.5">
                              <StatusBadge tone={anamOk ? 'ok' : 'bad'}>
                                {anamOk ? 'Preenchida' : 'Não preenchida'}
                              </StatusBadge>
                            </td>

                            <td className="px-3 py-2.5 relative text-right">
                              <button
                                type="button"
                                data-coach={isTarget ? 'row-menu' : undefined}
                                onClick={(e) => openRowMenu(r.id, e.currentTarget)}
                                aria-label="Mais ações"
                                className="h-7 w-7 rounded-lg border border-[var(--line)] bg-[var(--surface-2)] grid place-items-center hover:border-[var(--accent)] ml-auto"
                              >
                                <MoreVertical className="h-3.5 w-3.5" />
                              </button>

                              {rowMenuId === r.id && (
                                <>
                                  <div
                                    className="fixed inset-0 z-30"
                                    onClick={() => setRowMenuId(null)}
                                  />
                                  <div
                                    style={{ top: menuPos.top, right: menuPos.right }}
                                    className="fixed z-40 w-[236px] rounded-xl border border-[var(--line)] bg-[var(--surface)] shadow-2xl p-1.5 text-xs space-y-0.5 text-left"
                                  >
                                    <button
                                      type="button"
                                      data-coach={isTarget ? 'acessar-chat' : undefined}
                                      onClick={() => {
                                        setRowMenuId(null);
                                        if (onAccessChatRow) {
                                          onAccessChatRow(r);
                                        } else if (r.pid) {
                                          onAccessChat(r.pid);
                                        }
                                      }}
                                      className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg hover:bg-[var(--accent-soft)] font-semibold"
                                    >
                                      <span className="inline-flex items-center gap-2">
                                        <MessageSquare className="h-3.5 w-3.5 text-[var(--muted)]" />
                                        Acessar chat
                                      </span>
                                      <ChevronRight className="h-3.5 w-3.5 text-[var(--muted)]" />
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => {
                                        setRowMenuId(null);
                                        setActiveModal({ type: 'reagendar', rowId: r.id });
                                      }}
                                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-[var(--accent-soft)] font-semibold text-[#c47a1c] dark:text-[#f0b354]"
                                    >
                                      <Calendar className="h-3.5 w-3.5" />
                                      Reagendar
                                    </button>

                                    {onOpenNegotiation && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setRowMenuId(null);
                                          onOpenNegotiation(r);
                                        }}
                                        className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-[var(--accent-soft)]"
                                      >
                                        <User className="h-3.5 w-3.5 text-[var(--muted)]" />
                                        Abrir Negociação
                                      </button>
                                    )}

                                    <button
                                      type="button"
                                      onClick={() => {
                                        setRowMenuId(null);
                                        setProntuarioId(r.id);
                                        selectMenu('anamnese');
                                      }}
                                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-[var(--accent-soft)]"
                                    >
                                      <FileText className="h-3.5 w-3.5 text-[var(--muted)]" />
                                      Ver anamnese
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => {
                                        setRowMenuId(null);
                                        setDetailModalRow(r);
                                      }}
                                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-[var(--accent-soft)] font-semibold"
                                    >
                                      <FileText className="h-3.5 w-3.5 text-[var(--accent)]" />
                                      Detalhes da consulta
                                    </button>

                                    {activeMenu === 'todas' && (
                                      <button
                                        type="button"
                                        disabled={!clinicalMeta.hasReceita}
                                        onClick={() => {
                                          setRowMenuId(null);
                                          setRecipeModalRow(r);
                                        }}
                                        className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-lg ${
                                          clinicalMeta.hasReceita
                                            ? 'hover:bg-[var(--accent-soft)] font-semibold'
                                            : 'text-[var(--muted)] opacity-55 cursor-not-allowed'
                                        }`}
                                      >
                                        <FileText className="h-3.5 w-3.5 text-[var(--accent)]" />
                                        {clinicalMeta.hasReceita
                                          ? 'Ver / encaminhar receita'
                                          : 'Sem receita emitida'}
                                      </button>
                                    )}

                                    <button
                                      type="button"
                                      onClick={() => {
                                        setRowMenuId(null);
                                        setActiveModal({ type: 'historico', rowId: r.id });
                                      }}
                                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-[var(--accent-soft)]"
                                    >
                                      <History className="h-3.5 w-3.5 text-[var(--muted)]" />
                                      Ver histórico
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => {
                                        setRowMenuId(null);
                                        setActiveModal({ type: 'link_consulta', rowId: r.id });
                                      }}
                                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-[var(--accent-soft)]"
                                    >
                                      <Copy className="h-3.5 w-3.5 text-[var(--muted)]" />
                                      Link de consulta
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => {
                                        setRowMenuId(null);
                                        setActiveModal({ type: 'link_convidado', rowId: r.id });
                                      }}
                                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-[var(--accent-soft)]"
                                    >
                                      <Copy className="h-3.5 w-3.5 text-[var(--muted)]" />
                                      Link de convidado
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => {
                                        setRowMenuId(null);
                                        const medLink = buildConsultationLinks(r.proc).medico;
                                        if (navigator.clipboard?.writeText) {
                                          navigator.clipboard.writeText(medLink).catch(() => {});
                                        }
                                        onToast(`Link do médico copiado: ${medLink}`);
                                      }}
                                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-[var(--accent-soft)]"
                                    >
                                      <Copy className="h-3.5 w-3.5 text-[var(--muted)]" />
                                      Copiar link do médico
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => {
                                        setRowMenuId(null);
                                        setActiveModal({ type: 'status', rowId: r.id });
                                      }}
                                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-[var(--accent-soft)]"
                                    >
                                      <Clock className="h-3.5 w-3.5 text-[var(--muted)]" />
                                      Alterar status da consulta
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => {
                                        setRowMenuId(null);
                                        setActiveModal({ type: 'medico', rowId: r.id });
                                      }}
                                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-[var(--accent-soft)]"
                                    >
                                      <UserCog className="h-3.5 w-3.5 text-[var(--muted)]" />
                                      Alterar médico
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => {
                                        setRowMenuId(null);
                                        setActiveModal({ type: 'nf', rowId: r.id });
                                      }}
                                      className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg hover:bg-[var(--accent-soft)]"
                                    >
                                      <span className="inline-flex items-center gap-2">
                                        <Receipt className="h-3.5 w-3.5 text-[var(--muted)]" />
                                        Nota fiscal
                                      </span>
                                      <ChevronRight className="h-3.5 w-3.5 text-[var(--muted)]" />
                                    </button>

                                    <div className="my-1 border-t border-[var(--line)]" />

                                    <button
                                      type="button"
                                      onClick={() => {
                                        setRowMenuId(null);
                                        setActiveModal({ type: 'cancelar', rowId: r.id });
                                      }}
                                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-[var(--danger-soft)] text-[var(--danger)] font-semibold"
                                    >
                                      <XCircle className="h-3.5 w-3.5" />
                                      Cancelar consulta
                                    </button>
                                  </div>
                                </>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td
                          colSpan={7}
                          className="p-6 text-center text-[var(--muted)]"
                        >
                          Nenhuma consulta encontrada com os filtros atuais.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 text-xs text-[var(--muted)]">
                <label htmlFor="page-size">Linhas por página</label>
                <select
                  id="page-size"
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                  className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2 py-1 text-xs text-[var(--ink)]"
                >
                  {[10, 15, 20, 25, 50].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
                <span className="font-mono-num">
                  {filteredRows.length ? (safePage - 1) * pageSize + 1 : 0}–
                  {Math.min(filteredRows.length, safePage * pageSize)} de {filteredRows.length}
                </span>
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="rounded-lg border border-[var(--line)] px-2.5 py-1 font-semibold disabled:opacity-45"
                >
                  Anterior
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-lg border border-[var(--line)] px-2.5 py-1 font-semibold disabled:opacity-45"
                >
                  Próxima
                </button>
              </div>
            </>
          )}
        </section>
      </div>

      {activeModal?.type === 'reagendar' && modalRow && (
        <ReagendarModal
          row={modalRow}
          chatTargets={chatTargets}
          onClose={() => setActiveModal(null)}
          onRequestLeadership={(info) => {
            onUpdateRow?.(
              modalRow.id,
              {},
              {
                evtText: `Solicitação enviada à Liderança (Katlen Pfeifer / Stephanye / Iris) para abrir agenda de ${info.medico} em ${info.dataBr}: ${info.motivo}`,
              }
            );
            onToast(
              `Solicitação enviada à Liderança (Katlen Pfeifer / Stephanye / Iris) para liberar ${info.medico} em ${info.dataBr}.`
            );
          }}
          onConfirm={(payload) => {
            const changedDoc = payload.medico !== modalRow.medico;
            const wasAwaiting = modalRow.status === 'Aguardando agendamento';
            const cleanProc = modalRow.proc.replace('#', '').toLowerCase() || '00101';
            const consultLink = `https://sala.clickcannabis.com/consulta/${cleanProc}`;
            const confirmMsg = wasAwaiting
              ? `Olá, ${modalRow.nome.split(' ')[0]}! Sua consulta foi agendada com sucesso.\nData: ${payload.dataBr} às ${payload.hora}\nMédico(a): ${payload.medico}\nLink de acesso à sala (disponível 10 min antes): ${consultLink}${payload.obs ? `\nObs.: ${payload.obs}` : ''}`
              : `Olá, ${modalRow.nome.split(' ')[0]}! Sua consulta foi reagendada para ${payload.dataBr} às ${payload.hora} com ${payload.medico}. (${payload.regra})\nLink de acesso à sala: ${consultLink}${payload.obs ? `\nObs.: ${payload.obs}` : ''}`;
            onUpdateRow?.(
              modalRow.id,
              {
                dateKey: payload.dateKey,
                dataBr: payload.dataBr,
                hora: payload.hora,
                medico: payload.medico,
                status: wasAwaiting ? 'Aguardando consulta' : 'Reagendada',
              },
              {
                evtText: `${wasAwaiting ? 'Agendada' : 'Reagendada'} para ${payload.dataBr} às ${payload.hora}${changedDoc ? ` · ${payload.medico}` : ''}`,
                markPractice: wasAwaiting ? 'd1_1' : 'd1_2',
                chatMessage: payload.sendToChat
                  ? {
                      patientId: payload.targetChatId,
                      text: confirmMsg,
                      label: wasAwaiting ? 'Agendamento confirmado' : 'Reagendamento confirmado',
                    }
                  : undefined,
              }
            );
            setActiveModal(null);
            onToast(
              `Consulta de ${modalRow.nome} salva no CRM para ${payload.dataBr} às ${payload.hora}.`
            );
          }}
        />
      )}

      {activeModal?.type === 'medico' && modalRow && (
        <ChangeDoctorModal
          row={modalRow}
          chatTargets={chatTargets}
          onClose={() => setActiveModal(null)}
          onConfirm={(payload) => {
            onUpdateRow?.(
              modalRow.id,
              { medico: payload.medico },
              {
                evtText: `Médico alterado para ${payload.medico} (${payload.motivo})`,
                chatMessage: payload.sendToChat
                  ? {
                      patientId: payload.targetChatId,
                      text: `Informamos que sua consulta de ${modalRow.dataBr} às ${modalRow.hora} foi transferida para ${payload.medico}. Qualquer dúvida estamos à disposição!`,
                      label: 'Alteração de médico',
                    }
                  : undefined,
              }
            );
            setActiveModal(null);
            onToast(`Médico de ${modalRow.nome} alterado para ${payload.medico}.`);
          }}
        />
      )}

      {activeModal?.type === 'status' && modalRow && (
        <ChangeStatusModal
          row={modalRow}
          onClose={() => setActiveModal(null)}
          onConfirm={(nextStatus) => {
            onUpdateRow?.(
              modalRow.id,
              { status: nextStatus },
              { evtText: `Status da consulta alterado para "${nextStatus}"` }
            );
            setActiveModal(null);
            onToast(`Status atualizado para ${nextStatus}.`);
          }}
        />
      )}

      {(activeModal?.type === 'link_consulta' || activeModal?.type === 'link_convidado') &&
        modalRow && (
          <ForwardLinkModal
            row={modalRow}
            kind={activeModal.type === 'link_consulta' ? 'consulta' : 'convidado'}
            chatTargets={chatTargets}
            onClose={() => setActiveModal(null)}
            onToast={onToast}
            onForward={(patientId, text, label, openChat) => {
              onForwardToChat?.(patientId, text, label, openChat);
              setActiveModal(null);
            }}
          />
        )}

      {activeModal?.type === 'nf' && modalRow && (
        <InvoiceModal
          row={modalRow}
          chatTargets={chatTargets}
          onClose={() => setActiveModal(null)}
          onToast={onToast}
          onForward={(patientId, text, label, openChat) => {
            onForwardToChat?.(patientId, text, label, openChat);
            setActiveModal(null);
          }}
        />
      )}

      {activeModal?.type === 'historico' && modalRow && (
        <HistoryModal
          row={modalRow}
          allRows={rows}
          onClose={() => setActiveModal(null)}
          onOpenAnamnese={() => {
            setProntuarioId(modalRow.id);
            setActiveModal(null);
            selectMenu('anamnese');
          }}
          onOpenReagendar={() => setActiveModal({ type: 'reagendar', rowId: modalRow.id })}
        />
      )}

      {activeModal?.type === 'cancelar' && modalRow && (
        <CancelConsultationModal
          row={modalRow}
          onClose={() => setActiveModal(null)}
          onConfirm={(motivo) => {
            onUpdateRow?.(
              modalRow.id,
              { status: 'Cancelada' },
              { evtText: `Consulta cancelada: ${motivo}` }
            );
            setActiveModal(null);
            onToast(`Consulta de ${modalRow.nome} cancelada.`);
          }}
        />
      )}

      {detailModalRow && (
        <ConsultationDetailsModal
          num={detailModalRow.proc}
          data={detailModalRow.dataBr}
          hora={detailModalRow.hora}
          medico={detailModalRow.medico}
          paciente={detailModalRow.nome}
          status={detailModalRow.status}
          tipo={detailModalRow.tipo}
          showPrescriptionInfo={activeMenu === 'todas'}
          onClose={() => setDetailModalRow(null)}
          onOpenPrescription={() => {
            const targetRow = detailModalRow;
            setDetailModalRow(null);
            setRecipeModalRow(targetRow);
          }}
          onOpenAnamnese={() => {
            const targetId = detailModalRow.id;
            setDetailModalRow(null);
            setProntuarioId(targetId);
            selectMenu('anamnese');
          }}
        />
      )}

      {recipeModalRow && (
        <PrescriptionViewerModal
          patient={{
            id: recipeModalRow.pid ?? undefined,
            nome: recipeModalRow.nome,
            first: recipeModalRow.nome.split(' ')[0] || recipeModalRow.nome,
            proc: recipeModalRow.proc,
            k: Number(recipeModalRow.proc.replace(/\D/g, '').slice(-3)) || 7,
          }}
          target={{
            num: recipeModalRow.proc,
            medico: recipeModalRow.medico,
            data: recipeModalRow.dataBr,
            tipo: recipeModalRow.tipo,
          }}
          onClose={() => setRecipeModalRow(null)}
          onToast={onToast}
          onForwardToChat={
            recipeModalRow.pid && onForwardToChat
              ? (text, label) => {
                  onForwardToChat(recipeModalRow.pid!, text, label, false);
                }
              : onForwardRowRecipe
                ? (text, label) => {
                    onForwardRowRecipe(recipeModalRow, text, label);
                  }
                : undefined
          }
        />
      )}
    </div>
  );
}
