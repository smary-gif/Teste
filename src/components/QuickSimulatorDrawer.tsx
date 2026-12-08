import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  FolderOpen,
  Link2,
  Lock,
  Maximize2,
  Receipt,
  RotateCcw,
  Send,
  Users,
  X,
} from 'lucide-react';
import { PHASE_TXT, resolveScriptedReply, TRAIN_DEPTS } from '../data/defaults';
import type {
  PatientCase,
  PortalConfig,
  SimulationCaseEval,
  TraineeSummary,
} from '../types';
import { buildScheduledPatientChatMessage } from '../utils/crmPipeline';
import {
  evaluateSimulationCase,
  evaluateSimulationCaseWithAI,
  formatResponseTime,
  getCollaboratorOpMessages,
  hasSubstantiveResolutionForCase,
} from '../utils/evaluation';
import {
  cmdIs,
  fillTemplate,
  findShortcut,
  getTodayMeta,
  initials,
  isConversationClosed,
  isOperatorClosingMessage,
  isOperatorEchoingOrQuestioningOnly,
  isPatientResolutionAck,
  normCmd,
  nowTime,
} from '../utils/helpers';
import { ClickCannabisLogo } from './ClickCannabisLogo';
import { buildConsultationLinks } from './ConsultationModals';
import { NegotiationModal } from './NegotiationModal';
import { getConsultationTone, StatusBadge } from './StatusBadge';

interface QuickSimulatorDrawerProps {
  open: boolean;
  onClose: () => void;
  initialDeptKey?: string;
  initialPatientId?: string;
  cfg: PortalConfig;
  patients: PatientCase[];
  setPatients: React.Dispatch<React.SetStateAction<PatientCase[]>>;
  aiConfigured?: boolean;
  isAdmin?: boolean;
  reciclagemUnlocked?: boolean;
  activeCollaborator: string;
  evaluatorName?: string;
  summary: TraineeSummary;
  onOpenFullSimulator: (deptKey: string, patientId: string) => void;
  onResetSim?: () => void;
  onResetSingleSim?: (patientId: string) => void;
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
    }
  ) => void;
  onCaseEvaluated: (approved: boolean) => void;
  onEvaluateSimulation?: (evalResult: SimulationCaseEval) => void;
  onStartCall?: (patient: PatientCase) => void;
  onToast: (msg: string) => void;
}

export function QuickSimulatorDrawer({
  open,
  onClose,
  initialDeptKey,
  initialPatientId,
  cfg,
  patients,
  setPatients,
  aiConfigured = false,
  isAdmin = false,
  reciclagemUnlocked = false,
  activeCollaborator,
  evaluatorName,
  summary,
  onOpenFullSimulator,
  onResetSim,
  onResetSingleSim,
  onSignalPractice,
  onSyncConsultation,
  onCaseEvaluated,
  onEvaluateSimulation,
  onStartCall,
  onToast,
}: QuickSimulatorDrawerProps) {
  const [deptKeyState, setDeptKeyState] = useState<string>(initialDeptKey || 'geral');
  const [patientId, setPatientId] = useState<string>(initialPatientId || '');
  const [composer, setComposer] = useState('');
  const [suggIdx, setSuggIdx] = useState(0);
  const [noteText, setNoteText] = useState('');
  const [evalFeedback, setEvalFeedback] = useState<string | null>(null);
  const [gradingLoading, setGradingLoading] = useState(false);
  const [negOpen, setNegOpen] = useState(false);

  const msgsEndRef = useRef<HTMLDivElement>(null);
  const abortMapRef = useRef<Record<string, AbortController>>({});
  const seqRef = useRef(9000);
  const nextMsgId = () => `qsim_${Date.now()}_${seqRef.current++}`;

  const isHardPatient = (p: PatientCase) =>
    p.key === 'reciclagem_hard' || p.nivel === 'Avançado (Reciclagem)';
  const accessiblePatients = reciclagemUnlocked
    ? patients
    : patients.filter((p) => !isHardPatient(p));

  useEffect(() => {
    if (!open) return;
    if (initialPatientId) {
      const target = accessiblePatients.find((p) => p.id === initialPatientId);
      if (target) {
        setDeptKeyState(target.key);
        setPatientId(target.id);
        setEvalFeedback(null);
        return;
      }
    }
    const rawRequested = initialDeptKey || deptKeyState || 'geral';
    const requestedDept = rawRequested === 'solicitacoes' ? 'geral' : rawRequested;
    const targetDept =
      requestedDept === 'reciclagem_hard' && !reciclagemUnlocked ? 'geral' : requestedDept;
    setDeptKeyState(targetDept);
    const first = accessiblePatients.find((p) => p.key === targetDept) || accessiblePatients[0];
    if (first) {
      setPatientId(first.id);
    }
    setEvalFeedback(null);
  }, [open, initialDeptKey, initialPatientId, reciclagemUnlocked]);

  const deptPatients =
    deptKeyState === 'reciclagem_hard' && !reciclagemUnlocked
      ? []
      : accessiblePatients.filter((p) => p.key === deptKeyState);
  const selected =
    deptPatients.find((p) => p.id === patientId) ||
    deptPatients[0] ||
    (deptKeyState === 'reciclagem_hard' && !reciclagemUnlocked ? null : accessiblePatients[0]) ||
    null;

  useEffect(() => {
    if (!open || !selected) return;
    const lastPacIdx = [...selected.msgs]
      .map((m, idx) => ({ m, idx }))
      .reverse()
      .find((x) => x.m.from === 'pac' || x.m.from === 'sys')?.idx;
    if (
      lastPacIdx !== undefined &&
      !selected.msgs[lastPacIdx]?.ts &&
      selected.opCount === 0 &&
      !isConversationClosed(selected.atend)
    ) {
      const now = Date.now();
      setPatients((prev) =>
        prev.map((p) =>
          p.id !== selected.id
            ? p
            : {
                ...p,
                msgs: p.msgs.map((m, i) => (i === lastPacIdx ? { ...m, ts: now } : m)),
              }
        )
      );
    }
  }, [open, selected?.id]);

  useEffect(() => {
    if (open) {
      msgsEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [open, selected?.msgs.length, selected?.typing]);

  useEffect(() => {
    const typingList = patients.filter((p) => p.typing);
    if (!typingList.length) return;
    const t = window.setTimeout(() => {
      setPatients((prev) =>
        prev.map((p) => {
          if (!p.typing) return p;
          delete abortMapRef.current[p.id];
          return { ...p, typing: false };
        })
      );
    }, 12000);
    return () => window.clearTimeout(t);
  }, [patients, setPatients]);

  useEffect(() => {
    if (!open) {
      Object.values(abortMapRef.current).forEach((ctl) => ctl.abort());
      abortMapRef.current = {};
    }
    return () => {
      Object.values(abortMapRef.current).forEach((ctl) => ctl.abort());
      abortMapRef.current = {};
    };
  }, [open]);

  if (!open) return null;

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
    delayMs = 600,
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
      deliverScriptedPatientReply(targetCase, ctl, 600);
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
        return;
      }
      const freshCtl = new AbortController();
      abortMapRef.current[targetCase.id] = freshCtl;
      deliverScriptedPatientReply(targetCase, freshCtl, 0);
    }
  };

  const handleSend = () => {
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

  const handleQuickNote = () => {
    if (!selected || !noteText.trim()) return;
    updatePatient(selected.id, (p) => ({
      ...p,
      notas: [
        ...p.notas,
        { id: nextMsgId(), tipo: 'Nota', text: noteText.trim(), t: nowTime() },
      ],
    }));
    if (selected.key === 'solicitacoes') onSignalPractice('d3_1');
    if (selected.key === 'geral') onSignalPractice('d1_0');
    setNoteText('');
    onToast('Nota interna registrada no atendimento.');
  };

  const handleMarkResolved = () => {
    if (!selected || isConversationClosed(selected.atend)) return;
    if (selected.opCount === 0) {
      onToast('Conduza toda a conversa com o paciente antes de encerrar o atendimento.');
      return;
    }
    const lastChatMsg = [...selected.msgs].reverse().find((m) => m.from !== 'evt');
    if (lastChatMsg?.from === 'pac') {
      onToast(
        'Envie sua mensagem final de encerramento para o paciente antes de concluir (a última mensagem deve ser sua).'
      );
      return;
    }
    const resCheck = hasSubstantiveResolutionForCase(selected);
    if (!resCheck.resolved) {
      onToast(resCheck.reason);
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

  const handleReopen = () => {
    if (!selected) return;
    updatePatient(selected.id, (p) => ({
      ...p,
      atend: 'Em Atendimento',
      msgs: [
        ...p.msgs,
        { id: nextMsgId(), from: 'evt', text: 'Conversa reaberta pela colaboradora.', t: nowTime() },
      ],
    }));
    onToast('Atendimento reaberto.');
  };

  const handleForwardResource = (text: string, label: string) => {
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
      opCount: selected.opCount + 1,
      msgs: [...selected.msgs, newMsg],
    };
    updatePatient(selected.id, () => nextCase);
    onToast(`${label} encaminhado no chat.`);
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
    });
    onSignalPractice(isNew ? 'd1_1' : 'd1_2');
    onToast(
      isNew
        ? `Consulta agendada para ${payload.dataBr} às ${payload.hora}.`
        : `Consulta reagendada para ${payload.dataBr} às ${payload.hora}.`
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

  const handleRaiseGrade = async () => {
    if (!selected || !isAdmin || gradingLoading) return;
    const hasReply = getCollaboratorOpMessages(selected.msgs).length > 0;
    if (!hasReply) {
      onToast('Responda ao atendimento antes de levantar a nota (avaliamos somente os chats respondidos).');
      return;
    }
    setGradingLoading(true);
    try {
      const res = aiConfigured
        ? await evaluateSimulationCaseWithAI(
            selected,
            evaluatorName || activeCollaborator,
            activeCollaborator,
            cfg.roteiroCustom
          )
        : evaluateSimulationCase(
            selected,
            evaluatorName || activeCollaborator,
            activeCollaborator
          );
      const speedLabel = formatResponseTime(res.avgResponseSec);
      const finalLabel = formatResponseTime(res.resolutionTimeSec);
      const summaryLines = [
        `Nota: ${res.score}/100 (${res.approved ? 'Aprovado no caso' : 'Precisa ajustar'}) · Resp. média: ${speedLabel} · Finalização: ${finalLabel}`,
        ...res.criteria.map((c) => `• ${c.label}: ${c.earned}/${c.max} — ${c.detail}`),
      ];
      setEvalFeedback(summaryLines.join('\n'));
      onEvaluateSimulation?.(res);
      onCaseEvaluated(res.approved);
      onToast(`Nota levantada: ${res.score}/100 (${activeCollaborator}).`);
    } finally {
      setGradingLoading(false);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-[rgba(6,20,12,0.52)] flex justify-end"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Simulador Rápido ClickCannabis"
    >
      <aside className="bg-[var(--surface)] w-full max-w-[680px] h-full flex flex-col shadow-2xl border-l border-[var(--line)]">
        {/* Header */}
        <div className="px-4 py-3 border-b border-[var(--line)] flex items-center justify-between gap-3 bg-[var(--surface)]">
          <div className="flex items-center gap-3 min-w-0">
            <ClickCannabisLogo compact />
            <div className="h-5 w-px bg-[var(--line)]" />
            <div className="min-w-0">
              <strong className="text-sm font-bold block truncate">
                Simulador Rápido · {activeCollaborator}
              </strong>
              <span className="text-[11px] text-[var(--muted)] block truncate">
                Pratique sem sair desta tela · Atalhos com /
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {selected && onResetSingleSim && (
              <button
                type="button"
                onClick={() => {
                  setEvalFeedback(null);
                  onResetSingleSim(selected.id);
                }}
                title="Resetar apenas este chat"
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-2.5 py-1.5 text-xs font-semibold text-[var(--danger)] hover:border-[var(--danger)] whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Resetar chat
              </button>
            )}
            {onResetSim && (
              <button
                type="button"
                onClick={() => {
                  setEvalFeedback(null);
                  onResetSim();
                }}
                title="Resetar todas as simulações"
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-2.5 py-1.5 text-xs font-semibold text-[var(--muted)] hover:text-[var(--danger)] hover:border-[var(--danger)] whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Resetar tudo
              </button>
            )}
            {selected && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenFullSimulator(selected.key, selected.id);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-2.5 py-1.5 text-xs font-semibold hover:border-[var(--accent)] whitespace-nowrap"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                Tela cheia
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar simulador rápido"
              className="h-8 w-8 rounded-lg border border-[var(--line)] grid place-items-center hover:border-[var(--accent)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Status bar */}
        <div className="px-4 py-2 bg-[var(--surface-2)] border-b border-[var(--line)] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <Award className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
            <span className="truncate">
              <strong className="text-[var(--ink)]">{summary.currentStageLabel}</strong>
            </span>
          </div>
          <span className="font-mono-num font-bold text-[var(--accent)] shrink-0">
            {summary.completedStages}/{summary.totalStages} provas · {summary.practicesDone}/
            {summary.totalPractices} práticas
          </span>
        </div>

        {/* Selectors */}
        <div className="px-4 py-2.5 border-b border-[var(--line)] flex flex-wrap items-center gap-2 bg-[var(--surface)]">
          <select
            value={deptKeyState}
            onChange={(e) => {
              const nextKey = e.target.value;
              if (nextKey === 'reciclagem_hard' && !reciclagemUnlocked) {
                onToast(
                  'Simulados Difíceis bloqueados com cadeado. Aguarde a liberação pela Administração.'
                );
                return;
              }
              setDeptKeyState(nextKey);
              const first = accessiblePatients.find((p) => p.key === nextKey);
              if (first) setPatientId(first.id);
              setEvalFeedback(null);
            }}
            aria-label="Subsetor do simulador rápido"
            className="rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-2.5 py-1.5 text-xs font-semibold text-[var(--ink)]"
          >
            {TRAIN_DEPTS.filter((d) => d.key !== 'solicitacoes').map((d) => {
              const isLockedDept = d.key === 'reciclagem_hard' && !reciclagemUnlocked;
              return (
                <option key={d.key} value={d.key} disabled={isLockedDept}>
                  {isLockedDept ? `🔒 ${d.nome} (Bloqueado)` : d.nome}
                </option>
              );
            })}
          </select>

          {!reciclagemUnlocked && (
            <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/35 bg-amber-500/10 px-2 py-1 text-[10px] font-bold text-amber-700 dark:text-amber-300 shrink-0">
              <Lock className="h-3 w-3" />
              Reciclagem bloqueada
            </span>
          )}

          <select
            value={selected?.id || ''}
            onChange={(e) => {
              setPatientId(e.target.value);
              setEvalFeedback(null);
            }}
            aria-label="Caso simulado"
            className="flex-1 min-w-[180px] rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink)]"
          >
            {deptPatients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.origem === 'Reclame Aqui'
                  ? '[Reclame Aqui] '
                  : p.critico
                    ? '[Crítico] '
                    : ''}
                {p.nome} · {p.hora} ({p.atend})
              </option>
            ))}
          </select>

          <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap">
            <BookOpen className="h-3 w-3" />
            Roteiro Padrão
          </span>
        </div>

        {selected ? (
          <>
            {/* Patient Strip */}
            <div className="px-4 py-2 border-b border-[var(--line)] flex flex-wrap items-center justify-between gap-2 text-xs bg-[var(--surface)]">
              <div className="flex items-center gap-2 min-w-0">
                <div className="h-7 w-7 rounded-full bg-[var(--sunk)] text-[var(--accent)] font-bold text-[11px] grid place-items-center shrink-0">
                  {initials(selected.nome)}
                </div>
                <div className="min-w-0">
                  <strong className="truncate block">{selected.nome}</strong>
                  <span className="text-[11px] text-[var(--muted)] truncate block">
                    {selected.sc.desc}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                {selected.origem === 'Reclame Aqui' && (
                  <span className="rounded-full px-2 py-0.5 text-[10px] font-bold bg-rose-500/15 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300 border border-rose-500/30">
                    Reclame Aqui
                  </span>
                )}
                {selected.critico && selected.origem !== 'Reclame Aqui' && (
                  <span className="rounded-full px-2 py-0.5 text-[10px] font-bold bg-orange-500/15 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300 border border-orange-500/30">
                    Caso Crítico
                  </span>
                )}
                {selected.nivel === 'Avançado (Reciclagem)' && (
                  <span className="rounded-full px-2 py-0.5 text-[10px] font-bold bg-amber-500/15 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300 border border-amber-500/30">
                    Difícil
                  </span>
                )}
                <StatusBadge tone={getConsultationTone(selected.status)}>
                  {selected.status}
                </StatusBadge>
                <button
                  type="button"
                  onClick={() => {
                    setNegOpen(true);
                    if (selected.key === 'geral') onSignalPractice('d1_0');
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] px-2 py-1 text-[11px] font-semibold hover:border-[var(--accent)] whitespace-nowrap"
                >
                  <FolderOpen className="h-3 w-3" />
                  Negociação
                </button>
                {!isConversationClosed(selected.atend) && (
                  <button
                    type="button"
                    onClick={handleMarkResolved}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] px-2.5 py-1 text-[11px] font-semibold hover:brightness-95 whitespace-nowrap"
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    Concluir
                  </button>
                )}
                {isAdmin && (
                  <button
                    type="button"
                    disabled={gradingLoading}
                    onClick={() => void handleRaiseGrade()}
                    className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent)] text-[var(--accent)] px-2.5 py-1 text-[11px] font-semibold hover:brightness-95 whitespace-nowrap disabled:opacity-60"
                  >
                    <Award className="h-3 w-3" />
                    {gradingLoading ? 'Avaliando...' : 'Levantar nota'}
                  </button>
                )}
              </div>
            </div>

            {!selected.isMed && (
              <div className="px-4 py-1.5 border-b border-[var(--line)] bg-[var(--surface-2)] flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="text-[var(--muted)] font-semibold mr-1">Encaminhar:</span>
                <button
                  type="button"
                  onClick={() => {
                    const l = buildConsultationLinks(selected.proc);
                    handleForwardResource(
                      `Olá, ${selected.first}! Segue o link da sua consulta com ${selected.medico} (${selected.data.replaceAll('-', '/')} às ${selected.hora}):\n${l.consulta}`,
                      'Link de consulta'
                    );
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--line)] bg-[var(--surface)] px-2 py-1 font-semibold hover:border-[var(--accent)]"
                >
                  <Link2 className="h-3 w-3 text-[var(--accent)]" />
                  Link consulta
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const l = buildConsultationLinks(selected.proc);
                    handleForwardResource(
                      `Olá, ${selected.first}! Segue o link de convidado para a consulta de ${selected.data.replaceAll('-', '/')} às ${selected.hora}:\n${l.convidado}`,
                      'Link de convidado'
                    );
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--line)] bg-[var(--surface)] px-2 py-1 font-semibold hover:border-[var(--accent)]"
                >
                  <Users className="h-3 w-3 text-[var(--accent)]" />
                  Link convidado
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const l = buildConsultationLinks(selected.proc);
                    handleForwardResource(
                      `Olá, ${selected.first}! Seguem as Notas Fiscais da sua consulta com ${selected.medico} (Total R$ 50,00):\n• NF Médico (${l.nfMedicoNumero} · R$ 45,00): ${l.nfMedicoLink}\n• NF ClickCannabis (${l.nfClickNumero} · R$ 5,00): ${l.nfClickLink}`,
                      'Nota fiscal'
                    );
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--line)] bg-[var(--surface)] px-2 py-1 font-semibold hover:border-[var(--accent)]"
                >
                  <Receipt className="h-3 w-3 text-[var(--accent)]" />
                  Nota fiscal
                </button>
              </div>
            )}

            {isAdmin && evalFeedback && (
              <div className="px-4 py-2.5 bg-[var(--accent-soft)]/75 text-[var(--ink)] border-b border-[var(--line)] text-xs flex items-start justify-between gap-3">
                <div className="whitespace-pre-wrap leading-relaxed">{evalFeedback}</div>
                <button
                  type="button"
                  onClick={() => setEvalFeedback(null)}
                  aria-label="Fechar levantamento de nota"
                  className="text-[var(--muted)] hover:text-[var(--ink)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* Chat history */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-[var(--surface-2)]">
              {selected.msgs.map((m) => {
                if (m.from === 'evt') {
                  return (
                    <div
                      key={m.id}
                      className="mx-auto w-fit max-w-full rounded-full bg-[var(--sunk)] px-3 py-1 text-[11px] font-semibold text-[var(--muted)] text-center"
                    >
                      {m.text}
                    </div>
                  );
                }
                if (m.from === 'sys' || m.from === 'api') {
                  return (
                    <div
                      key={m.id}
                      className="ml-auto max-w-[85%] rounded-xl border border-[var(--line)] bg-[var(--bubble-sys)] p-2.5 text-xs space-y-1"
                    >
                      <span className="text-[10px] font-bold uppercase text-[var(--muted)] block">
                        Sistema · {m.d || getTodayMeta().todaySl} {m.t}
                      </span>
                      <div className="whitespace-pre-wrap">{m.text}</div>
                    </div>
                  );
                }
                const isIn = m.from === 'pac';
                return (
                  <div
                    key={m.id}
                    className={`flex flex-col max-w-[80%] gap-0.5 ${
                      isIn ? 'self-start items-start' : 'ml-auto self-end items-end'
                    }`}
                  >
                    {m.label && (
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--accent)]">
                        {m.label}
                      </span>
                    )}
                    <div
                      className={`rounded-xl px-3 py-2 text-xs whitespace-pre-wrap ${
                        isIn
                          ? 'bg-[var(--bubble-in)] border border-[var(--line)]'
                          : 'bg-[var(--bubble-out)]'
                      }`}
                    >
                      {m.text}
                    </div>
                    <span className="text-[10px] text-[var(--muted)] font-mono-num">
                      {m.t}
                      {m.from === 'op' ? ' · você' : ''}
                    </span>
                  </div>
                );
              })}

              {selected.typing && (
                <p className="text-xs italic text-[var(--muted)]">
                  {selected.isMed ? selected.nome : selected.first} está digitando...
                </p>
              )}
              <div ref={msgsEndRef} />
            </div>

            {/* Quick Note bar */}
            <div className="px-3 py-2 border-t border-[var(--line)] bg-[var(--surface-2)] flex items-center gap-2">
              <input
                type="text"
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleQuickNote();
                  }
                }}
                placeholder={`Registrar nota interna (${selected.notas.length} salvas)...`}
                className="flex-1 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs focus:outline-none focus:border-[var(--accent)]"
              />
              <button
                type="button"
                onClick={handleQuickNote}
                className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-semibold hover:border-[var(--accent)] whitespace-nowrap"
              >
                + Nota
              </button>
            </div>

            {isConversationClosed(selected.atend) ? (
              <div className="p-3 border-t border-[var(--line)] bg-[var(--surface-2)] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <Lock className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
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
                      className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent)] text-[var(--accent)] px-2.5 py-1 text-xs font-semibold whitespace-nowrap disabled:opacity-60"
                    >
                      <Award className="h-3 w-3" />
                      {gradingLoading ? 'Avaliando...' : 'Levantar nota'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleReopen}
                    className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 text-xs font-semibold hover:border-[var(--accent)] whitespace-nowrap"
                  >
                    Reabrir
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-3 border-t border-[var(--line)] bg-[var(--surface)] relative flex items-end gap-2">
                {showSuggestions && matchingShortcuts.length > 0 && (
                  <div className="absolute left-3 right-3 bottom-full mb-1 rounded-xl border border-[var(--line)] bg-[var(--surface)] shadow-xl max-h-52 overflow-y-auto z-20 divide-y divide-[var(--line)]">
                    {matchingShortcuts.map((a, idx) => (
                      <button
                        key={a.cmd}
                        type="button"
                        onClick={() => setComposer(a.cmd)}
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

                <textarea
                  rows={2}
                  value={composer}
                  onChange={(e) => {
                    setComposer(e.target.value);
                    setSuggIdx(0);
                  }}
                  onKeyDown={(e) => {
                    if (showSuggestions && matchingShortcuts.length > 0) {
                      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                        e.preventDefault();
                        setSuggIdx(
                          (prev) =>
                            (prev + (e.key === 'ArrowDown' ? 1 : -1) + matchingShortcuts.length) %
                            matchingShortcuts.length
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
                    }
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                  placeholder="Responda ou digite / para escolher um atalho..."
                  className="flex-1 rounded-xl border border-[var(--line)] bg-[var(--surface-2)] px-3 py-2 text-xs resize-none focus:outline-none focus:border-[var(--accent)]"
                />
                <button
                  type="button"
                  onClick={handleSend}
                  aria-label="Enviar mensagem"
                  className="h-10 w-10 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] grid place-items-center shrink-0 hover:brightness-105"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="p-8 text-center text-sm text-[var(--muted)] space-y-2">
            {deptKeyState === 'reciclagem_hard' && !reciclagemUnlocked ? (
              <>
                <Lock className="h-6 w-6 mx-auto text-amber-600" />
                <p className="font-semibold text-[var(--ink)]">
                  Simulados Difíceis bloqueados com cadeado
                </p>
                <p className="text-xs">
                  Apenas a Administração pode liberar a Reciclagem e os casos difíceis para este perfil.
                </p>
              </>
            ) : (
              'Nenhum atendimento disponível para simulação.'
            )}
          </div>
        )}
      </aside>

      {negOpen && selected && (
        <NegotiationModal
          key={selected.id}
          patient={selected}
          onClose={() => setNegOpen(false)}
          onToast={onToast}
          onStartCall={onStartCall}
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
    </div>
  );
}
