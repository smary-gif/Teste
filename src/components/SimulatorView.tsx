import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpDown,
  Award,
  Bell,
  Bold,
  BookOpen,
  Calendar,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ClipboardList,
  Clock,
  Code2,
  Coins,
  Columns3,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Filter,
  Flag,
  FolderOpen,
  Globe,
  Headphones,
  Heart,
  History,
  Image as ImageIcon,
  Inbox,
  Italic,
  Link2,
  ListChecks,
  Lock,
  Mail,
  MessageSquare,
  Mic,
  Monitor,
  MoreVertical,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Paperclip,
  Pencil,
  Pin,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Smile,
  Sparkles,
  Star,
  Tag,
  Underline,
  User,
  UserCheck,
  UserPlus,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { getDepartmentAssignees, PHASE_TXT, resolveScriptedReply } from '../data/defaults';
import type {
  AppView,
  AtendStatus,
  AtendTabKey,
  PatientCase,
  PortalConfig,
  SimulationCaseEval,
} from '../types';
import {
  buildScheduledPatientChatMessage,
  CRM_PIPELINES,
  resolvePatientCrmState,
  syncPatientRecordWithCrm,
} from '../utils/crmPipeline';
import {
  evaluateSimulationCase,
  evaluateSimulationCaseWithAI,
  formatResponseTime,
  getCollaboratorOpMessages,
  hasSubstantiveResolutionForCase,
} from '../utils/evaluation';
import {
  ATEND_LIST,
  ATEND_TAB,
  cmdIs,
  deptKey,
  fillTemplate,
  findShortcut,
  getTodayMeta,
  initials,
  isConversationClosed,
  isOperatorClosingMessage,
  isOperatorEchoingOrQuestioningOnly,
  isPatientResolutionAck,
  norm,
  normCmd,
  nowTime,
  shortDept,
} from '../utils/helpers';
import { buildConsultationLinks } from './ConsultationModals';
import { NegotiationModal } from './NegotiationModal';
import {
  PrescriptionViewerModal,
  type PrescriptionPreviewTarget,
} from './PrescriptionViewerModal';
import { getAtendTone, getConsultationTone, StatusBadge } from './StatusBadge';

interface SimulatorViewProps {
  cfg: PortalConfig;
  patients: PatientCase[];
  setPatients: React.Dispatch<React.SetStateAction<PatientCase[]>>;
  selectedId: string;
  setSelectedId: (id: string) => void;
  deptFilter: string;
  setDeptFilter: (dept: string) => void;
  listTab: AtendTabKey;
  setListTab: (tab: AtendTabKey) => void;
  aiConfigured?: boolean;
  isAdmin?: boolean;
  activeOperatorName?: string;
  reciclagemUnlocked?: boolean;
  onResetSim: () => void;
  onResetSingleSim?: (patientId: string) => void;
  onGoView: (view: AppView) => void;
  onOpenSolModal: (patientId: string, mode: 'new' | 'edit') => void;
  onSignalPractice: (signalId: string) => void;
  onSyncConsultation?: (
    patientId: string,
    patch: {
      dateKey?: string;
      dataBr?: string;
      hora?: string;
      medico?: string;
      status?: string;
      nome?: string;
      proc?: string;
      tipo?: string;
    }
  ) => void;
  onCaseEvaluated?: (approved: boolean) => void;
  onEvaluateSimulation?: (evalResult: SimulationCaseEval) => void;
  onStartCall?: (patient: PatientCase) => void;
  onCoachSignal: (signalName: string) => void;
  onToast: (msg: string) => void;
}

const CONFIRM_EVENTS = [
  { label: 'Lembrete 07:00', fase: 'confirmacao' as const },
  { label: 'Lembrete 2h antes', fase: 'pre' as const },
  { label: 'Lembrete 10 min com link', fase: 'acesso' as const },
];

export function SimulatorView({
  cfg,
  patients,
  setPatients,
  selectedId,
  setSelectedId,
  deptFilter,
  setDeptFilter,
  listTab,
  setListTab,
  aiConfigured = false,
  isAdmin = false,
  activeOperatorName = 'Stephanye',
  reciclagemUnlocked = false,
  onResetSim,
  onResetSingleSim,
  onGoView,
  onOpenSolModal,
  onSignalPractice,
  onSyncConsultation,
  onCaseEvaluated,
  onEvaluateSimulation,
  onStartCall,
  onCoachSignal,
  onToast,
}: SimulatorViewProps) {
  const [ddOpen, setDdOpen] = useState(false);
  const [atendOpen, setAtendOpen] = useState(false);
  const [deptOpen, setDeptOpen] = useState(false);
  const [composer, setComposer] = useState('');
  const [suggIdx, setSuggIdx] = useState(0);
  const [noteType, setNoteType] = useState('Nota');
  const [noteText, setNoteText] = useState('');
  const [pendingAudio, setPendingAudio] = useState<{ url: string; name: string } | null>(null);
  const [negOpen, setNegOpen] = useState(false);
  const [negInitialSubPanel, setNegInitialSubPanel] = useState<
    null | 'nova_consulta' | 'reagendar'
  >(null);
  const [negInitialTipo, setNegInitialTipo] = useState<
    'Primeira consulta' | 'Recorrência' | undefined
  >(undefined);
  const [recipePreviewTarget, setRecipePreviewTarget] =
    useState<PrescriptionPreviewTarget | null>(null);
  const [evalFeedback, setEvalFeedback] = useState<string | null>(null);
  const [evalResultDetail, setEvalResultDetail] = useState<SimulationCaseEval | null>(null);
  const [gradingLoading, setGradingLoading] = useState(false);

  // ClickChat layout states
  const [chatTopTab, setChatTopTab] = useState<
    'home' | 'chat' | 'contatos' | 'followup' | 'arquivos' | 'respostas'
  >('chat');
  const [filtersOpen, setFiltersOpen] = useState(true);
  const [showListFilters, setShowListFilters] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [contactSearch, setContactSearch] = useState('');
  const [statusMode, setStatusMode] = useState<'tab' | 'all'>('all');
  const [quickIconFilter, setQuickIconFilter] = useState<
    'all' | 'unread' | 'star' | 'flag' | 'today'
  >('all');
  const [sortAsc, setSortAsc] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [allowEmptyState, setAllowEmptyState] = useState(false);
  const [openAccordion, setOpenAccordion] = useState<
    'departamentos' | 'usuarios' | 'salvos' | 'tags' | 'funil' | null
  >('departamentos');
  const [tagFilter, setTagFilter] = useState<string>('Todas');

  // Rich ClickChat UI states matching screenshots
  const [rightCollapsed, setRightCollapsed] = useState(false);
  const [rightRailTab, setRightRailTab] = useState<
    'profile' | 'notes' | 'dialogs' | 'history' | 'attributes' | 'media' | 'crm'
  >('profile');
  const [notesTab, setNotesTab] = useState<'todas' | 'equipe' | 'sistema' | 'resumo'>('todas');
  const [notesMinimized, setNotesMinimized] = useState(false);
  const [dialogSearch, setDialogSearch] = useState('');
  const [historyTab, setHistoryTab] = useState<'todos' | 'delegacao' | 'disparos'>('todos');
  const [mediaTab, setMediaTab] = useState<'midias' | 'documentos' | 'figurinhas'>('midias');
  const [mediaThisMonthOpen, setMediaThisMonthOpen] = useState(true);
  const [mediaPrevMonthOpen, setMediaPrevMonthOpen] = useState(true);
  const [crmSubView, setCrmSubView] = useState<'home' | 'consultas' | 'orcamentos'>('home');
  const [crmConsultasTab, setCrmConsultasTab] = useState<'agendamentos' | 'pagamentos'>(
    'agendamentos'
  );
  const [newConsultaOpen, setNewConsultaOpen] = useState(false);
  const [newOrcOpen, setNewOrcOpen] = useState(false);
  const [newOrcValor, setNewOrcValor] = useState('590,00');
  const [newOrcDesc, setNewOrcDesc] = useState('Óleo CBD Full Spectrum 30ml');
  const [expandedOrcId, setExpandedOrcId] = useState<string | null>(null);
  const [extraOrcamentos, setExtraOrcamentos] = useState<
    Record<
      string,
      Array<{ id: string; valor: string; status: string; dataHora: string; criador: string; desc: string }>
    >
  >({});
  const [patientTags, setPatientTags] = useState<Record<string, string[]>>({});
  const [tagDropdownOpen, setTagDropdownOpen] = useState(false);
  const [tagInputOpen, setTagInputOpen] = useState(false);
  const [newTagText, setNewTagText] = useState('');
  const [editContactOpen, setEditContactOpen] = useState(false);
  const [editContactName, setEditContactName] = useState('');
  const [editContactTel, setEditContactTel] = useState('');
  const [dadosOpen, setDadosOpen] = useState(true);
  const [favoritosOpen, setFavoritosOpen] = useState(true);
  const [composerChannel, setComposerChannel] = useState<'Whatsapp' | 'Nota Interna'>('Whatsapp');
  const [channelMenuOpen, setChannelMenuOpen] = useState(false);
  const [emojiMenuOpen, setEmojiMenuOpen] = useState(false);
  const [headerAtendOpen, setHeaderAtendOpen] = useState(false);
  const [headerMoreOpen, setHeaderMoreOpen] = useState(false);
  const [renameChatOpen, setRenameChatOpen] = useState(false);
  const [renameChatValue, setRenameChatValue] = useState('');
  const [chatSearchOpen, setChatSearchOpen] = useState(false);
  const [chatSearchQuery, setChatSearchQuery] = useState('');
  const [starredIds, setStarredIds] = useState<Record<string, boolean>>({});
  const [likedMsgIds, setLikedMsgIds] = useState<Record<string, boolean>>({});
  const [assignedByPatient, setAssignedByPatient] = useState<Record<string, string>>({});
  const [respOpen, setRespOpen] = useState(false);
  const [respSearch, setRespSearch] = useState('');
  const [stageOpen, setStageOpen] = useState(false);
  const [favoriteDialogs, setFavoriteDialogs] = useState<string[]>([
    'PAUSAR REMARKETING',
    'Pausar Remarketing',
    'Pix pagamento consulta - SEM CPF',
    'Mensagem Direta | Link Anamnese',
    'Cobrança Agendamento - Sugerir horário',
    'Solicitação de contato pipeline',
    'API | Anamnese não respondida',
    'API | Prescrição Medica - Envio de Receita',
    'Mensagem Direta | Confirmação de Agendamento Consulta',
    'Consulta Médica | Solicitar review da consulta',
    'API | Lembrete 10m - Paciente',
    'INICIAL - Solicitação de Contato',
  ]);
  const [listCollapsed, setListCollapsed] = useState(false);
  const [scheduleMenuOpen, setScheduleMenuOpen] = useState(false);
  const [scheduleDate, setScheduleDate] = useState<string>(() => getTodayMeta().todayKey);
  const [scheduleTime, setScheduleTime] = useState<string>('19:00');
  const [scheduleText, setScheduleText] = useState<string>('');
  const [scheduledMsgs, setScheduledMsgs] = useState<
    Record<string, Array<{ id: string; date: string; dateBr: string; time: string; text: string }>>
  >({});

  const msgsEndRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const notesSectionRef = useRef<HTMLDivElement>(null);
  const abortMapRef = useRef<Record<string, AbortController>>({});
  const seqRef = useRef(1000);
  const nextMsgId = () => `sim_${Date.now()}_${seqRef.current++}`;

  const isHardReciclagem = (p: PatientCase) =>
    p.key === 'reciclagem_hard' || p.nivel === 'Avançado (Reciclagem)';
  const accessiblePatients = reciclagemUnlocked
    ? patients
    : patients.filter((p) => !isHardReciclagem(p));

  useEffect(() => {
    if (!reciclagemUnlocked) {
      if (deptKey(deptFilter) === 'reciclagem_hard') {
        setDeptFilter('Todos');
      }
      if (tagFilter === 'Reciclagem (Difícil)') {
        setTagFilter('Todas');
      }
    }
  }, [reciclagemUnlocked, deptFilter, tagFilter, setDeptFilter]);

  const allInDept = accessiblePatients.filter(
    (p) => deptFilter === 'Todos' || deptKey(p.dept) === deptKey(deptFilter)
  );
  const baseByTab =
    statusMode === 'all'
      ? allInDept
      : allInDept.filter((p) => ATEND_TAB[p.atend] === listTab);
  const visibleList = baseByTab
    .filter((p) => {
      if (contactSearch.trim()) {
        const q = contactSearch.trim().toLowerCase();
        if (
          !p.nome.toLowerCase().includes(q) &&
          !p.proc.toLowerCase().includes(q) &&
          !p.tel.toLowerCase().includes(q) &&
          !p.dept.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      if (tagFilter === 'Críticos (Trainee)' && !p.critico) return false;
      if (tagFilter === 'Reclame Aqui' && p.origem !== 'Reclame Aqui') return false;
      if (tagFilter === 'Reciclagem (Difícil)' && p.nivel !== 'Avançado (Reciclagem)') return false;
      if (tagFilter === 'Primeira vez' && !norm(p.tipo).includes('primeir')) return false;
      if (tagFilter === 'Recorrência' && !norm(p.tipo).includes('recorr')) return false;
      if (tagFilter === 'Solicitação' && p.key !== 'solicitacoes') return false;
      if (tagFilter === 'Médicos' && !p.isMed) return false;
      if (quickIconFilter === 'unread' && !p.unread) return false;
      if (quickIconFilter === 'star' && !p.sol?.urg && !p.critico && p.origem !== 'Reclame Aqui' && p.status !== 'Confirmada') return false;
      if (quickIconFilter === 'flag' && p.atend !== 'Aguardando') return false;
      if (quickIconFilter === 'today' && p.isMed) return false;
      return true;
    })
    .sort((a, b) => (sortAsc ? a.hora.localeCompare(b.hora) : b.hora.localeCompare(a.hora)));

  const selected = allowEmptyState
    ? null
    : accessiblePatients.find((p) => p.id === selectedId) || visibleList[0] || null;

  const deptAssignees = selected
    ? getDepartmentAssignees(selected.dept, cfg, activeOperatorName)
    : { options: [activeOperatorName || 'Stephanye'], defaultAssignee: activeOperatorName || 'Stephanye' };
  const isUnassigned = Boolean(selected && assignedByPatient[selected.id] === '__none__');
  const assignedAgent = selected
    ? !isUnassigned &&
      assignedByPatient[selected.id] &&
      deptAssignees.options.includes(assignedByPatient[selected.id])
      ? assignedByPatient[selected.id]
      : deptAssignees.defaultAssignee
    : activeOperatorName || 'Stephanye';

  useEffect(() => {
    if (selected) {
      const lastPacIdx = [...selected.msgs]
        .map((m, idx) => ({ m, idx }))
        .reverse()
        .find((x) => x.m.from === 'pac' || x.m.from === 'sys')?.idx;
      const needsUnreadClear = selected.unread;
      const needsStartTs =
        lastPacIdx !== undefined &&
        !selected.msgs[lastPacIdx]?.ts &&
        selected.opCount === 0 &&
        !isConversationClosed(selected.atend);
      const syncedCandidate = syncPatientRecordWithCrm(selected);
      const needsCrmReconcile =
        syncedCandidate.pipeline !== selected.pipeline ||
        syncedCandidate.crm !== selected.crm ||
        syncedCandidate.hist.consultas.length !== selected.hist.consultas.length ||
        syncedCandidate.hist.entregas.length !== selected.hist.entregas.length;

      if (needsUnreadClear || needsStartTs || needsCrmReconcile) {
        const now = Date.now();
        setPatients((prev) =>
          prev.map((p) => {
            if (p.id !== selected.id) return p;
            const reconciled = needsCrmReconcile ? syncPatientRecordWithCrm(p) : p;
            const nextMsgs = needsStartTs
              ? reconciled.msgs.map((m, i) => (i === lastPacIdx ? { ...m, ts: now } : m))
              : reconciled.msgs;
            return { ...reconciled, unread: false, msgs: nextMsgs };
          })
        );
      }
    }
    setHeaderMoreOpen(false);
    setRenameChatOpen(false);
    setStageOpen(false);
    setDeptOpen(false);
    setAtendOpen(false);
    setRespOpen(false);
    setEditContactOpen(false);
    setExpandedOrcId(null);
    setNewOrcOpen(false);
    setNewConsultaOpen(false);
    setNegInitialSubPanel(null);
    setNegInitialTipo(undefined);
    setEvalFeedback(null);
    setEvalResultDetail(null);
  }, [selectedId]);

  // Auto-recover if any chat stays stuck in "digitando..." without a live controller (or timed out)
  useEffect(() => {
    const typingPatients = patients.filter((p) => p.typing);
    if (!typingPatients.length) return;

    const orphaned = typingPatients.filter((p) => !abortMapRef.current[p.id]);
    const timers: number[] = [];

    if (orphaned.length > 0) {
      const tOrphan = window.setTimeout(() => {
        setPatients((prev) =>
          prev.map((p) => {
            if (!p.typing || abortMapRef.current[p.id]) return p;
            if (isConversationClosed(p.atend)) return { ...p, typing: false };
            const lastNonEvt = [...p.msgs].reverse().find((m) => m.from !== 'evt');
            const silentThreshold = (p.sc.silent || 0) + (p.key === 'andamento' ? 1 : 0);
            const shouldReply =
              lastNonEvt?.from === 'op' && (!p.sc.silent || p.opCount >= silentThreshold);
            if (!shouldReply) {
              return { ...p, typing: false };
            }
            try {
              const lastOp = [...p.msgs].reverse().find((m) => m.from === 'op')?.text || '';
              const scripted = resolveScriptedReply(p, lastOp, cfg.roteiroCustom || []);
              return {
                ...p,
                typing: false,
                scriptIdx: scripted.nextIdx,
                msgs: [
                  ...p.msgs,
                  {
                    id: nextMsgId(),
                    from: 'pac' as const,
                    text: scripted.text,
                    t: nowTime(),
                    ts: Date.now(),
                  },
                ],
              };
            } catch {
              return { ...p, typing: false };
            }
          })
        );
      }, 450);
      timers.push(tOrphan);
    }

    const tFailsafe = window.setTimeout(() => {
      setPatients((prev) =>
        prev.map((p) => {
          if (!p.typing) return p;
          delete abortMapRef.current[p.id];
          return { ...p, typing: false };
        })
      );
    }, 12000);
    timers.push(tFailsafe);

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [patients, cfg.roteiroCustom, setPatients]);

  useEffect(() => {
    return () => {
      Object.values(abortMapRef.current).forEach((ctl) => ctl.abort());
      abortMapRef.current = {};
    };
  }, []);

  useEffect(() => {
    msgsEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [selected?.msgs.length, selected?.typing]);

  const showSuggestions = composer.startsWith('/') && !/\n/.test(composer);
  const matchingShortcuts = showSuggestions
    ? cfg.atalhos.filter((a) => normCmd(a.cmd).startsWith(normCmd(composer)))
    : [];

  const updatePatient = (id: string, updater: (p: PatientCase) => PatientCase) => {
    setPatients((prev) => prev.map((p) => (p.id === id ? updater(p) : p)));
  };

  const signalDeptCompletion = (dept: string) => {
    if (dept === 'geral') onSignalPractice('d1_0');
    if (dept === 'agendamento') onSignalPractice('d1_1');
    if (dept === 'reagendamento') onSignalPractice('d1_2');
    if (dept === 'confirmacao') onSignalPractice('d2_0');
    if (dept === 'andamento') onSignalPractice('d2_1');
    if (dept === 'medicos') onSignalPractice('d2_2');
    if (dept === 'solicitacoes') onSignalPractice('d3_0');
  };

  const getTrailingOpText = (msgs: PatientCase['msgs']): string => {
    const trailing: string[] = [];
    for (let i = msgs.length - 1; i >= 0; i--) {
      if (msgs[i].from === 'pac') break;
      if (msgs[i].from === 'op' && msgs[i].text.trim()) {
        trailing.unshift(msgs[i].text.trim());
      }
    }
    return trailing.join('\n');
  };

  const getScriptedReply = (
    p: PatientCase
  ): { text: string; nextIdx: Record<string, number>; isLast: boolean } => {
    const trailingOp = getTrailingOpText(p.msgs);
    return resolveScriptedReply(p, trailingOp, cfg.roteiroCustom || []);
  };

  const deliverScriptedPatientReply = (
    targetCase: PatientCase,
    ctl: AbortController,
    delayMs = 750,
    fallbackToast?: string
  ) => {
    const timerId = window.setTimeout(() => {
      if (abortMapRef.current[targetCase.id] === ctl) {
        delete abortMapRef.current[targetCase.id];
      }
      if (ctl.signal.aborted) {
        updatePatient(targetCase.id, (p) => (p.typing ? { ...p, typing: false } : p));
        return;
      }
      try {
        const trailingOp = getTrailingOpText(targetCase.msgs);
        const pacMsgsOnly = targetCase.msgs.filter((m) => m.from === 'pac');
        const lastPacMsgBeforeOp = pacMsgsOnly[pacMsgsOnly.length - 1];
        const patientAlreadyAccepted = Boolean(
          lastPacMsgBeforeOp &&
            (lastPacMsgBeforeOp.aiClosing === true ||
              (isPatientResolutionAck(lastPacMsgBeforeOp.text) &&
                !lastPacMsgBeforeOp.text.includes('?')))
        );
        const activeDemandTexts = lastPacMsgBeforeOp ? [lastPacMsgBeforeOp.text] : [];
        const isLocalEcho =
          !patientAlreadyAccepted &&
          trailingOp.trim().length > 0 &&
          isOperatorEchoingOrQuestioningOnly(trailingOp, activeDemandTexts);
        const scripted = getScriptedReply(targetCase);
        updatePatient(targetCase.id, (p) => {
          if (isConversationClosed(p.atend)) return { ...p, typing: false };
          const alreadyRepliedAfterSnapshot =
            p.msgs.length > targetCase.msgs.length &&
            p.msgs.slice(targetCase.msgs.length).some((m) => m.from === 'pac');
          if (alreadyRepliedAfterSnapshot) return { ...p, typing: false };
          return {
            ...p,
            typing: false,
            scriptIdx: scripted.nextIdx,
            unread: p.id !== selectedId,
            msgs: [
              ...p.msgs,
              {
                id: nextMsgId(),
                from: 'pac' as const,
                text: scripted.text,
                t: nowTime(),
                ts: Date.now(),
                aiAnswered:
                  patientAlreadyAccepted || scripted.isLast
                    ? true
                    : isLocalEcho
                      ? false
                      : undefined,
                aiClosing: isLocalEcho ? false : scripted.isLast,
              },
            ],
          };
        });
        if (fallbackToast) {
          onToast(fallbackToast);
        }
      } catch {
        updatePatient(targetCase.id, (p) => (p.typing ? { ...p, typing: false } : p));
      }
    }, delayMs);

    ctl.signal.addEventListener(
      'abort',
      () => {
        window.clearTimeout(timerId);
        if (abortMapRef.current[targetCase.id] === ctl) {
          delete abortMapRef.current[targetCase.id];
        }
      },
      { once: true }
    );
  };

  const triggerPatientReply = async (targetCase: PatientCase) => {
    if (isConversationClosed(targetCase.atend)) {
      updatePatient(targetCase.id, (p) => (p.typing ? { ...p, typing: false } : p));
      return;
    }

    if (
      targetCase.sc.silent &&
      targetCase.opCount < targetCase.sc.silent + (targetCase.key === 'andamento' ? 1 : 0)
    ) {
      updatePatient(targetCase.id, (p) => (p.typing ? { ...p, typing: false } : p));
      return;
    }

    abortMapRef.current[targetCase.id]?.abort();
    const ctl = new AbortController();
    abortMapRef.current[targetCase.id] = ctl;

    updatePatient(targetCase.id, (p) => ({ ...p, typing: true }));

    if (!aiConfigured) {
      deliverScriptedPatientReply(targetCase, ctl, 750);
      return;
    }

    const trailingOp = getTrailingOpText(targetCase.msgs);
    const pacMsgsOnly = targetCase.msgs.filter((m) => m.from === 'pac');
    const lastPacMsgBeforeOp = pacMsgsOnly[pacMsgsOnly.length - 1];
    const patientAlreadyAccepted = Boolean(
      lastPacMsgBeforeOp &&
        (lastPacMsgBeforeOp.aiClosing === true ||
          (isPatientResolutionAck(lastPacMsgBeforeOp.text) &&
            !lastPacMsgBeforeOp.text.includes('?')))
    );
    const activeDemandTexts = lastPacMsgBeforeOp ? [lastPacMsgBeforeOp.text] : [];
    const isLocalEcho =
      !patientAlreadyAccepted &&
      trailingOp.trim().length > 0 &&
      isOperatorEchoingOrQuestioningOnly(trailingOp, activeDemandTexts);

    let timedOut = false;
    const timeoutId = window.setTimeout(() => {
      timedOut = true;
      ctl.abort();
    }, 8500);
    try {
      const customRulesText = (cfg.roteiroCustom || [])
        .slice(0, 12)
        .map((r) => `- ${r.gatilho}: ${r.resposta}`)
        .join('\n');
      const res = await fetch('/api/ai/patient-reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: ctl.signal,
        body: JSON.stringify({
          patient: {
            nome: targetCase.nome,
            isMed: targetCase.isMed,
            key: targetCase.key,
            dept: targetCase.dept,
            data: targetCase.data,
            hora: targetCase.hora,
            medico: targetCase.medico,
            scenarioDesc: targetCase.sc.desc,
            origem: targetCase.origem,
            nivel: targetCase.nivel,
            atend: targetCase.atend,
            status: targetCase.status,
          },
          history: targetCase.msgs.map((m) => ({ from: m.from, text: m.text })),
          phaseText: targetCase.key === 'confirmacao' ? PHASE_TXT[targetCase.fase] : undefined,
          customRulesText,
        }),
      });
      window.clearTimeout(timeoutId);

      if (ctl.signal.aborted && !timedOut) {
        return;
      }

      if (!res.ok) {
        deliverScriptedPatientReply(targetCase, ctl, 0);
        return;
      }

      const data = (await res.json()) as {
        reply?: string;
        answeredDemand?: boolean;
        isEchoOrQuestionOnly?: boolean;
        isClosing?: boolean;
      };

      const isEcho = Boolean(data.isEchoOrQuestionOnly) || isLocalEcho;
      const answeredDemand = isEcho ? false : Boolean(data.answeredDemand);
      const isClosing = answeredDemand && !isEcho && Boolean(data.isClosing);
      let finalReply = String(data.reply || '').trim();

      if (!finalReply || (isEcho && isPatientResolutionAck(finalReply))) {
        finalReply = getScriptedReply(targetCase).text;
      }

      if (abortMapRef.current[targetCase.id] === ctl) {
        delete abortMapRef.current[targetCase.id];
      }

      updatePatient(targetCase.id, (p) => {
        if (isConversationClosed(p.atend)) return { ...p, typing: false };
        const alreadyRepliedAfterSnapshot =
          p.msgs.length > targetCase.msgs.length &&
          p.msgs.slice(targetCase.msgs.length).some((m) => m.from === 'pac');
        if (alreadyRepliedAfterSnapshot) return { ...p, typing: false };
        return {
          ...p,
          typing: false,
          unread: p.id !== selectedId,
          msgs: [
            ...p.msgs,
            {
              id: nextMsgId(),
              from: 'pac' as const,
              text: finalReply,
              t: nowTime(),
              ts: Date.now(),
              aiAnswered: answeredDemand,
              aiClosing: isClosing,
            },
          ],
        };
      });
    } catch {
      window.clearTimeout(timeoutId);
      if (ctl.signal.aborted && !timedOut) {
        // Abortado por uma nova mensagem ou encerramento; não envia resposta duplicada
        return;
      }
      const freshCtl = new AbortController();
      abortMapRef.current[targetCase.id] = freshCtl;
      deliverScriptedPatientReply(targetCase, freshCtl, 0);
    }
  };

  const handleConcludeConversation = () => {
    if (!selected || isConversationClosed(selected.atend)) return;
    if (selected.opCount === 0) {
      onToast('Conduza toda a conversa com o paciente antes de encerrar o atendimento.');
      return;
    }
    const lastChatMsg = [...selected.msgs].reverse().find((m) => m.from !== 'evt');
    if (lastChatMsg?.from === 'pac') {
      onToast(
        'Envie sua mensagem final de encerramento para o paciente antes de concluir (a última mensagem deve ser da equipe).'
      );
      composerRef.current?.focus();
      return;
    }
    const resCheck = hasSubstantiveResolutionForCase(selected);
    if (!resCheck.resolved) {
      onToast(resCheck.reason);
      composerRef.current?.focus();
      return;
    }
    abortMapRef.current[selected.id]?.abort();
    updatePatient(selected.id, (p) => ({
      ...p,
      typing: false,
      atend: 'Resolvido',
      msgs: [
        ...p.msgs,
        {
          id: nextMsgId(),
          from: 'evt',
          text: 'Atendimento concluído · Caso resolvido.',
          t: nowTime(),
          ts: Date.now(),
        },
      ],
    }));
    signalDeptCompletion(selected.key);
    onToast('Atendimento concluído com sua mensagem final · Caso resolvido.');
  };

  const handleReopenConversation = () => {
    if (!selected) return;
    updatePatient(selected.id, (p) => ({
      ...p,
      atend: 'Em Atendimento',
      msgs: [
        ...p.msgs,
        {
          id: nextMsgId(),
          from: 'evt',
          text: 'Conversa reaberta pela colaboradora.',
          t: nowTime(),
        },
      ],
    }));
    onToast('Atendimento reaberto.');
  };

  const handleSyncChatWithCrm = (target: PatientCase, silent = false) => {
    const synced = syncPatientRecordWithCrm(target);
    const resolved = resolvePatientCrmState(synced);
    updatePatient(target.id, (p) => {
      const nextSynced = syncPatientRecordWithCrm(p);
      return {
        ...nextSynced,
        msgs: silent
          ? nextSynced.msgs
          : [
              ...nextSynced.msgs,
              {
                id: nextMsgId(),
                from: 'evt',
                text: `CRM sincronizado: ${resolved.pipeline} · ${resolved.stage}`,
                t: nowTime(),
                ts: Date.now(),
              },
            ],
      };
    });
    if (!resolved.awaitingScheduling && !synced.isMed) {
      onSyncConsultation?.(target.id, {
        dataBr: synced.data.replaceAll('-', '/'),
        hora: synced.hora,
        medico: synced.medico,
        status: synced.status,
        nome: synced.nome,
      });
    }
    if (!silent) {
      setExpandedOrcId(null);
      setEditContactOpen(false);
      onToast(`CRM sincronizado: ${synced.nome} (${resolved.pipeline} · ${resolved.stage}).`);
    }
  };

  const handleSendMessage = () => {
    if (!selected || !composer.trim() || isConversationClosed(selected.atend)) return;
    const raw = composer.trim();
    const shortcut = raw.startsWith('/') ? findShortcut(cfg.atalhos, raw) : undefined;
    const text = shortcut ? fillTemplate(shortcut.texto, selected) : raw;
    const cmd = shortcut ? normCmd(shortcut.cmd) : null;
    const opClosed = isOperatorClosingMessage(text, cmd);

    const lastPacMsg = [...selected.msgs].reverse().find((m) => m.from === 'pac');
    const scriptedDone =
      (selected.scriptIdx?.r ?? -1) >= Math.max(0, (selected.sc.replies?.length || 1) - 1);
    const pacAccepted = lastPacMsg
      ? (lastPacMsg.aiAnswered === true && Boolean(lastPacMsg.aiClosing)) ||
        (lastPacMsg.aiAnswered !== false && isPatientResolutionAck(lastPacMsg.text))
      : false;
    const conversationFinished =
      cmd === '/faltou' ||
      Boolean(selected.sc.silent && selected.opCount >= selected.sc.silent) ||
      (selected.opCount >= 1 &&
        Boolean(
          lastPacMsg &&
            (pacAccepted || (scriptedDone && !lastPacMsg.text.includes('?') && lastPacMsg.aiAnswered !== false))
        ));

    const newMsg = {
      id: nextMsgId(),
      from: 'op' as const,
      text,
      label: shortcut ? `Atalho ${shortcut.cmd}` : undefined,
      t: nowTime(),
      ts: Date.now(),
    };

    const candidateCase: PatientCase = {
      ...selected,
      opCount: selected.opCount + 1,
      msgs: [...selected.msgs, newMsg],
    };
    const resCheck = hasSubstantiveResolutionForCase(candidateCase, cmd);
    const immediateClose = cmd === '/faltou' || (opClosed && conversationFinished && resCheck.resolved);

    const nextCase: PatientCase = {
      ...candidateCase,
      typing: immediateClose ? false : selected.typing,
      status: cmd === '/confirmacao' ? 'Confirmada' : selected.status,
      atend: immediateClose ? 'Resolvido' : selected.atend,
      msgs: immediateClose
        ? [
            ...candidateCase.msgs,
            {
              id: nextMsgId(),
              from: 'evt',
              text: 'Atendimento concluído · Caso resolvido.',
              t: nowTime(),
              ts: Date.now(),
            },
          ]
        : candidateCase.msgs,
    };

    if (immediateClose) {
      abortMapRef.current[selected.id]?.abort();
    }
    updatePatient(selected.id, () => nextCase);
    setComposer('');
    onCoachSignal('sim-send');

    // Practice signal tracking for Trainee 3-day milestones
    if (cmd === '/importante' && selected.key === 'agendamento') onSignalPractice('d1_1');
    if (cmd === '/devido' && selected.key === 'reagendamento') onSignalPractice('d1_2');
    if (cmd === '/confirmacao' && selected.key === 'confirmacao') onSignalPractice('d2_0');
    if ((cmd === '/aguarde2' || cmd === '/faltou') && selected.key === 'andamento') {
      onSignalPractice('d2_1');
    }
    if (selected.key === 'medicos') onSignalPractice('d2_2');

    if (immediateClose) {
      signalDeptCompletion(selected.key);
      onToast('Atendimento concluído com sua mensagem final · Caso resolvido.');
      return;
    }

    void triggerPatientReply(nextCase);
  };

  const handleFireEvent = (target: PatientCase) => {
    const ev = CONFIRM_EVENTS[target.ev];
    if (!ev || target.key !== 'confirmacao') return;
    const { todaySl } = getTodayMeta();

    let nextCase: PatientCase = { ...target, ev: target.ev + 1, fase: ev.fase };
    const extraMsgs = [...target.msgs];

    if (ev.fase === 'confirmacao') {
      extraMsgs.push({
        id: nextMsgId(),
        from: 'sys',
        text: fillTemplate(cfg.templates.lembrete7h, target),
        d: todaySl,
        t: '07:00',
        ts: Date.now(),
      });
    } else if (ev.fase === 'pre') {
      extraMsgs.push({
        id: nextMsgId(),
        from: 'api',
        text: 'Diálogo API | Lembrete 2h iniciado por: Sistema',
        d: todaySl,
        t: nowTime(),
        ts: Date.now(),
      });
      extraMsgs.push({
        id: nextMsgId(),
        from: 'sys',
        text: fillTemplate(cfg.templates.lembrete2h, target),
        d: todaySl,
        t: nowTime(),
        ts: Date.now(),
      });
    } else if (ev.fase === 'acesso') {
      extraMsgs.push({
        id: nextMsgId(),
        from: 'api',
        text: 'Diálogo API | Lembrete 10m - Paciente iniciado por: Sistema',
        d: todaySl,
        t: nowTime(),
        ts: Date.now(),
      });
      extraMsgs.push({
        id: nextMsgId(),
        from: 'sys',
        text: fillTemplate(cfg.templates.acesso, target),
        d: todaySl,
        t: nowTime(),
        ts: Date.now(),
      });
      extraMsgs.push({
        id: nextMsgId(),
        from: 'evt',
        text: 'Confirmação concluída: chat transferido para "Em andamento"',
        t: nowTime(),
      });
      nextCase = {
        ...nextCase,
        key: 'andamento',
        dept: 'Consulta Médica - Em andamento',
        status: 'Aguardando',
        crm: 'Aguardando',
        opCount: 0,
        medMsgs: ['Estou finalizando a consulta anterior, entro em 5 minutos.'],
      };
      onToast(`${target.first} foi encaminhado para Em andamento.`);
    }

    nextCase.msgs = extraMsgs;
    updatePatient(target.id, () => nextCase);
    if (ev.fase === 'confirmacao') {
      void triggerPatientReply(nextCase);
    }
  };

  const handleFireAllConfirm = () => {
    const targets = allInDept.filter((p) => p.key === 'confirmacao');
    if (!targets.length) {
      onToast('Nenhum chat de Confirmação neste filtro.');
      return;
    }
    targets.forEach(handleFireEvent);
    onToast('Lembretes disparados para os chats de Confirmação.');
  };

  const handleAddNote = () => {
    if (!selected) return;
    const txt = noteText.trim();
    if (!txt && !pendingAudio && noteType === 'Nota') {
      onToast('Escreva a nota ou anexe um áudio.');
      return;
    }
    const note = {
      id: nextMsgId(),
      tipo: noteType,
      text: txt || (pendingAudio ? 'Nota de áudio' : ''),
      audio: pendingAudio?.url || null,
      t: nowTime(),
    };
    updatePatient(selected.id, (p) => ({ ...p, notas: [...p.notas, note] }));
    setNoteText('');
    setPendingAudio(null);
    if (selected.key === 'solicitacoes') onSignalPractice('d3_1');
    onToast('Nota interna adicionada.');
  };

  const handleChangeAtend = (nextAtend: AtendStatus) => {
    if (!selected) return;
    setAtendOpen(false);
    if (selected.atend !== nextAtend) {
      const closing = isConversationClosed(nextAtend);
      if (closing) {
        if (selected.opCount === 0) {
          onToast('Conduza toda a conversa com o paciente antes de encerrar o atendimento.');
          return;
        }
        const lastChatMsg = [...selected.msgs].reverse().find((m) => m.from !== 'evt');
        if (lastChatMsg?.from === 'pac') {
          onToast(
            'Envie sua mensagem final de encerramento para o paciente antes de concluir (a última mensagem deve ser da equipe).'
          );
          composerRef.current?.focus();
          return;
        }
        if (nextAtend === 'Resolvido') {
          const resCheck = hasSubstantiveResolutionForCase(selected);
          if (!resCheck.resolved) {
            onToast(resCheck.reason);
            composerRef.current?.focus();
            return;
          }
        }
        abortMapRef.current[selected.id]?.abort();
      }
      updatePatient(selected.id, (p) => ({
        ...p,
        typing: closing ? false : p.typing,
        atend: nextAtend,
        msgs: [
          ...p.msgs,
          {
            id: nextMsgId(),
            from: 'evt',
            text: closing
              ? `Status: ${nextAtend} · Conversa encerrada.`
              : `Status do atendimento: ${p.atend} → ${nextAtend}`,
            t: nowTime(),
            ts: closing ? Date.now() : undefined,
          },
        ],
      }));
      if (closing) {
        signalDeptCompletion(selected.key);
      }
      if (ATEND_TAB[nextAtend] !== ATEND_TAB[selected.atend]) {
        const labels = {
          abertos: 'Em atendimento',
          aguardando: 'Aguardando',
          finalizados: 'Finalizados',
        };
        onToast(
          closing
            ? 'Atendimento concluído com sua mensagem final · Caso resolvido.'
            : `Chat movido para "${labels[ATEND_TAB[nextAtend]]}".`
        );
      }
    }
  };

  const handleForwardDept = (nextDept: string) => {
    if (!selected) return;
    setDeptOpen(false);
    if (selected.dept !== nextDept) {
      const nextAssignee = getDepartmentAssignees(
        nextDept,
        cfg,
        activeOperatorName
      ).defaultAssignee;
      setAssignedByPatient((prev) => ({ ...prev, [selected.id]: nextAssignee }));
      updatePatient(selected.id, (p) => ({
        ...p,
        dept: nextDept,
        msgs: [
          ...p.msgs,
          {
            id: nextMsgId(),
            from: 'evt',
            text: `Chat encaminhado de "${p.dept}" para "${nextDept}" (Responsável: ${nextAssignee})`,
            t: nowTime(),
          },
        ],
      }));
      if (selected.key === 'agendamento' && deptKey(nextDept) === 'confirmacao') {
        onSignalPractice('d1_1');
      }
      onToast(`Chat encaminhado para ${nextDept} · Responsável: ${nextAssignee}.`);
    }
  };

  const handleForwardResource = (
    text: string,
    label: string,
    patientPatch?: Partial<PatientCase>
  ) => {
    if (!selected) return;
    const newMsg = {
      id: nextMsgId(),
      from: 'op' as const,
      text,
      label,
      t: nowTime(),
      ts: Date.now(),
    };
    const nextCase: PatientCase = {
      ...selected,
      ...(patientPatch || {}),
      opCount: selected.opCount + 1,
      msgs: [...selected.msgs, newMsg],
    };
    updatePatient(selected.id, () => nextCase);
    onToast(`${label} encaminhado no chat de ${selected.first}.`);
    if (!isConversationClosed(selected.atend)) {
      void triggerPatientReply(nextCase);
    }
  };

  const handleRescheduleSelected = (payload: {
    dateKey: string;
    dataBr: string;
    hora: string;
    medico: string;
    sendToChat: boolean;
    mode?: 'new' | 'reschedule';
    pagamento?: 'sem_pagamento' | 'pago';
    tipo?: string;
    anamnese?: string;
    idioma?: string;
    pacienteNome?: string;
    pacienteEmail?: string;
    pacienteCpf?: string;
  }) => {
    if (!selected) return;
    const isNew = payload.mode === 'new';
    const nextStatus = isNew ? 'Aguardando consulta' : 'Reagendada';
    const nextPayment: 'Gratuita' | 'Paga' =
      payload.pagamento === 'sem_pagamento'
        ? 'Gratuita'
        : isNew
          ? 'Paga'
          : selected.paymentStatus || 'Paga';
    const dataDash = payload.dataBr.replaceAll('/', '-');
    const nextNome = payload.pacienteNome?.trim() || selected.nome;
    const nextFirst = nextNome.split(' ')[0] || selected.first;
    const nextEmail = payload.pacienteEmail?.trim() || selected.email;
    const nextTipo = payload.tipo || selected.tipo;
    const extraMsgs = [
      ...selected.msgs,
      {
        id: nextMsgId(),
        from: 'evt' as const,
        text: `${isNew ? 'Consulta agendada' : 'Reagendamento'}: ${payload.dataBr} às ${payload.hora} · ${payload.medico}`,
        t: nowTime(),
        ts: Date.now(),
      },
    ];
    if (payload.sendToChat) {
      extraMsgs.push({
        id: nextMsgId(),
        from: 'op' as const,
        label: isNew ? 'Agendamento confirmado' : 'Reagendamento confirmado',
        text: buildScheduledPatientChatMessage({
          proc: selected.proc,
          firstName: nextFirst,
          dataBr: payload.dataBr,
          hora: payload.hora,
          medico: payload.medico,
          isNew,
          tipo: nextTipo,
          link: selected.link,
        }),
        t: nowTime(),
        ts: Date.now(),
      });
    }
    const shouldArchiveOld =
      isNew &&
      selected.status &&
      selected.status !== 'Aguardando agendamento' &&
      selected.status !== 'Pendente' &&
      selected.status !== 'Aguardando consulta' &&
      selected.data !== 'Aguardando agendamento';
    const nextHist = shouldArchiveOld
      ? {
          ...selected.hist,
          consultas: [
            {
              num: `#${284500 + selected.k}`,
              data: selected.data.replaceAll('-', '/'),
              tipo: selected.tipo,
              medico: selected.medico,
              obs: `Consulta anterior (${selected.status}) às ${selected.hora}.`,
            },
            ...selected.hist.consultas,
          ],
        }
      : selected.hist;

    const nextCase: PatientCase = {
      ...selected,
      nome: nextNome,
      first: nextFirst,
      email: nextEmail,
      tipo: nextTipo,
      data: dataDash,
      hora: payload.hora,
      medico: payload.medico,
      status: nextStatus,
      manualScheduled: true,
      paymentStatus: nextPayment,
      pipeline: 'Consulta Médica',
      crm: 'Agendamento Feito',
      hist: nextHist,
      opCount: payload.sendToChat ? selected.opCount + 1 : selected.opCount,
      msgs: extraMsgs,
    };
    updatePatient(selected.id, () => nextCase);
    onSyncConsultation?.(selected.id, {
      dateKey: payload.dateKey,
      dataBr: payload.dataBr,
      hora: payload.hora,
      medico: payload.medico,
      status: nextStatus,
      nome: nextNome,
      proc: selected.proc,
      tipo: nextTipo,
    });
    onSignalPractice(isNew ? 'd1_1' : 'd1_2');
    onToast(
      payload.sendToChat
        ? `Consulta salva no CRM e encaminhada ao chat (${payload.dataBr} às ${payload.hora}).`
        : `Consulta salva no CRM (${payload.dataBr} às ${payload.hora}).`
    );
    if (payload.sendToChat && !isConversationClosed(selected.atend)) {
      void triggerPatientReply(nextCase);
    }
  };

  const handleChangeDoctorSelected = (medico: string, sendToChat: boolean) => {
    if (!selected) return;
    const extraMsgs = [
      ...selected.msgs,
      {
        id: nextMsgId(),
        from: 'evt' as const,
        text: `Médico alterado para ${medico}`,
        t: nowTime(),
      },
    ];
    if (sendToChat) {
      extraMsgs.push({
        id: nextMsgId(),
        from: 'op' as const,
        label: 'Alteração de médico',
        text: `Informamos que sua consulta foi atualizada para atendimento com ${medico}, mantendo o mesmo dia e horário (${selected.data.replaceAll('-', '/')} às ${selected.hora}).`,
        t: nowTime(),
        ts: Date.now(),
      });
    }
    const nextCase: PatientCase = {
      ...selected,
      medico,
      opCount: sendToChat ? selected.opCount + 1 : selected.opCount,
      msgs: extraMsgs,
    };
    updatePatient(selected.id, () => nextCase);
    onSyncConsultation?.(selected.id, { medico });
    onToast(`Médico atualizado para ${medico}.`);
  };

  const handleChangeConsultationStatus = (nextStatus: string, sendToChat?: boolean) => {
    if (!selected) return;
    const extraMsgs = [
      ...selected.msgs,
      {
        id: nextMsgId(),
        from: 'evt' as const,
        text: `Status da consulta alterado para "${nextStatus}"`,
        t: nowTime(),
      },
    ];
    if (sendToChat && nextStatus === 'Confirmada') {
      extraMsgs.push({
        id: nextMsgId(),
        from: 'op' as const,
        label: 'Agendamento confirmado',
        text: `Sua consulta de ${selected.data.replaceAll('-', '/')} às ${selected.hora} com ${selected.medico} está confirmada! 10 minutos antes enviaremos o link de acesso.`,
        t: nowTime(),
        ts: Date.now(),
      });
      if (selected.key === 'confirmacao') onSignalPractice('d2_0');
    }
    updatePatient(selected.id, (p) => ({
      ...p,
      status: nextStatus,
      opCount: sendToChat && nextStatus === 'Confirmada' ? p.opCount + 1 : p.opCount,
      msgs: extraMsgs,
    }));
    onSyncConsultation?.(selected.id, { status: nextStatus });
    onToast(`Status da consulta atualizado para ${nextStatus}.`);
  };

  const handleAddNoteFromModal = (text: string, tipo = 'Nota') => {
    if (!selected || !text.trim()) return;
    updatePatient(selected.id, (p) => ({
      ...p,
      notas: [...p.notas, { id: nextMsgId(), tipo, text: text.trim(), t: nowTime() }],
    }));
    onToast('Nota adicionada no atendimento.');
  };

  const handleSubmitInternalNote = (text: string) => {
    if (!selected || !text.trim()) return;
    const clean = text.trim();
    updatePatient(selected.id, (p) => ({
      ...p,
      notas: [...p.notas, { id: nextMsgId(), tipo: 'Nota', text: clean, t: nowTime() }],
      msgs: [
        ...p.msgs,
        {
          id: nextMsgId(),
          from: 'evt',
          label: 'Nota interna',
          text: clean,
          t: nowTime(),
        },
      ],
    }));
    if (selected.key === 'solicitacoes') onSignalPractice('d3_1');
    onToast('Nota interna registrada no atendimento.');
  };

  const applySchedulePreset = (preset: '15m' | '2h' | 'tomorrow') => {
    const d = new Date();
    if (preset === '15m') {
      d.setMinutes(d.getMinutes() + 15);
    } else if (preset === '2h') {
      d.setHours(d.getHours() + 2);
    } else {
      d.setDate(d.getDate() + 1);
      d.setHours(8, 0, 0, 0);
    }
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    setScheduleDate(`${y}-${m}-${day}`);
    setScheduleTime(`${hh}:${mm}`);
  };

  const handleScheduleMessage = () => {
    if (!selected) return;
    const clean = scheduleText.trim();
    if (!clean) {
      onToast('Escreva a mensagem que deseja agendar.');
      return;
    }
    if (!scheduleDate || !scheduleTime) {
      onToast('Escolha a data e o horário do envio.');
      return;
    }
    const [yy, mm, dd] = scheduleDate.split('-');
    const dateBr = dd && mm && yy ? `${dd}/${mm}/${yy}` : scheduleDate;
    const item = {
      id: nextMsgId(),
      date: scheduleDate,
      dateBr,
      time: scheduleTime,
      text: clean,
    };
    setScheduledMsgs((prev) => ({
      ...prev,
      [selected.id]: [...(prev[selected.id] || []), item],
    }));
    updatePatient(selected.id, (p) => ({
      ...p,
      msgs: [
        ...p.msgs,
        {
          id: nextMsgId(),
          from: 'evt',
          label: 'Mensagem agendada',
          text: `Envio agendado para ${dateBr} às ${scheduleTime}: "${clean}"`,
          t: nowTime(),
        },
      ],
    }));
    if (composer.trim() === clean) setComposer('');
    setScheduleText('');
    setScheduleMenuOpen(false);
    onToast(`Mensagem agendada para ${dateBr} às ${scheduleTime}.`);
  };

  const handleSendScheduledNow = (itemId: string) => {
    if (!selected) return;
    const list = scheduledMsgs[selected.id] || [];
    const target = list.find((s) => s.id === itemId);
    if (!target) return;
    setScheduledMsgs((prev) => ({
      ...prev,
      [selected.id]: (prev[selected.id] || []).filter((s) => s.id !== itemId),
    }));
    handleForwardResource(target.text, 'Mensagem agendada enviada');
  };

  const handleCancelScheduled = (itemId: string) => {
    if (!selected) return;
    setScheduledMsgs((prev) => ({
      ...prev,
      [selected.id]: (prev[selected.id] || []).filter((s) => s.id !== itemId),
    }));
    onToast('Agendamento de mensagem cancelado.');
  };

  const handleResetAllFromSim = () => {
    Object.values(abortMapRef.current).forEach((c) => c.abort());
    abortMapRef.current = {};
    setEvalFeedback(null);
    setEvalResultDetail(null);
    setAssignedByPatient({});
    setScheduledMsgs({});
    setExtraOrcamentos({});
    setAllowEmptyState(false);
    onResetSim();
  };

  const handleResetCurrentChat = () => {
    if (!selected || !onResetSingleSim) return;
    abortMapRef.current[selected.id]?.abort();
    delete abortMapRef.current[selected.id];
    setEvalFeedback(null);
    setEvalResultDetail(null);
    onResetSingleSim(selected.id);
  };

  const handleRaiseGrade = async () => {
    if (!selected || !isAdmin || gradingLoading) return;
    const hasReply = getCollaboratorOpMessages(selected.msgs).length > 0;
    if (!hasReply) {
      onToast('Responda ao atendimento antes de levantar a nota (avaliamos somente os chats respondidos).');
      return;
    }
    const tester = activeOperatorName || assignedAgent || 'ADM';
    setGradingLoading(true);
    try {
      const result = aiConfigured
        ? await evaluateSimulationCaseWithAI(selected, activeOperatorName, tester, cfg.roteiroCustom)
        : evaluateSimulationCase(selected, activeOperatorName, tester);
      setEvalResultDetail(result);
      const speedLabel = formatResponseTime(result.avgResponseSec);
      const finalLabel = formatResponseTime(result.resolutionTimeSec);
      setEvalFeedback(
        `Nota levantada (${result.score}/100 · ${result.approved ? 'Aprovado no caso' : 'Precisa ajustar'}) · Resp. média: ${speedLabel} · Finalização: ${finalLabel}`
      );
      onEvaluateSimulation?.(result);
      onCaseEvaluated?.(result.approved);
      onToast(`Nota levantada: ${result.score}/100 (${tester}).`);
    } finally {
      setGradingLoading(false);
    }
  };

  const handleComposerKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (showSuggestions && matchingShortcuts.length > 0) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        setSuggIdx(
          (prev) => (prev + (e.key === 'ArrowDown' ? 1 : -1) + matchingShortcuts.length) % matchingShortcuts.length
        );
        return;
      }
      if (e.key === 'Tab' || e.key === 'Enter') {
        const chosen = matchingShortcuts[suggIdx] || matchingShortcuts[0];
        if (chosen && !cmdIs(composer, chosen.cmd)) {
          e.preventDefault();
          setComposer(chosen.cmd);
          return;
        }
      }
      if (e.key === 'Escape') {
        setComposer((c) => c + ' ');
        return;
      }
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const countForDeptOption = (opt: string) =>
    opt === 'Todos'
      ? accessiblePatients.length
      : accessiblePatients.filter((p) => deptKey(p.dept) === deptKey(opt)).length;

  const markedCoachDepts = new Set<string>();
  const nextConfirmEvent = selected ? CONFIRM_EVENTS[selected.ev] : undefined;

  const getPatientUnreadCount = (p: PatientCase): number => {
    if (!p.unread) return 0;
    let count = 0;
    for (let i = p.msgs.length - 1; i >= 0; i--) {
      if (p.msgs[i].from === 'op') break;
      if (p.msgs[i].from === 'pac') count++;
    }
    return Math.max(1, count);
  };

  const unreadCount = accessiblePatients.reduce((acc, p) => acc + getPatientUnreadCount(p), 0);

  const getChatStatusBadgeStyle = (atend: AtendStatus, idx: number) => {
    if (atend === 'Resolvido' || atend === 'Fechado') {
      return 'bg-[#dcfce7] text-[#15803d] border border-[#bbf7d0] dark:bg-[#0d2e20] dark:text-[#34d399] dark:border-[#1b5e3f]';
    }
    if (atend === 'Aguardando') {
      return 'bg-[#fef3c7] text-[#b45309] border border-[#fde68a] dark:bg-[#2b2009] dark:text-[#eab308] dark:border-[#664912]';
    }
    if (idx % 3 === 2 && atend === 'Aberto') {
      return 'bg-[var(--surface)] text-[var(--muted)] border border-[var(--line)]';
    }
    return 'bg-[#e0f2fe] text-[#0369a1] border border-[#bae6fd] dark:bg-[#092930] dark:text-[#22d3ee] dark:border-[#134e5a]';
  };

  const getChatStatusLabel = (atend: AtendStatus, idx: number) => {
    if (atend === 'Aberto' && idx % 3 === 2) return 'Aberto Pelo Clico';
    return atend;
  };

  const wrapComposerFormat = (marker: string) => {
    const el = composerRef.current;
    if (!el) {
      setComposer((c) => `${c}${marker}texto${marker}`);
      return;
    }
    const start = el.selectionStart ?? composer.length;
    const end = el.selectionEnd ?? composer.length;
    const selectedText = composer.slice(start, end) || 'texto';
    const next = `${composer.slice(0, start)}${marker}${selectedText}${marker}${composer.slice(end)}`;
    setComposer(next);
    window.requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + marker.length, start + marker.length + selectedText.length);
    });
  };

  const getDialogPreviewText = (title: string, p: PatientCase): string => {
    const l = buildConsultationLinks(p.proc);
    if (title === 'Pix pagamento consulta - SEM CPF') {
      return `Olá, ${p.first}! Segue a chave Pix ClickCannabis (R$ 50,00 — Split padrão: R$ 45,00 Médico + R$ 5,00 Click):\npix@clickcannabis.com.br\nPor favor, envie o comprovante aqui no chat assim que concluir.`;
    }
    if (title === 'Mensagem Direta | Link Anamnese') {
      return `Olá, ${p.first}! Para agilizar seu atendimento com ${p.medico}, preencha sua anamnese antes da consulta:\n${l.anamnese}`;
    }
    if (title === 'Cobrança Agendamento - Sugerir horário') {
      return `Olá, ${p.first}! Vi que sua consulta ainda está aguardando horário. Tenho horários disponíveis hoje com ${p.medico}. Qual horário prefere?`;
    }
    if (title === 'API | Anamnese não respondida') {
      return `Olá, ${p.first}! Ainda não identificamos o preenchimento da sua anamnese para a consulta de ${p.data.replaceAll('-', '/')} às ${p.hora}. Preencha por aqui:\n${l.anamnese}`;
    }
    if (title === 'API | Prescrição Medica - Envio de Receita') {
      return `Olá, ${p.first}! Sua prescrição médica já foi liberada por ${p.medico}. Acesse sua receita e orçamento pelo link seguro:\n${l.consulta}`;
    }
    if (title === 'Mensagem Direta | Confirmação de Agendamento Consulta') {
      return `Olá, ${p.first}! Sua consulta médica com ${p.medico} está confirmada para ${p.data.replaceAll('-', '/')} às ${p.hora}. Qualquer dúvida estamos à disposição!`;
    }
    if (title === 'Consulta Médica | Solicitar review da consulta') {
      return `Olá, ${p.first}! Como foi sua experiência na consulta com ${p.medico}? Sua avaliação é muito importante para continuarmos cuidando de você!`;
    }
    if (title === 'API | Lembrete 10m - Paciente') {
      return `Olá, ${p.first}! Faltam 10 minutos para sua consulta com ${p.medico}. Acesse a sala oficial pelo link:\n${l.consulta}`;
    }
    if (title === 'INICIAL - Solicitação de Contato') {
      return `Olá, ${p.first}! Estamos tentando contato para dar continuidade ao seu atendimento na ClickCannabis. Responda esta mensagem para retomarmos por aqui!`;
    }
    return `Olá, ${p.first}! Seguimos com seu atendimento por aqui.`;
  };

  const applyFavoriteDialog = (title: string) => {
    if (!selected) return;
    if (title === 'PAUSAR REMARKETING' || title === 'Pausar Remarketing') {
      updatePatient(selected.id, (p) => ({
        ...p,
        msgs: [
          ...p.msgs,
          {
            id: nextMsgId(),
            from: 'evt',
            text: `Diálogo "${title}" executado para ${selected.first}. Remarketing pausado.`,
            t: nowTime(),
          },
        ],
      }));
      onToast(`${title} aplicado no contato.`);
      return;
    }
    if (title === 'Pix pagamento consulta - SEM CPF') {
      handleForwardResource(getDialogPreviewText(title, selected), 'Pix pagamento consulta');
      return;
    }
    if (title === 'Mensagem Direta | Link Anamnese') {
      handleForwardResource(getDialogPreviewText(title, selected), 'Link Anamnese');
      return;
    }
    if (title === 'Cobrança Agendamento - Sugerir horário') {
      handleForwardResource(getDialogPreviewText(title, selected), 'Sugestão de horário');
      return;
    }
    if (title === 'Solicitação de contato pipeline') {
      updatePatient(selected.id, (p) => ({
        ...p,
        msgs: [
          ...p.msgs,
          {
            id: nextMsgId(),
            from: 'api',
            text: `Diálogo "Solicitação de contato pipeline" acionado por: ${
              isUnassigned ? activeOperatorName || 'Equipe' : assignedAgent
            }`,
            t: nowTime(),
          },
        ],
      }));
      onToast('Solicitação registrada no pipeline.');
      return;
    }
    if (title === 'API | Anamnese não respondida') {
      handleForwardResource(getDialogPreviewText(title, selected), 'API | Anamnese não respondida');
      return;
    }
    if (title === 'API | Prescrição Medica - Envio de Receita') {
      handleForwardResource(getDialogPreviewText(title, selected), 'Envio de Receita');
      return;
    }
    if (title === 'Mensagem Direta | Confirmação de Agendamento Consulta') {
      onSyncConsultation?.(selected.id, { status: 'Confirmada' });
      handleForwardResource(
        getDialogPreviewText(title, selected),
        'Confirmação de Agendamento',
        { status: 'Confirmada' }
      );
      return;
    }
    if (title === 'Consulta Médica | Solicitar review da consulta') {
      handleForwardResource(
        getDialogPreviewText(title, selected),
        'Solicitar review da consulta'
      );
      return;
    }
    if (title === 'API | Lembrete 10m - Paciente') {
      handleForwardResource(getDialogPreviewText(title, selected), 'Lembrete 10m - Paciente');
      return;
    }
    if (title === 'INICIAL - Solicitação de Contato') {
      handleForwardResource(getDialogPreviewText(title, selected), 'INICIAL - Solicitação de Contato');
    }
  };

  const activeFiltersList: Array<{ key: string; label: string; clear: () => void }> = [];
  if (deptFilter !== 'Todos') {
    activeFiltersList.push({
      key: 'dept',
      label: shortDept(deptFilter),
      clear: () => setDeptFilter('Todos'),
    });
  }
  if (tagFilter !== 'Todas') {
    activeFiltersList.push({
      key: 'tag',
      label: tagFilter,
      clear: () => setTagFilter('Todas'),
    });
  }
  if (quickIconFilter !== 'all') {
    const mapLabel: Record<string, string> = {
      unread: 'Mensagens não lidas',
      star: 'Favoritas',
      flag: 'Aguardando',
      today: 'Pacientes hoje',
    };
    activeFiltersList.push({
      key: 'icon',
      label: mapLabel[quickIconFilter] || quickIconFilter,
      clear: () => setQuickIconFilter('all'),
    });
  }

  const displayedMsgs = selected
    ? chatSearchQuery.trim()
      ? selected.msgs.filter((m) =>
          m.text.toLowerCase().includes(chatSearchQuery.trim().toLowerCase())
        )
      : selected.msgs
    : [];

  return (
    <div className="max-w-[1560px] mx-auto">
      <div className="clickchat-shell rounded-2xl border border-[var(--line)] bg-[var(--surface)] overflow-hidden shadow-xs flex flex-col">
        {/* ClickChat Top Header Bar */}
        <header className="px-4 py-2 border-b border-[var(--line)] bg-[var(--surface)] dark:bg-[#080a09] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 sm:gap-4 flex-wrap">
            <div className="flex items-center gap-2 pr-1">
              <div className="h-8 w-8 rounded-lg bg-[#0d3b22] text-white grid place-items-center font-black text-sm shadow-xs">
                C
              </div>
              <span className="text-xs font-bold tracking-tight hidden sm:inline text-[var(--ink)]">
                ClickChat
              </span>
            </div>

            <nav className="flex items-center gap-1 flex-wrap text-xs" aria-label="Abas do ClickChat">
              {(
                [
                  ['home', 'Home'],
                  ['chat', 'Chat'],
                  ['contatos', 'Contatos'],
                  ['followup', 'Follow-up'],
                  ['arquivos', 'Arquivos'],
                  ['respostas', 'Respostas Rápidas'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setChatTopTab(key)}
                  className={`px-3 py-1.5 rounded-lg font-medium transition-colors whitespace-nowrap ${
                    chatTopTab === key
                      ? 'bg-[var(--surface-2)] text-[var(--ink)] font-semibold border border-[var(--line)] shadow-2xs'
                      : 'text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-2)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#16834a] text-white px-3 py-1 text-xs font-semibold shadow-2xs whitespace-nowrap">
              <BookOpen className="h-3.5 w-3.5" />
              <span>Roteiro Padrão</span>
            </span>

            <button
              type="button"
              onClick={() => {
                setQuickIconFilter((f) => (f === 'unread' ? 'all' : 'unread'));
                setChatTopTab('chat');
              }}
              aria-label="Mensagens não lidas"
              title="Mensagens não lidas"
              className="relative h-8 w-8 rounded-full border border-[var(--line)] bg-[var(--surface)] grid place-items-center text-[var(--muted)] hover:text-[var(--ink)]"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-[#16834a] text-white text-[9px] font-bold grid place-items-center">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              data-coach="crm-btn"
              onClick={() => onGoView('crm')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-2.5 py-1.5 text-xs font-semibold hover:border-[var(--accent)] whitespace-nowrap"
            >
              <Columns3 className="h-3.5 w-3.5 text-[var(--accent)]" />
              <span className="hidden md:inline">CRM</span>
            </button>

            <button
              type="button"
              onClick={() => onGoView('subsetores')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-2.5 py-1.5 text-xs font-semibold hover:border-[var(--accent)] whitespace-nowrap"
            >
              <ListChecks className="h-3.5 w-3.5 text-[var(--accent)]" />
              <span className="hidden md:inline">Passo a passo</span>
            </button>

            <button
              type="button"
              onClick={handleResetAllFromSim}
              title="Resetar todas as simulações para o início"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-2.5 py-1.5 text-xs font-semibold text-[var(--danger)] hover:border-[var(--danger)] whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Resetar simulações</span>
            </button>

            <div
              title={`Operadora: ${assignedAgent}`}
              className="h-8 w-8 rounded-full bg-[#0d3b22] text-white font-bold text-xs grid place-items-center shrink-0"
            >
              {initials(assignedAgent)}
            </div>
          </div>
        </header>

        {/* Main 5-Region ClickChat Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-[auto_auto_minmax(0,1fr)_auto] lg:h-[min(760px,calc(100vh-156px))] min-h-[420px] lg:min-h-[440px] divide-y lg:divide-y-0 lg:divide-x divide-[var(--line)]">
          {/* Coluna 0: Filtros */}
          <aside
            className={`bg-[var(--surface)] flex flex-col min-h-0 transition-all ${
              filtersOpen ? 'lg:w-[210px]' : 'lg:w-[50px]'
            }`}
          >
            <div className="px-3.5 py-3 border-b border-[var(--line)] flex items-center justify-between gap-2 shrink-0">
              {filtersOpen && <strong className="text-sm font-bold text-[var(--ink)]">Filtros</strong>}
              <button
                type="button"
                onClick={() => setFiltersOpen((o) => !o)}
                title={filtersOpen ? 'Recolher filtros' : 'Expandir filtros'}
                aria-label={filtersOpen ? 'Recolher filtros' : 'Expandir filtros'}
                className="h-7 w-7 rounded-lg border border-[var(--line)] grid place-items-center text-[var(--muted)] hover:text-[var(--ink)] mx-auto lg:mx-0"
              >
                {filtersOpen ? (
                  <PanelLeftClose className="h-3.5 w-3.5" />
                ) : (
                  <PanelLeftOpen className="h-3.5 w-3.5" />
                )}
              </button>
            </div>

            {filtersOpen ? (
              <div className="flex-1 overflow-y-auto divide-y divide-[var(--line)] text-xs">
                {/* Todas */}
                <button
                  type="button"
                  onClick={() => {
                    setDeptFilter('Todos');
                    setTagFilter('Todas');
                    setQuickIconFilter('all');
                    setStatusMode('all');
                    setAllowEmptyState(false);
                  }}
                  className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left transition-colors ${
                    deptFilter === 'Todos' && tagFilter === 'Todas'
                      ? 'bg-[var(--surface-2)] font-semibold text-[var(--ink)]'
                      : 'text-[var(--muted)] hover:bg-[var(--surface-2)]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <Inbox className="h-3.5 w-3.5" />
                    Todas
                  </span>
                  <span className="text-[11px] font-mono-num text-[var(--muted)]">
                    {patients.length}
                  </span>
                </button>

                {/* Departamentos (holds #dd-btn and data-coach="dd-..." for tours!) */}
                <div className="py-1">
                  <div className="w-full px-3.5 py-2 flex items-center justify-between gap-1 hover:bg-[var(--surface-2)]">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenAccordion((prev) =>
                          prev === 'departamentos' ? null : 'departamentos'
                        )
                      }
                      className="flex-1 flex items-center justify-between text-left font-medium text-[var(--ink)]"
                    >
                      <span>Departamentos</span>
                      {deptFilter !== 'Todos' && (
                        <span className="h-4 min-w-[16px] px-1 rounded-full bg-[var(--surface-2)] border border-[var(--line)] text-[10px] font-bold grid place-items-center text-[var(--ink)]">
                          1
                        </span>
                      )}
                    </button>
                    {deptFilter !== 'Todos' && (
                      <button
                        type="button"
                        aria-label="Limpar filtro de departamento"
                        onClick={() => setDeptFilter('Todos')}
                        className="h-4 w-4 rounded-full border border-[var(--line)] grid place-items-center text-[var(--muted)] hover:text-[var(--ink)]"
                      >
                        <X className="h-2.5 w-2.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label="Alternar departamentos"
                      onClick={() =>
                        setOpenAccordion((prev) =>
                          prev === 'departamentos' ? null : 'departamentos'
                        )
                      }
                      className="text-[var(--muted)] pl-0.5"
                    >
                      {openAccordion === 'departamentos' ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                  {openAccordion === 'departamentos' && (
                    <div className="px-2.5 pb-2.5 space-y-1.5 relative">
                      <button
                        type="button"
                        id="dd-btn"
                        onClick={() => setDdOpen((o) => !o)}
                        aria-haspopup="listbox"
                        aria-expanded={ddOpen}
                        className="w-full flex items-center justify-between gap-2 rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-2.5 py-1.5 text-[11px] font-semibold hover:border-[var(--accent)] text-left"
                      >
                        <span className="truncate">{deptFilter}</span>
                        <ChevronDown className="h-3 w-3 shrink-0" />
                      </button>

                      {!reciclagemUnlocked && (
                        <button
                          type="button"
                          onClick={() =>
                            onToast(
                              'Os Simulados Difíceis (Reciclagem) estão bloqueados com cadeado. Libere na aba Reciclagem (Veteranas).'
                            )
                          }
                          className="w-full flex items-center justify-between gap-1.5 rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-1.5 text-[10px] font-bold text-amber-700 dark:text-amber-300 text-left"
                        >
                          <span className="inline-flex items-center gap-1.5 truncate">
                            <Lock className="h-3 w-3 shrink-0" />
                            <span className="truncate">Reciclagem · Casos Difíceis</span>
                          </span>
                          <span className="shrink-0 uppercase tracking-wide">Bloqueado</span>
                        </button>
                      )}

                      {ddOpen && (
                        <div
                          role="listbox"
                          className="absolute left-2.5 right-2.5 top-10 rounded-xl border border-[var(--line)] bg-[var(--surface)] shadow-xl p-1 z-30 max-h-64 overflow-y-auto"
                        >
                          {cfg.filtroDepartamentos
                            .filter((opt) => deptKey(opt) !== 'solicitacoes')
                            .map((opt) => {
                            const k = deptKey(opt);
                            const isLockedDept = k === 'reciclagem_hard' && !reciclagemUnlocked;
                            const coachAttr = !markedCoachDepts.has(k) ? `dd-${k}` : undefined;
                            markedCoachDepts.add(k);
                            return (
                              <button
                                key={opt}
                                type="button"
                                role="option"
                                aria-selected={opt === deptFilter}
                                data-coach={coachAttr}
                                onClick={() => {
                                  if (isLockedDept) {
                                    setDdOpen(false);
                                    onToast(
                                      'Simulados Difíceis bloqueados com cadeado. Aguarde a liberação pela Administração.'
                                    );
                                    return;
                                  }
                                  setDeptFilter(opt);
                                  setDdOpen(false);
                                  setAllowEmptyState(false);
                                }}
                                className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-[11px] text-left ${
                                  isLockedDept
                                    ? 'opacity-70 bg-amber-500/5 text-[var(--muted)] hover:bg-amber-500/10'
                                    : opt === deptFilter
                                      ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-bold'
                                      : 'hover:bg-[var(--surface-2)]'
                                }`}
                              >
                                <span className="truncate flex items-center gap-1.5">
                                  {isLockedDept && (
                                    <Lock className="h-3 w-3 text-amber-600 dark:text-amber-400 shrink-0" />
                                  )}
                                  <span className="truncate">{opt}</span>
                                </span>
                                <span className="text-[var(--muted)] tabular-nums shrink-0">
                                  {isLockedDept ? 'Bloqueado' : countForDeptOption(opt)}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Usuários */}
                <div className="py-1">
                  <button
                    type="button"
                    onClick={() =>
                      setOpenAccordion((prev) => (prev === 'usuarios' ? null : 'usuarios'))
                    }
                    className="w-full px-3.5 py-2.5 flex items-center justify-between text-left font-medium text-[var(--ink)] hover:bg-[var(--surface-2)]"
                  >
                    <span>Usuários</span>
                    {openAccordion === 'usuarios' ? (
                      <ChevronUp className="h-3.5 w-3.5 text-[var(--muted)]" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 text-[var(--muted)]" />
                    )}
                  </button>
                  {openAccordion === 'usuarios' && (
                    <div className="px-3 pb-2 space-y-1 text-[11px] text-[var(--muted)]">
                      {['Todas atendentes', 'Stephanye', 'Andreia', 'Iris', 'Katlen'].map((u) => (
                        <button
                          key={u}
                          type="button"
                          onClick={() => onToast(`Visualizando fila de: ${u}`)}
                          className="w-full text-left px-2 py-1 rounded-md hover:bg-[var(--surface-2)] hover:text-[var(--ink)] flex items-center gap-1.5"
                        >
                          <UserCheck className="h-3 w-3 text-[var(--accent)]" />
                          <span>{u}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Filtros salvos */}
                <div className="py-1">
                  <button
                    type="button"
                    onClick={() =>
                      setOpenAccordion((prev) => (prev === 'salvos' ? null : 'salvos'))
                    }
                    className="w-full px-3.5 py-2.5 flex items-center justify-between text-left font-medium text-[var(--ink)] hover:bg-[var(--surface-2)]"
                  >
                    <span>Filtros salvos</span>
                    {openAccordion === 'salvos' ? (
                      <ChevronUp className="h-3.5 w-3.5 text-[var(--muted)]" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 text-[var(--muted)]" />
                    )}
                  </button>
                  {openAccordion === 'salvos' && (
                    <div className="px-3 pb-2 space-y-1 text-[11px]">
                      <button
                        type="button"
                        onClick={() => {
                          setStatusMode('tab');
                          setListTab('aguardando');
                        }}
                        className="w-full text-left px-2 py-1 rounded-md hover:bg-[var(--surface-2)] text-[var(--muted)] hover:text-[var(--ink)]"
                      >
                        Aguardando resposta
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDeptFilter('Consulta Médica - Confirmação');
                          setStatusMode('all');
                        }}
                        className="w-full text-left px-2 py-1 rounded-md hover:bg-[var(--surface-2)] text-[var(--muted)] hover:text-[var(--ink)]"
                      >
                        Confirmação do dia
                      </button>
                    </div>
                  )}
                </div>

                {/* Tags */}
                <div className="py-1">
                  <button
                    type="button"
                    onClick={() => setOpenAccordion((prev) => (prev === 'tags' ? null : 'tags'))}
                    className="w-full px-3.5 py-2.5 flex items-center justify-between text-left font-medium text-[var(--ink)] hover:bg-[var(--surface-2)]"
                  >
                    <span>Tags</span>
                    {openAccordion === 'tags' ? (
                      <ChevronUp className="h-3.5 w-3.5 text-[var(--muted)]" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 text-[var(--muted)]" />
                    )}
                  </button>
                  {openAccordion === 'tags' && (
                    <div className="px-3 pb-2 flex flex-wrap gap-1">
                      {[
                        'Todas',
                        'Críticos (Trainee)',
                        'Reclame Aqui',
                        'Reciclagem (Difícil)',
                        'Primeira vez',
                        'Recorrência',
                        'Médicos',
                      ].map(
                        (tg) => {
                          const isLockedTag = tg === 'Reciclagem (Difícil)' && !reciclagemUnlocked;
                          return (
                            <button
                              key={tg}
                              type="button"
                              onClick={() => {
                                if (isLockedTag) {
                                  onToast(
                                    'Simulados Difíceis bloqueados com cadeado. Liberação exclusiva pela Administração.'
                                  );
                                  return;
                                }
                                setTagFilter(tg);
                              }}
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-semibold ${
                                isLockedTag
                                  ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300 opacity-80'
                                  : tagFilter === tg
                                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                                    : 'bg-[var(--surface-2)] text-[var(--muted)] hover:text-[var(--ink)]'
                              }`}
                            >
                              {isLockedTag ? (
                                <Lock className="h-2.5 w-2.5 shrink-0" />
                              ) : (
                                <Tag className="h-2.5 w-2.5" />
                              )}
                              {tg}
                            </button>
                          );
                        }
                      )}
                    </div>
                  )}
                </div>

                {/* Funil */}
                <div className="py-1">
                  <button
                    type="button"
                    onClick={() => setOpenAccordion((prev) => (prev === 'funil' ? null : 'funil'))}
                    className="w-full px-3.5 py-2.5 flex items-center justify-between text-left font-medium text-[var(--ink)] hover:bg-[var(--surface-2)]"
                  >
                    <span>Funil</span>
                    {openAccordion === 'funil' ? (
                      <ChevronUp className="h-3.5 w-3.5 text-[var(--muted)]" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 text-[var(--muted)]" />
                    )}
                  </button>
                  {openAccordion === 'funil' && (
                    <div className="px-3 pb-2 space-y-1 text-[11px]">
                      {[
                        'Consulta Médica - Agendamento',
                        'Consulta Médica - Reagendamento',
                        'Consulta Médica - Confirmação',
                        'Consulta Médica - Em andamento',
                      ].map((fn) => (
                        <button
                          key={fn}
                          type="button"
                          onClick={() => {
                            setDeptFilter(fn);
                            setAllowEmptyState(false);
                          }}
                          className="w-full text-left px-2 py-1 rounded-md hover:bg-[var(--surface-2)] text-[var(--muted)] hover:text-[var(--ink)] truncate"
                        >
                          {shortDept(fn)}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="py-3 flex flex-col items-center gap-3 text-[var(--muted)]">
                <button
                  type="button"
                  onClick={() => setFiltersOpen(true)}
                  title="Todas as conversas"
                  className="h-8 w-8 rounded-lg hover:bg-[var(--surface-2)] grid place-items-center"
                >
                  <Inbox className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFiltersOpen(true);
                    setOpenAccordion('departamentos');
                  }}
                  title="Departamentos"
                  className="h-8 w-8 rounded-lg hover:bg-[var(--surface-2)] grid place-items-center"
                >
                  <Filter className="h-4 w-4" />
                </button>
              </div>
            )}
          </aside>

          {/* Coluna 1: Mensagens (Lista de conversas matching Screenshot) */}
          <section
            className={`bg-[var(--surface)] flex flex-col min-h-0 transition-all ${
              listCollapsed ? 'lg:w-[50px] h-auto' : 'lg:w-[295px] h-[360px] lg:h-auto'
            }`}
          >
            <div className="px-3 py-3 space-y-2 border-b border-[var(--line)] shrink-0">
              <div className="flex items-center justify-between gap-2">
                {!listCollapsed && (
                  <strong className="text-sm font-bold text-[var(--ink)]">Mensagens</strong>
                )}
                <div className={`flex items-center gap-1 ${listCollapsed ? 'mx-auto' : ''}`}>
                  {!listCollapsed && (
                    <button
                      type="button"
                      onClick={() => setSearchOpen((s) => !s)}
                      aria-label="Pesquisar contatos"
                      className="h-7 w-7 rounded-lg hover:bg-[var(--surface-2)] grid place-items-center text-[var(--muted)] hover:text-[var(--ink)]"
                    >
                      <Search className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setListCollapsed((c) => !c)}
                    title={listCollapsed ? 'Expandir lista de mensagens' : 'Recolher lista de mensagens'}
                    aria-label={listCollapsed ? 'Expandir lista de mensagens' : 'Recolher lista de mensagens'}
                    className="h-7 w-7 rounded-lg border border-[var(--line)] grid place-items-center text-[var(--muted)] hover:text-[var(--ink)]"
                  >
                    {listCollapsed ? (
                      <PanelLeftOpen className="h-3.5 w-3.5" />
                    ) : (
                      <PanelLeftClose className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>

              {!listCollapsed && searchOpen && (
                <div className="relative">
                  <Search className="h-3.5 w-3.5 text-[var(--muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={contactSearch}
                    onChange={(e) => setContactSearch(e.target.value)}
                    placeholder="Buscar nome, protocolo ou tel..."
                    className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface-2)] pl-8 pr-2.5 py-1.5 text-xs focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>
              )}

              {!listCollapsed && showListFilters && (
                <>
                  {/* 7 Quick Filter Icons + Sort */}
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1 flex-wrap">
                      {(
                        [
                          { id: 'unread', icon: Eye, label: 'Mensagens não lidas' },
                          { id: 'all', icon: Inbox, label: 'Todas' },
                          { id: 'star', icon: Star, label: 'Prioritárias' },
                          { id: 'flag', icon: Flag, label: 'Aguardando' },
                          { id: 'today', icon: UserPlus, label: 'Pacientes hoje' },
                        ] as const
                      ).map((item) => {
                        const Icon = item.icon;
                        const active = quickIconFilter === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            title={item.label}
                            aria-label={item.label}
                            onClick={() =>
                              setQuickIconFilter((cur) => (cur === item.id ? 'all' : item.id))
                            }
                            className={`h-7 w-7 rounded-lg border grid place-items-center transition-colors ${
                              active
                                ? 'border-[#16a34a] bg-[#f0fdf4] text-[#15803d] dark:border-[#186e51] dark:bg-[#0d3b2b] dark:text-[#34d399] shadow-2xs'
                                : 'border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--ink)]'
                            }`}
                          >
                            <Icon className="h-3.5 w-3.5" />
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        title="Fixados"
                        onClick={() => setAllowEmptyState(false)}
                        className="h-7 w-7 rounded-lg border border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--ink)] grid place-items-center"
                      >
                        <Pin className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Consultas do dia"
                        onClick={() => {
                          setDeptFilter('Consulta Médica - Confirmação');
                          setStatusMode('all');
                        }}
                        className="h-7 w-7 rounded-lg border border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--ink)] grid place-items-center"
                      >
                        <Calendar className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      title="Ordenar por horário"
                      onClick={() => setSortAsc((s) => !s)}
                      className="h-7 w-7 rounded-lg text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-2)] grid place-items-center shrink-0"
                    >
                      <ArrowUpDown className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Todos os Status selector */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <select
                      aria-label="Filtrar status"
                      value={statusMode === 'all' ? 'all' : listTab}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === 'all') {
                          setStatusMode('all');
                        } else {
                          setStatusMode('tab');
                          setListTab(val as AtendTabKey);
                        }
                      }}
                      className="rounded-full border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
                    >
                      <option value="all">Todos os Status ({allInDept.length})</option>
                      <option value="abertos">
                        Em Atendimento (
                        {allInDept.filter((p) => ATEND_TAB[p.atend] === 'abertos').length})
                      </option>
                      <option value="aguardando">
                        Aguardando (
                        {allInDept.filter((p) => ATEND_TAB[p.atend] === 'aguardando').length})
                      </option>
                      <option value="finalizados">
                        Finalizados (
                        {allInDept.filter((p) => ATEND_TAB[p.atend] === 'finalizados').length})
                      </option>
                    </select>
                  </div>

                  {/* Filtros aplicados */}
                  {activeFiltersList.length > 0 && (
                    <div className="space-y-1 pt-0.5">
                      <p className="text-[11px] text-[var(--muted)] font-medium">
                        Filtros aplicados
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {activeFiltersList.map((f) => (
                          <button
                            key={f.key}
                            type="button"
                            onClick={f.clear}
                            className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-2)] border border-[var(--line)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--ink)] hover:border-[var(--accent)]"
                          >
                            <span>{f.label}</span>
                            <X className="h-3 w-3 text-[var(--muted)]" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}

              {!listCollapsed && (
                <>
                  <div className="flex items-center justify-between pt-0.5 text-[11px] relative">
                    <button
                      type="button"
                      onClick={() => setShowListFilters((s) => !s)}
                      className="inline-flex items-center gap-1 font-semibold text-[var(--ink)] hover:text-[var(--accent)]"
                    >
                      <span>{showListFilters ? 'Ocultar filtros' : 'Mostrar filtros'}</span>
                      {showListFilters ? (
                        <ChevronUp className="h-3 w-3" />
                      ) : (
                        <ChevronDown className="h-3 w-3" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setMoreMenuOpen((m) => !m)}
                      aria-label="Ações da lista"
                      className="h-6 w-6 rounded-md hover:bg-[var(--surface-2)] grid place-items-center text-[var(--muted)]"
                    >
                      <MoreVertical className="h-3.5 w-3.5" />
                    </button>

                    {moreMenuOpen && (
                      <div className="absolute right-0 top-full mt-1 w-60 rounded-xl border border-[var(--line)] bg-[var(--surface)] shadow-xl p-1 z-30 text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            setMoreMenuOpen(false);
                            handleFireAllConfirm();
                          }}
                          className="w-full text-left px-3 py-2 rounded-lg hover:bg-[var(--surface-2)] font-semibold flex items-center gap-2"
                        >
                          <Zap className="h-3.5 w-3.5 text-[var(--accent)]" />
                          <span>Disparar próximo lembrete</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMoreMenuOpen(false);
                            setAllowEmptyState(true);
                          }}
                          className="w-full text-left px-3 py-2 rounded-lg hover:bg-[var(--surface-2)] flex items-center gap-2"
                        >
                          <MessageSquare className="h-3.5 w-3.5 text-[var(--muted)]" />
                          <span>Ver tela inicial (sem conversa)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMoreMenuOpen(false);
                            handleResetAllFromSim();
                          }}
                          className="w-full text-left px-3 py-2 rounded-lg hover:bg-[var(--surface-2)] text-[var(--danger)] font-semibold flex items-center gap-2"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Resetar simulações</span>
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="text-[11px] text-[var(--muted)] pb-0.5">
                    Exibindo <strong className="text-[var(--ink)]">{visibleList.length} Contatos</strong>
                  </div>
                </>
              )}
            </div>

            {listCollapsed ? (
              <div className="hidden lg:flex py-3 flex-col items-center gap-2 text-[var(--muted)]">
                <button
                  type="button"
                  onClick={() => setListCollapsed(false)}
                  title={`Expandir mensagens (${visibleList.length} contatos)`}
                  className="h-8 w-8 rounded-lg hover:bg-[var(--surface-2)] grid place-items-center relative"
                >
                  <MessageSquare className="h-4 w-4" />
                  <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-[#16834a] text-white text-[9px] font-bold grid place-items-center tabular-nums">
                    {visibleList.length}
                  </span>
                </button>
              </div>
            ) : (
            <div className="flex-1 overflow-y-auto divide-y divide-[var(--line)]">
              {visibleList.length ? (
                visibleList.map((p, idx) => {
                  const last = [...p.msgs].reverse().find((m) => m.from !== 'evt');
                  const isSel = selected?.id === p.id;
                  const unreadNum = getPatientUnreadCount(p);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      data-coach={`ci-${p.id}`}
                      onClick={() => {
                        setAllowEmptyState(false);
                        setChatTopTab('chat');
                        setSelectedId(p.id);
                        setDeptOpen(false);
                        setAtendOpen(false);
                        setHeaderAtendOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2.5 flex items-start gap-2.5 transition-colors ${
                        isSel
                          ? 'bg-[var(--accent-soft)]/65 dark:bg-[#171d1a]'
                          : 'hover:bg-[var(--surface-2)]'
                      }`}
                    >
                      <div className="relative shrink-0 mt-0.5">
                        <div
                          className={`h-9 w-9 rounded-full font-bold text-xs grid place-items-center ${
                            idx % 2 === 0
                              ? 'bg-[#e8dcc8] text-[#6b4f26] dark:bg-[#3a2d1b] dark:text-[#d6a35e]'
                              : 'bg-[#e2e8f0] text-[#1e293b] dark:bg-[#133b2d] dark:text-[#6ee7b7]'
                          }`}
                        >
                          {initials(p.nome)}
                        </div>
                        <span
                          title="WhatsApp"
                          className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full bg-[#16a34a] border-2 border-[var(--surface)] grid place-items-center text-[7px] font-black text-white"
                        >
                          W
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <div className="flex items-center gap-1 min-w-0">
                            <strong className="text-xs font-semibold truncate text-[var(--ink)]">
                              {p.nome}
                            </strong>
                            {p.origem === 'Reclame Aqui' && (
                              <span
                                title="Caso Reclame Aqui"
                                className="rounded px-1.5 py-0.5 text-[9px] font-bold bg-rose-500/15 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300 border border-rose-500/30 shrink-0"
                              >
                                RA
                              </span>
                            )}
                            {p.critico && p.origem !== 'Reclame Aqui' && (
                              <span
                                title="Caso Crítico (Trainee)"
                                className="rounded px-1.5 py-0.5 text-[9px] font-bold bg-orange-500/15 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300 border border-orange-500/30 shrink-0"
                              >
                                Crítico
                              </span>
                            )}
                            {p.nivel === 'Avançado (Reciclagem)' && (
                              <span
                                title="Simulação difícil de Reciclagem"
                                className="rounded px-1.5 py-0.5 text-[9px] font-bold bg-amber-500/15 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300 border border-amber-500/30 shrink-0"
                              >
                                Difícil
                              </span>
                            )}
                            {p.sol?.urg && (
                              <Flag className="h-3 w-3 text-[#ea580c] shrink-0 fill-current" />
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap ${getChatStatusBadgeStyle(
                                p.atend,
                                idx
                              )}`}
                            >
                              {getChatStatusLabel(p.atend, idx)}
                            </span>
                            {unreadNum > 0 && (
                              <span
                                title={`${unreadNum} mensagem(ns) não lida(s)`}
                                className="h-5 min-w-[20px] px-1.5 rounded-full border border-[#86efac] bg-[#f0fdf4] text-[#15803d] dark:border-[#1e784a] dark:bg-[#124d2f] dark:text-[#4ade80] text-[11px] font-bold grid place-items-center tabular-nums"
                              >
                                {unreadNum}
                              </span>
                            )}
                            <MoreVertical className="h-3 w-3 text-[var(--muted)] shrink-0" />
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 mt-1">
                          <p
                            className={`text-[11px] truncate flex items-center gap-1 ${
                              unreadNum > 0
                                ? 'font-semibold text-[var(--ink)]'
                                : 'text-[var(--muted)]'
                            }`}
                          >
                            {unreadNum === 0 && (
                              <CheckCheck className="h-3 w-3 text-[#38bdf8] shrink-0" />
                            )}
                            <span className="truncate">
                              {p.typing
                                ? 'digitando...'
                                : last
                                  ? last.text.replace(/\n+/g, ' ')
                                  : 'Sem mensagens'}
                            </span>
                          </p>
                          <span className="text-[10px] text-[var(--muted)] font-mono-num shrink-0">
                            {p.isMed ? '18:00' : p.hora || '10:04'}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })
              ) : (
                <div className="p-6 text-center text-xs text-[var(--muted)]">
                  Nenhum contato encontrado neste filtro.
                </div>
              )}
            </div>
            )}
          </section>

          {/* Coluna 2: Conversa / ClickChat Doodle Canvas */}
          <section className="flex flex-col min-h-0 h-[min(560px,calc(100vh-170px))] lg:h-full relative overflow-hidden">
            {chatTopTab !== 'chat' ? (
              <div className="flex-1 flex flex-col min-h-0 bg-[var(--surface-2)]">
                <div className="px-4 py-3 border-b border-[var(--line)] bg-[var(--surface)] flex items-center justify-between">
                  <div>
                    <strong className="text-sm font-bold">
                      {chatTopTab === 'respostas'
                        ? 'Respostas Rápidas (/atalhos)'
                        : chatTopTab === 'contatos'
                          ? 'Contatos na Fila ClickChat'
                          : chatTopTab === 'arquivos'
                            ? 'Arquivos e Documentos do Atendimento'
                            : chatTopTab === 'followup'
                              ? 'Follow-up & Lembretes Automáticos'
                              : 'Resumo Operacional do Chat'}
                    </strong>
                    <p className="text-[11px] text-[var(--muted)]">
                      Clique em qualquer item para agir ou voltar ao chat.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setChatTopTab('chat')}
                    className="rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] px-3 py-1.5 text-xs font-semibold"
                  >
                    Voltar ao Chat
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
                  {chatTopTab === 'respostas' &&
                    cfg.atalhos.map((a) => (
                      <div
                        key={a.cmd}
                        className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3 flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-1">
                          <span className="font-mono-num text-xs font-bold text-[var(--accent)]">
                            {a.cmd}
                          </span>
                          <p className="text-xs text-[var(--ink)] whitespace-pre-wrap">{a.texto}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setComposer(a.cmd);
                            setAllowEmptyState(false);
                            setChatTopTab('chat');
                            onToast(`Atalho ${a.cmd} inserido no compositor.`);
                          }}
                          className="rounded-lg border border-[var(--line)] px-2.5 py-1 text-xs font-semibold hover:border-[var(--accent)] shrink-0"
                        >
                          Usar no chat
                        </button>
                      </div>
                    ))}

                  {chatTopTab === 'contatos' &&
                    accessiblePatients.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setSelectedId(p.id);
                          setAllowEmptyState(false);
                          setChatTopTab('chat');
                        }}
                        className="w-full text-left rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3 flex items-center justify-between gap-3 hover:border-[var(--accent)]"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="h-9 w-9 rounded-full bg-[var(--sunk)] text-[var(--accent)] font-bold text-xs grid place-items-center shrink-0">
                            {initials(p.nome)}
                          </div>
                          <div className="min-w-0">
                            <strong className="text-xs block truncate">{p.nome}</strong>
                            <span className="text-[11px] text-[var(--muted)]">
                              {p.tel} · {shortDept(p.dept)}
                            </span>
                          </div>
                        </div>
                        <StatusBadge tone={getAtendTone(p.atend)}>{p.atend}</StatusBadge>
                      </button>
                    ))}

                  {(chatTopTab === 'followup' || chatTopTab === 'home') && (
                    <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 space-y-3">
                      <strong className="text-xs font-bold block">
                        Disparos automáticos de Confirmação
                      </strong>
                      <p className="text-xs text-[var(--muted)]">
                        Sequência obrigatória: 07:00 no dia → 2 horas antes → 10 minutos antes com
                        link de acesso.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          handleFireAllConfirm();
                          setChatTopTab('chat');
                        }}
                        className="rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] px-3.5 py-2 text-xs font-semibold"
                      >
                        Disparar lembretes para Confirmação agora
                      </button>
                    </div>
                  )}

                  {chatTopTab === 'arquivos' && selected && (
                    <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 space-y-3 text-xs">
                      <div className="flex items-center gap-2 font-bold">
                        <FileText className="h-4 w-4 text-[var(--accent)]" />
                        <span>Documentos de {selected.nome}</span>
                      </div>
                      <p className="text-[var(--muted)]">
                        Protocolo {selected.proc} · Notas Fiscais emitidas no split padrão: Médico R$
                        45,00 + ClickCannabis R$ 5,00 (Total R$ 50,00).
                      </p>
                      <button
                        type="button"
                        onClick={() => setNegOpen(true)}
                        className="rounded-lg border border-[var(--line)] px-3 py-1.5 font-semibold hover:border-[var(--accent)]"
                      >
                        Abrir Negociação completa
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : selected ? (
              <>
                {/* Center Chat Header */}
                <div className="px-4 py-2.5 border-b border-[var(--line)] bg-[var(--surface)] flex flex-wrap items-center justify-between gap-2 shrink-0 relative">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="relative shrink-0">
                      <div className="h-9 w-9 rounded-full bg-[#e2e8f0] text-[#1e293b] dark:bg-[#3a2d1b] dark:text-[#d6a35e] font-bold text-xs grid place-items-center">
                        {initials(selected.nome)}
                      </div>
                      <span className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full bg-[#16a34a] border-2 border-[var(--surface)] grid place-items-center text-[7px] font-black text-white">
                        W
                      </span>
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <strong className="text-sm font-bold truncate text-[var(--ink)]">
                          {selected.nome}
                        </strong>
                        <button
                          type="button"
                          onClick={() => {
                            setNegOpen(true);
                            if (selected.key === 'geral') onSignalPractice('d1_0');
                          }}
                          data-coach="neg-btn"
                          title="Abrir negociação e histórico"
                          aria-label="Abrir negociação"
                          className="h-6 w-6 rounded-md border border-[var(--line)] grid place-items-center hover:border-[var(--accent)] text-[var(--muted)] hover:text-[var(--ink)] shrink-0"
                        >
                          <FolderOpen className="h-3 w-3" />
                        </button>
                        {!selected.isMed && (
                          <StatusBadge tone={getConsultationTone(selected.status)}>
                            {selected.status}
                          </StatusBadge>
                        )}
                        {selected.origem === 'Reclame Aqui' && (
                          <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold bg-rose-500/15 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300 border border-rose-500/30">
                            Reclame Aqui
                          </span>
                        )}
                        {selected.critico && selected.origem !== 'Reclame Aqui' && (
                          <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold bg-orange-500/15 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300 border border-orange-500/30">
                            Caso Crítico
                          </span>
                        )}
                        {selected.nivel === 'Avançado (Reciclagem)' && (
                          <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold bg-amber-500/15 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300 border border-amber-500/30">
                            Reciclagem · Difícil
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Header Right Status Pill + Icon Actions */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {selected.key === 'confirmacao' &&
                      nextConfirmEvent &&
                      !isConversationClosed(selected.atend) && (
                        <button
                          type="button"
                          id="next-ev"
                          onClick={() => handleFireEvent(selected)}
                          className="rounded-lg border border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] px-2.5 py-1 text-[11px] font-semibold hover:brightness-95 whitespace-nowrap"
                        >
                          Disparar: {nextConfirmEvent.label}
                        </button>
                      )}

                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setHeaderAtendOpen((o) => !o)}
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${getChatStatusBadgeStyle(
                          selected.atend,
                          0
                        )}`}
                      >
                        <span>{selected.atend}</span>
                        <ChevronDown className="h-3 w-3" />
                      </button>

                      {headerAtendOpen && (
                        <div className="absolute right-0 top-full mt-1 w-44 rounded-xl border border-[var(--line)] bg-[var(--surface)] shadow-xl p-1 z-30">
                          {ATEND_LIST.map((item) => (
                            <button
                              key={item.v}
                              type="button"
                              onClick={() => {
                                setHeaderAtendOpen(false);
                                handleChangeAtend(item.v);
                              }}
                              className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[var(--accent-soft)]"
                            >
                              <StatusBadge tone={item.tone}>{item.v}</StatusBadge>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setChatSearchOpen((s) => !s)}
                      title="Buscar mensagens no chat"
                      aria-label="Buscar mensagens no chat"
                      className={`h-7 w-7 rounded-lg grid place-items-center transition-colors ${
                        chatSearchOpen
                          ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]'
                      }`}
                    >
                      <Search className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setStarredIds((prev) => ({
                          ...prev,
                          [selected.id]: !prev[selected.id],
                        }))
                      }
                      title="Favoritar conversa"
                      aria-label="Favoritar conversa"
                      className={`h-7 w-7 rounded-lg grid place-items-center transition-colors ${
                        starredIds[selected.id]
                          ? 'text-[#eab308]'
                          : 'text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]'
                      }`}
                    >
                      <Star
                        className={`h-3.5 w-3.5 ${starredIds[selected.id] ? 'fill-current' : ''}`}
                      />
                    </button>

                    {!isConversationClosed(selected.atend) && (
                      <button
                        type="button"
                        onClick={handleConcludeConversation}
                        title="Concluir e arquivar atendimento"
                        aria-label="Concluir atendimento"
                        className="h-7 w-7 rounded-lg text-[var(--muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] grid place-items-center"
                      >
                        <Inbox className="h-3.5 w-3.5" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleChangeAtend('Aguardando')}
                      title="Sinalizar como Aguardando"
                      aria-label="Sinalizar como Aguardando"
                      className="h-7 w-7 rounded-lg text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)] grid place-items-center"
                    >
                      <Flag className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        updatePatient(selected.id, (p) => ({ ...p, unread: true }));
                        setAllowEmptyState(true);
                        onToast(`Conversa de ${selected.first} marcada como não lida.`);
                      }}
                      title="Marcar como não lida"
                      aria-label="Marcar como não lida"
                      className="h-7 w-7 rounded-lg text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)] grid place-items-center"
                    >
                      <EyeOff className="h-3.5 w-3.5" />
                    </button>

                    {onResetSingleSim && (
                      <button
                        type="button"
                        onClick={handleResetCurrentChat}
                        title="Resetar somente este chat"
                        aria-label="Resetar este chat"
                        className="h-7 w-7 rounded-lg text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--danger)] grid place-items-center"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    )}

                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => {
                          const nextOpen = !headerMoreOpen;
                          if (nextOpen && selected) {
                            handleSyncChatWithCrm(selected, true);
                          }
                          setHeaderMoreOpen(nextOpen);
                        }}
                        title="Mais ações"
                        aria-label="Mais ações"
                        className="h-7 w-7 rounded-lg text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)] grid place-items-center"
                      >
                        <MoreVertical className="h-3.5 w-3.5" />
                      </button>

                      {headerMoreOpen && (
                        <>
                          <div
                            className="fixed inset-0 z-20"
                            onClick={() => setHeaderMoreOpen(false)}
                          />
                          <div className="absolute right-0 top-full mt-1 w-56 rounded-xl border border-[var(--line)] bg-[var(--surface)] shadow-2xl p-1.5 z-30 text-xs space-y-0.5">
                            <button
                              type="button"
                              onClick={() => {
                                setHeaderMoreOpen(false);
                                setRenameChatValue(selected.nome);
                                setRenameChatOpen(true);
                              }}
                              className="w-full text-left px-3 py-2 rounded-lg hover:bg-[var(--surface-2)] flex items-center gap-2.5 text-[var(--ink)]"
                            >
                              <Pencil className="h-3.5 w-3.5 text-[var(--muted)] shrink-0" />
                              <span>Renomear chat</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setHeaderMoreOpen(false);
                                setComposerChannel('Nota Interna');
                                window.setTimeout(() => composerRef.current?.focus(), 20);
                                onToast('Modo Nota Interna ativado no chat.');
                              }}
                              className="w-full text-left px-3 py-2 rounded-lg hover:bg-[var(--surface-2)] flex items-center gap-2.5 text-[var(--ink)]"
                            >
                              <FileText className="h-3.5 w-3.5 text-[var(--muted)] shrink-0" />
                              <span>Adicionar Nota</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setHeaderMoreOpen(false);
                                updatePatient(selected.id, (p) => ({ ...p, unread: true }));
                                setAllowEmptyState(true);
                                onToast(`Conversa de ${selected.first} marcada como não lida.`);
                              }}
                              className="w-full text-left px-3 py-2 rounded-lg hover:bg-[var(--surface-2)] flex items-center gap-2.5 text-[var(--ink)]"
                            >
                              <Mail className="h-3.5 w-3.5 text-[var(--muted)] shrink-0" />
                              <span>Marcar como não lido</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setHeaderMoreOpen(false);
                                handleSyncChatWithCrm(selected, false);
                              }}
                              className="w-full text-left px-3 py-2 rounded-lg hover:bg-[var(--surface-2)] flex items-center gap-2.5 text-[var(--ink)] font-medium"
                            >
                              <RefreshCw className="h-3.5 w-3.5 text-[#15803d] shrink-0" />
                              <span>Sincronizar com o CRM</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setHeaderMoreOpen(false);
                                updatePatient(selected.id, (p) => ({ ...p, unread: false }));
                                onToast(`Chat de ${selected.first} sincronizado com ChatGuru.`);
                              }}
                              className="w-full text-left px-3 py-2 rounded-lg hover:bg-[var(--surface-2)] flex items-center gap-2.5 text-[var(--ink)]"
                            >
                              <RefreshCw className="h-3.5 w-3.5 text-[var(--muted)] shrink-0" />
                              <span>Sincronizar com ChatGuru</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setHeaderMoreOpen(false);
                                const chatGuruUrl = `https://s17.chatguru.app/chats/${selected.id}`;
                                void navigator.clipboard?.writeText(chatGuruUrl);
                                onToast(`Link do chat no ChatGuru copiado (${selected.proc}).`);
                              }}
                              className="w-full text-left px-3 py-2 rounded-lg hover:bg-[var(--surface-2)] flex items-center gap-2.5 text-[var(--ink)]"
                            >
                              <ExternalLink className="h-3.5 w-3.5 text-[var(--muted)] shrink-0" />
                              <span>Abrir no ChatGuru</span>
                            </button>

                            <div className="my-1 border-t border-[var(--line)]" />

                            <button
                              type="button"
                              onClick={() => {
                                setHeaderMoreOpen(false);
                                setNegOpen(true);
                              }}
                              className="w-full text-left px-3 py-2 rounded-lg hover:bg-[var(--surface-2)] flex items-center gap-2.5 text-[var(--ink)]"
                            >
                              <FolderOpen className="h-3.5 w-3.5 text-[var(--muted)] shrink-0" />
                              <span>Abrir Negociação completa</span>
                            </button>
                            {!isConversationClosed(selected.atend) && (
                              <button
                                type="button"
                                onClick={() => {
                                  setHeaderMoreOpen(false);
                                  handleConcludeConversation();
                                }}
                                className="w-full text-left px-3 py-2 rounded-lg hover:bg-[var(--surface-2)] flex items-center gap-2.5 text-[var(--accent)] font-semibold"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                                <span>Concluir atendimento</span>
                              </button>
                            )}
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => {
                                  setHeaderMoreOpen(false);
                                  handleRaiseGrade();
                                }}
                                className="w-full text-left px-3 py-2 rounded-lg hover:bg-[var(--surface-2)] flex items-center gap-2.5 font-semibold text-[var(--accent)]"
                              >
                                <Award className="h-3.5 w-3.5 shrink-0" />
                                <span>Levantar nota (ADM)</span>
                              </button>
                            )}
                            {onResetSingleSim && (
                              <button
                                type="button"
                                onClick={() => {
                                  setHeaderMoreOpen(false);
                                  handleResetCurrentChat();
                                }}
                                className="w-full text-left px-3 py-2 rounded-lg hover:bg-[var(--surface-2)] flex items-center gap-2.5 text-[var(--danger)] font-semibold"
                              >
                                <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                                <span>Resetar este chat</span>
                              </button>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {renameChatOpen && (
                  <div className="px-4 py-2 border-b border-[var(--line)] bg-[var(--surface)] flex items-center gap-2 text-xs">
                    <Pencil className="h-3.5 w-3.5 text-[#15803d] shrink-0" />
                    <input
                      type="text"
                      value={renameChatValue}
                      onChange={(e) => setRenameChatValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && renameChatValue.trim()) {
                          e.preventDefault();
                          const clean = renameChatValue.trim();
                          updatePatient(selected.id, (p) => ({
                            ...p,
                            nome: clean,
                            first: clean.split(' ')[0] || p.first,
                          }));
                          onSyncConsultation?.(selected.id, { nome: clean });
                          setRenameChatOpen(false);
                          onToast(`Chat renomeado para "${clean}".`);
                        }
                      }}
                      placeholder="Novo nome do chat / contato..."
                      className="flex-1 rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-2.5 py-1 text-xs focus:outline-none focus:border-[#15803d]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const clean = renameChatValue.trim();
                        if (!clean) return;
                        updatePatient(selected.id, (p) => ({
                          ...p,
                          nome: clean,
                          first: clean.split(' ')[0] || p.first,
                        }));
                        onSyncConsultation?.(selected.id, { nome: clean });
                        setRenameChatOpen(false);
                        onToast(`Chat renomeado para "${clean}".`);
                      }}
                      className="rounded-lg bg-[#15803d] text-white px-2.5 py-1 text-[11px] font-semibold"
                    >
                      Salvar
                    </button>
                    <button
                      type="button"
                      onClick={() => setRenameChatOpen(false)}
                      className="text-[var(--muted)] hover:text-[var(--ink)] px-1"
                    >
                      Cancelar
                    </button>
                  </div>
                )}

                {chatSearchOpen && (
                  <div className="px-4 py-2 border-b border-[var(--line)] bg-[var(--surface)] flex items-center gap-2">
                    <Search className="h-3.5 w-3.5 text-[var(--muted)]" />
                    <input
                      type="search"
                      value={chatSearchQuery}
                      onChange={(e) => setChatSearchQuery(e.target.value)}
                      placeholder="Buscar palavra dentro desta conversa..."
                      className="flex-1 text-xs bg-transparent focus:outline-none"
                    />
                    {chatSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setChatSearchQuery('')}
                        className="text-xs text-[var(--muted)] hover:text-[var(--ink)]"
                      >
                        Limpar
                      </button>
                    )}
                  </div>
                )}

                {isAdmin && evalFeedback && (
                  <div className="px-4 py-3 bg-[var(--accent-soft)]/70 border-b border-[var(--line)] text-xs space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="font-semibold text-[var(--ink)]">{evalFeedback}</div>
                      <button
                        type="button"
                        onClick={() => {
                          setEvalFeedback(null);
                          setEvalResultDetail(null);
                        }}
                        aria-label="Fechar levantamento de nota"
                        className="shrink-0 text-[var(--muted)] hover:text-[var(--ink)]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    {evalResultDetail && (
                      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-1">
                        {evalResultDetail.criteria.map((cr) => (
                          <div
                            key={cr.key}
                            className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5"
                          >
                            <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                              <span className="truncate text-[var(--ink)]">{cr.label}</span>
                              <span
                                className={`font-mono-num shrink-0 ${
                                  cr.passed ? 'text-[var(--accent)]' : 'text-amber-600'
                                }`}
                              >
                                {cr.earned}/{cr.max}
                              </span>
                            </div>
                            <p className="text-[10px] text-[var(--muted)] mt-0.5 leading-snug">
                              {cr.detail}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Chat Messages Area */}
                <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3 space-y-3 chat-doodle-bg">
                  {displayedMsgs.map((m) => {
                    if (m.from === 'evt') {
                      const isInternalNote = m.label === 'Nota interna';
                      const isScheduledEvt = m.label === 'Mensagem agendada';
                      return (
                        <div
                          key={m.id}
                          className={`mx-auto w-fit max-w-[90%] rounded-xl border px-3.5 py-2 text-[11px] shadow-2xs space-y-1 ${
                            isInternalNote
                              ? 'bg-[#fefce8] border-[#eab308]/60 text-[#713f12] dark:bg-[#2a220e] dark:border-[#715518] dark:text-[#fde68a]'
                              : isScheduledEvt
                                ? 'bg-[#f0fdf4] border-[#86efac] text-[#14532d] dark:bg-[#0c261a] dark:border-[#1c593c] dark:text-[#bbf7d0]'
                                : 'bg-white/95 border-[var(--line)] text-[var(--ink)] dark:bg-[#141816]/95 dark:border-[#242a27] dark:text-[#d1dbd5]'
                          }`}
                        >
                          {isInternalNote && (
                            <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#a16207] dark:text-[#facc15]">
                              <FileText className="h-3 w-3" />
                              <span>Nota interna · Visível apenas para equipe</span>
                            </div>
                          )}
                          {isScheduledEvt && (
                            <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#15803d] dark:text-[#4ade80]">
                              <Clock className="h-3 w-3" />
                              <span>Agendamento programado</span>
                            </div>
                          )}
                          <p className="leading-snug whitespace-pre-wrap">{m.text}</p>
                          <div className="flex items-center justify-between gap-3 text-[10px] opacity-75">
                            <span
                              className={`inline-flex items-center gap-1 font-medium ${
                                isInternalNote
                                  ? 'text-[#a16207] dark:text-[#facc15]'
                                  : isScheduledEvt
                                    ? 'text-[#15803d] dark:text-[#4ade80]'
                                    : 'text-[#2563eb] dark:text-[#6ee7b7]'
                              }`}
                            >
                              {isInternalNote ? (
                                <Lock className="h-3 w-3" />
                              ) : isScheduledEvt ? (
                                <Clock className="h-3 w-3" />
                              ) : (
                                <Monitor className="h-3 w-3" />
                              )}
                              {isInternalNote
                                ? assignedAgent
                                : isScheduledEvt
                                  ? 'Agendador'
                                  : 'Sistema'}
                            </span>
                            <span className="font-mono-num">
                              {m.d || getTodayMeta().todaySl}, {m.t}
                            </span>
                          </div>
                        </div>
                      );
                    }

                    if (m.from === 'sys' || m.from === 'api') {
                      return (
                        <div
                          key={m.id}
                          className="ml-auto max-w-[min(82%,480px)] rounded-xl border border-[var(--line)] bg-white dark:border-[#186e51] dark:bg-[#0f543d] p-3.5 dark:p-2.5 space-y-2 text-xs shadow-xs"
                        >
                          <div className="whitespace-pre-wrap break-words text-[13px] leading-relaxed text-[var(--ink)] dark:rounded-lg dark:border dark:border-[#152820] dark:bg-[#060908] dark:px-3 dark:py-2.5 dark:text-[#eef3f0]">
                            {m.text}
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-[var(--muted)] dark:text-[#d1f4e0]/85 pt-0.5 px-0.5">
                            <span className="inline-flex items-center gap-1 text-[#2563eb] dark:text-[#6ee7b7] font-medium">
                              <Monitor className="h-3 w-3" />
                              Sistema
                            </span>
                            <span className="font-mono-num flex items-center gap-1">
                              {m.d || getTodayMeta().todaySl}, {m.t}
                              <CheckCheck className="h-3 w-3 text-[#38bdf8]" />
                            </span>
                          </div>
                        </div>
                      );
                    }

                    const isIn = m.from === 'pac';
                    const isLiked = !!likedMsgIds[m.id];
                    return (
                      <div
                        key={m.id}
                        className={`flex flex-col max-w-[78%] gap-1 ${
                          isIn ? 'self-start items-start' : 'ml-auto self-end items-end'
                        }`}
                      >
                        {m.label && (
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--accent)] px-1">
                            {m.label}
                          </span>
                        )}
                        <div className="relative group">
                          <div
                            className={`rounded-xl px-3.5 py-2.5 text-[13px] whitespace-pre-wrap break-words shadow-xs leading-relaxed ${
                              isIn
                                ? 'bg-[#0b4f2f] dark:bg-[#0f543d] dark:border dark:border-[#186e51] text-white rounded-tl-sm'
                                : 'bg-white dark:bg-[#1a1e1c] text-[var(--ink)] dark:text-[#eef3f0] border border-[var(--line)] dark:border-[#272e2a] rounded-tr-sm'
                            }`}
                          >
                            <div>{m.text}</div>
                            <div
                              className={`mt-1 flex items-center justify-end gap-1 text-[10px] font-mono-num ${
                                isIn ? 'text-white/75' : 'text-[var(--muted)]'
                              }`}
                            >
                              <span>{m.t}</span>
                              {!isIn && <CheckCheck className="h-3 w-3 text-[#38bdf8]" />}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              setLikedMsgIds((prev) => ({ ...prev, [m.id]: !prev[m.id] }))
                            }
                            aria-label="Reagir com coração"
                            className={`absolute -bottom-2 right-2 h-5 w-5 rounded-full bg-white dark:bg-[#1a1f1c] border border-[var(--line)] shadow-xs grid place-items-center transition-opacity ${
                              isLiked ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                            }`}
                          >
                            <Heart
                              className={`h-3 w-3 ${
                                isLiked ? 'text-[#e11d48] fill-current' : 'text-[var(--muted)]'
                              }`}
                            />
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  {selected.typing && (
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-white/95 dark:bg-[#181c1a]/95 border border-[var(--line)] px-3 py-1 text-xs italic text-[var(--muted)] shadow-2xs">
                      {selected.isMed ? selected.nome : selected.first} está digitando...
                    </div>
                  )}
                  <div ref={msgsEndRef} />
                </div>

                {/* Rich ClickChat Bottom Composer */}
                {isConversationClosed(selected.atend) ? (
                  <div className="p-3 border-t border-[var(--line)] bg-[var(--surface)] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
                    <div className="flex items-center gap-2 text-xs">
                      <Lock className="h-4 w-4 text-[var(--accent)] shrink-0" />
                      <span className="font-semibold text-[var(--ink)]">
                        Conversa encerrada ({selected.atend})
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {isAdmin && (
                        <button
                          type="button"
                          disabled={gradingLoading}
                          onClick={() => void handleRaiseGrade()}
                          className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent)] text-[var(--accent)] px-3 py-1.5 text-xs font-semibold whitespace-nowrap hover:brightness-95 disabled:opacity-60"
                        >
                          <Award className="h-3.5 w-3.5" />
                          {gradingLoading ? 'Avaliando...' : 'Levantar nota'}
                        </button>
                      )}
                      {onResetSingleSim && (
                        <button
                          type="button"
                          onClick={handleResetCurrentChat}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--danger)] hover:border-[var(--danger)] whitespace-nowrap"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Resetar chat
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleReopenConversation}
                        className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold hover:border-[var(--accent)] whitespace-nowrap"
                      >
                        Reabrir atendimento
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="px-3.5 pt-2 pb-2.5 border-t border-[var(--line)] bg-[var(--surface)] space-y-2 relative shrink-0">
                    {(() => {
                      const lastNonEvt = [...selected.msgs].reverse().find((m) => m.from !== 'evt');
                      const pacAcked =
                        selected.opCount >= 1 &&
                        lastNonEvt?.from === 'pac' &&
                        lastNonEvt.aiAnswered !== false &&
                        isPatientResolutionAck(lastNonEvt.text) &&
                        hasSubstantiveResolutionForCase(selected).resolved;
                      if (!pacAcked) return null;
                      return (
                        <div className="rounded-lg border border-[#86efac] bg-[#f0fdf4] dark:border-[#1c593c] dark:bg-[#0d261a] px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px] text-[#14532d] dark:text-[#bbf7d0]">
                          <span className="truncate font-medium">
                            {selected.isMed ? 'Médico(a)' : 'Paciente'} confirmou entendimento · Envie a mensagem final da equipe para concluir como Resolvido
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setComposerChannel('Whatsapp');
                              setComposer(
                                `Perfeito, ${selected.first}! Caso resolvido. Qualquer dúvida estamos à disposição. Tenha um ótimo dia!`
                              );
                              composerRef.current?.focus();
                            }}
                            className="rounded-md bg-[#16834a] text-white px-2.5 py-1 text-[11px] font-semibold shrink-0 hover:brightness-105"
                          >
                            Inserir despedida final
                          </button>
                        </div>
                      );
                    })()}

                    {showSuggestions && matchingShortcuts.length > 0 && (
                      <div className="absolute left-3.5 right-3.5 bottom-full mb-1 rounded-xl border border-[var(--line)] bg-[var(--surface)] shadow-xl max-h-60 overflow-y-auto z-30 divide-y divide-[var(--line)]">
                        {matchingShortcuts.map((a, idx) => (
                          <button
                            key={a.cmd}
                            type="button"
                            onClick={() => {
                              setComposer(a.cmd);
                              composerRef.current?.focus();
                            }}
                            className={`w-full text-left px-3 py-2 text-xs ${
                              idx === suggIdx ? 'bg-[var(--accent-soft)]' : 'hover:bg-[var(--surface-2)]'
                            }`}
                          >
                            <span className="font-mono-num font-bold text-[var(--accent)]">
                              {a.cmd}
                            </span>
                            <span className="block text-[var(--muted)] truncate mt-0.5">
                              {a.texto.replace(/\n/g, ' ')}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    {(scheduledMsgs[selected.id] || []).length > 0 && (
                      <div className="space-y-1">
                        {(scheduledMsgs[selected.id] || []).map((item) => (
                          <div
                            key={item.id}
                            className="rounded-lg border border-[#86efac] bg-[#f0fdf4] dark:border-[#1c593c] dark:bg-[#0d261a] px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px] text-[#14532d] dark:text-[#bbf7d0]"
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <Clock className="h-3.5 w-3.5 text-[#16a34a] dark:text-[#4ade80] shrink-0" />
                              <span className="font-semibold font-mono-num shrink-0">
                                {item.dateBr} {item.time}
                              </span>
                              <span className="truncate opacity-85">· {item.text}</span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleSendScheduledNow(item.id)}
                                className="rounded px-2 py-0.5 bg-[#16a34a] text-white font-semibold hover:brightness-105"
                              >
                                Enviar agora
                              </button>
                              <button
                                type="button"
                                onClick={() => handleCancelScheduled(item.id)}
                                title="Cancelar agendamento"
                                className="h-5 w-5 rounded hover:bg-[#dcfce7] dark:hover:bg-[#143d2a] grid place-items-center text-[#15803d] dark:text-[#4ade80]"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {scheduleMenuOpen && (
                      <div className="absolute right-3.5 bottom-full mb-1.5 w-[min(340px,calc(100%-28px))] rounded-xl border border-[var(--line)] bg-[var(--surface)] shadow-2xl p-3.5 z-40 space-y-2.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-bold text-[var(--ink)]">
                            <Clock className="h-3.5 w-3.5 text-[#15803d]" />
                            Agendar mensagem
                          </span>
                          <button
                            type="button"
                            onClick={() => setScheduleMenuOpen(false)}
                            aria-label="Fechar agendamento"
                            className="h-6 w-6 rounded-lg hover:bg-[var(--surface-2)] grid place-items-center text-[var(--muted)]"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => applySchedulePreset('15m')}
                            className="rounded-md border border-[var(--line)] bg-[var(--surface-2)] px-2 py-1 text-[11px] font-medium hover:border-[#16a34a] hover:text-[#15803d]"
                          >
                            Em 15 min
                          </button>
                          <button
                            type="button"
                            onClick={() => applySchedulePreset('2h')}
                            className="rounded-md border border-[var(--line)] bg-[var(--surface-2)] px-2 py-1 text-[11px] font-medium hover:border-[#16a34a] hover:text-[#15803d]"
                          >
                            Em 2 horas
                          </button>
                          <button
                            type="button"
                            onClick={() => applySchedulePreset('tomorrow')}
                            className="rounded-md border border-[var(--line)] bg-[var(--surface-2)] px-2 py-1 text-[11px] font-medium hover:border-[#16a34a] hover:text-[#15803d]"
                          >
                            Amanhã 08:00
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <label className="space-y-1">
                            <span className="text-[11px] text-[var(--muted)] font-medium block">
                              Data do envio
                            </span>
                            <input
                              type="date"
                              value={scheduleDate}
                              onChange={(e) => setScheduleDate(e.target.value)}
                              className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-2 py-1.5 text-xs focus:outline-none focus:border-[#16a34a]"
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="text-[11px] text-[var(--muted)] font-medium block">
                              Horário
                            </span>
                            <input
                              type="time"
                              value={scheduleTime}
                              onChange={(e) => setScheduleTime(e.target.value)}
                              className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-2 py-1.5 text-xs focus:outline-none focus:border-[#16a34a]"
                            />
                          </label>
                        </div>

                        <label className="space-y-1 block">
                          <span className="text-[11px] text-[var(--muted)] font-medium block">
                            Texto da mensagem
                          </span>
                          <textarea
                            rows={2}
                            value={scheduleText}
                            onChange={(e) => setScheduleText(e.target.value)}
                            placeholder={`Escreva a mensagem para ${selected.first}...`}
                            className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface-2)] p-2 text-xs resize-y focus:outline-none focus:border-[#16a34a]"
                          />
                        </label>

                        <div className="flex items-center justify-end gap-2 pt-0.5">
                          <button
                            type="button"
                            onClick={() => setScheduleMenuOpen(false)}
                            className="rounded-lg border border-[var(--line)] px-3 py-1.5 text-xs font-semibold text-[var(--muted)] hover:text-[var(--ink)]"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            onClick={handleScheduleMessage}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#16834a] text-white px-3 py-1.5 text-xs font-semibold hover:brightness-105"
                          >
                            <Clock className="h-3.5 w-3.5" />
                            Agendar envio
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 relative">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setChannelMenuOpen((o) => !o)}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                            composerChannel === 'Nota Interna'
                              ? 'border-[#eab308] bg-[#fef9c3] text-[#854d0e] dark:border-[#854d0e] dark:bg-[#2a220e] dark:text-[#fde68a]'
                              : 'border-[var(--line)] bg-[var(--surface)] dark:bg-[#141816] text-[var(--ink)] hover:border-[var(--accent)]'
                          }`}
                        >
                          {composerChannel === 'Nota Interna' ? (
                            <FileText className="h-3.5 w-3.5 text-[#a16207] dark:text-[#facc15]" />
                          ) : (
                            <MessageSquare className="h-3.5 w-3.5 text-[#16a34a] dark:text-[#4ade80]" />
                          )}
                          <span>{composerChannel}</span>
                          <ChevronDown className="h-3 w-3 text-[var(--muted)]" />
                        </button>

                        {composerChannel === 'Nota Interna' && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#a16207] dark:text-[#facc15]">
                            <Lock className="h-3 w-3" />
                            Visível só para a equipe
                          </span>
                        )}
                      </div>

                      {channelMenuOpen && (
                        <div className="absolute left-0 bottom-full mb-1 w-44 rounded-xl border border-[var(--line)] bg-[var(--surface)] shadow-xl p-1 z-30 text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              setComposerChannel('Whatsapp');
                              setChannelMenuOpen(false);
                            }}
                            className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[var(--surface-2)] flex items-center gap-2 font-medium"
                          >
                            <MessageSquare className="h-3.5 w-3.5 text-[#16a34a] dark:text-[#4ade80]" />
                            Whatsapp
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setComposerChannel('Nota Interna');
                              setChannelMenuOpen(false);
                            }}
                            className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[var(--surface-2)] flex items-center gap-2 font-medium"
                          >
                            <FileText className="h-3.5 w-3.5 text-[#ca8a04] dark:text-[#facc15]" />
                            Nota Interna
                          </button>
                        </div>
                      )}

                      {isAdmin && (
                        <button
                          type="button"
                          disabled={gradingLoading}
                          onClick={() => void handleRaiseGrade()}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent)] hover:underline disabled:opacity-60"
                        >
                          <Award className="h-3 w-3" />
                          {gradingLoading ? 'Avaliando...' : 'Levantar nota'}
                        </button>
                      )}
                    </div>

                    <div
                      className={`rounded-xl border overflow-visible transition-colors ${
                        composerChannel === 'Nota Interna'
                          ? 'border-[#eab308]/80 bg-[#fefce8] focus-within:border-[#ca8a04] dark:border-[#854d0e]/80 dark:bg-[#221c0c] dark:focus-within:border-[#eab308]'
                          : 'border-[var(--line)] bg-white focus-within:border-[var(--accent)] dark:bg-[#101412] dark:border-[#222825] dark:focus-within:border-[#1ea866]'
                      }`}
                    >
                      <textarea
                        ref={composerRef}
                        id="composer"
                        rows={2}
                        value={composer}
                        onChange={(e) => {
                          setComposer(e.target.value);
                          setSuggIdx(0);
                        }}
                        onKeyDown={(e) => {
                          if (composerChannel === 'Nota Interna' && e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            if (!composer.trim()) return;
                            handleSubmitInternalNote(composer);
                            setComposer('');
                            return;
                          }
                          handleComposerKeyDown(e);
                        }}
                        placeholder={
                          composerChannel === 'Nota Interna'
                            ? 'Escreva uma nota interna para a equipe (não envia ao paciente)...'
                            : 'Escreva sua mensagem... (ou / para atalhos)'
                        }
                        className="w-full bg-transparent px-3 pt-2.5 pb-1 text-sm resize-y min-h-[46px] focus:outline-none"
                      />

                      <div className="px-2.5 pb-2 pt-1 flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1 text-[var(--muted)]">
                          <button
                            type="button"
                            onClick={() => wrapComposerFormat('*')}
                            title="Negrito (*texto*)"
                            className="h-6 w-6 rounded hover:bg-[var(--surface-2)] hover:text-[var(--ink)] grid place-items-center"
                          >
                            <Bold className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => wrapComposerFormat('_')}
                            title="Itálico (_texto_)"
                            className="h-6 w-6 rounded hover:bg-[var(--surface-2)] hover:text-[var(--ink)] grid place-items-center"
                          >
                            <Italic className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => wrapComposerFormat('~')}
                            title="Tachado (~texto~)"
                            className="h-6 w-6 rounded hover:bg-[var(--surface-2)] hover:text-[var(--ink)] grid place-items-center"
                          >
                            <Underline className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center gap-1 relative">
                          <button
                            type="button"
                            onClick={() => setChatTopTab('respostas')}
                            title="Respostas Rápidas"
                            className="h-7 w-7 rounded-lg text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)] grid place-items-center"
                          >
                            <BookOpen className="h-3.5 w-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setComposer('/');
                              composerRef.current?.focus();
                            }}
                            title="Inserir atalho /"
                            className="h-7 px-1.5 rounded-lg text-[11px] font-mono-num font-bold text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)] grid place-items-center"
                          >
                            {'{/}'}
                          </button>

                          <label
                            title="Anexar arquivo"
                            className="relative overflow-hidden h-7 w-7 rounded-lg text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)] grid place-items-center cursor-pointer"
                          >
                            <Paperclip className="h-3.5 w-3.5" />
                            <input
                              type="file"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  setComposer((c) => `${c}${c ? ' ' : ''}[Anexo: ${file.name}]`);
                                  onToast(`Arquivo "${file.name}" preparado no compositor.`);
                                }
                              }}
                              className="absolute inset-0 opacity-0 cursor-pointer"
                            />
                          </label>

                          <div className="relative">
                            <button
                              type="button"
                              onClick={() => setEmojiMenuOpen((o) => !o)}
                              title="Inserir emoji"
                              className="h-7 w-7 rounded-lg text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)] grid place-items-center"
                            >
                              <Smile className="h-3.5 w-3.5" />
                            </button>
                            {emojiMenuOpen && (
                              <div className="absolute right-0 bottom-full mb-1 rounded-xl border border-[var(--line)] bg-[var(--surface)] shadow-xl p-1.5 flex items-center gap-1 z-30">
                                {['😊', '💚', '👍', '🙏', '📅', '✨'].map((em) => (
                                  <button
                                    key={em}
                                    type="button"
                                    onClick={() => {
                                      setComposer((c) => `${c}${em}`);
                                      setEmojiMenuOpen(false);
                                      composerRef.current?.focus();
                                    }}
                                    className="h-7 w-7 rounded-lg hover:bg-[var(--surface-2)] text-sm grid place-items-center"
                                  >
                                    {em}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              setScheduleMenuOpen(false);
                              setComposerChannel((ch) =>
                                ch === 'Nota Interna' ? 'Whatsapp' : 'Nota Interna'
                              );
                              composerRef.current?.focus();
                            }}
                            aria-pressed={composerChannel === 'Nota Interna'}
                            title={
                              composerChannel === 'Nota Interna'
                                ? 'Modo Nota Interna ativo (clique para voltar ao WhatsApp)'
                                : 'Deixar nota interna'
                            }
                            className={`h-7 w-7 rounded-lg grid place-items-center transition-colors ${
                              composerChannel === 'Nota Interna'
                                ? 'bg-[#f0fdf4] text-[#0e5a36] ring-1 ring-[#16a34a]/35 dark:bg-[#0d3b2b] dark:text-[#34d399] dark:ring-[#1ea866]/40'
                                : 'text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]'
                            }`}
                          >
                            <FileText className="h-3.5 w-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setChannelMenuOpen(false);
                              setScheduleMenuOpen((o) => {
                                const next = !o;
                                if (next) {
                                  if (!scheduleDate) setScheduleDate(getTodayMeta().todayKey);
                                  if (composer.trim()) setScheduleText(composer);
                                }
                                return next;
                              });
                            }}
                            aria-pressed={scheduleMenuOpen}
                            title="Agendar mensagem"
                            className={`h-7 w-7 rounded-lg grid place-items-center transition-colors relative ${
                              scheduleMenuOpen || (scheduledMsgs[selected.id] || []).length > 0
                                ? 'bg-[#f0fdf4] text-[#0e5a36] ring-1 ring-[#16a34a]/35 dark:bg-[#0d3b2b] dark:text-[#34d399] dark:ring-[#1ea866]/40'
                                : 'text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]'
                            }`}
                          >
                            <Clock className="h-3.5 w-3.5" />
                          </button>

                          <span className="h-4 w-px bg-[var(--line)] mx-0.5" />

                          <button
                            type="button"
                            onClick={() =>
                              onToast('Use a área de Notas à direita para anexar áudio interno.')
                            }
                            title="Mensagem de áudio"
                            className="h-7 w-7 rounded-lg text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)] grid place-items-center"
                          >
                            <Mic className="h-3.5 w-3.5" />
                          </button>

                          <button
                            type="button"
                            data-coach="sim-send"
                            onClick={() => {
                              if (composerChannel === 'Nota Interna') {
                                if (!composer.trim()) {
                                  onToast('Escreva uma nota interna antes de salvar.');
                                  return;
                                }
                                handleSubmitInternalNote(composer);
                                setComposer('');
                                return;
                              }
                              handleSendMessage();
                            }}
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                              composerChannel === 'Nota Interna'
                                ? 'bg-[#fef08a] text-[#713f12] hover:bg-[#fde047] dark:bg-[#854d0e] dark:text-[#fef08a] dark:hover:bg-[#a16207]'
                                : 'text-[#15803d] hover:bg-[#dcfce7] dark:text-[#e2ece7] dark:hover:bg-[#19211d]'
                            }`}
                          >
                            <span>{composerChannel === 'Nota Interna' ? 'Salvar nota' : 'Enviar'}</span>
                            <Send className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="flex-1 chat-doodle-bg relative flex flex-col items-center justify-center p-8 text-center">
                <div className="flex items-center -space-x-3 mb-4">
                  <div className="h-12 w-12 rounded-full border-2 border-white dark:border-[#0c0f0e] bg-[#d2f0da] text-[#146c3b] font-bold text-sm grid place-items-center shadow-sm">
                    AV
                  </div>
                  <div className="h-14 w-14 rounded-full border-2 border-white dark:border-[#0c0f0e] bg-[#e8dcc8] text-[#6b4f26] font-bold text-base grid place-items-center shadow-md z-10">
                    MP
                  </div>
                  <div className="h-12 w-12 rounded-full border-2 border-white dark:border-[#0c0f0e] bg-[#dbe8fa] text-[#1f5fae] font-bold text-sm grid place-items-center shadow-sm">
                    GD
                  </div>
                </div>
                <h2 className="text-lg font-bold text-[var(--ink)]">Sem conversas por aqui!</h2>
                <p className="text-xs text-[var(--muted)] max-w-xs mt-1.5 leading-relaxed">
                  Você ainda não iniciou nenhuma conversa no chat. Acesse um contato e inicie uma
                  conversa agora.
                </p>

                {visibleList.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setAllowEmptyState(false);
                      setSelectedId(visibleList[0].id);
                    }}
                    className="mt-4 rounded-xl bg-[#16834a] text-white px-4 py-2 text-xs font-semibold shadow-sm hover:brightness-105"
                  >
                    Abrir primeiro contato da fila
                  </button>
                )}
              </div>
            )}
          </section>

          {/* Coluna 3 + Coluna 4: Painel Direito ClickChat (7 Visões) + Mini Barra de Ícones */}
          <div
            className={`flex min-h-0 bg-[var(--surface)] transition-all ${
              rightCollapsed ? 'lg:w-[50px]' : 'lg:w-[356px]'
            }`}
          >
            <aside
              className={
                rightCollapsed
                  ? 'hidden'
                  : 'flex-1 min-w-0 overflow-y-auto flex flex-col bg-[var(--surface)]'
              }
            >
              {selected ? (
                (() => {
                  const panelTitle =
                    rightRailTab === 'profile'
                      ? `Detalhes do ${selected.isMed ? 'Médico' : 'Paciente'}`
                      : rightRailTab === 'notes'
                        ? 'Notas'
                        : rightRailTab === 'dialogs'
                          ? 'Diálogos'
                          : rightRailTab === 'history'
                            ? 'Histórico'
                            : rightRailTab === 'attributes'
                              ? 'Atributos'
                              : rightRailTab === 'media'
                                ? 'Mídias'
                                : 'Extensão CRM';

                  const numSeed =
                    selected.id
                      .split('')
                      .reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 7) >>> 0;
                  const userAttrId = String(780000 + (numSeed % 19999));
                  const negAttrId = String(810000 + (numSeed % 19999));
                  const trackingCode = `TR${String(17000 + (numSeed % 8999)).padStart(7, '0')}`;
                  const payUuid = `691b52c5-${String(1000 + (numSeed % 8999))}-4bc4-bc1f-${String(
                    100000000000 + (numSeed % 899999999999)
                  ).slice(0, 12)}`;
                  const currentLinks = buildConsultationLinks(selected.proc);
                  const dateBr = selected.data.replaceAll('-', '/');
                  const selectedCrm = resolvePatientCrmState(selected);

                  const defaultTags = [
                    selected.isMed
                      ? 'Corpo Clínico'
                      : `Código de Indicação (${selected.proc})`,
                    selected.tipo,
                    shortDept(selected.dept),
                  ];
                  const activeTags = patientTags[selected.id] ?? defaultTags;
                  const primaryTag = activeTags[0];
                  const extraTags = activeTags.slice(1);

                  const systemNotes = [
                    ...selected.msgs
                      .filter((m) => m.from === 'api' || (m.from === 'evt' && /diálogo|lembrete|anamnese/i.test(m.text)))
                      .map((m) => ({
                        id: m.id,
                        text: m.text,
                        timestamp: `${dateBr}, ${m.t || '08:10'}`,
                      })),
                    {
                      id: `${selected.id}-sys-10m`,
                      text: 'Diálogo API | Lembrete 10m - Paciente iniciado por: Sistema',
                      timestamp: `${dateBr}, 08:10`,
                    },
                    {
                      id: `${selected.id}-sys-anam`,
                      text: 'Diálogo API | Anamnese já respondida iniciado por: Sistema',
                      timestamp: `${dateBr}, 07:02`,
                    },
                    {
                      id: `${selected.id}-sys-2h`,
                      text: 'Diálogo API | Lembrete 2h iniciado por: Sistema',
                      timestamp: `${dateBr}, 05:50`,
                    },
                  ];

                  const allDialogs = [
                    'PAUSAR REMARKETING',
                    'Pausar Remarketing',
                    'Pix pagamento consulta - SEM CPF',
                    'Mensagem Direta | Link Anamnese',
                    'Cobrança Agendamento - Sugerir horário',
                    'Solicitação de contato pipeline',
                    'API | Anamnese não respondida',
                    'API | Prescrição Medica - Envio de Receita',
                    'Mensagem Direta | Confirmação de Agendamento Consulta',
                    'Consulta Médica | Solicitar review da consulta',
                    'API | Lembrete 10m - Paciente',
                    'INICIAL - Solicitação de Contato',
                  ];
                  const filteredDialogs = dialogSearch.trim()
                    ? allDialogs.filter((d) =>
                        d.toLowerCase().includes(dialogSearch.trim().toLowerCase())
                      )
                    : allDialogs;

                  const hasStoredOrcamento =
                    !selectedCrm.awaitingScheduling &&
                    (selectedCrm.hasCompletedConsult || selectedCrm.hasDelivery);
                  const patientOrcamentos = [
                    ...(extraOrcamentos[selected.id] || []),
                    ...(hasStoredOrcamento
                      ? [
                          {
                            id: `160${String(900 + (numSeed % 99))}`,
                            valor: '590,00',
                            status: 'Confirmado',
                            dataHora: `${selected.hist.entregas[0]?.data || dateBr} às 11:43`,
                            criador: assignedAgent,
                            desc: 'Tratamento Canabidiol · 1 Frasco + Acompanhamento',
                          },
                        ]
                      : []),
                  ];

                  return (
                    <>
                      {/* Shared Panel Header */}
                      <div className="px-3.5 py-3 border-b border-[var(--line)] flex items-center gap-2.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setRightCollapsed(true)}
                          title="Recolher coluna"
                          aria-label="Recolher coluna"
                          className="h-7 w-7 rounded-lg border border-[var(--line)] grid place-items-center text-[var(--muted)] hover:text-[var(--ink)] shrink-0"
                        >
                          <PanelRightClose className="h-3.5 w-3.5" />
                        </button>
                        <strong className="text-sm font-bold truncate text-[var(--ink)]">
                          {panelTitle}
                        </strong>
                      </div>

                      {/* 1. DETALHES DO PACIENTE */}
                      {rightRailTab === 'profile' && (
                        <div className="divide-y divide-[var(--line)]">
                          <div className="p-3.5 space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className="relative h-10 w-10 rounded-full bg-[#d1fae5] text-[#15803d] dark:bg-[#0d3b2b] dark:text-[#34d399] font-bold text-xs grid place-items-center shrink-0">
                                  {initials(selected.nome)}
                                  <span
                                    title="WhatsApp conectado"
                                    className="absolute -bottom-0.5 -right-0.5 h-4 w-4 rounded-full bg-[#22c55e] border-2 border-[var(--surface)] grid place-items-center text-white"
                                  >
                                    <MessageSquare className="h-2 w-2" />
                                  </span>
                                </div>
                                <div className="min-w-0">
                                  <strong className="text-[13px] font-bold block truncate text-[var(--ink)]">
                                    {selected.nome}
                                  </strong>
                                  <span className="text-[11px] text-[var(--muted)] font-mono-num block truncate">
                                    {selected.tel}
                                  </span>
                                </div>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  title="Copiar telefone"
                                  aria-label="Copiar telefone"
                                  onClick={() => {
                                    void navigator.clipboard?.writeText(selected.tel);
                                    onToast(`Telefone ${selected.tel} copiado!`);
                                  }}
                                  className="h-7 w-7 rounded-lg border border-[var(--line)] bg-[var(--surface)] grid place-items-center text-[var(--muted)] hover:text-[#0e5a36] hover:border-[#0e5a36]"
                                >
                                  <Copy className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  title="Abrir Negociação no CRM"
                                  aria-label="Abrir Negociação no CRM"
                                  onClick={() => setNegOpen(true)}
                                  className="h-7 w-7 rounded-lg border border-[var(--line)] bg-[var(--surface)] grid place-items-center text-[var(--muted)] hover:text-[#0e5a36] hover:border-[#0e5a36]"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  title="Editar dados do contato"
                                  aria-label="Editar dados do contato"
                                  onClick={() => {
                                    setEditContactName(selected.nome);
                                    setEditContactTel(selected.tel);
                                    setEditContactOpen((o) => !o);
                                  }}
                                  className="h-7 w-7 rounded-lg border border-[var(--line)] bg-[var(--surface)] grid place-items-center text-[var(--muted)] hover:text-[#0e5a36] hover:border-[#0e5a36]"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>

                            {editContactOpen && (
                              <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-2)] p-2.5 space-y-2 text-xs">
                                <input
                                  type="text"
                                  value={editContactName}
                                  onChange={(e) => setEditContactName(e.target.value)}
                                  placeholder="Nome completo"
                                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs"
                                />
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="text"
                                    value={editContactTel}
                                    onChange={(e) => setEditContactTel(e.target.value)}
                                    placeholder="Telefone"
                                    className="flex-1 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-mono-num"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const n = editContactName.trim();
                                      const t = editContactTel.trim();
                                      if (n) {
                                        updatePatient(selected.id, (p) => ({
                                          ...p,
                                          nome: n,
                                          first: n.split(' ')[0] || p.first,
                                          tel: t || p.tel,
                                        }));
                                        onToast('Dados do contato atualizados.');
                                      }
                                      setEditContactOpen(false);
                                    }}
                                    className="rounded-lg bg-[#0e5a36] text-white px-2.5 py-1.5 text-[11px] font-semibold"
                                  >
                                    Salvar
                                  </button>
                                </div>
                              </div>
                            )}

                            {/* Tags Row (Neutral Gray Pill + Dropdown + Green Dashed + Button) */}
                            <div className="flex items-center flex-wrap gap-1.5 relative">
                              {primaryTag && (
                                <span className="inline-flex items-center gap-1 rounded-full border border-[#cbd5e1] bg-[#f8fafc] text-[#334155] dark:border-[#2a322d] dark:bg-[#171c19] dark:text-[#d5ded9] px-2.5 py-0.5 text-[11px] font-medium max-w-[165px]">
                                  <span className="truncate">{primaryTag}</span>
                                  <button
                                    type="button"
                                    aria-label={`Remover tag ${primaryTag}`}
                                    onClick={() =>
                                      setPatientTags((prev) => ({
                                        ...prev,
                                        [selected.id]: activeTags.filter((_, idx) => idx !== 0),
                                      }))
                                    }
                                    className="text-[#64748b] hover:text-[#0f172a] dark:text-[#8b9590] dark:hover:text-[#eef3f0] shrink-0"
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                </span>
                              )}

                              {extraTags.length > 0 && (
                                <div className="relative">
                                  <button
                                    type="button"
                                    onClick={() => setTagDropdownOpen((o) => !o)}
                                    className="inline-flex items-center gap-0.5 rounded-full border border-[#cbd5e1] bg-[#f8fafc] text-[#334155] dark:border-[#2a322d] dark:bg-[#171c19] dark:text-[#d5ded9] px-2 py-0.5 text-[11px] font-semibold hover:text-[var(--ink)]"
                                  >
                                    <span>+{extraTags.length}</span>
                                    <ChevronDown className="h-3 w-3" />
                                  </button>
                                  {tagDropdownOpen && (
                                    <div className="absolute left-0 top-full mt-1 w-48 rounded-xl border border-[var(--line)] bg-[var(--surface)] shadow-xl p-1.5 z-30 space-y-1">
                                      {extraTags.map((tg, idx) => (
                                        <div
                                          key={tg}
                                          className="flex items-center justify-between gap-1 rounded-lg px-2 py-1 text-[11px] bg-[var(--surface-2)]"
                                        >
                                          <span className="truncate">{tg}</span>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setPatientTags((prev) => ({
                                                ...prev,
                                                [selected.id]: activeTags.filter(
                                                  (_, i) => i !== idx + 1
                                                ),
                                              }))
                                            }
                                            className="text-[var(--muted)] hover:text-[var(--danger)]"
                                          >
                                            <X className="h-3 w-3" />
                                          </button>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              )}

                              <button
                                type="button"
                                onClick={() => setTagInputOpen((o) => !o)}
                                title="Adicionar tag"
                                aria-label="Adicionar tag"
                                className="h-6 w-6 rounded-full border border-dashed border-[#15803d] text-[#15803d] hover:bg-[#dcfce7] dark:border-[#1ea866] dark:text-[#34d399] dark:hover:bg-[#0d3b2b] grid place-items-center transition-colors"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>

                            {tagInputOpen && (
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  value={newTagText}
                                  onChange={(e) => setNewTagText(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' && newTagText.trim()) {
                                      e.preventDefault();
                                      setPatientTags((prev) => ({
                                        ...prev,
                                        [selected.id]: [...activeTags, newTagText.trim()],
                                      }));
                                      setNewTagText('');
                                      setTagInputOpen(false);
                                    }
                                  }}
                                  placeholder="Nova tag..."
                                  className="flex-1 rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-2.5 py-1 text-xs focus:outline-none focus:border-[#15803d]"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (!newTagText.trim()) return;
                                    setPatientTags((prev) => ({
                                      ...prev,
                                      [selected.id]: [...activeTags, newTagText.trim()],
                                    }));
                                    setNewTagText('');
                                    setTagInputOpen(false);
                                  }}
                                  className="rounded-lg bg-[#15803d] text-white px-2.5 py-1 text-[11px] font-semibold"
                                >
                                  Add
                                </button>
                              </div>
                            )}
                          </div>

                          {/* Dados do Atendimento (Clean 5-row table matching screenshot) */}
                          <div className="p-3.5 space-y-2.5">
                            <button
                              type="button"
                              onClick={() => setDadosOpen((o) => !o)}
                              className="w-full flex items-center justify-between text-xs font-bold text-[var(--ink)]"
                            >
                              <span className="inline-flex items-center gap-2">
                                <Headphones className="h-3.5 w-3.5 text-[var(--muted)]" />
                                <span>Dados do Atendimento</span>
                              </span>
                              {dadosOpen ? (
                                <ChevronUp className="h-3.5 w-3.5 text-[var(--muted)]" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5 text-[var(--muted)]" />
                              )}
                            </button>

                            {dadosOpen && (
                              <div className="space-y-2.5 text-xs pt-1">
                                {/* Departamento (#dept-btn) */}
                                <div className="flex items-center justify-between gap-2 relative">
                                  <span className="text-[var(--muted)]">Departamento</span>
                                  <button
                                    type="button"
                                    id="dept-btn"
                                    onClick={() => {
                                      setDeptOpen((o) => !o);
                                      setAtendOpen(false);
                                    }}
                                    className="inline-flex items-center gap-1 font-semibold text-[var(--ink)] hover:text-[var(--accent)] max-w-[170px]"
                                  >
                                    <span className="truncate">{shortDept(selected.dept)}</span>
                                    <ChevronDown className="h-3 w-3 shrink-0" />
                                  </button>

                                  {deptOpen && (
                                    <div className="absolute right-0 top-full mt-1 w-60 rounded-xl border border-[var(--line)] bg-[var(--surface)] shadow-xl p-1 max-h-64 overflow-y-auto z-30">
                                      {(() => {
                                        const seen = new Set<string>();
                                        return cfg.encaminharDepartamentos.map((d) => {
                                          const k = deptKey(d);
                                          const coachAttr = !seen.has(k) ? `dept-${k}` : undefined;
                                          seen.add(k);
                                          return (
                                            <button
                                              key={d}
                                              type="button"
                                              data-coach={coachAttr}
                                              onClick={() => handleForwardDept(d)}
                                              className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs ${
                                                deptKey(d) === deptKey(selected.dept)
                                                  ? 'text-[var(--accent)] font-bold'
                                                  : 'hover:bg-[var(--accent-soft)]'
                                              }`}
                                            >
                                              {d}
                                            </button>
                                          );
                                        });
                                      })()}
                                    </div>
                                  )}
                                </div>

                                {/* Responsável */}
                                <div className="flex items-center justify-between gap-2 relative">
                                  <span className="text-[var(--muted)]">Responsável</span>
                                  <button
                                    type="button"
                                    aria-label="Responsável"
                                    onClick={() => {
                                      setRespOpen((o) => !o);
                                      setDeptOpen(false);
                                      setAtendOpen(false);
                                      setStageOpen(false);
                                    }}
                                    className="inline-flex items-center gap-1.5 font-semibold text-xs text-[var(--ink)] hover:text-[var(--accent)] max-w-[175px]"
                                  >
                                    {isUnassigned ? (
                                      <>
                                        <span className="h-5 w-5 rounded-full bg-[var(--surface-2)] border border-[var(--line)] text-[var(--muted)] grid place-items-center shrink-0">
                                          <X className="h-3 w-3" />
                                        </span>
                                        <span className="truncate text-[var(--muted)] font-medium">
                                          Sem responsável
                                        </span>
                                      </>
                                    ) : (
                                      <>
                                        <span className="relative h-5 w-5 rounded-full bg-[var(--surface-2)] border border-[var(--line)] text-[10px] font-bold grid place-items-center shrink-0">
                                          {initials(assignedAgent)}
                                          <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full bg-[#22c55e] border border-white" />
                                        </span>
                                        <span className="truncate">{assignedAgent}</span>
                                      </>
                                    )}
                                    <ChevronDown className="h-3 w-3 text-[var(--muted)] shrink-0" />
                                  </button>

                                  {respOpen && (
                                    <>
                                      <div
                                        className="fixed inset-0 z-20"
                                        onClick={() => setRespOpen(false)}
                                      />
                                      <div className="absolute right-0 top-full mt-1.5 w-64 rounded-2xl border border-[var(--line)] bg-[var(--surface)] shadow-2xl p-2 z-30 space-y-1.5 text-xs">
                                        <div className="flex items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface-2)] px-2.5 py-1.5">
                                          <Search className="h-3.5 w-3.5 text-[var(--muted)] shrink-0" />
                                          <input
                                            type="text"
                                            value={respSearch}
                                            onChange={(e) => setRespSearch(e.target.value)}
                                            placeholder="Pesquisar usuário"
                                            className="w-full bg-transparent text-xs text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none"
                                          />
                                        </div>

                                        <button
                                          type="button"
                                          onClick={() => {
                                            setAssignedByPatient((prev) => ({
                                              ...prev,
                                              [selected.id]: '__none__',
                                            }));
                                            updatePatient(selected.id, (p) => ({
                                              ...p,
                                              msgs: [
                                                ...p.msgs,
                                                {
                                                  id: nextMsgId(),
                                                  from: 'evt',
                                                  text: 'Responsável removido do atendimento.',
                                                  t: nowTime(),
                                                },
                                              ],
                                            }));
                                            setRespOpen(false);
                                            setRespSearch('');
                                            onToast('Responsável removido do atendimento.');
                                          }}
                                          className={`w-full flex items-center gap-2.5 px-2 py-2 rounded-xl text-left transition-colors ${
                                            isUnassigned
                                              ? 'bg-[var(--surface-2)] font-semibold'
                                              : 'hover:bg-[var(--surface-2)]'
                                          }`}
                                        >
                                          <span className="h-7 w-7 rounded-full bg-[#e5e7eb] dark:bg-[#2a332e] text-[var(--muted)] grid place-items-center shrink-0">
                                            <X className="h-3.5 w-3.5" />
                                          </span>
                                          <span className="flex-1 text-[var(--ink)] font-medium">
                                            Remover responsável
                                          </span>
                                          {isUnassigned && (
                                            <Check className="h-3.5 w-3.5 text-[#15803d] shrink-0" />
                                          )}
                                        </button>

                                        <div className="max-h-52 overflow-y-auto divide-y divide-[var(--line)]/40">
                                          {deptAssignees.options
                                            .filter((person) =>
                                              !respSearch.trim()
                                                ? true
                                                : person
                                                    .toLowerCase()
                                                    .includes(respSearch.trim().toLowerCase())
                                            )
                                            .map((person) => {
                                              const isCurrent =
                                                !isUnassigned && assignedAgent === person;
                                              return (
                                                <button
                                                  key={person}
                                                  type="button"
                                                  onClick={() => {
                                                    setAssignedByPatient((prev) => ({
                                                      ...prev,
                                                      [selected.id]: person,
                                                    }));
                                                    setRespOpen(false);
                                                    setRespSearch('');
                                                    onToast(`Responsável alterado para ${person}.`);
                                                  }}
                                                  className="w-full flex items-center gap-2.5 px-2 py-2 rounded-xl text-left hover:bg-[var(--surface-2)] transition-colors"
                                                >
                                                  <span className="relative h-7 w-7 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] font-bold text-[10px] grid place-items-center shrink-0">
                                                    {initials(person)}
                                                    <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-[#22c55e] border-2 border-[var(--surface)]" />
                                                  </span>
                                                  <span className="flex-1 truncate font-medium text-[var(--ink)]">
                                                    {person}
                                                  </span>
                                                  {isCurrent && (
                                                    <Check className="h-3.5 w-3.5 text-[#15803d] shrink-0" />
                                                  )}
                                                </button>
                                              );
                                            })}
                                        </div>
                                      </div>
                                    </>
                                  )}
                                </div>

                                {/* Status (#atend-btn) */}
                                <div className="flex items-center justify-between gap-2 relative">
                                  <span className="text-[var(--muted)]">Status</span>
                                  <button
                                    type="button"
                                    id="atend-btn"
                                    onClick={() => {
                                      setAtendOpen((o) => !o);
                                      setDeptOpen(false);
                                      setRespOpen(false);
                                      setStageOpen(false);
                                    }}
                                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${getChatStatusBadgeStyle(
                                      selected.atend,
                                      0
                                    )}`}
                                  >
                                    <span>{selected.atend}</span>
                                    <ChevronDown className="h-3 w-3" />
                                  </button>

                                  {atendOpen && (
                                    <div className="absolute right-0 top-full mt-1 w-44 rounded-xl border border-[var(--line)] bg-[var(--surface)] shadow-xl p-1 z-30">
                                      {ATEND_LIST.map((item) => (
                                        <button
                                          key={item.v}
                                          type="button"
                                          data-coach={`atend-${item.v.replace(/\s+/g, '-')}`}
                                          onClick={() => handleChangeAtend(item.v)}
                                          className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[var(--accent-soft)]"
                                        >
                                          <StatusBadge tone={item.tone}>{item.v}</StatusBadge>
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                </div>

                                {/* Funil / Etapa */}
                                <div className="flex items-center justify-between gap-2 relative">
                                  <span className="text-[var(--muted)]">Etapa</span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setStageOpen((o) => !o);
                                      setDeptOpen(false);
                                      setAtendOpen(false);
                                      setRespOpen(false);
                                    }}
                                    className="inline-flex items-center gap-1 font-medium text-[var(--ink)] hover:text-[var(--accent)] max-w-[175px]"
                                  >
                                    <span className="truncate">{selectedCrm.stage}</span>
                                    <ChevronDown className="h-3 w-3 shrink-0 text-[var(--muted)]" />
                                  </button>

                                  {stageOpen && (
                                    <>
                                      <div
                                        className="fixed inset-0 z-20"
                                        onClick={() => setStageOpen(false)}
                                      />
                                      <div className="absolute right-0 top-full mt-1 w-60 rounded-xl border border-[var(--line)] bg-[var(--surface)] shadow-xl p-1.5 max-h-64 overflow-y-auto z-30 text-xs">
                                        {(
                                          CRM_PIPELINES.find(
                                            (g) => g.pipeline === selectedCrm.pipeline
                                          )?.stages || CRM_PIPELINES[1].stages
                                        ).map((etapa) => {
                                          const currentStage = selectedCrm.stage;
                                          return (
                                            <button
                                              key={etapa}
                                              type="button"
                                              onClick={() => {
                                                updatePatient(selected.id, (p) => ({
                                                  ...p,
                                                  pipeline: selectedCrm.pipeline,
                                                  crm: etapa as PatientCase['crm'],
                                                  msgs: [
                                                    ...p.msgs,
                                                    {
                                                      id: nextMsgId(),
                                                      from: 'evt',
                                                      text: `Etapa alterada para "${selectedCrm.pipeline} · ${etapa}"`,
                                                      t: nowTime(),
                                                    },
                                                  ],
                                                }));
                                                setStageOpen(false);
                                                onToast(`Etapa alterada para ${etapa}.`);
                                              }}
                                              className={`w-full text-left px-2.5 py-1.5 rounded-lg flex items-center gap-2 ${
                                                currentStage === etapa
                                                  ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-bold'
                                                  : 'hover:bg-[var(--surface-2)] text-[var(--ink)]'
                                              }`}
                                            >
                                              <span
                                                className={`h-3.5 w-3.5 rounded-full shrink-0 flex items-center justify-center ${
                                                  currentStage === etapa
                                                    ? 'border-2 border-[#15803d]'
                                                    : 'border border-[#cbd5e1]'
                                                }`}
                                              >
                                                {currentStage === etapa && (
                                                  <span className="h-1.5 w-1.5 rounded-full bg-[#15803d]" />
                                                )}
                                              </span>
                                              <span className="truncate">{etapa}</span>
                                            </button>
                                          );
                                        })}
                                      </div>
                                    </>
                                  )}
                                </div>

                                {/* Médico */}
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[var(--muted)]">Médico</span>
                                  <span className="font-medium text-[var(--ink)] truncate max-w-[165px]">
                                    {selected.isMed || selectedCrm.awaitingScheduling
                                      ? '—'
                                      : selected.medico}
                                  </span>
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Diálogos Favoritos (Directly below Dados do Atendimento, matching screenshot) */}
                          <div className="p-3.5 space-y-2.5">
                            <button
                              type="button"
                              onClick={() => setFavoritosOpen((o) => !o)}
                              className="w-full flex items-center justify-between text-xs font-bold text-[var(--ink)]"
                            >
                              <span className="inline-flex items-center gap-2">
                                <MessageSquare className="h-3.5 w-3.5 text-[var(--muted)]" />
                                <span>Diálogos Favoritos</span>
                              </span>
                              {favoritosOpen ? (
                                <ChevronUp className="h-3.5 w-3.5 text-[var(--muted)]" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5 text-[var(--muted)]" />
                              )}
                            </button>

                            {favoritosOpen && (
                              <div className="rounded-xl bg-[var(--surface-2)]/80 px-1.5 py-1 divide-y divide-[var(--line)]/60">
                                {allDialogs
                                  .filter((d) => favoriteDialogs.includes(d))
                                  .map((fav) => (
                                    <div
                                      key={fav}
                                      className="group w-full px-1.5 py-2 text-left text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface)] rounded-lg flex items-center justify-between gap-1.5 transition-colors"
                                    >
                                      <button
                                        type="button"
                                        onClick={() => applyFavoriteDialog(fav)}
                                        className="flex-1 min-w-0 flex items-center gap-2 text-left"
                                      >
                                        <MoreVertical className="h-3.5 w-3.5 text-[var(--muted)] shrink-0" />
                                        <span className="leading-snug">{fav}</span>
                                      </button>
                                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                                        <button
                                          type="button"
                                          title="Remover dos favoritos"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setFavoriteDialogs((prev) =>
                                              prev.filter((item) => item !== fav)
                                            );
                                          }}
                                          className="h-6 w-6 rounded-md border border-[var(--line)] bg-[var(--surface)] grid place-items-center text-amber-500 hover:border-amber-400"
                                        >
                                          <Star className="h-3 w-3 fill-amber-400" />
                                        </button>
                                        <button
                                          type="button"
                                          title="Agendar diálogo"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setScheduleText(getDialogPreviewText(fav, selected));
                                            setScheduleMenuOpen(true);
                                            onToast(`Diálogo carregado no agendador.`);
                                          }}
                                          className="h-6 w-6 rounded-md border border-[var(--line)] bg-[var(--surface)] grid place-items-center text-[var(--muted)] hover:text-[var(--ink)] hover:border-[var(--accent)]"
                                        >
                                          <Calendar className="h-3 w-3" />
                                        </button>
                                        <button
                                          type="button"
                                          title="Executar diálogo"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            applyFavoriteDialog(fav);
                                          }}
                                          className="h-6 w-6 rounded-md border border-[var(--line)] bg-[var(--surface)] grid place-items-center text-[#15803d] hover:bg-[#dcfce7]"
                                        >
                                          <Play className="h-3 w-3" />
                                        </button>
                                      </div>
                                    </div>
                                  ))}
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {/* 2. NOTAS (Todas | Equipe | Sistema | Resumo) */}
                      {rightRailTab === 'notes' && (
                        <div className="flex-1 flex flex-col">
                          <div className="grid grid-cols-4 border-b border-[var(--line)] text-xs font-medium text-[var(--muted)]">
                            {(
                              [
                                ['todas', 'Todas'],
                                ['equipe', 'Equipe'],
                                ['sistema', 'Sistema'],
                                ['resumo', 'Resumo'],
                              ] as const
                            ).map(([k, label]) => (
                              <button
                                key={k}
                                type="button"
                                onClick={() => setNotesTab(k)}
                                className={`py-2.5 text-center border-b-2 transition-colors ${
                                  notesTab === k
                                    ? 'border-[#0e5a36] text-[#0e5a36] font-semibold'
                                    : 'border-transparent hover:text-[var(--ink)]'
                                }`}
                              >
                                {label}
                              </button>
                            ))}
                          </div>

                          <div className="p-3.5 space-y-3 flex-1">
                            {notesTab !== 'resumo' && (
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs text-[var(--ink)]">
                                  Abrir as notas minimizadas
                                </span>
                                <button
                                  type="button"
                                  role="switch"
                                  aria-checked={notesMinimized}
                                  onClick={() => setNotesMinimized((v) => !v)}
                                  className={`h-5 w-9 rounded-full p-0.5 transition-colors flex items-center ${
                                    notesMinimized ? 'bg-[#0e5a36] justify-end' : 'bg-[#cbd5e1] justify-start'
                                  }`}
                                >
                                  <span className="h-4 w-4 rounded-full bg-white shadow-xs" />
                                </button>
                              </div>
                            )}

                            {notesTab === 'resumo' ? (
                              <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-2)] p-3.5 space-y-2 text-xs">
                                <strong className="text-[var(--ink)] block">
                                  Resumo do Atendimento · {selected.first}
                                </strong>
                                <p className="text-[var(--muted)] leading-relaxed">
                                  {selected.isMed
                                    ? `Médico parceiro em ${shortDept(selected.dept)}.`
                                    : `Paciente ${selected.tipo} (${selected.proc}) agendado com ${selected.medico} para ${dateBr} às ${selected.hora}.`}
                                </p>
                                <div className="flex items-center justify-between pt-1 border-t border-[var(--line)] text-[11px]">
                                  <span className="text-[var(--muted)]">Notas da equipe:</span>
                                  <strong className="font-mono-num">{selected.notas.length}</strong>
                                </div>
                                <div className="flex items-center justify-between text-[11px]">
                                  <span className="text-[var(--muted)]">Eventos do sistema:</span>
                                  <strong className="font-mono-num">{systemNotes.length}</strong>
                                </div>
                              </div>
                            ) : (
                              <div className="space-y-2.5">
                                {/* Team Notes (Orange cards matching screenshot) */}
                                {(notesTab === 'todas' || notesTab === 'equipe') &&
                                  selected.notas.map((n) => (
                                    <div
                                      key={n.id}
                                      className="rounded-xl border border-[#fed7aa] bg-[#fff7ed] dark:border-[#5c3618] dark:bg-[#24180f] p-3 space-y-2 text-xs"
                                    >
                                      <div className="flex items-start justify-between gap-2">
                                        <div className="flex items-center gap-2 min-w-0">
                                          <div className="h-7 w-7 rounded-full bg-[#fed7aa] text-[#9a3412] dark:bg-[#4a2c15] dark:text-[#fdba74] font-bold text-[10px] grid place-items-center shrink-0">
                                            {initials(assignedAgent)}
                                          </div>
                                          <div className="min-w-0">
                                            <strong className="text-[#c2410c] dark:text-[#fb923c] font-semibold block truncate">
                                              {assignedAgent}
                                            </strong>
                                            <span className="text-[11px] text-[var(--muted)] block truncate">
                                              {shortDept(selected.dept)}
                                            </span>
                                          </div>
                                        </div>
                                        <MoreVertical className="h-3.5 w-3.5 text-[var(--muted)] shrink-0" />
                                      </div>

                                      {!notesMinimized && (
                                        <p className="text-[12px] text-[var(--ink)] leading-relaxed break-words">
                                          {n.tipo !== 'Nota' && <strong>{n.tipo}: </strong>}
                                          {n.text}
                                        </p>
                                      )}
                                      {n.audio && !notesMinimized && (
                                        <audio controls src={n.audio} className="w-full h-8" />
                                      )}

                                      <div className="flex items-center justify-between text-[11px]">
                                        <span className="inline-flex items-center gap-1 text-[#c2410c] dark:text-[#fb923c] font-medium">
                                          <Globe className="h-3 w-3" />
                                          <span>Público</span>
                                        </span>
                                        <span className="text-[var(--muted)] font-mono-num">
                                          {dateBr}, {n.t}
                                        </span>
                                      </div>
                                    </div>
                                  ))}

                                {/* System API Notes (Blue/slate cards matching screenshot) */}
                                {(notesTab === 'todas' || notesTab === 'sistema') &&
                                  systemNotes.map((sn) => (
                                    <div
                                      key={sn.id}
                                      className="rounded-xl border border-[#c7d2fe]/70 bg-[#f8fafc] dark:border-[#26333d] dark:bg-[#12171b] p-3 space-y-2 text-xs"
                                    >
                                      <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-2 min-w-0">
                                          <div className="h-7 w-7 rounded-full bg-[#e2e8f0] text-[#64748b] dark:bg-[#1e262d] dark:text-[#94a3b8] grid place-items-center shrink-0">
                                            <Monitor className="h-3.5 w-3.5" />
                                          </div>
                                          <strong className="text-[var(--ink)] font-semibold truncate">
                                            Gerada pelo sistema
                                          </strong>
                                        </div>
                                        <MoreVertical className="h-3.5 w-3.5 text-[var(--muted)] shrink-0" />
                                      </div>

                                      {!notesMinimized && (
                                        <p className="text-[12px] text-[var(--ink)] leading-relaxed">
                                          {sn.text}
                                        </p>
                                      )}

                                      <div className="flex items-center justify-between text-[11px]">
                                        <span className="inline-flex items-center gap-1 text-[#3b82f6] font-medium">
                                          <Monitor className="h-3 w-3" />
                                          <span>Sistema</span>
                                        </span>
                                        <span className="text-[var(--muted)] font-mono-num">
                                          {sn.timestamp}
                                        </span>
                                      </div>
                                    </div>
                                  ))}
                              </div>
                            )}

                            {/* Quick Add Note inside Notas Panel (keeps tour selectors #note-type, #note-text, [data-coach="note-add"]) */}
                            <div
                              ref={notesSectionRef}
                              className="rounded-xl border border-[var(--line)] bg-[var(--note)] overflow-hidden"
                            >
                              <div className="flex items-center gap-1.5 p-1.5 border-b border-[var(--line)]">
                                <select
                                  id="note-type"
                                  value={noteType}
                                  onChange={(e) => setNoteType(e.target.value)}
                                  aria-label="Tipo de nota"
                                  className="rounded-md border border-[var(--line)] bg-[var(--surface)] px-2 py-1 text-[11px]"
                                >
                                  <option>Nota</option>
                                  <option>Falta com custo</option>
                                  <option>Falta sem custo</option>
                                </select>
                                <select
                                  aria-label="Visibilidade"
                                  className="rounded-md border border-[var(--line)] bg-[var(--surface)] px-2 py-1 text-[11px]"
                                >
                                  <option>Público</option>
                                  <option>Privado</option>
                                </select>
                              </div>

                              <textarea
                                id="note-text"
                                rows={2}
                                value={noteText}
                                onChange={(e) => setNoteText(e.target.value)}
                                placeholder="Escreva a nota interna. Ex.: Liguei às 14:10, não atendeu."
                                className="w-full bg-transparent p-2 text-xs resize-y focus:outline-none"
                              />

                              <div className="flex flex-wrap items-center gap-1.5 p-1.5 border-t border-[var(--line)]">
                                <label className="relative overflow-hidden inline-flex items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2 py-1 text-[11px] font-semibold cursor-pointer">
                                  <Mic className="h-3 w-3" />
                                  Áudio
                                  <input
                                    type="file"
                                    accept="audio/*"
                                    capture="user"
                                    onChange={(e) => {
                                      const f = e.target.files?.[0];
                                      if (f) {
                                        setPendingAudio({
                                          url: URL.createObjectURL(f),
                                          name: f.name,
                                        });
                                      }
                                    }}
                                    className="absolute inset-0 opacity-0 cursor-pointer"
                                  />
                                </label>
                                <span className="text-[10px] text-[var(--muted)] flex-1 truncate">
                                  {pendingAudio ? `${pendingAudio.name} anexado` : ''}
                                </span>
                                <button
                                  type="button"
                                  data-coach="note-add"
                                  onClick={handleAddNote}
                                  className="rounded-lg bg-[#0e5a36] text-white px-3 py-1 text-[11px] font-semibold hover:brightness-110"
                                >
                                  Adicionar Nota
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* 3. DIÁLOGOS */}
                      {rightRailTab === 'dialogs' && (
                        <div className="flex-1 flex flex-col divide-y divide-[var(--line)]">
                          <div className="p-3.5">
                            <div className="flex items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2">
                              <Search className="h-4 w-4 text-[var(--muted)] shrink-0" />
                              <input
                                type="text"
                                value={dialogSearch}
                                onChange={(e) => setDialogSearch(e.target.value)}
                                placeholder="Pesquisar dialogo"
                                className="w-full bg-transparent text-xs text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none"
                              />
                              {dialogSearch && (
                                <button
                                  type="button"
                                  onClick={() => setDialogSearch('')}
                                  className="text-[var(--muted)] hover:text-[var(--ink)]"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="p-3.5 space-y-2.5">
                            <button
                              type="button"
                              onClick={() => setFavoritosOpen((o) => !o)}
                              className="w-full flex items-center justify-between text-xs font-bold text-[var(--ink)]"
                            >
                              <span className="inline-flex items-center gap-2">
                                <Star className="h-3.5 w-3.5 text-[var(--muted)]" />
                                <span>Favoritos</span>
                              </span>
                              {favoritosOpen ? (
                                <ChevronUp className="h-3.5 w-3.5 text-[var(--muted)]" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5 text-[var(--muted)]" />
                              )}
                            </button>

                            {favoritosOpen && (
                              <div className="rounded-2xl bg-[var(--surface-2)] p-1.5 divide-y divide-[var(--line)]/60">
                                {filteredDialogs.length > 0 ? (
                                  filteredDialogs.map((dlg) => {
                                    const isFav = favoriteDialogs.includes(dlg);
                                    return (
                                      <div
                                        key={dlg}
                                        className="group w-full px-2 py-2 text-left text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface)] rounded-lg flex items-center justify-between gap-1.5 transition-colors"
                                      >
                                        <button
                                          type="button"
                                          onClick={() => applyFavoriteDialog(dlg)}
                                          className="flex-1 min-w-0 flex items-center gap-2 text-left"
                                        >
                                          <MoreVertical className="h-3.5 w-3.5 text-[var(--muted)] shrink-0" />
                                          <span className="leading-snug">{dlg}</span>
                                        </button>
                                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                                          <button
                                            type="button"
                                            title={isFav ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              setFavoriteDialogs((prev) =>
                                                prev.includes(dlg)
                                                  ? prev.filter((item) => item !== dlg)
                                                  : [...prev, dlg]
                                              );
                                            }}
                                            className="h-6 w-6 rounded-md border border-[var(--line)] bg-[var(--surface)] grid place-items-center text-[var(--muted)] hover:border-amber-400"
                                          >
                                            <Star
                                              className={`h-3 w-3 ${
                                                isFav ? 'fill-amber-400 text-amber-500' : ''
                                              }`}
                                            />
                                          </button>
                                          <button
                                            type="button"
                                            title="Agendar diálogo"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              setScheduleText(getDialogPreviewText(dlg, selected));
                                              setScheduleMenuOpen(true);
                                              onToast('Diálogo carregado no agendador.');
                                            }}
                                            className="h-6 w-6 rounded-md border border-[var(--line)] bg-[var(--surface)] grid place-items-center text-[var(--muted)] hover:text-[var(--ink)] hover:border-[var(--accent)]"
                                          >
                                            <Calendar className="h-3 w-3" />
                                          </button>
                                          <button
                                            type="button"
                                            title="Executar diálogo"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              applyFavoriteDialog(dlg);
                                            }}
                                            className="h-6 w-6 rounded-md border border-[var(--line)] bg-[var(--surface)] grid place-items-center text-[#15803d] hover:bg-[#dcfce7]"
                                          >
                                            <Play className="h-3 w-3" />
                                          </button>
                                        </div>
                                      </div>
                                    );
                                  })
                                ) : (
                                  <p className="p-3 text-xs text-[var(--muted)] text-center">
                                    Nenhum diálogo encontrado.
                                  </p>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {/* 4. HISTÓRICO (Todos | Delegação | Disparos) */}
                      {rightRailTab === 'history' && (
                        <div className="flex-1 flex flex-col">
                          <div className="grid grid-cols-3 border-b border-[var(--line)] text-xs font-medium text-[var(--muted)]">
                            {(
                              [
                                ['todos', 'Todos'],
                                ['delegacao', 'Delegação'],
                                ['disparos', 'Disparos'],
                              ] as const
                            ).map(([k, label]) => (
                              <button
                                key={k}
                                type="button"
                                onClick={() => setHistoryTab(k)}
                                className={`py-2.5 text-center border-b-2 transition-colors ${
                                  historyTab === k
                                    ? 'border-[#0e5a36] text-[#0e5a36] font-semibold'
                                    : 'border-transparent hover:text-[var(--ink)]'
                                }`}
                              >
                                {label}
                              </button>
                            ))}
                          </div>

                          <div className="p-3.5 space-y-4">
                            {[
                              {
                                id: 'h-read',
                                kind: 'delegacao' as const,
                                icon: 'eye' as const,
                                ts: `${dateBr}, 08:17`,
                                title: 'Marcado como lido',
                                actor: assignedAgent,
                                desc: 'Chat marcado como lido',
                              },
                              {
                                id: 'h-dept',
                                kind: 'delegacao' as const,
                                icon: 'user' as const,
                                ts: `${dateBr}, 08:10`,
                                title: 'Departamento atribuído',
                                actor: 'Diálogo "API | Lembrete 10m - Paciente"',
                                desc: `Departamento "${selected.dept}" atribuído (alteração feita via diálogo "API | Lembrete 10m - Paciente")`,
                              },
                              {
                                id: 'h-resp',
                                kind: 'delegacao' as const,
                                icon: 'user' as const,
                                ts: `${dateBr}, 08:10`,
                                title: 'Responsável atribuído',
                                actor: assignedAgent,
                                desc: `Usuário responsável "${assignedAgent}" atribuído (alteração feita via diálogo "API | Lembrete 10m - Paciente")`,
                              },
                              {
                                id: 'h-zap1',
                                kind: 'disparos' as const,
                                icon: 'zap' as const,
                                ts: `${dateBr}, 08:10`,
                                title: 'Diálogo acionado',
                                actor: 'Diálogo "API | Lembrete 10m - Paciente"',
                                desc: '',
                                hasLink: true,
                              },
                              ...selected.notas.map((n, ni) => ({
                                id: `h-note-${n.id}`,
                                kind: 'delegacao' as const,
                                icon: 'note' as const,
                                ts: `${dateBr}, ${n.t}`,
                                title: 'Nota adicionada',
                                actor: ni === 0 ? assignedAgent : 'Isabel Bach',
                                desc: 'Nota criada no chat',
                                hasLink: false,
                              })),
                              {
                                id: 'h-zap2',
                                kind: 'disparos' as const,
                                icon: 'zap' as const,
                                ts: `${dateBr}, 07:02`,
                                title: 'Diálogo acionado',
                                actor: 'Diálogo "API | Anamnese já respondida"',
                                desc: '',
                                hasLink: true,
                              },
                            ]
                              .filter((ev) => historyTab === 'todos' || ev.kind === historyTab)
                              .map((ev, idx, arr) => (
                                <div key={ev.id} className="relative flex gap-2.5 text-xs">
                                  {idx < arr.length - 1 && (
                                    <span
                                      aria-hidden="true"
                                      className="absolute left-3 top-6 bottom-[-18px] w-px bg-[var(--line)]"
                                    />
                                  )}
                                  <div className="h-6 w-6 rounded-full bg-[var(--surface)] border border-[var(--line)] text-[var(--muted)] grid place-items-center shrink-0 z-10">
                                    {ev.icon === 'eye' ? (
                                      <Eye className="h-3.5 w-3.5" />
                                    ) : ev.icon === 'user' ? (
                                      <UserCheck className="h-3.5 w-3.5" />
                                    ) : ev.icon === 'zap' ? (
                                      <Zap className="h-3.5 w-3.5" />
                                    ) : (
                                      <Pencil className="h-3 w-3" />
                                    )}
                                  </div>
                                  <div className="min-w-0 flex-1 space-y-0.5 pb-1">
                                    <span className="text-[11px] text-[var(--muted)] font-mono-num block">
                                      {ev.ts}
                                    </span>
                                    <p className="text-[var(--ink)] leading-snug">
                                      <strong>{ev.title}</strong> -{' '}
                                      <span className="text-[var(--muted)]">{ev.actor}</span>
                                    </p>
                                    {ev.desc && (
                                      <p className="text-[11px] text-[var(--muted)] leading-relaxed">
                                        {ev.desc}
                                      </p>
                                    )}
                                    {ev.hasLink && (
                                      <button
                                        type="button"
                                        onClick={() => setRightRailTab('dialogs')}
                                        className="text-[11px] font-bold text-[#0e5a36] hover:underline pt-0.5"
                                      >
                                        Ver diálogo
                                      </button>
                                    )}
                                  </div>
                                </div>
                              ))}
                          </div>
                        </div>
                      )}

                      {/* 5. ATRIBUTOS */}
                      {rightRailTab === 'attributes' && (
                        <div className="p-3.5 space-y-3 text-xs">
                          {[
                            { label: 'Usuário', val: userAttrId },
                            { label: 'Negociação', val: negAttrId },
                            { label: 'Pipeline · Etapa', val: `${selectedCrm.pipeline} · ${selectedCrm.stage}` },
                            { label: 'Pagamento Consulta', val: payUuid, mono: true },
                            { label: 'Nome Completo', val: selected.nome },
                            { label: 'Nome Paciente', val: selected.first },
                            {
                              label: 'Médico',
                              val:
                                selected.isMed || selectedCrm.awaitingScheduling
                                  ? '—'
                                  : selected.medico,
                            },
                            {
                              label: 'Data Consulta',
                              val: selectedCrm.awaitingScheduling ? 'Aguardando agendamento' : dateBr,
                            },
                            {
                              label: 'Horário Consulta',
                              val: selectedCrm.awaitingScheduling ? 'Sem agendamento' : selected.hora,
                            },
                          ].map((row) => (
                            <div
                              key={row.label}
                              className="grid grid-cols-[120px_1fr] gap-2 items-start"
                            >
                              <span className="text-[var(--muted)] leading-snug">{row.label}</span>
                              <span
                                className={`text-[var(--ink)] break-all leading-snug ${
                                  row.mono ? 'font-mono-num text-[11px]' : ''
                                }`}
                              >
                                {row.val}
                              </span>
                            </div>
                          ))}

                          {[
                            {
                              label: 'Link Negociação',
                              preview: `https://click...`,
                              full: `https://crm.clickcannabis.com/negociacao/${negAttrId}`,
                            },
                            ...(!selectedCrm.awaitingScheduling
                              ? [
                                  {
                                    label: 'Link Consulta',
                                    preview: `https://click...`,
                                    full: currentLinks.consulta,
                                  },
                                ]
                              : []),
                            {
                              label: 'Link Agendamento',
                              preview: `https://click...`,
                              full: `https://clickcannabis.com/agendar/${userAttrId}`,
                            },
                            {
                              label: 'Link Anamnese',
                              preview: `v2/15fbf08...`,
                              full: `https://anamnese.clickcannabis.com/v2/15fbf08-${userAttrId}`,
                            },
                            ...(selectedCrm.hasAnyPrescription
                              ? [
                                  {
                                    label: 'Link Prescrição',
                                    preview: `https://crm...`,
                                    full: `https://crm.clickcannabis.com/prescricao/${negAttrId}`,
                                  },
                                ]
                              : []),
                          ].map((lnk) => (
                            <div
                              key={lnk.label}
                              className="grid grid-cols-[120px_1fr] gap-2 items-center"
                            >
                              <span className="text-[var(--muted)]">{lnk.label}</span>
                              <button
                                type="button"
                                onClick={() => {
                                  if (lnk.label === 'Link Negociação') {
                                    setNegOpen(true);
                                  } else {
                                    void navigator.clipboard?.writeText(lnk.full);
                                    onToast(`${lnk.label} copiado: ${lnk.full}`);
                                  }
                                }}
                                className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 flex items-center justify-between gap-1.5 text-[var(--ink)] hover:border-[#0e5a36] transition-colors"
                              >
                                <span className="truncate font-mono-num text-[11px]">
                                  {lnk.preview}
                                </span>
                                <ExternalLink className="h-3.5 w-3.5 text-[var(--muted)] shrink-0" />
                              </button>
                            </div>
                          ))}

                          {selectedCrm.hasDelivery && (
                            <div className="grid grid-cols-[120px_1fr] gap-2 items-center pt-1">
                              <span className="text-[var(--muted)]">Código Rastreio</span>
                              <div className="flex items-center gap-1.5">
                                <span className="flex-1 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 font-mono-num text-[11px] text-[var(--ink)] truncate">
                                  {trackingCode}
                                </span>
                                <button
                                  type="button"
                                  title="Copiar código de rastreio"
                                  aria-label="Copiar código de rastreio"
                                  onClick={() => {
                                    void navigator.clipboard?.writeText(trackingCode);
                                    onToast(`Código ${trackingCode} copiado!`);
                                  }}
                                  className="h-8 w-8 rounded-lg border border-[var(--line)] bg-[var(--surface)] grid place-items-center text-[var(--muted)] hover:text-[#0e5a36] hover:border-[#0e5a36] shrink-0"
                                >
                                  <Copy className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* 6. MÍDIAS (Mídias | Documentos | Figurinhas) */}
                      {rightRailTab === 'media' && (
                        <div className="flex-1 flex flex-col">
                          <div className="grid grid-cols-3 border-b border-[var(--line)] text-xs font-medium text-[var(--muted)]">
                            {(
                              [
                                ['midias', 'Mídias'],
                                ['documentos', 'Documentos'],
                                ['figurinhas', 'Figurinhas'],
                              ] as const
                            ).map(([k, label]) => (
                              <button
                                key={k}
                                type="button"
                                onClick={() => setMediaTab(k)}
                                className={`py-2.5 text-center border-b-2 transition-colors ${
                                  mediaTab === k
                                    ? 'border-[#0e5a36] text-[#0e5a36] font-semibold'
                                    : 'border-transparent hover:text-[var(--ink)]'
                                }`}
                              >
                                {label}
                              </button>
                            ))}
                          </div>

                          {mediaTab === 'midias' && (
                            <div className="divide-y divide-[var(--line)]">
                              <div className="p-3.5 space-y-2.5">
                                <button
                                  type="button"
                                  onClick={() => setMediaThisMonthOpen((o) => !o)}
                                  className="w-full flex items-center justify-between text-xs font-bold text-[var(--ink)]"
                                >
                                  <span>Neste mês</span>
                                  {mediaThisMonthOpen ? (
                                    <ChevronUp className="h-4 w-4 text-[var(--muted)]" />
                                  ) : (
                                    <ChevronDown className="h-4 w-4 text-[var(--muted)]" />
                                  )}
                                </button>

                                {mediaThisMonthOpen && (
                                  selectedCrm.awaitingScheduling && !selectedCrm.hasPastConsult && !selectedCrm.hasDelivery ? (
                                    <p className="text-[11px] text-[var(--muted)]">
                                      Nenhuma mídia enviada neste atendimento ainda.
                                    </p>
                                  ) : (
                                    <div className="grid grid-cols-3 gap-2">
                                      <button
                                        type="button"
                                        onClick={() => onToast('Áudio do paciente (0:18) reproduzido.')}
                                        className="aspect-square rounded-xl bg-[var(--surface-2)] border border-[var(--line)]/60 grid place-items-center text-[var(--muted)] hover:border-[#0e5a36] hover:text-[#0e5a36] transition-colors"
                                        title="Áudio 0:18"
                                      >
                                        <Mic className="h-5 w-5" />
                                      </button>
                                    </div>
                                  )
                                )}
                              </div>

                              {(selectedCrm.hasPastConsult || selectedCrm.hasDelivery || selectedCrm.hasAnyPrescription) && (
                                <div className="p-3.5 space-y-2.5">
                                  <button
                                    type="button"
                                    onClick={() => setMediaPrevMonthOpen((o) => !o)}
                                    className="w-full flex items-center justify-between text-xs font-bold text-[var(--ink)]"
                                  >
                                    <span>Setembro</span>
                                    {mediaPrevMonthOpen ? (
                                      <ChevronUp className="h-4 w-4 text-[var(--muted)]" />
                                    ) : (
                                      <ChevronDown className="h-4 w-4 text-[var(--muted)]" />
                                    )}
                                  </button>

                                  {mediaPrevMonthOpen && (
                                    <div className="grid grid-cols-3 gap-2">
                                      <button
                                        type="button"
                                        onClick={() => onToast('Comprovante de pagamento aberto.')}
                                        className="aspect-square rounded-xl border border-[var(--line)] overflow-hidden bg-white dark:bg-[#141816] p-1.5 flex flex-col justify-between text-left hover:border-[#0e5a36]"
                                      >
                                        <div className="h-4 w-full rounded-xs bg-[#0369a1] text-[7px] text-white font-bold px-1 flex items-center">
                                          PIX
                                        </div>
                                        <span className="text-[8px] text-[var(--muted)] font-mono-num">
                                          R$ 50,00
                                        </span>
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() => onToast('Comprovante bancário aberto.')}
                                        className="aspect-square rounded-xl border border-[var(--line)] overflow-hidden bg-white dark:bg-[#141816] p-1.5 flex flex-col justify-center gap-1 hover:border-[#0e5a36]"
                                      >
                                        <div className="h-2.5 w-full rounded-xs bg-[#e0e7ff] dark:bg-[#1e293b]" />
                                        <div className="h-1.5 w-3/4 rounded-xs bg-[#f1f5f9] dark:bg-[#232a26]" />
                                        <div className="h-1.5 w-1/2 rounded-xs bg-[#f1f5f9] dark:bg-[#232a26]" />
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() => onToast('Áudio enviado pelo paciente (0:42).')}
                                        className="aspect-square rounded-xl bg-[var(--surface-2)] border border-[var(--line)]/60 grid place-items-center text-[var(--muted)] hover:border-[#0e5a36]"
                                      >
                                        <Mic className="h-5 w-5" />
                                      </button>

                                      {selectedCrm.hasDelivery && (
                                        <button
                                          type="button"
                                          onClick={() => onToast('Foto da caixa TriStar entregue.')}
                                          className="aspect-square rounded-xl border border-[#b48a5a]/40 bg-[#d6b388]/30 p-1.5 flex flex-col items-center justify-center text-[9px] font-bold text-[#6b4423] dark:text-[#e6c39a] hover:border-[#0e5a36]"
                                        >
                                          <span>TriStar ★</span>
                                          <span className="text-[8px] font-normal">Entrega</span>
                                        </button>
                                      )}

                                      <button
                                        type="button"
                                        onClick={() => onToast('Extrato de horários da agenda.')}
                                        className="aspect-square rounded-xl border border-[var(--line)] bg-white dark:bg-[#141816] p-1.5 flex flex-col justify-between hover:border-[#0e5a36]"
                                      >
                                        {[1, 2, 3, 4].map((n) => (
                                          <div key={n} className="flex items-center gap-1">
                                            <span className="h-1.5 w-1.5 rounded-xs bg-[#1e293b] dark:bg-[#6ee7b7]" />
                                            <span className="h-1 flex-1 bg-[#e2e8f0] dark:bg-[#232a26]" />
                                          </div>
                                        ))}
                                      </button>

                                      {selectedCrm.hasAnyPrescription && (
                                        <button
                                          type="button"
                                          onClick={() => onToast('Receita / Orçamento ClickCannabis.')}
                                          className="aspect-square rounded-xl border border-[var(--line)] bg-white dark:bg-[#141816] p-1.5 flex flex-col justify-between hover:border-[#0e5a36]"
                                        >
                                          <div className="h-3 w-full rounded-xs bg-[#14532d]" />
                                          <div className="space-y-0.5">
                                            <div className="h-1 w-full bg-[#cbd5e1] dark:bg-[#232a26]" />
                                            <div className="h-1 w-2/3 bg-[#cbd5e1] dark:bg-[#232a26]" />
                                          </div>
                                        </button>
                                      )}

                                      <button
                                        type="button"
                                        onClick={() => onToast('Áudio da consulta (0:25).')}
                                        className="aspect-square rounded-xl bg-[var(--surface-2)] border border-[var(--line)]/60 grid place-items-center text-[var(--muted)] hover:border-[#0e5a36]"
                                      >
                                        <Mic className="h-5 w-5" />
                                      </button>

                                      {selectedCrm.hasAnyPrescription && (
                                        <button
                                          type="button"
                                          onClick={() => onToast('Folder informativo do óleo prescrito.')}
                                          className="aspect-square rounded-xl border border-[#14532d]/40 bg-[#0d3b22] p-1.5 flex flex-col justify-between text-white hover:border-[#4cc77a]"
                                        >
                                          <span className="text-[8px] font-bold text-[#8fe89c]">CBD</span>
                                          <span className="text-[8px] opacity-80">Guia de uso</span>
                                        </button>
                                      )}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          )}

                          {mediaTab === 'documentos' && (
                            <div className="p-3.5 space-y-2 text-xs">
                              {[
                                ...(selectedCrm.hasAnyPrescription
                                  ? [
                                      {
                                        title: `Receita Médica · ${selected.first}.pdf`,
                                        meta: `Assinada por ${selected.hist.consultas[0]?.medico || selected.medico}`,
                                        isRecipe: true,
                                        msg: `Olá, ${selected.first}! Segue sua receita médica emitida por ${selected.hist.consultas[0]?.medico || selected.medico}:\n${currentLinks.consulta}`,
                                      },
                                    ]
                                  : []),
                                ...(!selected.isMed
                                  ? [
                                      {
                                        title: `NFS-e Médico (${currentLinks.nfMedicoNumero}).pdf`,
                                        meta: 'Valor: R$ 45,00',
                                        isRecipe: false,
                                        msg: `NFS-e Médico (${currentLinks.nfMedicoNumero} · R$ 45,00): ${currentLinks.nfMedicoLink}`,
                                      },
                                      {
                                        title: `NFS-e ClickCannabis (${currentLinks.nfClickNumero}).pdf`,
                                        meta: 'Valor: R$ 5,00',
                                        isRecipe: false,
                                        msg: `NFS-e ClickCannabis (${currentLinks.nfClickNumero} · R$ 5,00): ${currentLinks.nfClickLink}`,
                                      },
                                    ]
                                  : []),
                              ].map((doc) => (
                                <div
                                  key={doc.title}
                                  className="rounded-xl border border-[var(--line)] bg-[var(--surface-2)]/50 p-2.5 flex items-center justify-between gap-2"
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <FileText className="h-4 w-4 text-[#0e5a36] shrink-0" />
                                    <div className="min-w-0">
                                      <strong className="block truncate">{doc.title}</strong>
                                      <span className="text-[11px] text-[var(--muted)] block truncate">
                                        {doc.meta}
                                      </span>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    {doc.isRecipe && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setRecipePreviewTarget({
                                            num: selected.proc,
                                            medico:
                                              selected.hist.consultas[0]?.medico ||
                                              selected.medico,
                                            data:
                                              selected.hist.consultas[0]?.data ||
                                              dateBr,
                                            tipo: selected.tipo,
                                          })
                                        }
                                        title="Visualizar receita digital"
                                        className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2 py-1 text-[11px] font-semibold hover:border-[#0e5a36] inline-flex items-center gap-1"
                                      >
                                        <Eye className="h-3 w-3 text-[#0e5a36]" />
                                        Ver
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => handleForwardResource(doc.msg, doc.title)}
                                      title="Enviar documento no chat"
                                      className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2 py-1 text-[11px] font-semibold hover:border-[#0e5a36]"
                                    >
                                      Enviar
                                    </button>
                                  </div>
                                </div>
                              ))}
                              {selected.isMed && (
                                <p className="text-center text-[var(--muted)] py-4">
                                  Nenhum documento anexado para este contato.
                                </p>
                              )}
                            </div>
                          )}

                          {mediaTab === 'figurinhas' && (
                            <div className="p-3.5 grid grid-cols-3 gap-2">
                              {[
                                { label: '🌿 Click', send: '🌿' },
                                { label: '✅ Tudo certo', send: '✅ Tudo certo por aqui!' },
                                { label: '💚 Obrigado', send: '💚 Agradecemos o contato!' },
                                { label: '📅 Agendado', send: '📅 Horário reservado!' },
                                { label: '🩺 Consulta', send: '🩺 Link da consulta enviado!' },
                                { label: '📦 Rastreio', send: '📦 Pedido em transporte!' },
                              ].map((st) => (
                                <button
                                  key={st.label}
                                  type="button"
                                  onClick={() => handleForwardResource(st.send, 'Figurinha')}
                                  className="aspect-square rounded-xl border border-[var(--line)] bg-[var(--surface-2)]/60 p-2 text-center text-[11px] font-semibold hover:border-[#0e5a36] grid place-items-center"
                                >
                                  {st.label}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {/* 7. EXTENSÃO CRM (Home -> Orçamentos / Consultas) */}
                      {rightRailTab === 'crm' && (
                        <div className="flex-1 flex flex-col">
                          {crmSubView === 'home' && (
                            <div className="p-3.5 space-y-3.5">
                              {/* Illustration Banner */}
                              <div className="rounded-2xl border border-[var(--line)]/60 bg-[#f8fafc] dark:bg-[#121715] px-4 py-6 text-center space-y-2.5">
                                <span className="inline-block rounded-lg bg-[#111827] dark:bg-[#1f2622] text-white text-[10px] font-semibold px-2.5 py-1 shadow-xs">
                                  Tudo do CRM aqui
                                </span>
                                <div className="flex items-center justify-center gap-2">
                                  <span className="h-9 w-9 rounded-xl bg-white dark:bg-[#181f1b] border border-[var(--line)]/60 grid place-items-center text-[var(--muted)]">
                                    <Calendar className="h-4 w-4" />
                                  </span>
                                  <span className="h-9 w-9 rounded-xl bg-white dark:bg-[#181f1b] border border-[var(--line)]/60 grid place-items-center text-[var(--muted)]">
                                    <ClipboardList className="h-4 w-4" />
                                  </span>
                                  <span className="h-12 w-12 rounded-2xl bg-[#15803d] text-white grid place-items-center shadow-md">
                                    <Sparkles className="h-5 w-5" />
                                  </span>
                                  <span className="h-9 w-9 rounded-xl bg-white dark:bg-[#181f1b] border border-[var(--line)]/60 grid place-items-center text-[var(--muted)]">
                                    <Coins className="h-4 w-4" />
                                  </span>
                                  <span className="h-9 w-9 rounded-xl bg-white dark:bg-[#181f1b] border border-[var(--line)]/60 grid place-items-center text-[var(--muted)]">
                                    <Star className="h-4 w-4" />
                                  </span>
                                </div>
                              </div>

                              <div className="text-center space-y-0.5 pt-1">
                                <h4 className="text-base font-bold text-[var(--ink)]">
                                  Tudo do paciente aqui
                                </h4>
                                <p className="text-xs text-[var(--muted)]">
                                  Resolva sem trocar de tela
                                </p>
                              </div>

                              {/* Card Orçamento */}
                              <button
                                type="button"
                                onClick={() => setCrmSubView('orcamentos')}
                                className="w-full rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-3.5 text-left hover:border-[#0e5a36] transition-colors space-y-2 shadow-2xs"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2.5">
                                    <span className="h-8 w-8 rounded-lg bg-[#ecfdf5] text-[#0e5a36] dark:bg-[#0d3b2b] dark:text-[#34d399] grid place-items-center">
                                      <Coins className="h-4 w-4" />
                                    </span>
                                    <strong className="text-sm font-bold text-[var(--ink)]">
                                      Orçamento
                                    </strong>
                                  </div>
                                  <ChevronRight className="h-4 w-4 text-[var(--muted)]" />
                                </div>
                                <p className="text-xs text-[var(--muted)] leading-relaxed">
                                  Gere orçamento para o lead de forma facilitada e integrada.
                                </p>
                              </button>

                              {/* Card Consulta */}
                              <button
                                type="button"
                                onClick={() => setCrmSubView('consultas')}
                                className="w-full rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-3.5 text-left hover:border-[#0e5a36] transition-colors space-y-2 shadow-2xs"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2.5">
                                    <span className="h-8 w-8 rounded-lg bg-[#ecfdf5] text-[#0e5a36] dark:bg-[#0d3b2b] dark:text-[#34d399] grid place-items-center">
                                      <ClipboardList className="h-4 w-4" />
                                    </span>
                                    <strong className="text-sm font-bold text-[var(--ink)]">
                                      Consulta
                                    </strong>
                                  </div>
                                  <ChevronRight className="h-4 w-4 text-[var(--muted)]" />
                                </div>
                                <p className="text-xs text-[var(--muted)] leading-relaxed">
                                  Gerencie e agende novas consultas para seu lead em poucos minutos.
                                </p>
                              </button>

                              {selected.key === 'solicitacoes' && (
                                <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-3.5 space-y-2 shadow-2xs">
                                  <div className="flex items-center justify-between gap-2">
                                    <strong className="text-xs font-bold text-[var(--ink)]">
                                      Solicitação vinculada
                                    </strong>
                                    {selected.sol && (
                                      <StatusBadge tone="info">{selected.sol.st}</StatusBadge>
                                    )}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onOpenSolModal(selected.id, selected.sol ? 'edit' : 'new')
                                    }
                                    className="w-full rounded-xl bg-[#0e5a36] text-white py-2 px-3 text-xs font-semibold hover:brightness-110"
                                  >
                                    {selected.sol ? 'Editar solicitação' : 'Nova solicitação'}
                                  </button>
                                </div>
                              )}
                            </div>
                          )}

                          {/* CRM -> CONSULTAS */}
                          {crmSubView === 'consultas' && (
                            <div className="flex-1 flex flex-col">
                              <div className="p-3.5 space-y-3">
                                <button
                                  type="button"
                                  onClick={() => setCrmSubView('home')}
                                  className="flex items-start gap-2 text-left group"
                                >
                                  <ChevronLeft className="h-4 w-4 text-[var(--muted)] group-hover:text-[var(--ink)] mt-0.5 shrink-0" />
                                  <div>
                                    <strong className="text-sm font-bold text-[var(--ink)] block">
                                      Consultas
                                    </strong>
                                    <span className="text-xs text-[var(--muted)] block">
                                      Todas as consultas do contato.
                                    </span>
                                  </div>
                                </button>

                                <div className="flex items-center gap-2 relative">
                                  <button
                                    type="button"
                                    onClick={() => setNegOpen(true)}
                                    title="Abrir agenda completa"
                                    className="h-9 w-9 rounded-xl border border-[var(--line)] bg-[var(--surface)] grid place-items-center text-[var(--muted)] hover:border-[#0e5a36] hover:text-[#0e5a36] shrink-0"
                                  >
                                    <Calendar className="h-4 w-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setNewConsultaOpen((o) => !o)}
                                    className="flex-1 h-9 rounded-xl bg-[#0e5a36] text-white text-xs font-semibold flex items-center justify-center gap-1.5 hover:brightness-110"
                                  >
                                    <span>Nova consulta</span>
                                    <ChevronDown className="h-3.5 w-3.5" />
                                  </button>

                                  {newConsultaOpen && (
                                    <div className="absolute right-0 top-full mt-1 w-56 rounded-xl border border-[var(--line)] bg-[var(--surface)] shadow-xl p-1 z-30">
                                      {(['Primeira', 'Recorrência'] as const).map((t) => (
                                        <button
                                          key={t}
                                          type="button"
                                          onClick={() => {
                                            setNewConsultaOpen(false);
                                            setNegInitialTipo(
                                              t === 'Primeira' ? 'Primeira consulta' : 'Recorrência'
                                            );
                                            setNegInitialSubPanel('nova_consulta');
                                            setNegOpen(true);
                                            onToast(`Iniciando agendamento (${t}) — R$ 50,00.`);
                                          }}
                                          className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium hover:bg-[var(--accent-soft)]"
                                        >
                                          {t === 'Primeira' ? 'Primeira consulta' : 'Recorrência'} (R$
                                          50,00)
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              </div>

                              <div className="grid grid-cols-2 border-b border-[var(--line)] text-xs font-medium text-[var(--muted)]">
                                <button
                                  type="button"
                                  onClick={() => setCrmConsultasTab('agendamentos')}
                                  className={`py-2.5 text-center border-b-2 ${
                                    crmConsultasTab === 'agendamentos'
                                      ? 'border-[#0e5a36] text-[#0e5a36] font-semibold'
                                      : 'border-transparent hover:text-[var(--ink)]'
                                  }`}
                                >
                                  Agendamentos
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setCrmConsultasTab('pagamentos')}
                                  className={`py-2.5 text-center border-b-2 ${
                                    crmConsultasTab === 'pagamentos'
                                      ? 'border-[#0e5a36] text-[#0e5a36] font-semibold'
                                      : 'border-transparent hover:text-[var(--ink)]'
                                  }`}
                                >
                                  Pagamentos
                                </button>
                              </div>

                              <div className="p-3.5 space-y-3 text-xs">
                                {crmConsultasTab === 'agendamentos' ? (
                                  <>
                                    {(() => {
                                      const activeCard = selected.isMed
                                        ? null
                                        : selectedCrm.awaitingScheduling
                                          ? {
                                              id: `${314500 + (numSeed % 999)}`,
                                              status: 'Aguardando agendamento',
                                              toneClass:
                                                'bg-[#fef3c7] text-[#92400e] border border-[#fde68a] dark:bg-[#3a2a10] dark:text-[#f0b354] dark:border-[#5c4015]',
                                              medico: 'Sem médico definido (Aguardando link)',
                                              dataHora: 'Sem agendamento',
                                              paid: true,
                                              isAwaiting: true,
                                              hasReceita: false,
                                            }
                                          : {
                                              id: `327${String(600 + (numSeed % 99))}`,
                                              status:
                                                selected.status === 'Pendente'
                                                  ? 'Aguardando consulta'
                                                  : selected.status || 'Aguardando consulta',
                                              toneClass:
                                                selected.status === 'Reagendada'
                                                  ? 'bg-[#fef3c7] text-[#92400e] border border-[#fde68a] dark:bg-[#3a2a10] dark:text-[#f0b354] dark:border-[#5c4015]'
                                                  : selected.status === 'Confirmada' ||
                                                      selected.status === 'Realizada'
                                                    ? 'bg-[#dcfce7] text-[#15803d] border border-[#bbf7d0] dark:bg-[#0d2e20] dark:text-[#34d399] dark:border-[#1b5e3f]'
                                                    : 'bg-[#e0f2fe] text-[#0369a1] border border-[#bae6fd] dark:bg-[#092930] dark:text-[#22d3ee] dark:border-[#134e5a]',
                                              medico: selected.medico,
                                              dataHora: `${dateBr} às ${selected.hora}`,
                                              paid:
                                                selected.paymentStatus === 'Paga' ||
                                                selected.status === 'Confirmada' ||
                                                selected.status === 'Realizada',
                                              isAwaiting: false,
                                              hasReceita:
                                                selectedCrm.hasCompletedConsult ||
                                                Boolean(selected.sol?.receita),
                                            };

                                      const historyCards = selected.hist.consultas.map((hc, hi) => ({
                                        id: hc.num.replace('#', '') || `${280100 + hi}`,
                                        status: 'Realizada',
                                        toneClass:
                                          'bg-[#dcfce7] text-[#15803d] border border-[#bbf7d0] dark:bg-[#0d2e20] dark:text-[#34d399] dark:border-[#1b5e3f]',
                                        medico: hc.medico,
                                        dataHora: `${hc.data} às ${hi % 2 === 0 ? '15:40' : '16:40'}`,
                                        paid: true,
                                        isAwaiting: false,
                                        hasReceita: true,
                                      }));

                                      const cards = [
                                        ...(activeCard ? [activeCard] : []),
                                        ...historyCards,
                                      ];

                                      if (cards.length === 0) {
                                        return (
                                          <div className="rounded-xl border border-dashed border-[var(--line)] p-4 text-center text-[var(--muted)]">
                                            Nenhuma consulta registrada para este contato.
                                          </div>
                                        );
                                      }

                                      return cards.map((c) => (
                                        <div
                                          key={c.id}
                                          className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3.5 space-y-2"
                                        >
                                          <div className="flex items-center justify-between gap-2">
                                            <span className="text-[11px] font-mono-num text-[var(--muted)]">
                                              ID #{c.id}
                                            </span>
                                            <div className="flex items-center gap-1.5">
                                              <span
                                                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${c.toneClass}`}
                                              >
                                                {c.status}
                                              </span>
                                              <button
                                                type="button"
                                                onClick={() => setNegOpen(true)}
                                                aria-label="Opções da consulta"
                                                className="text-[var(--muted)] hover:text-[var(--ink)]"
                                              >
                                                <MoreVertical className="h-3.5 w-3.5" />
                                              </button>
                                            </div>
                                          </div>

                                          <div>
                                            <span className="text-[11px] text-[var(--muted)] block">
                                              {c.isAwaiting ? 'Direcionamento' : 'Médico responsável'}
                                            </span>
                                            <strong className="text-sm font-bold text-[var(--ink)] block mt-0.5">
                                              {c.medico}
                                            </strong>
                                          </div>

                                          <div className="flex items-center gap-1.5 text-[11px] text-[var(--muted)] font-mono-num">
                                            <span>{c.dataHora}</span>
                                            <span>•</span>
                                            <CreditCard
                                              className={`h-3.5 w-3.5 ${
                                                c.paid ? 'text-[#15803d]' : 'text-[var(--muted)]'
                                              }`}
                                            />
                                          </div>

                                          <div className="pt-1 flex items-center justify-between gap-2">
                                            {c.hasReceita ? (
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  setRecipePreviewTarget({
                                                    num: `#${c.id}`,
                                                    medico: c.medico,
                                                    data: c.dataHora.split(' às ')[0] || dateBr,
                                                    tipo: selected.tipo,
                                                  })
                                                }
                                                className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-semibold hover:border-[#0e5a36] inline-flex items-center gap-1"
                                              >
                                                <FileText className="h-3 w-3 text-[#0e5a36]" />
                                                Ver receita
                                              </button>
                                            ) : c.isAwaiting ? (
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  setNegInitialTipo(
                                                    /recorr[eê]ncia/i.test(selected.tipo)
                                                      ? 'Recorrência'
                                                      : 'Primeira consulta'
                                                  );
                                                  setNegInitialSubPanel('nova_consulta');
                                                  setNegOpen(true);
                                                }}
                                                className="rounded-lg bg-[#0e5a36] text-white px-2.5 py-1 text-[11px] font-semibold hover:brightness-110 inline-flex items-center gap-1"
                                              >
                                                <Calendar className="h-3 w-3" />
                                                Agendar consulta
                                              </button>
                                            ) : (
                                              <span className="text-[11px] text-[var(--muted)]">
                                                {selected.tipo}
                                              </span>
                                            )}
                                            <button
                                              type="button"
                                              onClick={() => setNegOpen(true)}
                                              className="text-xs font-bold text-[#0e5a36] hover:underline inline-flex items-center gap-1 ml-auto"
                                            >
                                              <span>Mais detalhes</span>
                                              <ExternalLink className="h-3 w-3" />
                                            </button>
                                          </div>
                                        </div>
                                      ));
                                    })()}
                                  </>
                                ) : (
                                  <div className="rounded-xl border border-[var(--line)] p-3.5 space-y-2.5">
                                    <div className="flex items-center justify-between">
                                      <strong className="text-xs text-[var(--ink)]">
                                        Split Consulta (R$ 50,00)
                                      </strong>
                                      <StatusBadge
                                        tone={
                                          selectedCrm.awaitingScheduling ||
                                          selected.paymentStatus === 'Paga' ||
                                          selected.status === 'Confirmada' ||
                                          selected.status === 'Realizada'
                                            ? 'ok'
                                            : 'warn'
                                        }
                                      >
                                        {selectedCrm.awaitingScheduling ||
                                        selected.paymentStatus === 'Paga' ||
                                        selected.status === 'Confirmada' ||
                                        selected.status === 'Realizada'
                                          ? 'Pago'
                                          : 'Pendente'}
                                      </StatusBadge>
                                    </div>
                                    <div className="space-y-1 text-[11px] text-[var(--muted)]">
                                      <div className="flex justify-between">
                                        <span>Repasse Médico ({currentLinks.nfMedicoNumero}):</span>
                                        <strong className="text-[var(--ink)] font-mono-num">
                                          R$ 45,00
                                        </strong>
                                      </div>
                                      <div className="flex justify-between">
                                        <span>Taxa ClickCannabis ({currentLinks.nfClickNumero}):</span>
                                        <strong className="text-[var(--ink)] font-mono-num">
                                          R$ 5,00
                                        </strong>
                                      </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          applyFavoriteDialog('Pix pagamento consulta - SEM CPF')
                                        }
                                        className="rounded-lg border border-[var(--line)] py-1.5 text-[11px] font-semibold hover:border-[#0e5a36]"
                                      >
                                        Enviar Pix
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleForwardResource(
                                            `Notas Fiscais (Total R$ 50,00):\n• Médico (${currentLinks.nfMedicoNumero} · R$ 45,00): ${currentLinks.nfMedicoLink}\n• ClickCannabis (${currentLinks.nfClickNumero} · R$ 5,00): ${currentLinks.nfClickLink}`,
                                            'Notas Fiscais'
                                          )
                                        }
                                        className="rounded-lg bg-[#0e5a36] text-white py-1.5 text-[11px] font-semibold"
                                      >
                                        Enviar NFs
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          )}

                          {/* CRM -> ORÇAMENTOS */}
                          {crmSubView === 'orcamentos' && (
                            <div className="flex-1 flex flex-col p-3.5 space-y-3">
                              <button
                                type="button"
                                onClick={() => setCrmSubView('home')}
                                className="flex items-start gap-2 text-left group"
                              >
                                <ChevronLeft className="h-4 w-4 text-[var(--muted)] group-hover:text-[var(--ink)] mt-0.5 shrink-0" />
                                <div>
                                  <strong className="text-sm font-bold text-[var(--ink)] block">
                                    Orçamentos
                                  </strong>
                                  <span className="text-xs text-[var(--muted)] block">
                                    Todos orçamentos do contato.
                                  </span>
                                </div>
                              </button>

                              <button
                                type="button"
                                onClick={() => setNewOrcOpen((o) => !o)}
                                className="w-full h-9 rounded-xl bg-[#0e5a36] text-white text-xs font-semibold flex items-center justify-center gap-1.5 hover:brightness-110"
                              >
                                <Plus className="h-3.5 w-3.5" />
                                <span>Novo orçamento</span>
                              </button>

                              {newOrcOpen && (
                                <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-2)] p-3 space-y-2 text-xs">
                                  <input
                                    type="text"
                                    value={newOrcDesc}
                                    onChange={(e) => setNewOrcDesc(e.target.value)}
                                    placeholder="Descrição do produto/tratamento"
                                    className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs"
                                  />
                                  <div className="flex items-center gap-2">
                                    <input
                                      type="text"
                                      value={newOrcValor}
                                      onChange={(e) => setNewOrcValor(e.target.value)}
                                      placeholder="Valor (ex: 590,00)"
                                      className="flex-1 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-mono-num"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const cleanVal = newOrcValor.trim() || '590,00';
                                        const newId = String(160000 + Math.floor(Math.random() * 900));
                                        setExtraOrcamentos((prev) => ({
                                          ...prev,
                                          [selected.id]: [
                                            {
                                              id: newId,
                                              valor: cleanVal,
                                              status: 'Em aberto',
                                              dataHora: `${dateBr} às ${nowTime()}`,
                                              criador: assignedAgent,
                                              desc: newOrcDesc.trim() || 'Tratamento Canabidiol',
                                            },
                                            ...(prev[selected.id] || []),
                                          ],
                                        }));
                                        setNewOrcOpen(false);
                                        onToast(`Orçamento #${newId} (R$ ${cleanVal}) gerado!`);
                                      }}
                                      className="rounded-lg bg-[#0e5a36] text-white px-3 py-1.5 text-[11px] font-semibold"
                                    >
                                      Gerar
                                    </button>
                                  </div>
                                </div>
                              )}

                              <div className="space-y-3 text-xs">
                                {patientOrcamentos.length === 0 ? (
                                  <div className="rounded-xl border border-dashed border-[var(--line)] bg-[var(--surface)] p-4 text-center space-y-1 text-[var(--muted)]">
                                    <strong className="block text-[var(--ink)]">
                                      Nenhum orçamento gerado
                                    </strong>
                                    <p className="text-[11px]">
                                      {selectedCrm.awaitingScheduling
                                        ? 'O paciente ainda está no Pipeline aguardando agendamento.'
                                        : 'Os orçamentos aparecem após a consulta médica e emissão de receita.'}
                                    </p>
                                  </div>
                                ) : (
                                  patientOrcamentos.map((orc) => {
                                    const isExp = expandedOrcId === orc.id;
                                    return (
                                      <div
                                        key={orc.id}
                                        className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3.5 space-y-2"
                                      >
                                        <div className="flex items-center justify-between gap-2">
                                          <span className="text-[11px] font-mono-num text-[var(--muted)]">
                                            ID #{orc.id}
                                          </span>
                                          <span
                                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                              orc.status === 'Confirmado'
                                                ? 'bg-[#dcfce7] text-[#15803d] border border-[#bbf7d0] dark:bg-[#0d2e20] dark:text-[#34d399] dark:border-[#1b5e3f]'
                                                : 'bg-[#fef3c7] text-[#b45309] border border-[#fde68a] dark:bg-[#2b2009] dark:text-[#eab308] dark:border-[#664912]'
                                            }`}
                                          >
                                            {orc.status}
                                          </span>
                                        </div>

                                        <strong className="text-lg font-bold text-[var(--ink)] font-mono-num block">
                                          R$ {orc.valor}
                                        </strong>

                                        <div className="text-[11px] text-[var(--muted)] space-y-0.5">
                                          <span className="block font-mono-num">{orc.dataHora}</span>
                                          <span className="block">Criado por: {orc.criador}</span>
                                        </div>

                                        {isExp && (
                                          <div className="pt-1.5 border-t border-[var(--line)] space-y-2">
                                            <p className="text-[11px] text-[var(--ink)]">{orc.desc}</p>
                                            <button
                                              type="button"
                                              onClick={() =>
                                                handleForwardResource(
                                                  `Olá, ${selected.first}! Segue o orçamento #${orc.id} (${orc.desc}) no valor total de R$ ${orc.valor}.`,
                                                  `Orçamento #${orc.id}`
                                                )
                                              }
                                              className="w-full rounded-lg bg-[#0e5a36] text-white py-1.5 text-[11px] font-semibold"
                                            >
                                              Enviar orçamento no chat
                                            </button>
                                          </div>
                                        )}

                                        <button
                                          type="button"
                                          onClick={() =>
                                            setExpandedOrcId(isExp ? null : orc.id)
                                          }
                                          className="w-full pt-1 text-center text-xs font-bold text-[#0e5a36] dark:text-[#34d399] hover:underline inline-flex items-center justify-center gap-1"
                                        >
                                          <span>{isExp ? 'Recolher detalhes' : 'Mais detalhes'}</span>
                                          <ExternalLink className="h-3 w-3" />
                                        </button>
                                      </div>
                                    );
                                  })
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  );
                })()
              ) : (
                <div className="p-6 text-center text-xs text-[var(--muted)] flex flex-col items-center justify-center h-full space-y-2">
                  <Users className="h-6 w-6 text-[var(--muted)]" />
                  <p>
                    Selecione um contato na lista de Mensagens para ver os detalhes, notas e CRM.
                  </p>
                </div>
              )}
            </aside>

            {/* Coluna 4: Far-Right Vertical Mini Icon Rail (7 Ícones + FAB Extensão CRM) */}
            <nav
              aria-label="Atalhos laterais ClickChat"
              className={`shrink-0 border-l border-[var(--line)] bg-[var(--surface)] flex flex-col items-center justify-between py-2.5 ${
                rightCollapsed ? 'w-full lg:w-[48px] flex-row lg:flex-col px-3 lg:px-0' : 'w-[48px]'
              }`}
            >
              <div
                className={`flex items-center gap-1.5 ${
                  rightCollapsed ? 'flex-row lg:flex-col' : 'flex-col'
                }`}
              >
                {rightCollapsed && (
                  <button
                    type="button"
                    onClick={() => setRightCollapsed(false)}
                    title="Expandir painel lateral"
                    aria-label="Expandir painel lateral"
                    className="h-8 w-8 rounded-lg border border-[#16a34a]/40 bg-[#f0fdf4] text-[#15803d] hover:bg-[#dcfce7] dark:border-[#175e45] dark:bg-[#0d3b2b] dark:text-[#34d399] grid place-items-center transition-colors"
                  >
                    <PanelRightOpen className="h-4 w-4" />
                  </button>
                )}

                {(
                  [
                    { id: 'profile' as const, title: 'Detalhes do Paciente', Icon: User },
                    { id: 'notes' as const, title: 'Notas', Icon: FileText },
                    { id: 'dialogs' as const, title: 'Diálogos', Icon: MessageSquare },
                    { id: 'history' as const, title: 'Histórico', Icon: History },
                    { id: 'attributes' as const, title: 'Atributos', Icon: Code2 },
                    { id: 'media' as const, title: 'Mídias', Icon: ImageIcon },
                    { id: 'crm' as const, title: 'Extensão CRM', Icon: Sparkles },
                  ] as const
                ).map(({ id, title, Icon }) => {
                  const isActive = !rightCollapsed && rightRailTab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      data-coach={`rail-${id}`}
                      title={title}
                      aria-label={title}
                      onClick={() => {
                        setRightCollapsed(false);
                        setRightRailTab(id);
                        if (id === 'crm') setCrmSubView('home');
                      }}
                      className={`h-8 w-8 rounded-lg grid place-items-center transition-colors ${
                        isActive
                          ? 'bg-[#0e5a36] text-white dark:bg-[#0d3b2b] dark:text-[#34d399] dark:border dark:border-[#175e45] shadow-xs'
                          : 'border border-[var(--line)] text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]'
                      }`}
                    >
                      {id === 'crm' ? (
                        <span className="text-sm font-bold leading-none">✳</span>
                      ) : (
                        <Icon className="h-4 w-4" />
                      )}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                title="Abrir Extensão CRM"
                aria-label="Abrir Extensão CRM"
                onClick={() => {
                  setRightCollapsed(false);
                  setRightRailTab('crm');
                  setCrmSubView('home');
                }}
                className="h-9 w-9 rounded-full bg-[#14532d] dark:bg-[#157347] text-white shadow-md grid place-items-center hover:brightness-110 font-bold text-sm"
              >
                ✳
              </button>
            </nav>
          </div>
        </div>
      </div>

      {negOpen && selected && (
        <NegotiationModal
          key={`${selected.id}_${negInitialSubPanel || 'default'}_${negInitialTipo || ''}`}
          patient={selected}
          initialSubPanel={negInitialSubPanel}
          initialNovaTipo={negInitialTipo}
          onClose={() => {
            setNegOpen(false);
            setNegInitialSubPanel(null);
            setNegInitialTipo(undefined);
          }}
          onToast={onToast}
          onStartCall={onStartCall}
          onOpenSolicitation={(pid, mode) => {
            setNegOpen(false);
            onOpenSolModal(pid, mode);
          }}
          onReschedule={handleRescheduleSelected}
          onChangeDoctor={handleChangeDoctorSelected}
          onChangeStatus={handleChangeConsultationStatus}
          onChangePipelineStage={(pipeline, stage) => {
            updatePatient(selected.id, (p) => ({
              ...p,
              pipeline,
              crm: stage as PatientCase['crm'],
              msgs: [
                ...p.msgs,
                {
                  id: nextMsgId(),
                  from: 'evt',
                  text: `Pipeline e etapa alterados para "${pipeline} · ${stage}"`,
                  t: nowTime(),
                  ts: Date.now(),
                },
              ],
            }));
          }}
          onAddNote={handleAddNoteFromModal}
          onForwardToChat={(text, label) => {
            handleForwardResource(text, label);
            setNegOpen(false);
          }}
        />
      )}

      {recipePreviewTarget && selected && (
        <PrescriptionViewerModal
          patient={selected}
          target={recipePreviewTarget}
          onClose={() => setRecipePreviewTarget(null)}
          onToast={onToast}
          onForwardToChat={(text, label) => handleForwardResource(text, label)}
          onOpenSolicitation={() => {
            setRecipePreviewTarget(null);
            onOpenSolModal(selected.id, selected.sol ? 'edit' : 'new');
          }}
        />
      )}
    </div>
  );
}
