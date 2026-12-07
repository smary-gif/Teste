import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Columns3,
  Copy,
  CreditCard,
  ExternalLink,
  Eye,
  FileText,
  Filter,
  FolderOpen,
  IdCard,
  Info,
  LayoutDashboard,
  Link2,
  Loader2,
  MoreVertical,
  Package,
  Paperclip,
  Pencil,
  Phone,
  Plus,
  Receipt,
  RefreshCw,
  Send,
  Share2,
  SquarePen,
  Stethoscope,
  Upload,
  UserCog,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { inferDoctorGender, MEDS } from '../data/defaults';
import type { PatientCase, SolStatus } from '../types';
import {
  CRM_PIPELINES,
  resolvePatientCrmState,
} from '../utils/crmPipeline';
import {
  formatLongDatePt,
  getTodayMeta,
  initials,
  normalizeConsultationTipo,
  resolveEffectiveConsultationStatus,
} from '../utils/helpers';
import {
  buildConsultationLinks,
  DoctorSchedulePicker,
  formatDateKeyToBr,
  getDoctorSlotsForDate,
} from './ConsultationModals';
import {
  ConsultationDetailsModal,
  resolveConsultationClinicalMeta,
} from './ConsultationDetailsModal';
import {
  DocumentValidationModal,
  type DocAttachmentItem,
} from './DocumentValidationModal';
import { PrescriptionViewerModal } from './PrescriptionViewerModal';
import { SchedulingLinkModal } from './SchedulingLinkModal';
import { getConsultationTone, StatusBadge } from './StatusBadge';

type NegTab =
  | 'overview'
  | 'consultas'
  | 'pagamentos'
  | 'documentacao'
  | 'carteirinha'
  | 'solicitacoes'
  | 'entregas'
  | 'anamnese';

interface NegotiationModalProps {
  patient: PatientCase;
  initialTab?: NegTab | 'links';
  initialSubPanel?: null | 'nova_consulta' | 'reagendar';
  initialNovaTipo?: 'Primeira consulta' | 'Recorrência' | 'Pediátrico';
  onClose: () => void;
  onToast: (msg: string) => void;
  onStartCall?: (patient: PatientCase) => void;
  onOpenChat?: (patientId: string) => void;
  onOpenSolicitation?: (patientId: string, mode: 'new' | 'edit') => void;
  onReschedule?: (payload: {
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
  }) => void;
  onChangeDoctor?: (medico: string, sendToChat: boolean) => void;
  onChangeStatus?: (status: string, sendToChat?: boolean) => void;
  onChangePipelineStage?: (pipeline: string, stage: string) => void;
  onAddNote?: (text: string, tipo?: string) => void;
  onForwardToChat?: (text: string, label: string) => void;
}

function copyToClipboard(text: string, onToast: (m: string) => void, msg: string) {
  if (navigator.clipboard?.writeText) {
    navigator.clipboard
      .writeText(text)
      .then(() => onToast(msg))
      .catch(() => onToast(msg));
  } else {
    onToast(msg);
  }
}

export function NegotiationModal({
  patient,
  initialTab = 'consultas',
  initialSubPanel = null,
  initialNovaTipo,
  onClose,
  onToast,
  onStartCall,
  onOpenChat,
  onOpenSolicitation,
  onReschedule,
  onChangeDoctor,
  onChangeStatus,
  onChangePipelineStage,
  onAddNote,
  onForwardToChat,
}: NegotiationModalProps) {
  const crmState = resolvePatientCrmState(patient);
  const [tab, setTab] = useState<NegTab>(initialTab === 'links' ? 'consultas' : initialTab);
  const [expandedIdx, setExpandedIdx] = useState<number | null>(null);
  const [cardMenuIdx, setCardMenuIdx] = useState<number | null>(null);
  const [pipelineOpen, setPipelineOpen] = useState(false);
  const [pipelineSelectOpen, setPipelineSelectOpen] = useState(false);
  const [stageSelectOpen, setStageSelectOpen] = useState(false);
  const [selectedPipelineName, setSelectedPipelineName] = useState(crmState.pipeline);
  const [selectedStageName, setSelectedStageName] = useState(crmState.stage);
  const pipelineStage = `${selectedPipelineName} · ${selectedStageName}`;
  const [showMoreProfile, setShowMoreProfile] = useState(false);
  const [profileName, setProfileName] = useState(patient.nome);
  const [profileTel, setProfileTel] = useState(patient.tel);
  const [profileEmail, setProfileEmail] = useState(patient.email);

  useEffect(() => {
    setSelectedPipelineName((prev) => (prev === crmState.pipeline ? prev : crmState.pipeline));
    setSelectedStageName((prev) => (prev === crmState.stage ? prev : crmState.stage));
  }, [crmState.pipeline, crmState.stage]);

  useEffect(() => {
    setProfileName((prev) => (prev === patient.nome ? prev : patient.nome));
    setProfileEmail((prev) => (prev === patient.email ? prev : patient.email));
  }, [patient.nome, patient.email]);
  const [profileChatLink, setProfileChatLink] = useState(
    `https://useclickchat.com/app/chat?chat=e8cbc041-9143-419b-${String(1000 + (patient.k % 8999))}`
  );
  const [profileCreator, setProfileCreator] = useState('Não é creator');
  const [profileAge, setProfileAge] = useState('');
  const [profileCpf, setProfileCpf] = useState(
    `119.014.${String(400 + (patient.k % 550)).padStart(3, '0')}-${String(10 + (patient.k % 89)).padStart(2, '0')}`
  );
  const [profileBirth, setProfileBirth] = useState('29/12/2000');
  const [profileAddress, setProfileAddress] = useState(
    'Rua das Palmeiras, 420 · Jardim Botânico, Curitiba - PR'
  );
  const [profileCep, setProfileCep] = useState('80210-130');
  const [profileDiag, setProfileDiag] = useState(patient.sc?.tipo || 'Ansiedade');
  const [linkedPhones, setLinkedPhones] = useState<
    Array<{ id: string; phone: string; label?: string; active?: boolean }>
  >([
    {
      id: 'primary',
      phone: patient.tel,
      active: true,
    },
  ]);
  const [newLinkedPhone, setNewLinkedPhone] = useState('');
  const [newLinkedLabel, setNewLinkedLabel] = useState('');

  // Additional states matching the 9 real CRM tabs
  const [consultSubMode, setConsultSubMode] = useState<'consultas' | 'historico'>('consultas');
  const [consultStatusFilter, setConsultStatusFilter] = useState<
    'todas' | 'aguardando' | 'agendadas' | 'realizadas' | 'nao_realizadas'
  >('todas');
  const [pagamentosSubTab, setPagamentosSubTab] = useState<'consultas' | 'orcamentos'>('consultas');
  const [docSubTab, setDocSubTab] = useState<'documentos' | 'links' | 'dialogos'>('documentos');
  const [docFilter, setDocFilter] = useState<'todos' | 'arquivados' | 'invalidos'>('todos');
  const [docValidatedOpen, setDocValidatedOpen] = useState(true);
  const [docPendingOpen, setDocPendingOpen] = useState(true);
  const [docSelectMode, setDocSelectMode] = useState(false);
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [docMenuId, setDocMenuId] = useState<string | null>(null);
  const [validatingDocId, setValidatingDocId] = useState<string | null>(null);
  const [docItems, setDocItems] = useState<DocAttachmentItem[]>(() => {
    if (!crmState.hasAnyPrescription) {
      return [];
    }
    const items: DocAttachmentItem[] = [];
    const pastConsult = patient.hist.consultas[0];
    if (pastConsult || crmState.hasCompletedConsult) {
      items.push({
        id: `doc_val_${patient.id}`,
        title: `Receita - ${patient.nome}`,
        date:
          pastConsult?.data ||
          (patient.data === 'Aguardando agendamento'
            ? getTodayMeta().todayBr
            : patient.data.replaceAll('-', '/')),
        size: '0.64MB',
        category: 'Receita médica',
        fileType: 'PDF',
        status: 'validado',
        isRecipe: true,
        medico: pastConsult?.medico || patient.medico,
        confirmed: true,
        validatedMeds: [
          {
            id: 'cbdmd_01',
            brand: 'cbdMD',
            name: '#01 Full Spectrum CBD 30ml',
            spectrum: 'Full Spectrum',
            qty: 3,
          },
        ],
      });
    }
    if (!crmState.awaitingScheduling && (crmState.hasCompletedConsult || Boolean(patient.sol?.receita))) {
      items.push({
        id: `doc_pend_${patient.id}`,
        title: `Receita - ${patient.nome}`,
        date:
          patient.data === 'Aguardando agendamento'
            ? getTodayMeta().todayBr
            : patient.data.replaceAll('-', '/'),
        size: '0.64MB',
        category: 'Receita médica',
        fileType: 'PDF',
        status: 'pendente',
        isRecipe: true,
        medico: patient.medico,
      });
    }
    return items;
  });
  const [entregaFilter, setEntregaFilter] = useState<
    'todas' | 'aguardando' | 'em_andamento' | 'entregues'
  >('todas');
  const [overviewOpenSec, setOverviewOpenSec] = useState<string | null>('Deal');
  const [carteirinhaDetailsOpen, setCarteirinhaDetailsOpen] = useState(false);
  const [solSearch, setSolSearch] = useState('');

  const defaultRealDoctor = MEDS.includes(patient.medico)
    ? patient.medico
    : MEDS[patient.k % MEDS.length];
  const initialResolvedTipo =
    initialNovaTipo || normalizeConsultationTipo(patient.tipo, patient.k);

  // Active sub-mode inside Consultas pane
  const [subPanel, setSubPanel] = useState<
    null | 'nova_consulta' | 'reagendar' | 'medico' | 'status' | 'nota' | 'cancelar'
  >(initialSubPanel);
  const [novaStep, setNovaStep] = useState<1 | 2>(1);
  const [novaIdioma, setNovaIdioma] = useState<string>(
    initialSubPanel === 'nova_consulta' ? 'Português' : ''
  );
  const [novaTipoPaciente, setNovaTipoPaciente] = useState<string>(
    initialSubPanel === 'nova_consulta' ? initialResolvedTipo : ''
  );
  const [novaSexoMedico, setNovaSexoMedico] = useState<'Todos' | 'Feminino' | 'Masculino'>('Todos');
  const [novaMedico, setNovaMedico] = useState<string>(
    initialSubPanel === 'nova_consulta' ? defaultRealDoctor : ''
  );
  const [novaAnamnese, setNovaAnamnese] = useState<string>(() =>
    initialResolvedTipo === 'Recorrência'
      ? 'Anamnese de recorrência'
      : initialResolvedTipo === 'Pediátrico'
        ? 'Anamnese pediátrica'
        : 'Primeira anamnese'
  );
  const [novaPagamento, setNovaPagamento] = useState<'' | 'sem_pagamento' | 'pago'>(
    initialSubPanel === 'nova_consulta' ? 'pago' : ''
  );
  const [novaDataEspecifica, setNovaDataEspecifica] = useState(false);

  const [receitaTarget, setReceitaTarget] = useState<{
    num: string;
    medico: string;
    data: string;
    tipo: string;
  } | null>(null);
  const [detailTarget, setDetailTarget] = useState<{
    num: string;
    data: string;
    hora: string;
    tipo: string;
    medico: string;
    status: string;
    obs: string;
    hasReceita: boolean;
  } | null>(null);

  const [schedulingLinkOpen, setSchedulingLinkOpen] = useState(false);

  const { todayKey } = getTodayMeta();
  const [newMedico, setNewMedico] = useState(defaultRealDoctor);
  const [newDateKey, setNewDateKey] = useState(todayKey);
  const [newHora, setNewHora] = useState(() => {
    const todaySlots = getDoctorSlotsForDate(defaultRealDoctor, todayKey).slots;
    if (todaySlots.includes(patient.hora)) return patient.hora;
    return todaySlots[0] || '14:00';
  });
  const [scheduleAuthorized, setScheduleAuthorized] = useState(true);
  const [notifyChat, setNotifyChat] = useState(true);

  const openNovaConsulta = () => {
    const defaultTipo = normalizeConsultationTipo(patient.tipo, patient.k);
    const isPediatric = /pedi[aá]tric/i.test(`${patient.tipo || ''} ${patient.sc?.desc || ''}`);
    const defaultMed = defaultRealDoctor;
    setNovaStep(1);
    setNovaIdioma('Português');
    setNovaTipoPaciente(isPediatric ? 'Pediátrico' : defaultTipo);
    setNovaSexoMedico('Todos');
    setNovaMedico(defaultMed);
    setNewMedico(defaultMed);
    setNovaAnamnese(
      defaultTipo === 'Recorrência'
        ? 'Anamnese de recorrência'
        : isPediatric
          ? 'Anamnese pediátrica'
          : 'Primeira anamnese'
    );
    setNovaPagamento('pago');
    setNovaDataEspecifica(false);
    setNewDateKey(todayKey);
    const defaultSlots = getDoctorSlotsForDate(defaultMed, todayKey).slots;
    if (defaultSlots.length > 0 && !defaultSlots.includes(newHora)) {
      setNewHora(defaultSlots[0]);
    }
    setScheduleAuthorized(true);
    setNotifyChat(true);
    setSubPanel('nova_consulta');
  };

  const [statusChoice, setStatusChoice] = useState(patient.status || 'Aguardando consulta');
  const [noteInput, setNoteInput] = useState('');
  const [noteType, setNoteType] = useState('Nota');
  const [cancelReason, setCancelReason] = useState('Solicitação do paciente');

  const links = buildConsultationLinks(patient.proc);
  const schedulingLinkSlug = patient.proc.replace('#', '').toLowerCase() || '00101';
  const schedulingLinkUrl = `https://agendar.clickcannabis.com/${schedulingLinkSlug}`;
  const medOptions = MEDS.includes(patient.medico) ? MEDS : MEDS;

  const isAwaitingScheduling = crmState.awaitingScheduling;

  const effectivePatientStatus =
    patient.manualScheduled ||
    patient.status === 'Aguardando consulta' ||
    patient.status === 'Reagendada'
      ? patient.status
      : resolveEffectiveConsultationStatus(patient.status, patient.data, patient.hora);

  const activeStatusDisplay =
    effectivePatientStatus === 'Pendente' || effectivePatientStatus === 'Aguardando'
      ? 'Aguardando consulta'
      : effectivePatientStatus;

  const normalizedConsultTipo = normalizeConsultationTipo(patient.tipo, patient.k);

  const activePaymentLabel: 'Gratuita' | 'Paga' =
    patient.paymentStatus ||
    (activeStatusDisplay === 'Aguardando consulta' ? 'Gratuita' : 'Paga');

  const consultas = [
    ...(isAwaitingScheduling
      ? [
          {
            num: `#${314500 + patient.k}`,
            data: patient.data.replaceAll('-', '/'),
            hora: patient.hora,
            agendadoEm: `${getTodayMeta().todayBr} às 09:00`,
            tipo: 'Sem direcionamento',
            medico:
              patient.key === 'agendamento' || !patient.medico || patient.medico === 'Qualquer médico'
                ? 'Qualquer médico'
                : patient.medico,
            status: 'Aguardando agendamento',
            paymentLabel: 'Gratuita' as const,
            obs: 'Aguardando o paciente concluir o agendamento pelo link.',
            isActive: true,
            isAwaitingLink: true,
          },
        ]
      : [
          {
            num: `#${284500 + patient.k}`,
            data: patient.data.replaceAll('-', '/'),
            hora: patient.hora,
            agendadoEm: `${patient.data.replaceAll('-', '/')} às ${String(
              Math.max(8, (Number(patient.hora.split(':')[0]) || 14) - 3)
            ).padStart(2, '0')}:${String((patient.k * 13) % 60).padStart(2, '0')}`,
            tipo: normalizedConsultTipo,
            medico: patient.medico,
            status: activeStatusDisplay,
            paymentLabel: activePaymentLabel,
            obs: `Consulta agendada para ${patient.data.replaceAll('-', '/')} às ${patient.hora}.`,
            isActive: true,
            isAwaitingLink: false,
          },
        ]),
    ...patient.hist.consultas.map((c, histIdx) => {
      const hora = histIdx % 2 === 0 ? '15:40' : '16:40';
      return {
        ...c,
        tipo: normalizeConsultationTipo(c.tipo, patient.k + histIdx),
        hora,
        agendadoEm: `${c.data} às ${histIdx % 2 === 0 ? '10:18' : '11:42'}`,
        status: 'Consulta realizada',
        paymentLabel: 'Paga' as const,
        isActive: false,
        isAwaitingLink: false,
      };
    }),
  ].map((c, idx) => ({
    ...c,
    clinicalMeta: resolveConsultationClinicalMeta({
      num: c.num,
      status: c.status,
      tipo: c.tipo,
      seed: patient.k + idx,
    }),
  }));

  const handleForwardAnamnese = (mode: 'primeira' | 'recorrencia') => {
    const label =
      mode === 'primeira' ? 'Primeira anamnese' : 'Anamnese de recorrência';
    const text =
      mode === 'primeira'
        ? `Olá, ${patient.first}! Para agilizar seu atendimento com ${patient.medico}, preencha sua primeira anamnese antes da consulta:\n${links.anamnese}?tipo=primeira`
        : `Olá, ${patient.first}! Segue o link da anamnese de recorrência para atualizar seus dados antes da consulta:\n${links.anamnese}?tipo=recorrencia`;
    copyToClipboard(`${links.anamnese}?tipo=${mode}`, onToast, `Link de ${label.toLowerCase()} copiado.`);
    onForwardToChat?.(text, label);
  };

  const handleForwardInvoice = () => {
    const text = `Olá, ${patient.first}! Seguem as Notas Fiscais da sua consulta com ${patient.medico} (Total R$ 50,00):\n• NF Médico (${links.nfMedicoNumero} · R$ 45,00): ${links.nfMedicoLink}\n• NF ClickCannabis (${links.nfClickNumero} · R$ 5,00): ${links.nfClickLink}`;
    copyToClipboard(
      `${links.nfMedicoLink} | ${links.nfClickLink}`,
      onToast,
      'Notas fiscais (Médico R$ 45 + Click R$ 5) copiadas.'
    );
    onForwardToChat?.(text, 'Nota fiscal');
  };

  const iconTabs: Array<{ key: NegTab; label: string; icon: typeof Stethoscope }> = [
    { key: 'overview', label: 'Overview', icon: LayoutDashboard },
    { key: 'consultas', label: 'Consultas', icon: Stethoscope },
    { key: 'pagamentos', label: 'Pagamentos', icon: CreditCard },
    { key: 'documentacao', label: 'Documentos', icon: FolderOpen },
    { key: 'carteirinha', label: 'Carteirinha', icon: IdCard },
    { key: 'solicitacoes', label: 'Solicitações', icon: Columns3 },
    { key: 'entregas', label: 'Entregas', icon: Package },
    { key: 'anamnese', label: 'Anamnese', icon: FileText },
  ];

  const activeTabIndex = Math.max(
    0,
    iconTabs.findIndex((t) => t.key === tab)
  );
  const windowSize = 4;
  const maxStart = Math.max(0, iconTabs.length - windowSize);
  const windowStart = Math.min(maxStart, Math.max(0, activeTabIndex - 1));
  const visibleTabs = iconTabs.slice(windowStart, windowStart + windowSize);

  const stepTab = (dir: -1 | 1) => {
    const nextIdx = (activeTabIndex + dir + iconTabs.length) % iconTabs.length;
    setTab(iconTabs[nextIdx].key);
    setSubPanel(null);
    setCardMenuIdx(null);
  };

  const isConfirmedAlready = patient.status === 'Confirmada';

  return (
    <div
      className="fixed inset-0 z-40 bg-[rgba(6,20,12,0.52)] flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={`Negociação de ${patient.nome}`}
    >
      <div className="bg-[var(--surface-2)] border border-[var(--line)] rounded-2xl w-full max-w-[1040px] max-h-[calc(100vh-32px)] flex flex-col overflow-hidden shadow-2xl">
        {/* Top breadcrumb bar matching reference */}
        <div className="px-5 py-3 bg-[var(--surface)] border-b border-[var(--line)] flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-[var(--muted)]">
            <span>Home</span>
            <span>/</span>
            <strong className="text-[var(--ink)]">Negociação · Consultas</strong>
          </div>
          <button
            type="button"
            onClick={onClose}
            data-coach="neg-close"
            aria-label="Fechar negociação"
            className="h-8 w-8 rounded-lg border border-[var(--line)] grid place-items-center hover:border-[var(--accent)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid md:grid-cols-[290px_minmax(0,1fr)] gap-4 p-4 overflow-y-auto flex-1">
          {/* LEFT PROFILE CARD matching image_7588aef2.png */}
          <aside className="bg-[var(--surface)] border border-[var(--line)] rounded-2xl p-4 space-y-4 h-fit">
            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 font-semibold text-[var(--muted)] hover:text-[var(--ink)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Voltar
              </button>
              <button
                type="button"
                onClick={() => setShowMoreProfile((v) => !v)}
                aria-label="Mais opções do contato"
                className="h-7 w-7 rounded-lg hover:bg-[var(--surface-2)] grid place-items-center text-[var(--muted)]"
              >
                <MoreVertical className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] font-bold text-sm grid place-items-center shrink-0">
                {initials(profileName)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <p className="font-bold text-sm truncate">{profileName}</p>
                  <span className="text-[11px] text-[var(--muted)] font-mono-num shrink-0">
                    {patient.proc}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowMoreProfile(true)}
                  className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[var(--accent)] hover:underline mt-0.5"
                >
                  Ver mais detalhes
                  <ChevronRight className="h-3 w-3" />
                </button>
              </div>
            </div>

            <div className="relative space-y-2">
              <button
                type="button"
                onClick={() => {
                  setPipelineOpen((o) => !o);
                  setPipelineSelectOpen(false);
                  setStageSelectOpen(false);
                }}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#165e28] text-white py-2.5 px-3 text-xs font-semibold hover:brightness-110 transition-all"
              >
                <span>Alterar Pipeline e etapa</span>
                {pipelineOpen ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>

              {!pipelineOpen && (
                <div className="rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-2.5 py-1.5 text-[11px] flex items-center justify-between gap-1.5">
                  <span className="text-[var(--muted)] shrink-0">Etapa:</span>
                  <strong className="text-[var(--ink)] truncate">{pipelineStage}</strong>
                </div>
              )}

              {pipelineOpen && (() => {
                const activeGroup =
                  CRM_PIPELINES.find((g) => g.pipeline === selectedPipelineName) ||
                  CRM_PIPELINES[1];
                return (
                  <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] shadow-lg p-3 space-y-3 text-xs">
                    {/* Pipeline Dropdown */}
                    <div className="space-y-1 relative">
                      <span className="text-[11px] text-[var(--muted)] font-medium block">
                        Pipeline
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setPipelineSelectOpen((o) => !o);
                          setStageSelectOpen(false);
                        }}
                        className={`w-full rounded-xl border bg-[var(--surface)] px-3 py-2 flex items-center justify-between gap-2 text-left font-medium text-[var(--ink)] transition-colors ${
                          pipelineSelectOpen
                            ? 'border-[#2563eb] ring-1 ring-[#2563eb]/20'
                            : 'border-[var(--line)] hover:border-[var(--accent)]'
                        }`}
                      >
                        <span className="truncate">{selectedPipelineName}</span>
                        <ChevronDown className="h-3.5 w-3.5 text-[var(--muted)] shrink-0" />
                      </button>

                      {pipelineSelectOpen && (
                        <div className="absolute left-0 right-0 top-full mt-1 z-40 rounded-xl border border-[var(--line)] bg-[var(--surface)] shadow-2xl p-1.5 max-h-56 overflow-y-auto space-y-0.5">
                          {CRM_PIPELINES.map((g) => {
                            const selected = g.pipeline === selectedPipelineName;
                            return (
                              <button
                                key={g.pipeline}
                                type="button"
                                onClick={() => {
                                  const nextStage = g.stages.includes(selectedStageName)
                                    ? selectedStageName
                                    : g.stages[0];
                                  setSelectedPipelineName(g.pipeline);
                                  setSelectedStageName(nextStage);
                                  setPipelineSelectOpen(false);
                                  onChangePipelineStage?.(g.pipeline, nextStage);
                                  onToast(`Pipeline alterado: ${g.pipeline} · ${nextStage}`);
                                }}
                                className={`w-full text-left px-2.5 py-2 rounded-lg flex items-center gap-2.5 transition-colors ${
                                  selected
                                    ? 'bg-[var(--surface-2)] font-semibold text-[var(--ink)]'
                                    : 'hover:bg-[var(--surface-2)] text-[var(--ink)]'
                                }`}
                              >
                                <span
                                  className={`h-4 w-4 rounded-full shrink-0 flex items-center justify-center ${
                                    selected
                                      ? 'border-2 border-[#15803d]'
                                      : 'border border-[#cbd5e1] dark:border-[#3c4640]'
                                  }`}
                                >
                                  {selected && (
                                    <span className="h-2 w-2 rounded-full bg-[#15803d]" />
                                  )}
                                </span>
                                <span className="truncate">{g.pipeline}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Etapa Dropdown */}
                    <div className="space-y-1 relative">
                      <span className="text-[11px] text-[var(--muted)] font-medium block">
                        Etapa
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setStageSelectOpen((o) => !o);
                          setPipelineSelectOpen(false);
                        }}
                        className={`w-full rounded-xl border bg-[var(--surface)] px-3 py-2 flex items-center justify-between gap-2 text-left font-medium text-[var(--ink)] transition-colors ${
                          stageSelectOpen
                            ? 'border-[#2563eb] ring-1 ring-[#2563eb]/20'
                            : 'border-[var(--line)] hover:border-[var(--accent)]'
                        }`}
                      >
                        <span className="truncate">{selectedStageName}</span>
                        <ChevronDown className="h-3.5 w-3.5 text-[var(--muted)] shrink-0" />
                      </button>

                      {stageSelectOpen && (
                        <div className="absolute left-0 right-0 top-full mt-1 z-40 rounded-xl border border-[var(--line)] bg-[var(--surface)] shadow-2xl p-1.5 max-h-60 overflow-y-auto space-y-0.5">
                          {activeGroup.stages.map((etapa) => {
                            const selected = selectedStageName === etapa;
                            return (
                              <button
                                key={etapa}
                                type="button"
                                onClick={() => {
                                  setSelectedStageName(etapa);
                                  setStageSelectOpen(false);
                                  onChangePipelineStage?.(activeGroup.pipeline, etapa);
                                  onToast(`Etapa atualizada: ${activeGroup.pipeline} · ${etapa}`);
                                }}
                                className={`w-full text-left px-2.5 py-2 rounded-lg flex items-center gap-2.5 transition-colors ${
                                  selected
                                    ? 'bg-[var(--surface-2)] font-semibold text-[var(--ink)]'
                                    : 'hover:bg-[var(--surface-2)] text-[var(--ink)]'
                                }`}
                              >
                                <span
                                  className={`h-4 w-4 rounded-full shrink-0 flex items-center justify-center ${
                                    selected
                                      ? 'border-2 border-[#15803d]'
                                      : 'border border-[#cbd5e1] dark:border-[#3c4640]'
                                  }`}
                                >
                                  {selected && (
                                    <span className="h-2 w-2 rounded-full bg-[#15803d]" />
                                  )}
                                </span>
                                <span className="truncate">{etapa}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Interactive Arrow Tab Carousel matching ClickCannabis CRM screenshots */}
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between gap-1" role="tablist">
                <button
                  type="button"
                  onClick={() => stepTab(-1)}
                  title="Passar seta para esquerda"
                  aria-label="Aba anterior do CRM"
                  className="h-7 w-7 rounded-lg border border-[var(--line)] bg-[var(--surface)] grid place-items-center text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] shrink-0 transition-colors"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <div className="flex items-center gap-1 overflow-hidden">
                  {visibleTabs.map((item) => {
                    const Icon = item.icon;
                    const active = tab === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        title={item.label}
                        data-coach={
                          item.key === 'consultas'
                            ? 'neg-tab-consultas'
                            : item.key === 'entregas'
                              ? 'neg-tab-entregas'
                              : undefined
                        }
                        onClick={() => {
                          setTab(item.key);
                          setSubPanel(null);
                          setCardMenuIdx(null);
                        }}
                        className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[var(--accent-soft)] text-[var(--ink)] border border-[var(--accent)]/40'
                            : 'text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]'
                        }`}
                      >
                        <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[var(--accent)]' : ''}`} />
                        {active && <span className="truncate max-w-[82px]">{item.label}</span>}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => stepTab(1)}
                  title="Passar seta para direita"
                  aria-label="Próxima aba do CRM"
                  className="h-7 w-7 rounded-lg border border-[var(--line)] bg-[var(--surface)] grid place-items-center text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] shrink-0 transition-colors"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="flex items-center justify-between text-[10px] text-[var(--muted)] px-1">
                <span>Use as setas &lt; &gt; para navegar</span>
                <span className="font-mono-num">
                  {activeTabIndex + 1}/{iconTabs.length}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                if (onOpenChat) {
                  onOpenChat(patient.id);
                } else {
                  onClose();
                }
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] py-2 px-3 text-xs font-semibold text-[var(--ink)] hover:border-[var(--accent)]"
            >
              <span>ClickChat</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-[var(--accent)]" />
            </button>

            <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-2)] p-3 space-y-2.5 text-xs">
              <p className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--accent)]">
                <Phone className="h-3.5 w-3.5" />
                Formas de contato
              </p>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--muted)]">Telefone</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (onStartCall) {
                        onStartCall(patient);
                      } else {
                        copyToClipboard(patient.tel, onToast, `Telefone ${patient.tel} copiado.`);
                      }
                    }}
                    title="Ligar para o paciente"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--accent)] bg-[var(--surface)] px-2.5 py-1 font-mono-num text-[11px] font-semibold text-[var(--accent)] hover:bg-[var(--accent-soft)]"
                  >
                    <Phone className="h-3 w-3" />
                    {patient.tel}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      copyToClipboard(patient.tel, onToast, `Telefone ${patient.tel} copiado.`)
                    }
                    title="Copiar telefone"
                    aria-label="Copiar telefone"
                    className="h-7 w-7 rounded-lg border border-[var(--line)] bg-[var(--surface)] grid place-items-center text-[var(--muted)] hover:border-[var(--accent)]"
                  >
                    <Copy className="h-3 w-3" />
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--muted)]">E-mail</span>
                <button
                  type="button"
                  onClick={() =>
                    copyToClipboard(patient.email, onToast, `E-mail ${patient.email} copiado.`)
                  }
                  className="break-all text-right font-medium hover:underline"
                >
                  {patient.email}
                </button>
              </div>
            </div>
          </aside>

          {/* RIGHT WORKSPACE */}
          <section className="flex flex-col min-w-0 space-y-3">
            {/* Nova consulta 2-step wizard (matching reference screenshots) */}
            {tab === 'consultas' && subPanel === 'nova_consulta' && !patient.isMed && (() => {
              const filteredDoctors = medOptions.filter((m) => {
                if (novaSexoMedico === 'Feminino') return inferDoctorGender(m) === 'Feminino';
                if (novaSexoMedico === 'Masculino') return inferDoctorGender(m) === 'Masculino';
                return true;
              });
              const effectiveMed =
                novaMedico ||
                (MEDS.includes(patient.medico) ? patient.medico : defaultRealDoctor);
              const effectiveIdioma = novaIdioma || 'Português';
              const effectiveTipo =
                novaTipoPaciente || normalizeConsultationTipo(patient.tipo, patient.k);
              const effectiveAnamnese = novaAnamnese || 'Primeira anamnese';
              const effectivePagamento = novaPagamento || 'pago';
              const resolvedDateKey = novaDataEspecifica ? newDateKey : todayKey;
              const autoTodaySlots = effectiveMed
                ? getDoctorSlotsForDate(effectiveMed, resolvedDateKey).slots
                : [];
              const resolvedHora =
                newHora && autoTodaySlots.includes(newHora)
                  ? newHora
                  : autoTodaySlots[0] || newHora || '15:00';
              const step1Ready = Boolean(
                effectiveIdioma &&
                  effectiveTipo &&
                  effectiveMed &&
                  effectiveAnamnese &&
                  effectivePagamento &&
                  (!novaDataEspecifica || scheduleAuthorized)
              );

              const validateNovaStep1 = () => {
                if (!novaIdioma) {
                  onToast('Selecione o idioma da consulta.');
                  return false;
                }
                if (!novaTipoPaciente) {
                  onToast('Selecione o tipo de paciente.');
                  return false;
                }
                if (!novaMedico) {
                  onToast('Selecione o médico responsável.');
                  return false;
                }
                if (!novaAnamnese) {
                  onToast('Selecione o tipo de anamnese.');
                  return false;
                }
                if (!novaPagamento) {
                  onToast('Indique a forma de pagamento.');
                  return false;
                }
                if (novaDataEspecifica && !scheduleAuthorized) {
                  onToast('Selecione a liberação de data específica ou agenda de hoje.');
                  return false;
                }
                return true;
              };

              const handleConcluirNovaConsulta = () => {
                if (!validateNovaStep1()) return;
                const dataBr = formatDateKeyToBr(resolvedDateKey);
                onReschedule?.({
                  dateKey: resolvedDateKey,
                  dataBr,
                  hora: resolvedHora,
                  medico: effectiveMed,
                  sendToChat: notifyChat,
                  mode: 'new',
                  pagamento: effectivePagamento,
                  tipo: effectiveTipo,
                  anamnese: effectiveAnamnese,
                  idioma: effectiveIdioma,
                });
                onAddNote?.(
                  `Consulta agendada (${effectiveTipo} · ${effectiveIdioma} · ${effectiveAnamnese} · ${
                    effectivePagamento === 'sem_pagamento' ? 'Sem pagamento' : 'Pago R$ 50'
                  }) com ${effectiveMed} para ${dataBr.replaceAll('-', '/')} às ${resolvedHora}.`,
                  'Nota'
                );
                onToast(
                  notifyChat
                    ? `Consulta salva no CRM e encaminhada ao paciente (${dataBr.replaceAll('-', '/')} às ${resolvedHora}).`
                    : `Consulta salva no CRM para ${dataBr.replaceAll('-', '/')} às ${resolvedHora}.`
                );
                setSubPanel(null);
              };

              return (
                <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] overflow-hidden text-xs shadow-sm flex flex-col">
                  {/* Top Header */}
                  <div className="px-5 py-4 border-b border-[var(--line)] flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          novaStep === 2 ? setNovaStep(1) : setSubPanel(null)
                        }
                        aria-label="Voltar"
                        className="mt-0.5 h-7 w-7 rounded-lg hover:bg-[var(--surface-2)] grid place-items-center text-[var(--ink)]"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      <div>
                        <h3 className="text-lg font-bold text-[var(--ink)] leading-tight">
                          Nova consulta
                        </h3>
                        <p className="text-[11px] text-[var(--muted)] mt-0.5">
                          Data de criação: {formatLongDatePt()}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSubPanel(null)}
                      aria-label="Fechar nova consulta"
                      className="h-7 w-7 rounded-lg hover:bg-[var(--surface-2)] grid place-items-center text-[var(--muted)] hover:text-[var(--ink)]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Stepper (1 Agendar — 2 Revisar) */}
                  <div className="px-5 py-3.5 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setNovaStep(1)}
                      className="inline-flex items-center gap-2 font-semibold"
                    >
                      <span className="h-6 w-6 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-[11px] font-bold grid place-items-center">
                        {novaStep === 2 ? <Check className="h-3.5 w-3.5" /> : '1'}
                      </span>
                      <span className="text-[var(--accent)]">Agendar</span>
                    </button>
                    <div className="flex-1 h-px bg-[var(--line)]" />
                    <div className="inline-flex items-center gap-2 font-semibold">
                      <span
                        className={`h-6 w-6 rounded-full text-[11px] font-bold grid place-items-center ${
                          novaStep === 2
                            ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                            : 'bg-[var(--surface-2)] text-[var(--muted)] border border-[var(--line)]'
                        }`}
                      >
                        2
                      </span>
                      <span
                        className={
                          novaStep === 2 ? 'text-[var(--accent)]' : 'text-[var(--muted)]'
                        }
                      >
                        Revisar
                      </span>
                    </div>
                  </div>

                  {/* Patient bar */}
                  <div className="px-5 pb-3.5 border-b border-[var(--line)] flex items-center gap-3">
                    <div className="h-9 w-9 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] font-bold text-xs grid place-items-center shrink-0">
                      {initials(profileName)}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[var(--ink)] truncate">{profileName}</p>
                      <span className="text-[11px] text-[var(--muted)] font-mono-num">
                        {patient.proc}
                      </span>
                    </div>
                  </div>

                  {novaStep === 1 ? (
                    <div className="p-5 space-y-5 max-h-[54vh] overflow-y-auto">
                      {/* Dados da consulta */}
                      <div className="space-y-3.5">
                        <div>
                          <h4 className="text-sm font-bold text-[var(--ink)]">Dados da consulta</h4>
                          <p className="text-[11px] text-[var(--muted)]">
                            Informe os dados abaixo para agendar a consulta
                          </p>
                        </div>

                        <label className="block space-y-1">
                          <span className="font-semibold text-[var(--ink)] block">Idioma</span>
                          <select
                            value={novaIdioma}
                            onChange={(e) => setNovaIdioma(e.target.value)}
                            className={`w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5 focus:outline-none focus:border-[var(--accent)] ${
                              novaIdioma ? 'text-[var(--ink)]' : 'text-[var(--muted)]'
                            }`}
                          >
                            <option value="">Selecione o idioma da consulta</option>
                            <option value="Português">Português</option>
                            <option value="Inglês">Inglês</option>
                            <option value="Espanhol">Espanhol</option>
                          </select>
                        </label>

                        <label className="block space-y-1">
                          <span className="font-semibold text-[var(--ink)] block">
                            Tipo de paciente
                          </span>
                          <select
                            value={novaTipoPaciente}
                            onChange={(e) => {
                              const nextTipo = e.target.value;
                              setNovaTipoPaciente(nextTipo);
                              if (nextTipo === 'Recorrência') {
                                setNovaAnamnese('Anamnese de recorrência');
                              } else if (nextTipo === 'Pediátrico') {
                                setNovaAnamnese('Anamnese pediátrica');
                              } else if (nextTipo === 'Primeira consulta') {
                                setNovaAnamnese('Primeira anamnese');
                              }
                            }}
                            className={`w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5 focus:outline-none focus:border-[var(--accent)] ${
                              novaTipoPaciente ? 'text-[var(--ink)]' : 'text-[var(--muted)]'
                            }`}
                          >
                            <option value="">Selecione o tipo de paciente</option>
                            <option value="Primeira consulta">Primeira consulta</option>
                            <option value="Recorrência">Recorrência</option>
                            <option value="Pediátrico">Pediátrico</option>
                          </select>
                        </label>

                        <label className="block space-y-1">
                          <span className="font-semibold text-[var(--ink)] block">
                            Sexo do(a) médico(a)
                          </span>
                          <select
                            value={novaSexoMedico}
                            onChange={(e) => {
                              const nextSexo = e.target.value as
                                | 'Todos'
                                | 'Feminino'
                                | 'Masculino';
                              setNovaSexoMedico(nextSexo);
                              if (novaMedico) {
                                const stillValid = medOptions
                                  .filter((m) =>
                                    nextSexo === 'Feminino'
                                      ? inferDoctorGender(m) === 'Feminino'
                                      : nextSexo === 'Masculino'
                                        ? inferDoctorGender(m) === 'Masculino'
                                        : true
                                  )
                                  .includes(novaMedico);
                                if (!stillValid) setNovaMedico('');
                              }
                            }}
                            className="w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
                          >
                            <option value="Todos">Todos</option>
                            <option value="Feminino">Feminino</option>
                            <option value="Masculino">Masculino</option>
                          </select>
                        </label>

                        <label className="block space-y-1">
                          <span className="font-semibold text-[var(--ink)] block">
                            Médico responsável
                          </span>
                          <select
                            value={novaMedico}
                            onChange={(e) => {
                              const doc = e.target.value;
                              setNovaMedico(doc);
                              if (doc) {
                                setNewMedico(doc);
                                const slots = getDoctorSlotsForDate(doc, newDateKey).slots;
                                if (slots.length) setNewHora(slots[0]);
                              }
                            }}
                            className={`w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5 focus:outline-none focus:border-[var(--accent)] ${
                              novaMedico ? 'text-[var(--ink)]' : 'text-[var(--muted)]'
                            }`}
                          >
                            <option value="">Selecione um médico</option>
                            {filteredDoctors.map((doc) => (
                              <option key={doc} value={doc}>
                                {doc}
                              </option>
                            ))}
                          </select>
                        </label>

                        <div className="space-y-1">
                          <span className="font-semibold text-[var(--ink)] block">
                            Tipo de anamnese <span className="text-red-500">*</span>
                          </span>
                          {novaAnamnese ? (
                            <div className="w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5 flex items-center justify-between gap-2 text-[var(--ink)]">
                              <span>{novaAnamnese}</span>
                              <button
                                type="button"
                                onClick={() => setNovaAnamnese('')}
                                aria-label="Limpar tipo de anamnese"
                                className="text-[var(--muted)] hover:text-[var(--ink)]"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <select
                              value={novaAnamnese}
                              onChange={(e) => setNovaAnamnese(e.target.value)}
                              className="w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5 text-[var(--muted)] focus:outline-none focus:border-[var(--accent)]"
                            >
                              <option value="">Selecione o tipo de anamnese</option>
                              <option value="Primeira anamnese">Primeira anamnese</option>
                              <option value="Anamnese de recorrência">
                                Anamnese de recorrência
                              </option>
                              <option value="Anamnese pediátrica">Anamnese pediátrica</option>
                            </select>
                          )}
                        </div>
                      </div>

                      {/* Pagamento */}
                      <div className="pt-4 border-t border-[var(--line)] space-y-3">
                        <div>
                          <h4 className="text-sm font-bold text-[var(--ink)]">Pagamento</h4>
                          <p className="text-[11px] text-[var(--muted)]">
                            Indique o pagamento desta consulta ou se ela será isenta de pagamento.
                          </p>
                        </div>

                        <div className="space-y-2">
                          <label
                            className={`flex items-center gap-3 rounded-xl border px-3.5 py-3 cursor-pointer transition-colors ${
                              novaPagamento === 'sem_pagamento'
                                ? 'border-[var(--accent)] bg-[var(--accent-soft)]/40'
                                : 'border-[var(--line)] bg-[var(--surface)] hover:border-[var(--accent)]/60'
                            }`}
                          >
                            <input
                              type="radio"
                              name="nova-pagamento"
                              checked={novaPagamento === 'sem_pagamento'}
                              onChange={() => setNovaPagamento('sem_pagamento')}
                              className="accent-[var(--accent)] h-4 w-4"
                            />
                            <span className="font-medium text-sm text-[var(--ink)]">
                              Sem pagamento
                            </span>
                          </label>

                          <label
                            className={`flex items-center gap-3 rounded-xl border px-3.5 py-3 cursor-pointer transition-colors ${
                              novaPagamento === 'pago'
                                ? 'border-[var(--accent)] bg-[var(--accent-soft)]/40'
                                : 'border-[var(--line)] bg-[var(--surface)] hover:border-[var(--accent)]/60'
                            }`}
                          >
                            <input
                              type="radio"
                              name="nova-pagamento"
                              checked={novaPagamento === 'pago'}
                              onChange={() => setNovaPagamento('pago')}
                              className="accent-[var(--accent)] h-4 w-4"
                            />
                            <span className="font-medium text-sm text-[var(--ink)]">
                              Pagamento confirmado (R$ 50,00)
                            </span>
                          </label>
                        </div>
                      </div>

                      {/* Informar data específica */}
                      <div className="pt-4 border-t border-[var(--line)] space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h4 className="text-sm font-bold text-[var(--ink)]">
                              Informar data específica
                            </h4>
                            <p className="text-[11px] text-[var(--muted)] leading-relaxed mt-0.5">
                              O dia selecionado deve ser da preferência do paciente, ative esta opção
                              e informe a data no calendário abaixo
                            </p>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={novaDataEspecifica}
                            aria-label="Informar data específica"
                            onClick={() => {
                              setNovaDataEspecifica((prev) => {
                                const next = !prev;
                                if (!next) {
                                  setNewDateKey(todayKey);
                                  setScheduleAuthorized(true);
                                }
                                return next;
                              });
                            }}
                            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                              novaDataEspecifica
                                ? 'bg-[var(--accent)]'
                                : 'bg-[var(--line)]'
                            }`}
                          >
                            <span
                              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition ${
                                novaDataEspecifica ? 'translate-x-5' : 'translate-x-0'
                              }`}
                            />
                          </button>
                        </div>

                        {!novaDataEspecifica ? (
                          <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-2)] p-3 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-[var(--ink)]">
                                Horários de Hoje ({formatDateKeyToBr(todayKey).replaceAll('-', '/')})
                              </span>
                              <span className="text-[11px] font-mono-num text-[var(--accent)] font-bold">
                                Selecionado: {resolvedHora}
                              </span>
                            </div>
                            <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
                              {autoTodaySlots.slice(0, 12).map((slot) => (
                                <button
                                  key={slot}
                                  type="button"
                                  onClick={() => setNewHora(slot)}
                                  className={`rounded-lg border py-1.5 text-[11px] font-mono-num font-semibold transition-colors ${
                                    resolvedHora === slot
                                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                                      : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--accent)]'
                                  }`}
                                >
                                  {slot}
                                </button>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <div className="pt-2">
                            <DoctorSchedulePicker
                              medico={novaMedico || newMedico}
                              currentMedico={patient.medico}
                              dateKey={newDateKey}
                              hora={newHora}
                              defaultAuthorizedFuture
                              onChangeMedico={(m) => {
                                setNovaMedico(m);
                                setNewMedico(m);
                              }}
                              onChangeDateKey={setNewDateKey}
                              onChangeHora={setNewHora}
                              onAuthChange={setScheduleAuthorized}
                              onRequestLeadership={(info) => {
                                onAddNote?.(
                                  `Solicitação enviada à Liderança (Katlen Pfeifer / Stephanye / Iris) para abrir agenda de ${info.medico} em ${info.dataBr}: ${info.motivo}`,
                                  'Nota'
                                );
                                onToast(
                                  `Solicitação enviada à Liderança para liberar agenda de ${info.medico} em ${info.dataBr}.`
                                );
                              }}
                            />
                          </div>
                        )}
                      </div>
                      <label className="flex items-center gap-2 pt-2 font-semibold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={notifyChat}
                          onChange={(e) => setNotifyChat(e.target.checked)}
                          className="accent-[var(--accent)]"
                        />
                        <span>Encaminhar dados do agendamento (horário, médico e links) no chat do paciente</span>
                      </label>
                    </div>
                  ) : (
                    /* Step 2: Revisar */
                    <div className="p-5 space-y-4 max-h-[54vh] overflow-y-auto">
                      <div>
                        <h4 className="text-sm font-bold text-[var(--ink)]">
                          Revisar nova consulta
                        </h4>
                        <p className="text-[11px] text-[var(--muted)]">
                          Confira os dados antes de confirmar o agendamento
                        </p>
                      </div>

                      <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-2)] p-4 space-y-2.5">
                        <div className="grid sm:grid-cols-2 gap-3">
                          <div>
                            <span className="text-[11px] text-[var(--muted)] block">Paciente</span>
                            <strong className="text-[var(--ink)]">{profileName}</strong>
                          </div>
                          <div>
                            <span className="text-[11px] text-[var(--muted)] block">Idioma</span>
                            <strong className="text-[var(--ink)]">{novaIdioma}</strong>
                          </div>
                          <div>
                            <span className="text-[11px] text-[var(--muted)] block">
                              Tipo de paciente
                            </span>
                            <strong className="text-[var(--ink)]">{novaTipoPaciente}</strong>
                          </div>
                          <div>
                            <span className="text-[11px] text-[var(--muted)] block">
                              Médico responsável
                            </span>
                            <strong className="text-[var(--ink)]">{novaMedico}</strong>
                          </div>
                          <div>
                            <span className="text-[11px] text-[var(--muted)] block">
                              Tipo de anamnese
                            </span>
                            <strong className="text-[var(--ink)]">{novaAnamnese}</strong>
                          </div>
                          <div>
                            <span className="text-[11px] text-[var(--muted)] block">
                              Pagamento
                            </span>
                            <strong className="text-[var(--ink)]">
                              {novaPagamento === 'sem_pagamento'
                                ? 'Sem pagamento'
                                : 'Pagamento confirmado (R$ 50,00)'}
                            </strong>
                          </div>
                        </div>

                        <div className="pt-2 border-t border-[var(--line)]">
                          <span className="text-[11px] text-[var(--muted)] block">
                            Data e horário da consulta
                          </span>
                          <strong className="font-mono-num text-[var(--accent)]">
                            {formatDateKeyToBr(resolvedDateKey).replaceAll('-', '/')} às{' '}
                            {resolvedHora}
                          </strong>
                        </div>
                      </div>

                      <label className="flex items-center gap-2 font-semibold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={notifyChat}
                          onChange={(e) => setNotifyChat(e.target.checked)}
                          className="accent-[var(--accent)]"
                        />
                        <span>Encaminhar confirmação da consulta no chat do paciente</span>
                      </label>
                    </div>
                  )}

                  {/* Footer */}
                  <div className="px-5 py-3.5 border-t border-[var(--line)] bg-[var(--surface)] flex flex-wrap items-center justify-between gap-2.5">
                    {novaStep === 1 ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setSubPanel(null)}
                          className="rounded-xl border border-[var(--line)] text-[var(--ink)] px-4 py-2.5 font-semibold hover:bg-[var(--surface-2)]"
                        >
                          Cancelar
                        </button>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              if (!validateNovaStep1()) return;
                              setNovaStep(2);
                            }}
                            className={`rounded-xl border px-4 py-2.5 font-semibold transition-colors ${
                              step1Ready
                                ? 'border-[var(--accent)] text-[var(--accent)] hover:bg-[var(--accent-soft)]'
                                : 'border-[var(--line)] text-[var(--muted)] hover:border-[var(--accent)]'
                            }`}
                          >
                            Revisar
                          </button>
                          <button
                            type="button"
                            onClick={handleConcluirNovaConsulta}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] px-5 py-2.5 font-semibold hover:brightness-105 transition-colors"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Concluir
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => setNovaStep(1)}
                          className="rounded-xl border border-[var(--accent)] text-[var(--accent)] px-5 py-2.5 font-semibold hover:bg-[var(--accent-soft)]"
                        >
                          Voltar
                        </button>
                        <button
                          type="button"
                          onClick={handleConcluirNovaConsulta}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] px-5 py-2.5 font-semibold hover:brightness-105"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Concluir
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Sub-panels inside Consultas: Reagendar, Alterar Médico, Status, Nota, Cancelar */}
            {tab === 'consultas' && subPanel === 'reagendar' && !patient.isMed && (
              <div className="rounded-2xl border border-[var(--accent)] bg-[var(--surface)] p-5 space-y-4 text-xs shadow-sm">
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-[var(--line)]">
                  <div className="flex items-center gap-2.5">
                    <div className="h-9 w-9 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] grid place-items-center shrink-0">
                      <Calendar className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold">
                        {isAwaitingScheduling
                          ? `Agendar Consulta · ${patient.proc}`
                          : `Reagendar Consulta · #${284500 + patient.k}`}
                      </h3>
                      <p className="text-[11px] text-[var(--muted)] font-mono-num">
                        {isAwaitingScheduling
                          ? 'Paciente no Pipeline (Aguardando Agendamento)'
                          : `Atual: ${patient.data.replaceAll('-', '/')} às ${patient.hora} · ${patient.medico}`}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSubPanel(null)}
                    className="rounded-lg border border-[var(--line)] px-3 py-1.5 font-semibold hover:border-[var(--accent)]"
                  >
                    Voltar às consultas
                  </button>
                </div>

                <DoctorSchedulePicker
                  medico={newMedico}
                  currentMedico={patient.medico}
                  dateKey={newDateKey}
                  hora={newHora}
                  onChangeMedico={setNewMedico}
                  onChangeDateKey={setNewDateKey}
                  onChangeHora={setNewHora}
                  onAuthChange={setScheduleAuthorized}
                  onRequestLeadership={(info) => {
                    onAddNote?.(
                      `Solicitação enviada à Liderança (Katlen Pfeifer / Stephanye / Iris) para abrir agenda de ${info.medico} em ${info.dataBr}: ${info.motivo}`,
                      'Nota'
                    );
                    onToast(
                      `Solicitação enviada à Liderança para liberar agenda de ${info.medico} em ${info.dataBr}.`
                    );
                  }}
                />

                <label className="flex items-center gap-2 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={notifyChat}
                    onChange={(e) => setNotifyChat(e.target.checked)}
                    className="accent-[var(--accent)]"
                  />
                  <span>Encaminhar confirmação de reagendamento no chat do paciente</span>
                </label>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--line)]">
                  <span className="text-[11px] text-[#c47a1c] dark:text-[#f0b354] font-medium">
                    {!scheduleAuthorized
                      ? 'Solicite abertura à Liderança ou libere a data específica para confirmar.'
                      : ''}
                  </span>
                  <div className="flex gap-2 ml-auto">
                    <button
                      type="button"
                      onClick={() => setSubPanel(null)}
                      className="rounded-xl border border-[var(--line)] px-4 py-2 font-semibold"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      disabled={!scheduleAuthorized}
                      onClick={() => {
                        if (!scheduleAuthorized) {
                          onToast(
                            'Para outro dia, solicite abertura à Liderança ou selecione data específica liberada.'
                          );
                          return;
                        }
                        const dataBr = formatDateKeyToBr(newDateKey);
                        onReschedule?.({
                          dateKey: newDateKey,
                          dataBr,
                          hora: newHora,
                          medico: newMedico,
                          sendToChat: notifyChat,
                          mode: isAwaitingScheduling ? 'new' : 'reschedule',
                          pagamento: patient.paymentStatus === 'Gratuita' ? 'sem_pagamento' : 'pago',
                          tipo: normalizedConsultTipo,
                        });
                        setSubPanel(null);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] px-4 py-2 font-semibold hover:brightness-105 disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      <Check className="h-3.5 w-3.5" />
                      {isAwaitingScheduling ? 'Confirmar agendamento' : 'Confirmar reagendamento'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {tab === 'consultas' && subPanel === 'medico' && !patient.isMed && (
              <div className="rounded-2xl border border-[var(--accent)] bg-[var(--surface)] p-5 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold">Alterar Médico · #{284500 + patient.k}</h3>
                  <button
                    type="button"
                    onClick={() => setSubPanel(null)}
                    className="text-[var(--muted)] hover:text-[var(--ink)]"
                  >
                    Fechar
                  </button>
                </div>
                <p className="text-[var(--muted)]">
                  Médico atual: <strong className="text-[var(--ink)]">{patient.medico}</strong>
                </p>
                <select
                  value={newMedico}
                  onChange={(e) => setNewMedico(e.target.value)}
                  className="w-full rounded-xl border border-[var(--line)] bg-[var(--surface-2)] px-3 py-2 font-semibold"
                >
                  {medOptions.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
                <label className="flex items-center gap-2 font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={notifyChat}
                    onChange={(e) => setNotifyChat(e.target.checked)}
                    className="accent-[var(--accent)]"
                  />
                  <span>Avisar paciente no chat sobre a alteração de médico</span>
                </label>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setSubPanel(null)}
                    className="rounded-xl border border-[var(--line)] px-3.5 py-2 font-semibold"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onChangeDoctor?.(newMedico, notifyChat);
                      setSubPanel(null);
                    }}
                    className="rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] px-3.5 py-2 font-semibold"
                  >
                    Salvar médico
                  </button>
                </div>
              </div>
            )}

            {tab === 'consultas' && subPanel === 'status' && !patient.isMed && (
              <div className="rounded-2xl border border-[var(--accent)] bg-[var(--surface)] p-5 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold">Alterar status da presença</h3>
                  <button
                    type="button"
                    onClick={() => setSubPanel(null)}
                    className="text-[var(--muted)] hover:text-[var(--ink)]"
                  >
                    Fechar
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {[
                    'Aguardando consulta',
                    'Confirmada',
                    'Em andamento',
                    'Realizada',
                    'Faltou',
                    'Cancelada',
                  ].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusChoice(st)}
                      className={`rounded-xl border px-3 py-2 font-semibold text-left ${
                        statusChoice === st
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'border-[var(--line)] bg-[var(--surface-2)]'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setSubPanel(null)}
                    className="rounded-xl border border-[var(--line)] px-3.5 py-2 font-semibold"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const mapped =
                        statusChoice === 'Aguardando consulta' ? 'Aguardando' : statusChoice;
                      onChangeStatus?.(mapped);
                      setSubPanel(null);
                    }}
                    className="rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] px-3.5 py-2 font-semibold"
                  >
                    Salvar status
                  </button>
                </div>
              </div>
            )}

            {tab === 'consultas' && subPanel === 'nota' && (
              <div className="rounded-2xl border border-[var(--accent)] bg-[var(--surface)] p-5 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold">Adicionar nota na consulta</h3>
                  <button
                    type="button"
                    onClick={() => setSubPanel(null)}
                    className="text-[var(--muted)] hover:text-[var(--ink)]"
                  >
                    Fechar
                  </button>
                </div>
                <select
                  value={noteType}
                  onChange={(e) => setNoteType(e.target.value)}
                  className="rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-2.5 py-1.5"
                >
                  <option>Nota</option>
                  <option>Falta com custo</option>
                  <option>Falta sem custo</option>
                </select>
                <textarea
                  rows={3}
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="Ex.: Paciente pediu reagendamento para o período da tarde."
                  className="w-full rounded-xl border border-[var(--line)] bg-[var(--surface-2)] p-3 resize-y focus:outline-none focus:border-[var(--accent)]"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setSubPanel(null)}
                    className="rounded-xl border border-[var(--line)] px-3.5 py-2 font-semibold"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!noteInput.trim()) return;
                      onAddNote?.(noteInput.trim(), noteType);
                      setNoteInput('');
                      setSubPanel(null);
                    }}
                    className="rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] px-3.5 py-2 font-semibold"
                  >
                    Salvar nota
                  </button>
                </div>
              </div>
            )}

            {tab === 'consultas' && subPanel === 'cancelar' && !patient.isMed && (
              <div className="rounded-2xl border border-[var(--danger)] bg-[var(--surface)] p-5 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[var(--danger)]">
                    Cancelar consulta · #{284500 + patient.k}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setSubPanel(null)}
                    className="text-[var(--muted)] hover:text-[var(--ink)]"
                  >
                    Fechar
                  </button>
                </div>
                <select
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  className="w-full rounded-xl border border-[var(--line)] bg-[var(--surface-2)] px-3 py-2"
                >
                  <option>Solicitação do paciente</option>
                  <option>Falta / Sem aviso prévio (regra 2h)</option>
                  <option>Indisponibilidade médica</option>
                  <option>Duplicidade de agendamento</option>
                </select>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setSubPanel(null)}
                    className="rounded-xl border border-[var(--line)] px-3.5 py-2 font-semibold"
                  >
                    Voltar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onChangeStatus?.('Cancelada', false);
                      onAddNote?.(`Consulta cancelada: ${cancelReason}`, 'Nota');
                      setSubPanel(null);
                    }}
                    className="rounded-xl bg-[var(--danger)] text-white px-3.5 py-2 font-semibold"
                  >
                    Confirmar cancelamento
                  </button>
                </div>
              </div>
            )}

            {/* CONSULTAS TAB */}
            {tab === 'consultas' && !subPanel && (() => {
              const filteredConsultas = consultas.filter((c) => {
                if (consultSubMode === 'historico' && c.isActive) return false;
                if (consultStatusFilter === 'aguardando') return /aguardando|pendente/i.test(c.status);
                if (consultStatusFilter === 'agendadas')
                  return /confirmada|reagendada|aguardando consulta/i.test(c.status);
                if (consultStatusFilter === 'realizadas') return /realizada/i.test(c.status);
                if (consultStatusFilter === 'nao_realizadas') return /cancelada|faltou|não realizada/i.test(c.status);
                return true;
              });

              return (
                <>
                  {/* Header matching image_5ff72ea4.png */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-lg font-bold">Consultas</h3>
                      <p className="text-[11px] text-[var(--muted)]">
                        Gerencie todas as consultas deste paciente
                      </p>
                    </div>
                    {!patient.isMed && onReschedule && (
                      <button
                        type="button"
                        onClick={openNovaConsulta}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] px-3.5 py-2 text-xs font-semibold hover:brightness-105"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Nova Consulta
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <div className="inline-flex rounded-xl border border-[var(--line)] bg-[var(--surface)] p-0.5">
                      {(
                        [
                          ['consultas', 'Consultas'],
                          ['historico', 'Histórico'],
                        ] as const
                      ).map(([k, lbl]) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setConsultSubMode(k)}
                          className={`px-3 py-1 rounded-lg font-semibold transition-colors ${
                            consultSubMode === k
                              ? 'bg-[var(--surface-2)] text-[var(--ink)] shadow-2xs'
                              : 'text-[var(--muted)] hover:text-[var(--ink)]'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>

                    <div className="inline-flex flex-wrap rounded-xl border border-[var(--line)] bg-[var(--surface)] p-0.5">
                      {(
                        [
                          ['todas', 'Todas'],
                          ['aguardando', 'Aguardando'],
                          ['agendadas', 'Agendadas'],
                          ['realizadas', 'Realizadas'],
                          ['nao_realizadas', 'Não realizadas'],
                        ] as const
                      ).map(([k, lbl]) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setConsultStatusFilter(k)}
                          className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
                            consultStatusFilter === k
                              ? 'bg-[var(--surface-2)] text-[var(--ink)] font-semibold'
                              : 'text-[var(--muted)] hover:text-[var(--ink)]'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>

                  {filteredConsultas.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--surface)] p-8 text-center space-y-2.5">
                      <div className="h-11 w-11 rounded-full bg-[var(--surface-2)] text-[var(--muted)] grid place-items-center mx-auto">
                        <FileText className="h-5 w-5" />
                      </div>
                      <strong className="block text-sm text-[var(--ink)]">
                        Não há consulta(s) no momento
                      </strong>
                      <p className="text-xs text-[var(--muted)]">
                        {isAwaitingScheduling
                          ? 'Neste momento não há consultas para serem exibidas. Entre em contato para realizar o agendamento.'
                          : 'Nenhuma consulta encontrada neste filtro.'}
                      </p>
                      {!patient.isMed && onReschedule && isAwaitingScheduling && (
                        <button
                          type="button"
                          onClick={openNovaConsulta}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] px-3.5 py-2 text-xs font-semibold hover:brightness-105"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Agendar consulta
                        </button>
                      )}
                    </div>
                  ) : (
                    filteredConsultas.map((c, idx) => {
                      const isAwaitingLinkCard = c.status === 'Aguardando agendamento';
                      const isRescheduledCard = c.status === 'Reagendada';
                      const isRealizedCard = c.status === 'Consulta realizada' || c.status === 'Realizada';
                      const isScheduledWaitingCard = !isAwaitingLinkCard && !isRescheduledCard && !isRealizedCard;

                      return (
                        <div
                          key={`${c.num}-${c.isActive ? 'active' : 'hist'}-${idx}`}
                          className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] overflow-hidden relative"
                        >
                          {isScheduledWaitingCard && (
                            <div className="bg-[#eef0f3] dark:bg-[#19201c] border-b border-[var(--line)] px-5 py-3 flex items-center gap-3">
                              <div className="h-9 w-9 rounded-full bg-[var(--surface)] border border-[var(--line)] grid place-items-center text-[var(--muted)] shrink-0">
                                <CalendarClock className="h-4 w-4" />
                              </div>
                              <div className="min-w-0">
                                <span className="block text-[11px] text-[var(--muted)] leading-tight">
                                  Consulta agendada
                                </span>
                                <strong className="block text-sm font-bold text-[var(--ink)] font-mono-num leading-tight mt-0.5">
                                  {c.data} às {c.hora}
                                </strong>
                              </div>
                            </div>
                          )}

                          <div className="p-5 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <h3 className="text-base font-bold text-[var(--ink)]">
                                Consulta Médica - {c.num}
                              </h3>
                              <div className="flex items-center gap-2 flex-wrap">
                                {isAwaitingLinkCard ? (
                                  <StatusBadge tone="neutral">
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                    Aguardando agendamento
                                  </StatusBadge>
                                ) : isRealizedCard ? (
                                  <>
                                    <StatusBadge tone="ok">
                                      <CheckCircle2 className="h-3 w-3" />
                                      Consulta realizada
                                    </StatusBadge>
                                    <StatusBadge tone="ok">{c.paymentLabel || 'Paga'}</StatusBadge>
                                  </>
                                ) : isRescheduledCard ? (
                                  <>
                                    <StatusBadge tone="warn">Reagendada</StatusBadge>
                                    <StatusBadge tone="info">
                                      {normalizeConsultationTipo(c.tipo, patient.k)}
                                    </StatusBadge>
                                  </>
                                ) : (
                                  <>
                                    <StatusBadge tone={c.status === 'Confirmada' ? 'ok' : 'warn'}>
                                      {c.status !== 'Confirmada' && (
                                        <Loader2 className="h-3 w-3 animate-spin" />
                                      )}
                                      {c.status}
                                    </StatusBadge>
                                    <StatusBadge
                                      tone={c.paymentLabel === 'Paga' ? 'ok' : 'info'}
                                    >
                                      {c.paymentLabel || 'Gratuita'}
                                    </StatusBadge>
                                  </>
                                )}
                              </div>
                            </div>

                            {isAwaitingLinkCard ? (
                              <div className="space-y-2.5 text-xs">
                                <div>
                                  <span className="text-[var(--muted)] block text-[11px]">
                                    Médico do link
                                  </span>
                                  <strong className="text-sm text-[var(--ink)]">{c.medico}</strong>
                                </div>
                                <div>
                                  <span className="text-[var(--muted)] block text-[11px]">
                                    Tipo de paciente
                                  </span>
                                  <span className="font-medium text-sm text-[var(--ink)]">
                                    Sem direcionamento
                                  </span>
                                </div>
                                <div>
                                  <span className="text-[var(--muted)] block text-[11px] mb-1">
                                    Paciente
                                  </span>
                                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface-2)] px-3 py-1 text-xs font-medium text-[var(--muted)]">
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                    Aguardando paciente
                                  </span>
                                </div>
                              </div>
                            ) : (
                              <div className="space-y-2 text-xs">
                                <div>
                                  <span className="text-[var(--muted)] block text-[11px]">
                                    Médico Responsável
                                  </span>
                                  <strong className="text-sm">{c.medico}</strong>
                                </div>
                                <div>
                                  <span className="text-[var(--muted)] block text-[11px]">
                                    Paciente
                                  </span>
                                  <span className="font-medium text-sm">{patient.nome}</span>
                                </div>
                              </div>
                            )}

                            <div className="text-center pt-1">
                              <button
                                type="button"
                                onClick={() => setExpandedIdx(expandedIdx === idx ? null : idx)}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline"
                              >
                                Mais informações
                                <ChevronDown
                                  className={`h-3.5 w-3.5 transition-transform ${
                                    expandedIdx === idx ? 'rotate-180' : ''
                                  }`}
                                />
                              </button>
                            </div>

                            {expandedIdx === idx && (
                              <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-2)] p-3 text-xs font-mono-num flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
                                <div>
                                  <span className="text-[var(--muted)] block text-[11px] font-sans">
                                    {isAwaitingLinkCard ? 'Link liberado em' : 'Horário da consulta'}
                                  </span>
                                  <strong className="text-[var(--ink)]">
                                    {isAwaitingLinkCard ? c.agendadoEm : `${c.data} às ${c.hora}`}
                                  </strong>
                                </div>
                                <div>
                                  <span className="text-[var(--muted)] block text-[11px] font-sans">
                                    {isAwaitingLinkCard ? 'Status no funil' : 'Horário em que foi agendado'}
                                  </span>
                                  <strong className="text-[var(--ink)]">
                                    {isAwaitingLinkCard ? 'Aguardando paciente escolher horário' : c.agendadoEm}
                                  </strong>
                                </div>
                                {isAwaitingLinkCard && !patient.isMed && onReschedule && (
                                  <button
                                    type="button"
                                    onClick={openNovaConsulta}
                                    className="font-sans inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] px-3.5 py-2 text-xs font-semibold hover:brightness-105"
                                  >
                                    <Plus className="h-3.5 w-3.5" />
                                    Agendar consulta
                                  </button>
                                )}
                              </div>
                            )}

                            {/* Bottom card action bar */}
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--line)]">
                              {isAwaitingLinkCard ? (
                                <div className="flex flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (onStartCall) {
                                        onStartCall(patient);
                                      } else {
                                        copyToClipboard(
                                          patient.tel,
                                          onToast,
                                          `Ligação iniciada / número ${patient.tel} copiado.`
                                        );
                                        onAddNote?.(`Tentativa de ligação para ${patient.tel}`, 'Nota');
                                      }
                                    }}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--accent)] hover:bg-[var(--accent-soft)]"
                                  >
                                    <Phone className="h-3.5 w-3.5" />
                                    Ligar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const msgText = `Olá, ${patient.first}! Segue o link para você escolher o melhor dia e horário para sua consulta médica:\n${schedulingLinkUrl}`;
                                      copyToClipboard(
                                        schedulingLinkUrl,
                                        onToast,
                                        'Link de agendamento enviado no chat e copiado.'
                                      );
                                      onForwardToChat?.(msgText, 'Link de agendamento');
                                    }}
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] px-3.5 py-1.5 text-xs font-semibold hover:brightness-105"
                                  >
                                    <span>Enviar link de agendamento</span>
                                    <Send className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              ) : isScheduledWaitingCard ? (
                                  <div className="flex flex-wrap items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (onStartCall) {
                                          onStartCall(patient);
                                        } else {
                                          copyToClipboard(
                                            patient.tel,
                                            onToast,
                                            `Ligação iniciada / número ${patient.tel} copiado.`
                                          );
                                          onAddNote?.(`Tentativa de ligação para ${patient.tel}`, 'Nota');
                                        }
                                      }}
                                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--accent)] hover:bg-[var(--accent-soft)]"
                                    >
                                      <Phone className="h-3.5 w-3.5" />
                                      Ligar
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setDetailTarget({
                                          num: c.num,
                                          data: c.data,
                                          hora: c.hora,
                                          tipo: c.tipo,
                                          medico: c.medico,
                                          status: c.status,
                                          obs: c.obs,
                                          hasReceita: c.clinicalMeta.hasReceita,
                                        })
                                      }
                                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] px-3 py-1.5 text-xs font-semibold hover:border-[var(--accent)]"
                                    >
                                      <Eye className="h-3.5 w-3.5" />
                                      Ver Detalhes
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setTab('anamnese')}
                                      className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] px-3.5 py-1.5 text-xs font-semibold hover:brightness-105"
                                    >
                                      <FileText className="h-3.5 w-3.5" />
                                      Acessar anamnese
                                    </button>
                                  </div>
                                ) : isRescheduledCard ? (
                                  <div className="flex flex-wrap items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (onStartCall) {
                                          onStartCall(patient);
                                        } else {
                                          copyToClipboard(
                                            patient.tel,
                                            onToast,
                                            `Ligação iniciada / número ${patient.tel} copiado.`
                                          );
                                          onAddNote?.(`Tentativa de ligação para ${patient.tel}`, 'Nota');
                                        }
                                      }}
                                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--accent)] hover:bg-[var(--accent-soft)]"
                                    >
                                      <Phone className="h-3.5 w-3.5" />
                                      Ligar
                                    </button>
                                    <button
                                      type="button"
                                      disabled={!c.clinicalMeta.hasReceita}
                                      onClick={() =>
                                        setReceitaTarget({
                                          num: c.num,
                                          medico: c.medico,
                                          data: c.data,
                                          tipo: c.tipo,
                                        })
                                      }
                                      title={
                                        c.clinicalMeta.hasReceita
                                          ? 'Visualizar e encaminhar receita médica'
                                          : c.clinicalMeta.motivoSemReceita
                                      }
                                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                                        c.clinicalMeta.hasReceita
                                          ? 'border-[var(--accent)] text-[var(--accent)] hover:bg-[var(--accent-soft)]'
                                          : 'border-[var(--line)] text-[var(--muted)] opacity-55 cursor-not-allowed'
                                      }`}
                                    >
                                      <FileText className="h-3.5 w-3.5" />
                                      {c.clinicalMeta.hasReceita ? 'Ver receita' : 'Sem receita'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setDetailTarget({
                                          num: c.num,
                                          data: c.data,
                                          hora: c.hora,
                                          tipo: c.tipo,
                                          medico: c.medico,
                                          status: c.status,
                                          obs: c.obs,
                                          hasReceita: c.clinicalMeta.hasReceita,
                                        })
                                      }
                                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] px-3 py-1.5 text-xs font-semibold hover:border-[var(--accent)]"
                                    >
                                      <Eye className="h-3.5 w-3.5" />
                                      Ver Detalhes
                                    </button>
                                    {!patient.isMed && onReschedule && (
                                      <button
                                        type="button"
                                        onClick={() => setSubPanel('reagendar')}
                                        className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] px-3 py-1.5 text-xs font-semibold hover:brightness-105"
                                      >
                                        <Calendar className="h-3.5 w-3.5" />
                                        Reagendar Consulta
                                      </button>
                                    )}
                                  </div>
                                ) : (
                                  <div className="flex flex-wrap items-center gap-2">
                                    <button
                                      type="button"
                                      disabled={!c.clinicalMeta.hasReceita}
                                      onClick={() =>
                                        setReceitaTarget({
                                          num: c.num,
                                          medico: c.medico,
                                          data: c.data,
                                          tipo: c.tipo,
                                        })
                                      }
                                      title={
                                        c.clinicalMeta.hasReceita
                                          ? 'Visualizar e encaminhar receita médica'
                                          : c.clinicalMeta.motivoSemReceita
                                      }
                                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                                        c.clinicalMeta.hasReceita
                                          ? 'border-[var(--accent)] text-[var(--accent)] hover:bg-[var(--accent-soft)]'
                                          : 'border-[var(--line)] text-[var(--muted)] opacity-55 cursor-not-allowed'
                                      }`}
                                    >
                                      <FileText className="h-3.5 w-3.5" />
                                      {c.clinicalMeta.hasReceita ? 'Ver receita' : 'Sem receita'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setTab('anamnese')}
                                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--accent)] hover:bg-[var(--accent-soft)]"
                                    >
                                      <FileText className="h-3.5 w-3.5" />
                                      Acessar anamnese
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setDetailTarget({
                                          num: c.num,
                                          data: c.data,
                                          hora: c.hora,
                                          tipo: c.tipo,
                                          medico: c.medico,
                                          status: c.status,
                                          obs: c.obs,
                                          hasReceita: c.clinicalMeta.hasReceita,
                                        })
                                      }
                                      className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] px-3 py-1.5 text-xs font-semibold"
                                    >
                                      <Eye className="h-3.5 w-3.5" />
                                      Ver detalhes da consulta
                                    </button>
                                  </div>
                                )}

                                <div className="relative">
                                  <button
                                    type="button"
                                    onClick={() => setCardMenuIdx(cardMenuIdx === idx ? null : idx)}
                                    aria-label={`Mais ações da consulta ${c.num}`}
                                    className="h-8 w-8 rounded-lg hover:bg-[var(--surface-2)] grid place-items-center text-[var(--muted)] hover:text-[var(--ink)]"
                                  >
                                    <MoreVertical className="h-4 w-4" />
                                  </button>

                            {cardMenuIdx === idx && (
                              <>
                                <div
                                  className="fixed inset-0 z-20"
                                  onClick={() => setCardMenuIdx(null)}
                                />
                                <div className="absolute right-0 bottom-full mb-1.5 z-30 w-[250px] rounded-2xl border border-[var(--line)] bg-[var(--surface)] shadow-2xl p-1.5 text-xs space-y-0.5">
                                  {isAwaitingLinkCard ? (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setCardMenuIdx(null);
                                          setSchedulingLinkOpen(true);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left hover:bg-[var(--surface-2)] font-semibold text-[var(--accent)]"
                                      >
                                        <ExternalLink className="h-3.5 w-3.5" />
                                        Acessar link de agendamento
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() => {
                                          setCardMenuIdx(null);
                                          copyToClipboard(
                                            schedulingLinkUrl,
                                            onToast,
                                            `Link de agendamento copiado: ${schedulingLinkUrl}`
                                          );
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left hover:bg-[var(--surface-2)] font-medium"
                                      >
                                        <Copy className="h-3.5 w-3.5 text-[var(--muted)]" />
                                        Copiar link de agendamento
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() => {
                                          setCardMenuIdx(null);
                                          setSubPanel('nota');
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left hover:bg-[var(--surface-2)] font-medium"
                                      >
                                        <SquarePen className="h-3.5 w-3.5 text-[var(--muted)]" />
                                        Adicionar nota
                                      </button>

                                      {!patient.isMed && (
                                        <>
                                          <div className="my-1 border-t border-[var(--line)]" />
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setCardMenuIdx(null);
                                              setSubPanel('cancelar');
                                            }}
                                            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left font-semibold text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                                          >
                                            <XCircle className="h-3.5 w-3.5" />
                                            Cancelar consulta
                                          </button>
                                        </>
                                      )}
                                    </>
                                  ) : (
                                    <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setCardMenuIdx(null);
                                      setDetailTarget({
                                        num: c.num,
                                        data: c.data,
                                        hora: c.hora,
                                        tipo: c.tipo,
                                        medico: c.medico,
                                        status: c.status,
                                        obs: c.obs,
                                        hasReceita: c.clinicalMeta.hasReceita,
                                      });
                                    }}
                                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left hover:bg-[var(--surface-2)] font-semibold"
                                  >
                                    <Eye className="h-3.5 w-3.5 text-[var(--accent)]" />
                                    Detalhes da consulta
                                  </button>

                                  <button
                                    type="button"
                                    disabled={!c.clinicalMeta.hasReceita}
                                    onClick={() => {
                                      setCardMenuIdx(null);
                                      setReceitaTarget({
                                        num: c.num,
                                        medico: c.medico,
                                        data: c.data,
                                        tipo: c.tipo,
                                      });
                                    }}
                                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left ${
                                      c.clinicalMeta.hasReceita
                                        ? 'hover:bg-[var(--surface-2)] font-semibold text-[var(--accent)]'
                                        : 'text-[var(--muted)] opacity-55 cursor-not-allowed'
                                    }`}
                                  >
                                    <FileText className="h-3.5 w-3.5" />
                                    {c.clinicalMeta.hasReceita
                                      ? 'Visualizar e encaminhar receita'
                                      : 'Sem receita emitida'}
                                  </button>

                                  <button
                                    type="button"
                                    disabled={isConfirmedAlready}
                                    onClick={() => {
                                      setCardMenuIdx(null);
                                      onChangeStatus?.('Confirmada', true);
                                    }}
                                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left ${
                                      isConfirmedAlready
                                        ? 'text-[var(--muted)] opacity-55 cursor-not-allowed'
                                        : 'hover:bg-[var(--surface-2)] font-medium'
                                    }`}
                                  >
                                    <Check className="h-3.5 w-3.5" />
                                    Confirmar agendamento
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setCardMenuIdx(null);
                                      setSubPanel('medico');
                                    }}
                                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left hover:bg-[var(--surface-2)]"
                                  >
                                    <UserCog className="h-3.5 w-3.5 text-[var(--muted)]" />
                                    Alterar Médico
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setCardMenuIdx(null);
                                      handleForwardAnamnese('primeira');
                                    }}
                                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left hover:bg-[var(--surface-2)]"
                                  >
                                    <Filter className="h-3.5 w-3.5 text-[var(--muted)]" />
                                    Enviar primeira anamnese
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setCardMenuIdx(null);
                                      handleForwardAnamnese('recorrencia');
                                    }}
                                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left hover:bg-[var(--surface-2)]"
                                  >
                                    <Filter className="h-3.5 w-3.5 text-[var(--muted)]" />
                                    Enviar anamnese de recorrência
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setCardMenuIdx(null);
                                      copyToClipboard(
                                        links.anamnese,
                                        onToast,
                                        `Link da anamnese copiado: ${links.anamnese}`
                                      );
                                    }}
                                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left hover:bg-[var(--surface-2)]"
                                  >
                                    <Copy className="h-3.5 w-3.5 text-[var(--muted)]" />
                                    Copiar link da anamnese
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setCardMenuIdx(null);
                                      setSubPanel('nota');
                                    }}
                                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left hover:bg-[var(--surface-2)]"
                                  >
                                    <SquarePen className="h-3.5 w-3.5 text-[var(--muted)]" />
                                    Adicionar nota
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setCardMenuIdx(null);
                                      setSubPanel('status');
                                    }}
                                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left hover:bg-[var(--surface-2)]"
                                  >
                                    <RefreshCw className="h-3.5 w-3.5 text-[var(--muted)]" />
                                    Alterar status da presença
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setCardMenuIdx(null);
                                      setSubPanel('reagendar');
                                    }}
                                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left font-semibold text-[#c47a1c] dark:text-[#f0b354] bg-[#fbecd2]/55 dark:bg-[#3a2a10]/55 hover:brightness-95"
                                  >
                                    <RefreshCw className="h-3.5 w-3.5" />
                                    Reagendar Consulta
                                  </button>

                                  <div className="my-1 border-t border-[var(--line)]" />

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setCardMenuIdx(null);
                                      setSubPanel('cancelar');
                                    }}
                                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left font-semibold text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                                  >
                                    <XCircle className="h-3.5 w-3.5" />
                                    Cancelar consulta
                                  </button>
                                    </>
                                  )}
                                  </div>
                                </>
                              )}
                            </div>
                          </div>
                      </div>
                    </div>
                  );
                })
              )}
                </>
              );
            })()}

            {/* OVERVIEW TAB (matching image_65fce319.png & image_9a3fa9d1.png) */}
            {tab === 'overview' && (() => {
              const refCode = `J6A${String(100 + patient.k).slice(-3)}`;
              const scheduledOrDoneCount = isAwaitingScheduling
                ? patient.hist.consultas.length
                : consultas.length;
              const dealEventsCount =
                1 +
                patient.notas.length +
                scheduledOrDoneCount +
                (patient.sol ? 1 : 0) +
                patient.hist.entregas.length;
              const sections = [
                {
                  key: 'Deal',
                  count: dealEventsCount,
                  detail: `Pipeline: ${pipelineStage}`,
                },
                {
                  key: 'Consulta',
                  count: scheduledOrDoneCount,
                  detail: isAwaitingScheduling
                    ? patient.hist.consultas[0]
                      ? `Última anterior: ${patient.hist.consultas[0].data} · ${patient.hist.consultas[0].medico} (Nova consulta aguardando agendamento)`
                      : 'Sem consulta agendada no momento (Aguardando Agendamento)'
                    : consultas[0]
                      ? `Próxima/Atual: ${consultas[0].data} · ${consultas[0].medico}`
                      : 'Sem consulta agendada no momento',
                },
                {
                  key: 'Pagamentos',
                  count: 1,
                  detail: `Consulta (R$ 50,00 · Split R$ 45 Médico + R$ 5 Click)`,
                },
                {
                  key: 'Entrega',
                  count: patient.hist.entregas.length,
                  detail: patient.hist.entregas[0]?.status || 'Sem entregas registradas',
                },
                {
                  key: 'Solicitações',
                  count: patient.sol ? 1 : 0,
                  detail: patient.sol
                    ? `${patient.sol.tipo} (${patient.sol.st})`
                    : 'Nenhuma solicitação aberta',
                },
              ];
              return (
                <div className="space-y-4 text-xs">
                  <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-sm font-bold">Atualizações</strong>
                      <span className="text-[11px] text-[var(--muted)]">Histórico completo do cadastro</span>
                    </div>
                    <div className="divide-y divide-[var(--line)]">
                      {sections.map((sec) => {
                        const open = overviewOpenSec === sec.key;
                        return (
                          <div key={sec.key} className="py-2">
                            <button
                              type="button"
                              onClick={() => setOverviewOpenSec(open ? null : sec.key)}
                              className="w-full flex items-center justify-between text-left py-1 hover:text-[var(--accent)]"
                            >
                              <span className="inline-flex items-center gap-1.5 font-semibold">
                                <ChevronDown
                                  className={`h-3.5 w-3.5 transition-transform ${
                                    open ? 'rotate-0' : '-rotate-90'
                                  }`}
                                />
                                {sec.key} ({sec.count})
                              </span>
                            </button>
                            {open && (
                              <p className="pl-5 pt-1 text-[11px] text-[var(--muted)]">{sec.detail}</p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-sm font-bold">Notas ({patient.notas.length})</strong>
                      <button
                        type="button"
                        onClick={() => {
                          setTab('consultas');
                          setSubPanel('nota');
                        }}
                        className="rounded-lg border border-[var(--line)] px-3 py-1.5 font-semibold hover:border-[var(--accent)]"
                      >
                        Nova nota
                      </button>
                    </div>
                    {patient.notas.length ? (
                      <div className="space-y-2">
                        {patient.notas.map((n) => (
                          <div key={n.id} className="rounded-xl border border-[var(--line)] bg-[var(--surface-2)] p-3">
                            <div className="flex items-center justify-between text-[11px] text-[var(--muted)]">
                              <strong className="text-[var(--accent)]">{n.tipo}</strong>
                              <span className="font-mono-num">{n.t}</span>
                            </div>
                            <p className="mt-1">{n.text}</p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="py-5 text-center text-[var(--muted)] space-y-1">
                        <strong className="block text-[var(--ink)]">Nenhuma anotação aqui</strong>
                        <span>O paciente não recebeu nenhuma anotação até o momento.</span>
                      </div>
                    )}
                  </div>

                  <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-sm font-bold">Indicações</strong>
                      <button
                        type="button"
                        onClick={() =>
                          onForwardToChat?.(
                            `Olá, ${patient.first}! Compartilhe seu código de indicação ClickCannabis (${refCode}) com amigos e familiares.`,
                            'Código de indicação'
                          )
                        }
                        className="rounded-lg border border-[var(--line)] px-3 py-1.5 font-semibold hover:border-[var(--accent)]"
                      >
                        Disparar mensagem
                      </button>
                    </div>
                    <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-2)] p-3 flex items-center justify-between gap-3">
                      <div>
                        <strong className="block">Código de indicação</strong>
                        <span className="text-[11px] text-[var(--muted)]">
                          Este é o código de indicação do paciente
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          copyToClipboard(refCode, onToast, `Código de indicação ${refCode} copiado.`)
                        }
                        className="inline-flex items-center gap-1.5 font-mono-num font-bold text-sm hover:text-[var(--accent)]"
                      >
                        {refCode}
                        <Copy className="h-3.5 w-3.5 text-[var(--muted)]" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* PAGAMENTOS TAB (matching image_3de91ce2.png + Split NF) */}
            {tab === 'pagamentos' && (
              <div className="space-y-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-bold">Pagamentos</h3>
                    <p className="text-[11px] text-[var(--muted)]">
                      Gerencie todos os pagamentos e Notas Fiscais deste paciente
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onForwardToChat?.(
                        `Olá, ${patient.first}! Segue o link/Pix para pagamento da consulta (R$ 50,00): pix@clickcannabis.com.br`,
                        'Cobrança consulta'
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] px-3.5 py-2 font-semibold"
                  >
                    Novo Pagamento
                  </button>
                </div>

                <div className="inline-flex rounded-xl border border-[var(--line)] bg-[var(--surface)] p-0.5">
                  {(
                    [
                      ['consultas', 'Consultas'],
                      ['orcamentos', 'Orçamentos'],
                    ] as const
                  ).map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setPagamentosSubTab(k)}
                      className={`px-3 py-1.5 rounded-lg font-semibold ${
                        pagamentosSubTab === k
                          ? 'bg-[var(--surface-2)] text-[var(--ink)]'
                          : 'text-[var(--muted)]'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                {pagamentosSubTab === 'consultas' ? (
                  <>
                    <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-base font-bold">Consulta Médica - #{37600 + patient.k}</h4>
                        <StatusBadge tone="ok">Pagamento confirmado</StatusBadge>
                      </div>
                      <span className="inline-block text-[11px] font-semibold text-violet-600 dark:text-violet-300">
                        {normalizedConsultTipo === 'Primeira consulta' ? 'Novo Lead' : 'Recorrência'}
                      </span>
                      <div className="space-y-1">
                        <span className="text-[11px] text-[var(--muted)] block">Valor total</span>
                        <strong className="text-base font-bold font-mono-num block">R$ 50,00</strong>
                      </div>
                      <div className="space-y-0.5">
                        <span className="text-[11px] text-[var(--muted)] block">Paciente</span>
                        <span className="font-medium">{patient.nome}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--line)]">
                        <button
                          type="button"
                          onClick={() =>
                            onStartCall
                              ? onStartCall(patient)
                              : copyToClipboard(patient.tel, onToast, `Telefone ${patient.tel} copiado.`)
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] px-3 py-1.5 font-semibold hover:border-[var(--accent)]"
                        >
                          <Phone className="h-3.5 w-3.5" />
                          Ligar
                        </button>
                        <button
                          type="button"
                          onClick={() => setTab('consultas')}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] px-3 py-1.5 font-semibold"
                        >
                          Ver consulta →
                        </button>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 space-y-3">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <div>
                          <h4 className="text-sm font-bold">Notas Fiscais · Split R$ 45,00 Médico + R$ 5,00 Click</h4>
                          <p className="text-[11px] text-[var(--muted)]">
                            Dados obrigatórios: Nome completo, CPF, E-mail, Endereço completo e CEP.
                          </p>
                        </div>
                        <StatusBadge tone="ok">2 NFS-e · R$ 50,00</StatusBadge>
                      </div>
                      <div className="grid sm:grid-cols-2 gap-3">
                        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-2)] p-3 space-y-1.5">
                          <div className="flex justify-between">
                            <span className="text-[11px] text-[var(--muted)]">Médico emite</span>
                            <strong className="font-mono-num text-[var(--accent)]">R$ 45,00</strong>
                          </div>
                          <p className="font-mono-num font-bold">{links.nfMedicoNumero}</p>
                          <button
                            type="button"
                            onClick={() =>
                              copyToClipboard(
                                links.nfMedicoLink,
                                onToast,
                                `NF do Médico (${links.nfMedicoNumero}) copiada.`
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 font-semibold hover:border-[var(--accent)]"
                          >
                            <Copy className="h-3 w-3" />
                            Copiar NF Médico
                          </button>
                        </div>
                        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-2)] p-3 space-y-1.5">
                          <div className="flex justify-between">
                            <span className="text-[11px] text-[var(--muted)]">ClickCannabis emite</span>
                            <strong className="font-mono-num text-[var(--accent)]">R$ 5,00</strong>
                          </div>
                          <p className="font-mono-num font-bold">{links.nfClickNumero}</p>
                          <button
                            type="button"
                            onClick={() =>
                              copyToClipboard(
                                links.nfClickLink,
                                onToast,
                                `NF da ClickCannabis (${links.nfClickNumero}) copiada.`
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 font-semibold hover:border-[var(--accent)]"
                          >
                            <Copy className="h-3 w-3" />
                            Copiar NF Click
                          </button>
                        </div>
                      </div>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={handleForwardInvoice}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] px-3.5 py-2 font-semibold"
                        >
                          <Send className="h-3.5 w-3.5" />
                          Encaminhar Nota(s) no chat
                        </button>
                      </div>
                    </div>
                  </>
                ) : crmState.hasAnyPrescription || crmState.hasDelivery ? (
                  <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-bold">Orçamento Tratamento · #{160200 + patient.k}</h4>
                      <StatusBadge tone="ok">Confirmado · R$ 1.180,00</StatusBadge>
                    </div>
                    <p className="text-[var(--muted)]">
                      3x cbdMD Tincture CBD Full Spectrum 200mg + 3x cbdMD Delta 9 Gummy Vibe (Mevo Saúde).
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        onForwardToChat?.(
                          `Olá, ${patient.first}! Segue o orçamento atualizado do seu tratamento (#${160200 + patient.k}) no valor de R$ 1.180,00 referente à sua receita médica.`,
                          'Orçamento'
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] px-3.5 py-2 font-semibold"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Encaminhar orçamento no chat
                    </button>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--surface)] p-6 text-center space-y-1.5">
                    <strong className="block text-sm text-[var(--ink)]">Nenhum orçamento disponível</strong>
                    <p className="text-xs text-[var(--muted)]">
                      {isAwaitingScheduling
                        ? 'O paciente ainda está aguardando agendamento no Pipeline e não realizou consulta médica.'
                        : 'O orçamento de tratamento só é gerado após a consulta e emissão da receita médica.'}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* DOCUMENTAÇÃO TAB (matching image_d837ccfe.png + validation modal) */}
            {tab === 'documentacao' && (() => {
              const validados = docItems.filter((d) => d.status === 'validado');
              const pendentes = docItems.filter((d) => d.status === 'pendente');
              const arquivados = docItems.filter((d) => d.status === 'arquivado');
              const invalidos = docItems.filter((d) => d.status === 'invalido');
              const todosCount = validados.length + pendentes.length;

              const toggleSelectDoc = (id: string) => {
                setSelectedDocIds((prev) =>
                  prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
                );
              };

              const updateDoc = (id: string, patch: Partial<DocAttachmentItem>) => {
                setDocItems((prev) =>
                  prev.map((d) => (d.id === id ? { ...d, ...patch } : d))
                );
              };

              const renderDocCard = (doc: DocAttachmentItem) => {
                const isSelected = selectedDocIds.includes(doc.id);
                const statusBadge =
                  doc.status === 'validado' ? (
                    <span className="inline-flex items-center rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold">
                      Validado
                    </span>
                  ) : doc.status === 'pendente' ? (
                    <span className="inline-flex items-center rounded-full bg-[var(--surface-2)] text-[var(--muted)] border border-[var(--line)] px-2 py-0.5 text-[10px] font-semibold">
                      Validação pendente
                    </span>
                  ) : doc.status === 'invalido' ? (
                    <span className="inline-flex items-center rounded-full bg-red-50 text-red-700 border border-red-200 px-2 py-0.5 text-[10px] font-semibold">
                      Inválido
                    </span>
                  ) : (
                    <span className="inline-flex items-center rounded-full bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 text-[10px] font-semibold">
                      Arquivado
                    </span>
                  );

                return (
                  <div
                    key={doc.id}
                    className="relative rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3.5 py-3 flex flex-wrap items-center justify-between gap-3 hover:border-[var(--accent)]/60 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {docSelectMode && (
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectDoc(doc.id)}
                          aria-label={`Selecionar ${doc.title}`}
                          className="h-4 w-4 rounded accent-[var(--accent)] shrink-0"
                        />
                      )}
                      <div className="h-9 w-9 rounded-lg border border-[var(--line)] bg-[var(--surface-2)] grid place-items-center text-[var(--muted)] shrink-0">
                        <FileText className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <strong className="truncate text-xs text-[var(--ink)]">{doc.title}</strong>
                          <Info className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--muted)]">
                          <span className="font-mono-num">{doc.date}</span>
                          <span>•</span>
                          <span>{doc.fileType}</span>
                          <span>•</span>
                          <span className="font-mono-num">{doc.size}</span>
                          <span>•</span>
                          <span>{doc.category}</span>
                          {statusBadge}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 relative">
                      <button
                        type="button"
                        onClick={() => setValidatingDocId(doc.id)}
                        className="text-xs font-semibold text-[#16a34a] hover:underline whitespace-nowrap"
                      >
                        {doc.status === 'pendente' ? 'Validar documento' : 'Ver documento'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDocMenuId((cur) => (cur === doc.id ? null : doc.id))}
                        aria-label={`Opções de ${doc.title}`}
                        className="h-7 w-7 rounded-lg hover:bg-[var(--surface-2)] grid place-items-center text-[var(--muted)] hover:text-[var(--ink)]"
                      >
                        <MoreVertical className="h-3.5 w-3.5" />
                      </button>

                      {docMenuId === doc.id && (
                        <>
                          <div
                            className="fixed inset-0 z-20"
                            onClick={() => setDocMenuId(null)}
                          />
                          <div className="absolute right-0 top-8 z-30 w-48 rounded-xl border border-[var(--line)] bg-[var(--surface)] shadow-xl p-1 text-xs space-y-0.5">
                            <button
                              type="button"
                              onClick={() => {
                                setDocMenuId(null);
                                setValidatingDocId(doc.id);
                              }}
                              className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-[var(--accent-soft)] font-semibold"
                            >
                              {doc.status === 'pendente' ? 'Validar receita' : 'Revisar validação'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDocMenuId(null);
                                onForwardToChat?.(
                                  `Olá, ${patient.first}! Segue a cópia do documento (${doc.title}) disponível em seu cadastro ClickCannabis.`,
                                  doc.title
                                );
                              }}
                              className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-[var(--accent-soft)]"
                            >
                              Encaminhar no chat
                            </button>
                            {doc.status !== 'arquivado' ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setDocMenuId(null);
                                  updateDoc(doc.id, { status: 'arquivado' });
                                  onToast('Documento arquivado.');
                                }}
                                className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-[var(--accent-soft)]"
                              >
                                Arquivar
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setDocMenuId(null);
                                  updateDoc(doc.id, { status: 'pendente' });
                                  onToast('Documento restaurado para validação pendente.');
                                }}
                                className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-[var(--accent-soft)]"
                              >
                                Restaurar
                              </button>
                            )}
                            {doc.status !== 'invalido' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setDocMenuId(null);
                                  updateDoc(doc.id, { status: 'invalido' });
                                  onToast('Documento marcado como inválido.');
                                }}
                                className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-red-50 text-red-600"
                              >
                                Invalidar
                              </button>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                );
              };

              return (
                <div className="space-y-4 text-xs">
                  <div>
                    <h3 className="text-lg font-bold">Documentação</h3>
                    <p className="text-[11px] text-[var(--muted)]">
                      Gerencie toda documentação do paciente
                    </p>
                  </div>

                  <div className="inline-flex rounded-xl border border-[var(--line)] bg-[var(--surface)] p-0.5">
                    {(
                      [
                        ['documentos', 'Documentos'],
                        ['links', 'Gestão de links'],
                        ['dialogos', 'Diálogos'],
                      ] as const
                    ).map(([k, lbl]) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setDocSubTab(k)}
                        className={`px-3 py-1.5 rounded-lg font-semibold ${
                          docSubTab === k
                            ? 'bg-[var(--surface-2)] text-[var(--ink)]'
                            : 'text-[var(--muted)]'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>

                  {docSubTab === 'documentos' && (
                    <>
                      <label className="block rounded-2xl border-2 border-dashed border-[var(--line)] bg-[var(--surface)] p-6 text-center space-y-2 cursor-pointer hover:border-[var(--accent)] transition-colors">
                        <Upload className="h-5 w-5 mx-auto text-[var(--muted)]" />
                        <strong className="block">Adicione o título do file upload aqui</strong>
                        <span className="block text-[11px] text-[var(--muted)]">
                          Defina os tipos de arquivo aqui, exemplo .jpg, .jpeg, .png ou .pdf
                        </span>
                        <span className="inline-block rounded-lg border border-[var(--line)] px-3 py-1.5 font-semibold">
                          Selecionar um arquivo
                        </span>
                        <input
                          type="file"
                          className="hidden"
                          accept=".pdf,.png,.jpg,.jpeg"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              const mb = Math.max(0.05, f.size / (1024 * 1024)).toFixed(2);
                              const ext = f.name.split('.').pop()?.toUpperCase() || 'PDF';
                              setDocItems((prev) => [
                                ...prev,
                                {
                                  id: `doc_up_${Date.now()}`,
                                  title: f.name.replace(/\.[^.]+$/, ''),
                                  date: patient.data.replaceAll('-', '/'),
                                  size: `${mb}MB`,
                                  category: 'Receita médica',
                                  fileType: ext,
                                  status: 'pendente',
                                  isRecipe: true,
                                },
                              ]);
                              setDocPendingOpen(true);
                              onToast(`Documento "${f.name}" anexado em Validação pendente.`);
                            }
                          }}
                        />
                      </label>

                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <div>
                            <strong className="text-sm block">Anexos</strong>
                            <span className="text-[11px] text-[var(--muted)]">
                              {todosCount} Anexos
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between border-b border-[var(--line)]">
                          <div className="flex items-center gap-5">
                            {(
                              [
                                ['todos', 'Todos'],
                                ['arquivados', 'Arquivados'],
                                ['invalidos', 'Inválidos'],
                              ] as const
                            ).map(([k, lbl]) => (
                              <button
                                key={k}
                                type="button"
                                onClick={() => setDocFilter(k)}
                                className={`pb-2 text-xs font-semibold border-b-2 transition-colors ${
                                  docFilter === k
                                    ? 'border-[#16a34a] text-[var(--ink)]'
                                    : 'border-transparent text-[var(--muted)] hover:text-[var(--ink)]'
                                }`}
                              >
                                {lbl}
                              </button>
                            ))}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setDocSelectMode((v) => !v);
                              setSelectedDocIds([]);
                            }}
                            className="pb-2 text-xs font-semibold text-[var(--ink)] hover:text-[var(--accent)]"
                          >
                            {docSelectMode ? 'Cancelar seleção' : 'Selecionar'}
                          </button>
                        </div>

                        {docFilter === 'todos' && (
                          <div className="space-y-4">
                            {/* Validado (n) */}
                            <div className="space-y-2">
                              <button
                                type="button"
                                onClick={() => setDocValidatedOpen((v) => !v)}
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--muted)] hover:text-[var(--ink)]"
                              >
                                {docValidatedOpen ? (
                                  <ChevronUp className="h-3.5 w-3.5" />
                                ) : (
                                  <ChevronDown className="h-3.5 w-3.5" />
                                )}
                                <span>Validado ({validados.length})</span>
                              </button>
                              {docValidatedOpen && (
                                <div className="space-y-2">
                                  {validados.length ? (
                                    validados.map(renderDocCard)
                                  ) : (
                                    <p className="text-[11px] text-[var(--muted)] pl-5">
                                      Nenhum documento validado ainda.
                                    </p>
                                  )}
                                </div>
                              )}
                            </div>

                            {/* Validação pendente (n) com ponto vermelho */}
                            <div className="space-y-2">
                              <button
                                type="button"
                                onClick={() => setDocPendingOpen((v) => !v)}
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--muted)] hover:text-[var(--ink)]"
                              >
                                {docPendingOpen ? (
                                  <ChevronUp className="h-3.5 w-3.5" />
                                ) : (
                                  <ChevronDown className="h-3.5 w-3.5" />
                                )}
                                <span className="inline-flex items-start gap-0.5">
                                  <span>Validação pendente ({pendentes.length})</span>
                                  {pendentes.length > 0 && (
                                    <span
                                      className="h-1.5 w-1.5 rounded-full bg-red-500 mt-0.5"
                                      aria-hidden="true"
                                    />
                                  )}
                                </span>
                              </button>
                              {docPendingOpen && (
                                <div className="space-y-2">
                                  {pendentes.length ? (
                                    pendentes.map(renderDocCard)
                                  ) : (
                                    <p className="text-[11px] text-[var(--muted)] pl-5">
                                      Nenhuma validação pendente.
                                    </p>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        {docFilter === 'arquivados' && (
                          <div className="space-y-2">
                            {arquivados.length ? (
                              arquivados.map(renderDocCard)
                            ) : (
                              <p className="text-center text-[var(--muted)] py-4">
                                Nenhum documento arquivado nesta aba.
                              </p>
                            )}
                          </div>
                        )}

                        {docFilter === 'invalidos' && (
                          <div className="space-y-2">
                            {invalidos.length ? (
                              invalidos.map(renderDocCard)
                            ) : (
                              <p className="text-center text-[var(--muted)] py-4">
                                Nenhum documento inválido nesta aba.
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    </>
                  )}

                  {docSubTab === 'links' && (
                    <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 space-y-2">
                      <p className="font-semibold">Link único de upload de documentos</p>
                      <p className="font-mono-num text-[var(--muted)] break-all">
                        https://app.clickcannabis.com/documentos/{patient.proc.replace('#', '')}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          onForwardToChat?.(
                            `Olá, ${patient.first}! Para enviar seus documentos (RG/CPF e comprovante de residência), acesse o link seguro:\nhttps://app.clickcannabis.com/documentos/${patient.proc.replace('#', '')}`,
                            'Link de documentação'
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] px-3 py-1.5 font-semibold"
                      >
                        <Send className="h-3.5 w-3.5" />
                        Encaminhar link de envio no chat
                      </button>
                    </div>
                  )}

                  {docSubTab === 'dialogos' && (
                    <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 space-y-2">
                      <p className="font-semibold">Diálogos vinculados à documentação</p>
                      <p className="text-[var(--muted)]">
                        Solicitação automática Anvisa + Cobrança de CPF validado em cadastro.
                      </p>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* CARTEIRINHA TAB (matching image_e8f99d84.png) */}
            {tab === 'carteirinha' && (
              <div className="space-y-4 text-xs">
                <div>
                  <h3 className="text-lg font-bold">Carteirinha</h3>
                  <p className="text-[11px] text-[var(--muted)]">
                    Gerencie a carteirinha deste paciente
                  </p>
                </div>

                {!crmState.hasAnyPrescription && !crmState.hasDelivery ? (
                  <div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--surface)] p-6 text-center space-y-1.5">
                    <strong className="block text-sm text-[var(--ink)]">
                      Carteirinha ainda não disponível
                    </strong>
                    <p className="text-xs text-[var(--muted)]">
                      {isAwaitingScheduling
                        ? 'O paciente ainda não agendou nem realizou sua consulta médica.'
                        : 'A carteirinha é emitida apenas após a realização da consulta e prescrição médica.'}
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="rounded-2xl bg-[#1a4d24] text-white p-5 max-w-[360px] space-y-8 shadow-md">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-white text-[#1a4d24] font-bold grid place-items-center text-xs shrink-0">
                          {initials(patient.nome)}
                        </div>
                        <div>
                          <strong className="text-base block leading-tight">{patient.nome}</strong>
                          <span className="text-[11px] text-emerald-100">Válida até 09/2027</span>
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-2">
                        <button
                          type="button"
                          onClick={() => setCarteirinhaDetailsOpen((v) => !v)}
                          className="inline-flex items-center gap-1 font-semibold hover:underline"
                        >
                          Ver detalhes <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                        <span className="text-sm font-bold opacity-90">ClickCannabis</span>
                      </div>
                    </div>

                    {carteirinhaDetailsOpen && (
                      <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 space-y-1">
                        <p>
                          <span className="text-[var(--muted)]">Titular:</span>{' '}
                          <strong>{patient.nome}</strong>
                        </p>
                        <p>
                          <span className="text-[var(--muted)]">Protocolo:</span>{' '}
                          <strong className="font-mono-num">{patient.proc}</strong>
                        </p>
                        <p>
                          <span className="text-[var(--muted)]">Médico prescritor:</span>{' '}
                          <strong>{patient.hist.consultas[0]?.medico || patient.medico}</strong>
                        </p>
                      </div>
                    )}

                    <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <strong className="block">Compartilhar carteirinha</strong>
                        <span className="text-[11px] text-[var(--muted)]">
                          Envie um documento PDF da carteirinha para o paciente.
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const msg = `Olá, ${patient.first}! Segue a 2ª via da sua Carteirinha de Paciente ClickCannabis (Válida até 09/2027 · Protocolo ${patient.proc}):\nhttps://app.clickcannabis.com/carteirinha/${patient.proc.replace('#', '')}`;
                          copyToClipboard(
                            `https://app.clickcannabis.com/carteirinha/${patient.proc.replace('#', '')}`,
                            onToast,
                            'Link da carteirinha copiado.'
                          );
                          onForwardToChat?.(msg, 'Carteirinha do paciente');
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2 font-semibold hover:border-[var(--accent)]"
                      >
                        <Share2 className="h-3.5 w-3.5 text-[var(--accent)]" />
                        Compartilhar
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* SOLICITAÇÕES TAB INSIDE PATIENT CRM (matching image_9983f9d2.png) */}
            {tab === 'solicitacoes' && (() => {
              const cols: Array<{ key: SolStatus; title: string; tone: 'bad' | 'info' | 'teal' | 'warn' | 'ok' }> = [
                { key: 'pendente', title: 'Pendente', tone: 'bad' },
                { key: 'intervencao', title: 'Intervenção', tone: 'info' },
                { key: 'medico', title: 'Solicitado ao médico', tone: 'teal' },
                { key: 'atraso', title: 'Em atraso', tone: 'warn' },
                { key: 'concluido', title: 'Concluído', tone: 'ok' },
              ];
              const matchQuery =
                !solSearch.trim() ||
                (patient.sol &&
                  `${patient.sol.tipo} ${patient.sol.medico} ${patient.sol.obs}`
                    .toLowerCase()
                    .includes(solSearch.trim().toLowerCase()));

              return (
                <div className="space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-lg font-bold">Solicitações</h3>
                      <p className="text-[11px] text-[var(--muted)]">
                        Acompanhe as solicitações aos médicos deste paciente
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={solSearch}
                        onChange={(e) => setSolSearch(e.target.value)}
                        placeholder="Pesquisar solicitações"
                        className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs focus:outline-none focus:border-[var(--accent)]"
                      />
                      {onOpenSolicitation && (
                        <button
                          type="button"
                          onClick={() =>
                            onOpenSolicitation(patient.id, patient.sol ? 'edit' : 'new')
                          }
                          className="rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] px-3 py-1.5 font-semibold whitespace-nowrap"
                        >
                          {patient.sol ? 'Editar solicitação' : 'Nova solicitação'}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="overflow-x-auto pb-2">
                    <div className="grid grid-cols-5 gap-2.5 min-w-[820px]">
                      {cols.map((col) => {
                        const hasCard = patient.sol && patient.sol.st === col.key && matchQuery;
                        return (
                          <div
                            key={col.key}
                            className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-2.5 min-h-[240px] space-y-2"
                          >
                            <StatusBadge tone={col.tone}>
                              {col.title} · {hasCard ? 1 : 0}
                            </StatusBadge>
                            {hasCard && patient.sol ? (
                              <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-2)] p-2.5 space-y-1.5">
                                <strong className="block">{patient.sol.tipo}</strong>
                                <span className="text-[11px] text-[var(--muted)] block">
                                  {patient.sol.medico}
                                </span>
                                {patient.sol.anexos.length > 0 && (
                                  <span className="inline-flex items-center gap-1 text-[10px] text-[var(--muted)]">
                                    <Paperclip className="h-3 w-3" />
                                    {patient.sol.anexos.length} anexo(s)
                                  </span>
                                )}
                                {onOpenSolicitation && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenSolicitation(patient.id, 'edit')}
                                    className="block text-[11px] font-semibold text-[var(--accent)] hover:underline pt-1"
                                  >
                                    Abrir detalhes →
                                  </button>
                                )}
                              </div>
                            ) : (
                              <div className="py-10 text-center text-[11px] text-[var(--muted)] space-y-1">
                                <strong className="block text-[var(--ink)]">Nenhuma solicitação</strong>
                                {col.key === 'pendente' && onOpenSolicitation && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenSolicitation(patient.id, 'new')}
                                    className="font-semibold text-[var(--accent)] hover:underline"
                                  >
                                    Nova solicitação
                                  </button>
                                )}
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

            {/* ANAMNESE TAB */}
            {tab === 'anamnese' && (
              <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 space-y-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold">Anamnese do paciente</h3>
                    <p className="text-[var(--muted)] mt-0.5">
                      Link direto:{' '}
                      <span className="font-mono-num text-[var(--ink)]">{links.anamnese}</span>
                    </p>
                  </div>
                  <StatusBadge
                    tone={
                      !isAwaitingScheduling && patient.k % 2 === 0 ? 'ok' : 'warn'
                    }
                  >
                    {isAwaitingScheduling
                      ? 'Liberada após agendamento'
                      : patient.k % 2 === 0
                        ? 'Anamnese respondida'
                        : 'Aguardando preenchimento'}
                  </StatusBadge>
                </div>

                {isAwaitingScheduling ? (
                  <div className="rounded-xl border border-dashed border-[var(--line)] bg-[var(--surface-2)] p-4 text-[var(--muted)]">
                    O questionário de anamnese desta consulta ainda não foi respondido porque o paciente está em{' '}
                    <strong className="text-[var(--ink)]">Aguardando Agendamento</strong>.
                  </div>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-2.5 rounded-xl border border-[var(--line)] bg-[var(--surface-2)] p-3.5">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)] block">
                        Queixa / Objetivo principal
                      </span>
                      <strong className="text-xs">
                        {patient.k % 3 === 0
                          ? 'Ansiedade e qualidade do sono'
                          : patient.k % 3 === 1
                            ? 'Dor crônica e relaxamento muscular'
                            : 'Controle de estresse e foco'}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)] block">
                        Uso prévio de Cannabis medicinal
                      </span>
                      <strong className="text-xs">
                        {normalizedConsultTipo === 'Recorrência' ? 'Sim · Em acompanhamento' : 'Não · Primeira avaliação'}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)] block">
                        Alergias conhecidas
                      </span>
                      <strong className="text-xs">Nenhuma referida no cadastro</strong>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)] block">
                        Medicações de uso contínuo
                      </span>
                      <strong className="text-xs">Informadas no prontuário para avaliação médica</strong>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleForwardAnamnese('primeira')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] px-3.5 py-2 font-semibold"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Enviar primeira anamnese
                  </button>
                  <button
                    type="button"
                    onClick={() => handleForwardAnamnese('recorrencia')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] px-3.5 py-2 font-semibold hover:border-[var(--accent)]"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Enviar anamnese de recorrência
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      copyToClipboard(links.anamnese, onToast, 'Link da anamnese copiado.')
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] px-3.5 py-2 font-semibold hover:border-[var(--accent)]"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copiar link
                  </button>
                </div>
              </div>
            )}

            {/* ENTREGAS TAB (matching image_bad934c3.png) */}
            {tab === 'entregas' && (() => {
              const filteredEntregas = patient.hist.entregas.filter((e) => {
                if (entregaFilter === 'aguardando') return /aguard/i.test(e.status);
                if (entregaFilter === 'em_andamento') return /transporte|andamento/i.test(e.status);
                if (entregaFilter === 'entregues') return /entregue/i.test(e.status);
                return true;
              });
              return (
                <div className="space-y-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-lg font-bold">Entregas</h3>
                      <p className="text-[11px] text-[var(--muted)]">
                        Gerencie todas entregas deste paciente
                      </p>
                    </div>
                  </div>

                  <div className="inline-flex rounded-xl border border-[var(--line)] bg-[var(--surface)] p-0.5">
                    {(
                      [
                        ['todas', 'Todas'],
                        ['aguardando', 'Aguardando'],
                        ['em_andamento', 'Em andamento'],
                        ['entregues', 'Entregues'],
                      ] as const
                    ).map(([k, lbl]) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setEntregaFilter(k)}
                        className={`px-3 py-1 rounded-lg font-medium ${
                          entregaFilter === k
                            ? 'bg-[var(--surface-2)] font-semibold'
                            : 'text-[var(--muted)]'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>

                  {filteredEntregas.length ? (
                    <>
                      <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 flex items-center gap-2 overflow-x-auto">
                        {[1, 2, 3, 4, 5, 6, 7, 8].map((step) => (
                          <React.Fragment key={step}>
                            <span className="h-6 w-6 rounded-full bg-[var(--accent)] text-white grid place-items-center shrink-0">
                              <Check className="h-3.5 w-3.5" />
                            </span>
                            {step < 8 && <span className="h-0.5 w-5 bg-[var(--accent)] shrink-0" />}
                          </React.Fragment>
                        ))}
                        <span className="text-[11px] font-semibold text-[var(--muted)] whitespace-nowrap pl-2">
                          Enviar remessa
                        </span>
                      </div>

                      {filteredEntregas.map((e, idx) => {
                        const trackCode = `TR0000859${50 + patient.k + idx}BR`;
                        return (
                          <div
                            key={`${e.pedido}-${idx}`}
                            className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 space-y-2.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <h4 className="text-sm font-bold">Entrega - {e.pedido}</h4>
                              <StatusBadge
                                tone={
                                  e.status === 'Entregue'
                                    ? 'ok'
                                    : e.status === 'Em transporte'
                                      ? 'info'
                                      : 'warn'
                                }
                              >
                                {e.status}
                              </StatusBadge>
                            </div>
                            <div>
                              <span className="text-[11px] text-[var(--muted)] block">
                                Código de rastreio
                              </span>
                              <strong className="font-mono-num text-sm">{trackCode}</strong>
                            </div>
                            <p>
                              <span className="text-[var(--muted)]">Data da compra:</span> {e.data}
                            </p>
                            <p>
                              <span className="text-[var(--muted)]">Itens:</span> {e.itens}
                            </p>
                            <div className="flex flex-wrap gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() =>
                                  copyToClipboard(trackCode, onToast, `Rastreio ${trackCode} copiado.`)
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] px-3 py-1.5 font-semibold hover:border-[var(--accent)]"
                              >
                                <Copy className="h-3.5 w-3.5" />
                                Copiar rastreio
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onForwardToChat?.(
                                    `Olá, ${patient.first}! Segue o código de rastreio do seu pedido ${e.pedido} (${e.status}):\n${trackCode}`,
                                    'Rastreio de entrega'
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] px-3 py-1.5 font-semibold"
                              >
                                <Send className="h-3.5 w-3.5" />
                                Encaminhar rastreio no chat
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </>
                  ) : (
                    <div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--surface)] p-6 text-center text-sm text-[var(--muted)]">
                      Este paciente ainda não comprou ou não há entregas neste filtro.
                    </div>
                  )}
                </div>
              );
            })()}

          </section>
        </div>
      </div>

      {/* RIGHT SLIDE-OVER DRAWER: DETALHES DO PERFIL (matching image_429635e1.png) */}
      {showMoreProfile && (
        <div
          className="fixed inset-0 z-50 bg-[rgba(6,20,12,0.38)] flex justify-end"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowMoreProfile(false);
          }}
          role="dialog"
          aria-modal="true"
          aria-label="Detalhes do Perfil"
        >
          <div className="w-full max-w-[430px] h-full bg-[var(--surface)] border-l border-[var(--line)] shadow-2xl flex flex-col overflow-hidden text-xs">
            <div className="px-5 py-4 border-b border-[var(--line)] flex items-start gap-3">
              <button
                type="button"
                onClick={() => setShowMoreProfile(false)}
                aria-label="Fechar detalhes do perfil"
                className="h-7 w-7 rounded-lg hover:bg-[var(--surface-2)] grid place-items-center text-[var(--muted)] hover:text-[var(--ink)] shrink-0 mt-0.5"
              >
                <X className="h-4 w-4" />
              </button>
              <div className="min-w-0">
                <h3 className="text-base font-bold text-[var(--ink)]">Detalhes do Perfil</h3>
                <p className="text-[11px] text-[var(--muted)] font-mono-num">{patient.proc}</p>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Avatar + Editable Name */}
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] font-bold text-sm grid place-items-center shrink-0">
                  {initials(profileName)}
                </div>
                <label className="flex-1 flex items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface-2)] px-3 py-2 focus-within:border-[var(--accent)]">
                  <input
                    type="text"
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    aria-label="Nome do perfil"
                    className="w-full bg-transparent text-xs font-semibold text-[var(--ink)] focus:outline-none"
                  />
                  <Pencil className="h-3.5 w-3.5 text-[var(--muted)] shrink-0" />
                </label>
              </div>

              {/* Contato */}
              <div className="space-y-3 pt-2 border-t border-[var(--line)]">
                <h4 className="text-sm font-bold text-[var(--ink)]">Contato</h4>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <span className="text-[11px] text-[var(--muted)] block">Telefone</span>
                    <label className="flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-2.5 py-2 focus-within:border-[var(--accent)]">
                      <input
                        type="text"
                        value={profileTel}
                        onChange={(e) => setProfileTel(e.target.value)}
                        className="w-full bg-transparent font-mono-num text-[11px] text-[var(--ink)] focus:outline-none"
                      />
                      <Pencil className="h-3 w-3 text-[var(--muted)] shrink-0" />
                    </label>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[11px] text-[var(--muted)] block">Email</span>
                    <label className="flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-2.5 py-2 focus-within:border-[var(--accent)]">
                      <input
                        type="text"
                        value={profileEmail}
                        onChange={(e) => setProfileEmail(e.target.value)}
                        className="w-full bg-transparent text-[11px] text-[var(--ink)] focus:outline-none truncate"
                      />
                      <Pencil className="h-3 w-3 text-[var(--muted)] shrink-0" />
                    </label>
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-[11px] text-[var(--muted)] block">Link do ClickChat</span>
                  <label className="flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-2.5 py-2 focus-within:border-[var(--accent)]">
                    <input
                      type="text"
                      value={profileChatLink}
                      onChange={(e) => setProfileChatLink(e.target.value)}
                      className="w-full bg-transparent font-mono-num text-[11px] text-[var(--ink)] focus:outline-none truncate"
                    />
                    <Pencil className="h-3 w-3 text-[var(--muted)] shrink-0" />
                  </label>
                </div>

                <div className="space-y-1">
                  <span className="text-[11px] text-[var(--muted)] block">Creator da Click (🚀)</span>
                  <select
                    value={profileCreator}
                    onChange={(e) => setProfileCreator(e.target.value)}
                    className="w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-2.5 py-2 text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
                  >
                    <option value="Não é creator">Não é creator</option>
                    <option value="Creator ativo">Creator ativo</option>
                    <option value="Embaixador(a)">Embaixador(a)</option>
                  </select>
                </div>
              </div>

              {/* Telefones e Chats Vinculados */}
              <div className="space-y-2.5 pt-2 border-t border-[var(--line)]">
                <h4 className="text-sm font-bold text-[var(--ink)]">Telefones e Chats Vinculados</h4>
                {linkedPhones.map((lp) => (
                  <div
                    key={lp.id}
                    className="rounded-xl border border-[var(--line)] bg-[var(--surface-2)] p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <strong className="font-mono-num text-xs text-[var(--ink)] truncate">
                          {lp.phone}
                        </strong>
                        {lp.active && (
                          <span className="rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold">
                            Ativo
                          </span>
                        )}
                        {lp.label && (
                          <span className="text-[10px] text-[var(--muted)] truncate">
                            ({lp.label})
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setShowMoreProfile(false);
                          if (onOpenChat) {
                            onOpenChat(patient.id);
                          } else {
                            onClose();
                          }
                        }}
                        className="rounded-lg border border-[var(--accent)]/40 bg-[var(--surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent)] hover:bg-[var(--accent-soft)] shrink-0"
                      >
                        Abrir chat
                      </button>
                    </div>
                    <p className="text-[11px] text-amber-700 dark:text-amber-300">
                      Também vinculado a: {profileName} (#{178300 + (patient.k % 900)})
                    </p>
                  </div>
                ))}

                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={newLinkedPhone}
                    onChange={(e) => setNewLinkedPhone(e.target.value)}
                    placeholder="(DD) 99999-9999"
                    className="flex-1 min-w-0 rounded-xl border border-[var(--line)] bg-[var(--surface-2)] px-2.5 py-1.5 text-[11px] focus:outline-none focus:border-[var(--accent)]"
                  />
                  <input
                    type="text"
                    value={newLinkedLabel}
                    onChange={(e) => setNewLinkedLabel(e.target.value)}
                    placeholder="Rótulo (opcional)"
                    className="w-28 rounded-xl border border-[var(--line)] bg-[var(--surface-2)] px-2.5 py-1.5 text-[11px] focus:outline-none focus:border-[var(--accent)]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const clean = newLinkedPhone.trim();
                      if (!clean) {
                        onToast('Informe o telefone para vincular.');
                        return;
                      }
                      setLinkedPhones((prev) => [
                        ...prev,
                        {
                          id: `lp_${Date.now()}`,
                          phone: clean,
                          label: newLinkedLabel.trim() || undefined,
                          active: false,
                        },
                      ]);
                      setNewLinkedPhone('');
                      setNewLinkedLabel('');
                      onToast(`Telefone ${clean} vinculado ao perfil.`);
                    }}
                    className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-[11px] font-semibold hover:border-[var(--accent)] shrink-0"
                  >
                    Vincular
                  </button>
                </div>
              </div>

              {/* Informações pessoais */}
              <div className="space-y-3 pt-2 border-t border-[var(--line)]">
                <h4 className="text-sm font-bold text-[var(--ink)]">Informações pessoais</h4>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <span className="text-[11px] text-[var(--muted)] block">Nome</span>
                    <label className="flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-2.5 py-2 focus-within:border-[var(--accent)]">
                      <input
                        type="text"
                        value={profileName}
                        onChange={(e) => setProfileName(e.target.value)}
                        className="w-full bg-transparent text-[11px] text-[var(--ink)] focus:outline-none truncate"
                      />
                      <Pencil className="h-3 w-3 text-[var(--muted)] shrink-0" />
                    </label>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[11px] text-[var(--muted)] block">Idade</span>
                    <label className="flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-2.5 py-2 focus-within:border-[var(--accent)]">
                      <input
                        type="text"
                        value={profileAge}
                        onChange={(e) => setProfileAge(e.target.value)}
                        placeholder="Clique para editar"
                        className="w-full bg-transparent text-[11px] text-[var(--ink)] focus:outline-none"
                      />
                      <Pencil className="h-3 w-3 text-[var(--muted)] shrink-0" />
                    </label>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[11px] text-[var(--muted)] block">CPF</span>
                    <label className="flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-2.5 py-2 focus-within:border-[var(--accent)]">
                      <input
                        type="text"
                        value={profileCpf}
                        onChange={(e) => setProfileCpf(e.target.value)}
                        className="w-full bg-transparent font-mono-num text-[11px] text-[var(--ink)] focus:outline-none"
                      />
                      <Pencil className="h-3 w-3 text-[var(--muted)] shrink-0" />
                    </label>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[11px] text-[var(--muted)] block">Nascimento</span>
                    <label className="flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-2.5 py-2 focus-within:border-[var(--accent)]">
                      <input
                        type="text"
                        value={profileBirth}
                        onChange={(e) => setProfileBirth(e.target.value)}
                        className="w-full bg-transparent font-mono-num text-[11px] text-[var(--ink)] focus:outline-none"
                      />
                      <Pencil className="h-3 w-3 text-[var(--muted)] shrink-0" />
                    </label>
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-[11px] text-[var(--muted)] block">Endereço completo</span>
                  <label className="flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-2.5 py-2 focus-within:border-[var(--accent)]">
                    <input
                      type="text"
                      value={profileAddress}
                      onChange={(e) => setProfileAddress(e.target.value)}
                      className="w-full bg-transparent text-[11px] text-[var(--ink)] focus:outline-none"
                    />
                    <Pencil className="h-3 w-3 text-[var(--muted)] shrink-0" />
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div className="space-y-1">
                    <span className="text-[11px] text-[var(--muted)] block">CEP</span>
                    <input
                      type="text"
                      value={profileCep}
                      onChange={(e) => setProfileCep(e.target.value)}
                      className="w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-2.5 py-2 font-mono-num text-[11px] text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                  <div className="space-y-1">
                    <span className="text-[11px] text-[var(--muted)] block">Origem</span>
                    <input
                      type="text"
                      readOnly
                      value={patient.origem || 'WhatsApp'}
                      className="w-full rounded-xl border border-[var(--line)] bg-[var(--surface-2)] px-2.5 py-2 text-[11px] text-[var(--ink)]"
                    />
                  </div>
                  <div className="space-y-1">
                    <span className="text-[11px] text-[var(--muted)] block">Diagnóstico</span>
                    <input
                      type="text"
                      value={profileDiag}
                      onChange={(e) => setProfileDiag(e.target.value)}
                      className="w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-2.5 py-2 text-[11px] text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-[var(--line)] bg-[var(--surface)] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowMoreProfile(false)}
                className="rounded-xl border border-[var(--line)] px-3.5 py-2 font-semibold hover:border-[var(--accent)]"
              >
                Fechar
              </button>
              <button
                type="button"
                onClick={() => {
                  onToast(`Dados de perfil de ${profileName} salvos.`);
                  setShowMoreProfile(false);
                }}
                className="rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] px-4 py-2 font-semibold hover:brightness-105"
              >
                Salvar perfil
              </button>
            </div>
          </div>
        </div>
      )}

      {detailTarget && (
        <ConsultationDetailsModal
          num={detailTarget.num}
          data={detailTarget.data}
          hora={detailTarget.hora}
          medico={detailTarget.medico}
          paciente={patient.nome}
          status={detailTarget.status}
          tipo={detailTarget.tipo}
          seed={patient.k}
          showPrescriptionInfo={
            consultSubMode === 'consultas' && consultStatusFilter === 'todas'
          }
          onClose={() => setDetailTarget(null)}
          onOpenPrescription={
            detailTarget.hasReceita
              ? () => {
                  const target = detailTarget;
                  setDetailTarget(null);
                  setReceitaTarget({
                    num: target.num,
                    medico: target.medico,
                    data: target.data,
                    tipo: target.tipo,
                  });
                }
              : undefined
          }
          onOpenAnamnese={() => {
            setDetailTarget(null);
            setTab('anamnese');
          }}
        />
      )}

      {receitaTarget && (
        <PrescriptionViewerModal
          patient={patient}
          target={receitaTarget}
          onClose={() => setReceitaTarget(null)}
          onToast={onToast}
          onForwardToChat={(text, label) => {
            onForwardToChat?.(text, label);
            setReceitaTarget(null);
          }}
          onOpenSolicitation={
            onOpenSolicitation ? () => onOpenSolicitation(patient.id, patient.sol ? 'edit' : 'new') : undefined
          }
        />
      )}

      {validatingDocId && (() => {
        const targetDoc = docItems.find((d) => d.id === validatingDocId);
        if (!targetDoc) return null;
        return (
          <DocumentValidationModal
            doc={targetDoc}
            patient={patient}
            onClose={() => setValidatingDocId(null)}
            onSaveDraft={(docId, patch) => {
              setDocItems((prev) =>
                prev.map((d) => (d.id === docId ? { ...d, ...patch } : d))
              );
              onToast('Alterações do documento salvas.');
            }}
            onValidate={(docId, patch) => {
              setDocItems((prev) =>
                prev.map((d) => (d.id === docId ? { ...d, ...patch, status: 'validado' } : d))
              );
              setValidatingDocId(null);
              setDocValidatedOpen(true);
              onToast('Receita médica validada com sucesso!');
            }}
            onInvalidate={(docId, patch) => {
              setDocItems((prev) =>
                prev.map((d) => (d.id === docId ? { ...d, ...patch, status: 'invalido' } : d))
              );
              setValidatingDocId(null);
              onToast('Documento marcado como inválido.');
            }}
            onForwardToChat={onForwardToChat}
            onToast={onToast}
          />
        );
      })()}
      {schedulingLinkOpen && (
        <SchedulingLinkModal
          defaultNome={profileName}
          defaultEmail={profileEmail}
          defaultCpf={profileCpf}
          linkUrl={schedulingLinkUrl}
          onClose={() => setSchedulingLinkOpen(false)}
          onConfirm={(payload) => {
            const resolvedMed = MEDS.includes(patient.medico)
              ? patient.medico
              : MEDS[patient.k % MEDS.length];
            setProfileName(payload.nome);
            setProfileEmail(payload.email);
            setProfileCpf(payload.cpf);
            onReschedule?.({
              dateKey: payload.dateKey,
              dataBr: payload.dataBr,
              hora: payload.hora,
              medico: resolvedMed,
              sendToChat: true,
              mode: 'new',
              pagamento: patient.paymentStatus === 'Gratuita' ? 'sem_pagamento' : 'pago',
              pacienteNome: payload.nome,
              pacienteEmail: payload.email,
              pacienteCpf: payload.cpf,
            });
            onAddNote?.(
              `Consulta agendada via link (${payload.nome} · ${payload.email} · CPF ${payload.cpf}) para ${payload.dataBr} às ${payload.hora} com ${resolvedMed}.`,
              'Nota'
            );
            setSchedulingLinkOpen(false);
          }}
        />
      )}
    </div>
  );
}
