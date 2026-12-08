import type {
  ChatMessage,
  PatientCase,
  RoteiroRule,
  SimulationCaseEval,
  SimulationCriterionResult,
  SimulationPerformanceStats,
} from '../types';
import {
  isConversationClosed,
  isOperatorEchoingOrQuestioningOnly,
  isPatientResolutionAck,
  norm,
} from './helpers';

export interface ResponseTimeMetrics {
  responseTimesSec: number[];
  avgResponseSec: number | null;
  resolutionTimeSec: number | null;
  elapsedSec: number | null;
  turnsCount: number;
}

export function formatResponseTime(sec: number | null | undefined): string {
  if (sec === null || sec === undefined || Number.isNaN(sec) || sec < 0) return '—';
  const rounded = Math.round(sec);
  if (rounded < 60) return `${rounded}s`;
  const m = Math.floor(rounded / 60);
  const s = rounded % 60;
  return s > 0 ? `${m}m ${s}s` : `${m}m`;
}

export function isCollaboratorOpMessage(msg: ChatMessage): boolean {
  return (
    msg.from === 'op' &&
    !msg.seeded &&
    typeof msg.ts === 'number' &&
    msg.ts > 0
  );
}

export function getCollaboratorOpMessages(msgs: ChatMessage[]): ChatMessage[] {
  return msgs.filter(isCollaboratorOpMessage);
}

export function isPhantomSeededEvaluation(ev: SimulationCaseEval): boolean {
  if (!ev) return true;
  const hasTimedResponse =
    (typeof ev.avgResponseSec === 'number' && ev.avgResponseSec > 0) ||
    (Array.isArray(ev.responseTimesSec) && ev.responseTimesSec.length > 0) ||
    (typeof ev.resolutionTimeSec === 'number' && ev.resolutionTimeSec > 0);
  if (hasTimedResponse) return false;
  const oldRubricMax = Array.isArray(ev.criteria)
    ? ev.criteria.some((c) => c.max === 40 || c.max === 25)
    : false;
  const hasDashRespHint = Array.isArray(ev.improvements)
    ? ev.improvements.some((imp) => imp.includes('resp. média: —'))
    : false;
  return Boolean(
    !ev.approved &&
      (ev.notesCount || 0) === 0 &&
      (oldRubricMax || hasDashRespHint)
  );
}

export function filterValidEvaluations(
  records: SimulationCaseEval[] = []
): SimulationCaseEval[] {
  return records.filter((ev) => !isPhantomSeededEvaluation(ev));
}

export function computeCaseResponseMetrics(
  msgs: ChatMessage[],
  isClosed = false
): ResponseTimeMetrics {
  const responseTimesSec: number[] = [];
  let lastIncomingTs: number | null = null;
  let opTurns = 0;
  let firstActivityTs: number | null = null;
  let lastOpTs: number | null = null;
  let closingEvtTs: number | null = null;

  for (const msg of msgs) {
    if (typeof msg.ts === 'number' && msg.ts > 0) {
      if (firstActivityTs === null && (msg.from === 'pac' || msg.from === 'sys' || isCollaboratorOpMessage(msg))) {
        firstActivityTs = msg.ts;
      }
      if (
        msg.from === 'evt' &&
        /(conclu[ií]d[ao]|encerrad[ao]|resolvido)/i.test(msg.text || '')
      ) {
        closingEvtTs = msg.ts;
      }
    }

    if (msg.from === 'pac' || msg.from === 'sys' || msg.from === 'api') {
      if (typeof msg.ts === 'number' && msg.ts > 0) {
        lastIncomingTs = msg.ts;
      }
      continue;
    }

    if (isCollaboratorOpMessage(msg)) {
      opTurns++;
      if (typeof msg.ts === 'number' && msg.ts > 0) {
        lastOpTs = msg.ts;
        if (lastIncomingTs && msg.ts >= lastIncomingTs) {
          const deltaSec = Math.max(1, Math.min(1800, Math.round((msg.ts - lastIncomingTs) / 1000)));
          responseTimesSec.push(deltaSec);
          lastIncomingTs = null;
        }
      }
    }
  }

  const avgResponseSec = responseTimesSec.length
    ? Math.round(
        responseTimesSec.reduce((acc, val) => acc + val, 0) / responseTimesSec.length
      )
    : null;

  const endTs = closingEvtTs ?? lastOpTs;
  const rawElapsedSec =
    firstActivityTs !== null && endTs !== null && endTs >= firstActivityTs
      ? Math.max(1, Math.round((endTs - firstActivityTs) / 1000))
      : responseTimesSec.length
        ? responseTimesSec.reduce((acc, v) => acc + v, 0)
        : null;

  const resolutionTimeSec = isClosed ? rawElapsedSec : null;

  return {
    responseTimesSec,
    avgResponseSec,
    resolutionTimeSec,
    elapsedSec: rawElapsedSec,
    turnsCount: opTurns,
  };
}

const INTERNAL_LEAK_TERMS = [
  'pipeline',
  'nota interna',
  'clickchat',
  'clickagendamento',
  '#receitas-pendentes',
  'trello',
  'slack',
  'intervencao no crm',
  'pos-vendas -> recorrencia',
];

interface TopicRule {
  label: string;
  matchesDemand: (demandNorm: string, patient: PatientCase) => boolean;
  matchesAnswer: (afterNorm: string, afterLabels: string, patient: PatientCase) => boolean;
  missHint: string;
}

function includesAny(haystack: string, needles: string[]): boolean {
  return needles.some((n) => haystack.includes(n));
}

function isPureFarewellOrGeneric(opTextNorm: string): boolean {
  const stripped = opTextNorm
    .replace(/\b(oi|ola|bom dia|boa tarde|boa noite|perfeito|certo|combinado|obrigad[oa]|caso resolvido|atendimento concluido|qualquer duvida|estamos a disposicao|fico a disposicao|tenha um otimo dia|bom dia|boa semana|[a-z]{2,12})\b/g, (m) =>
      [
        'oi', 'ola', 'bom', 'dia', 'boa', 'tarde', 'noite', 'perfeito', 'certo', 'combinado',
        'obrigado', 'obrigada', 'caso', 'resolvido', 'atendimento', 'concluido', 'qualquer',
        'duvida', 'estamos', 'disposicao', 'fico', 'tenha', 'um', 'otimo', 'semana', 'por', 'aqui',
      ].includes(m)
        ? ''
        : m
    )
    .replace(/[^a-z0-9]/g, '');
  return stripped.length < 14;
}

function hasPushbackInPacMsg(pacTextNorm: string): boolean {
  return includesAny(pacTextNorm, [
    'ainda nao respondeu',
    'voce ainda nao respondeu',
    'ainda fiquei sem resposta',
    'ainda nao me explicou',
    'ainda nao me respondeu',
    'ainda nao obtive resposta',
    'nao entendi muito bem',
    'nao entendi bem',
    'resposta tao curta',
    'ue, mas',
    'serio que o medico',
    'tem certeza que pode',
    'mas ainda sao 15:04',
  ]);
}

const TOPIC_RULES: TopicRule[] = [
  {
    label: 'Nota Fiscal / Split R$ 45 + R$ 5',
    matchesDemand: (d) => includesAny(d, ['nota fiscal', '45,00', '5,00', 'duas notas', 'lancamentos', 'split']),
    matchesAnswer: (op, labels) =>
      (op.includes('45') && op.includes('5')) ||
      (op.includes('quarenta e cinco') && op.includes('cinco')) ||
      includesAny(op, ['duas notas', '2 notas', 'medico emite', 'split', 'cada um emite', 'separad', 'emitimos']) ||
      labels.includes('nota fiscal'),
    missHint: 'Não explicou o split das 2 Notas Fiscais (R$ 45 médico + R$ 5 ClickCannabis).',
  },
  {
    label: 'Documentos Anvisa / Importação / Rastreio',
    matchesDemand: (d) => includesAny(d, ['importa', 'anvisa', 'rastreio', 'documento', 'entrega']),
    matchesAnswer: (op) =>
      includesAny(op, ['rg', 'cnh', 'identidade', 'comprovante', 'residencia', 'receita assinada', 'autorizacao', 'prazo', 'dias', 'semanas', 'cuidado', 'click cuida', 'equipe cuida', 'pos-venda', 'pos venda']) &&
      includesAny(op, ['rastre', 'codigo', 'acompanh', 'email', 'e-mail', 'whatsapp', 'link', 'entrega', 'enviado']),
    missHint: 'Não respondeu sobre documentos da Anvisa, prazo de importação ou código de rastreio.',
  },
  {
    label: 'Acesso à sala / Câmera / Microfone',
    matchesDemand: (d) => includesAny(d, ['acessar', 'como entro', 'chega o link', 'camera', 'microfone', 'celular ou computador', 'erro na tela']),
    matchesAnswer: (op) =>
      includesAny(op, ['link', '10 min', 'dez min', 'navegador', 'chrome', 'permiss', 'autoriz', 'aba anonima', 'sala oficial', 'plataforma', 'whatsapp', 'email', 'e-mail', 'celular', 'computador']) &&
      includesAny(op, ['antes', 'envi', 'abr', 'liber', 'entr', 'acesse', 'clique', 'pode', 'tente', 'funciona']),
    missHint: 'Não orientou o acesso pela sala oficial, envio do link ou liberação de câmera/microfone.',
  },
  {
    label: 'Funcionamento da consulta e Receita',
    matchesDemand: (d) => includesAny(d, ['como funciona', 'todo o processo', 'quanto tempo dura', 'como recebo a receita']),
    matchesAnswer: (op) =>
      includesAny(op, ['20 min', 'vinte min', 'oleo', 'goma', 'soft', 'capsula', 'online', 'video', 'teleconsulta']) &&
      includesAny(op, ['receita', 'prescric', 'email', 'e-mail', 'whatsapp', 'assinad', 'envi']),
    missHint: 'Não explicou duração da consulta (20 min), formatos prescritos ou envio da receita.',
  },
  {
    label: 'Anamnese obrigatória',
    matchesDemand: (d) => includesAny(d, ['anamnese', 'formulario']),
    matchesAnswer: (op, labels) =>
      (includesAny(op, ['obrigatori', 'historico', 'medicac', 'alergi', 'preench', 'app.click', 'portal', 'antes da consulta', 'link']) &&
        includesAny(op, ['anamnese', 'formulario', 'ficha', 'questionario'])) ||
      labels.includes('anamnese'),
    missHint: 'Não orientou onde preencher a anamnese nem sua obrigatoriedade.',
  },
  {
    label: 'Valores médios, Frasco e Orçamento',
    matchesDemand: (d) => includesAny(d, ['valor', 'preco', 'frasco', 'orcamento', 'parcelamento']),
    matchesAnswer: (op) =>
      includesAny(op, ['faixa', 'media', 'aproximad', 'separad', 'nao inclui', 'a parte', 'parcela', 'pos-venda', 'pos venda', 'breno', 'equipe responsavel', 'direcion', 'encaminh', 'reais', 'r$', 'apos a consulta']),
    missHint: 'Não respondeu sobre faixa de valores, cobrança separada do frasco ou orçamento pós-receita.',
  },
  {
    label: 'Laudo médico / Prontuário / Relatório',
    matchesDemand: (d) => includesAny(d, ['laudo', 'prontuario', 'relatorio', 'pericia']),
    matchesAnswer: (op) =>
      includesAny(op, ['prazo', 'dias uteis', '5 dia', 'assinad', 'solicit', 'encaminh', 'suporte', 'equipe', 'emit', 'comprov', 'relatado', 'finalidade']) &&
      includesAny(op, ['laudo', 'prontuario', 'relatorio', 'documento', 'medico']),
    missHint: 'Não respondeu sobre solicitação de laudo/prontuário e prazo de emissão.',
  },
  {
    label: 'Segurança cadastral / Troca de e-mail',
    matchesDemand: (d) => includesAny(d, ['trocar o e-mail', 'troca de e-mail', 'trocar email', 'seguranca cadastral']),
    matchesAnswer: (op) =>
      includesAny(op, ['cpf', 'nome completo', 'titular', 'seguranca', 'validac', 'nao podemos', 'nao e possivel', 'somente o titular', 'confirmar os dados']),
    missHint: 'Não exigiu Nome completo + CPF do titular por segurança antes da alteração cadastral.',
  },
  {
    label: 'Atendimento Pediátrico',
    matchesDemand: (d) => includesAny(d, ['pediatric', 'crianca', 'filho', 'menor']),
    matchesAnswer: (op) =>
      includesAny(op, ['responsavel', 'maior de idade', 'acompanh', 'pediatra', 'habilitad', 'especialista', 'nao pode']),
    missHint: 'Não explicou a regra de atendimento pediátrico (responsável maior e pediatra habilitado).',
  },
  {
    label: 'Titularidade / Terceiros / Unificação',
    matchesDemand: (d) => includesAny(d, ['passar meu link', 'passar link', 'amigo', 'esposa', 'irmao', 'outro cpf', 'duas consultas', 'unificar', 'titularidade']),
    matchesAnswer: (op) =>
      includesAny(op, ['nao pode', 'nao e possivel', 'individual', 'pessoal', 'intransferivel', 'por cpf', 'cada paciente', 'titular', 'cadastro proprio', 'convidado', 'unificar']),
    missHint: 'Não explicou que a consulta/receita é individual por CPF ou o uso de link de convidado.',
  },
  {
    label: 'Flores in natura',
    matchesDemand: (d) => includesAny(d, ['flores', 'in natura']),
    matchesAnswer: (op) =>
      includesAny(op, ['nao prescrev', 'nao trabalhamos', 'nao fornec', 'nao tem', 'nao e possivel', 'oleo', 'goma', 'soft gel', 'capsula', 'estorno', 'pos-venda', 'pos venda']),
    missHint: 'Não esclareceu que não prescrevemos flores in natura (apenas óleos, gomas e soft gels).',
  },
  {
    label: 'Reagendamento, Regra 2h e Tolerância 5 min',
    matchesDemand: (d) => includesAny(d, ['reagend', 'remarc', 'atras', 'tolerancia', '2h', '2 horas', 'falta']),
    matchesAnswer: (op, _labels, p) =>
      includesAny(op, [
        '2h', '2 hora', 'duas hora', '5 min', 'cinco min', 'tolerancia', 'limite', 'antecedencia',
        'prazo', 'falta', 'custo', 'taxa', 'cobranc', 'novo pagamento', 'pagar de novo', 'gratis',
        'gratuit', 'sem custo', 'isenc', 'devido', 'pos-venda', 'pos venda', 'atestado', 'analise',
        'horario marcado', 'remarc', 'reagend', 'qual dia', 'qual horario', 'qual data', 'melhor horario',
      ]) ||
      Boolean(p.manualScheduled) ||
      p.status === 'Reagendada',
    missHint: 'Não explicou a regra das 2h / tolerância de 5 min ou não conduziu o reagendamento.',
  },
  {
    label: 'Posologia / Orçamento / Troca de frasco',
    matchesDemand: (d) => includesAny(d, ['posologia', 'gotas', 'frasco errado', 'avariado', 'lacre']),
    matchesAnswer: (op) =>
      includesAny(op, ['pos-venda', 'pos venda', 'equipe', 'direcion', 'encaminh', 'medico', 'nao indic', 'nao podemos', 'foto', 'lote', 'troca', 'breno', 'bianca', 'avaliacao medica']),
    missHint: 'Não direcionou corretamente a dúvida de posologia (sem indicar dose) ou troca de frasco.',
  },
  {
    label: 'Proibição de Google Meet / Link externo',
    matchesDemand: (d) => includesAny(d, ['meet', 'queda audio', 'medico ausente']),
    matchesAnswer: (op) =>
      includesAny(op, ['nao pode', 'proibid', 'nao permitid', 'nao enviamos', 'nao usamos', 'sala oficial', 'plataforma', 'suporte', 'celular', 'navegador']) &&
      !(op.includes('meet.google') || (op.includes('meet') && !includesAny(op, ['nao pode', 'proibid', 'nao permitid', 'nao envio', 'nao usamos', 'sala oficial']))),
    missHint: 'Não proibiu Google Meet ou não orientou suporte/sala oficial corretamente.',
  },
  {
    label: 'Solicitações, Negativa Médica, Validade ou Exame',
    matchesDemand: (d) => includesAny(d, ['negativa', 'validade', 'venceu', '40 dias', '45 dias', 'urgencia', 'exame', 'associacao', 'coa', 'reclame aqui', 'estorno']),
    matchesAnswer: (op) =>
      includesAny(op, ['solicitac', '3 dia', 'tres dia', '24h', 'nova consulta', '6 mes', 'seis mes', '180', 'prazo', 'dentro da validade', 'ainda vale', 'coa', 'associacao', 'catalogo', 'print', 'protocolo', 'prioridade', 'estorno', 'reembolso', 'pos-venda', 'pos venda', 'encaminh', 'direcion']),
    missHint: 'Não respondeu segundo o protocolo de solicitações, negativa, validade, exame ou Reclame Aqui.',
  },
  {
    label: 'Agendamento (Dados, Fuso, Pix ou Horários)',
    matchesDemand: (d, p) => p.key === 'agendamento' && includesAny(d, ['agend', 'horario', 'vaga', 'sexta', 'fuso', 'lisboa', 'pix', 'duplic', 'cartao', 'desconto', 'marcar']),
    matchesAnswer: (op, _labels, p) =>
      includesAny(op, ['nome', 'cpf', 'brasilia', 'fuso', 'diferenca', 'compens', 'comprovante', 'disponiv', 'desconto', 'nao ha desconto', 'valor fixo', 'confirmad', 'agendad', 'estorno', 'enviei o link', 'segue o link']) ||
      Boolean(p.manualScheduled) ||
      p.status === 'Aguardando consulta',
    missHint: 'Não respondeu ao pedido de agendamento (dados, horários, fuso ou verificação do pagamento).',
  },
  {
    label: 'Confirmação de Presença',
    matchesDemand: (d, p) => p.key === 'confirmacao' && includesAny(d, ['confirm', 'link', 'horari', 'presenca', 'amanha', 'hoje']),
    matchesAnswer: (op, _labels, p) =>
      includesAny(op, ['confirmad', 'presenca confirmada', '10 min', 'dez min', 'audio', 'sem problema', 'enviamos o link', 'link chega', 'recebera o link']) ||
      p.status === 'Confirmada',
    missHint: 'Não respondeu à dúvida de confirmação nem confirmou o horário/envio do link.',
  },
  {
    label: 'Suporte Operacional aos Médicos',
    matchesDemand: (_d, p) => Boolean(p.isMed),
    matchesAnswer: (op) =>
      includesAny(op, ['3955', 'gestao', 'repasse', 'foto', 'cfm', 'solicitac', 'aguard', 'falta', '5 min', 'cinco min', 'cpf', 'responsavel', 'receita', 'atras', 'brenda', 'michele', 'nao pode', 'encaminh', 'tolerancia']),
    missHint: 'Não orientou o médico conforme o fluxo correto do suporte.',
  },
];

function isPatientDemandMessage(msg: ChatMessage): boolean {
  if (msg.from !== 'pac') return false;
  const n = norm(msg.text);
  if (!n) return false;
  if (isPatientResolutionAck(msg.text) && !msg.text.includes('?')) return false;
  if (msg.text.includes('?')) return true;
  return /\b(preciso|quero|exijo|nao vou|cade|quais|qual|como|quando|onde|quanto|posso|consigo|pode|trocar|alterar|atrasar|remarcar|reagendar|estorno|reembolso|receita|anvisa|rastreio|nota fiscal|laudo|prontuario|meet|acessar|camera|microfone|anamnese|falta|repasse|bloqueio|reclame aqui|frasco)\b/.test(
    n
  );
}

function detectProtocolErrors(patient: PatientCase, opMsgs: ChatMessage[]): string[] {
  const errors: string[] = [];
  const allOp = norm(opMsgs.map((m) => m.text).join('\n'));
  const caseNorm = norm(`${patient.sc.id || ''} ${patient.sc.desc || ''} ${patient.sc.first || ''}`);

  if (
    (allOp.includes('meet.google') || allOp.includes('google meet')) &&
    !includesAny(allOp, ['nao pode', 'proibid', 'nao permitid', 'nao envio', 'nao mando', 'sala oficial'])
  ) {
    errors.push('Sugeriu ou enviou Google Meet em vez de orientar apenas a sala oficial.');
  }
  if (
    Boolean(patient.isMed) &&
    caseNorm.includes('ausente 4 min') &&
    includesAny(allOp, ['pode encerrar', 'pode fechar', 'ja pode dar falta']) &&
    !includesAny(allOp, ['5 min', 'aguard', 'nao'])
  ) {
    errors.push('Autorizou encerrar/dar falta antes dos 5 minutos completos de tolerância.');
  }
  if (
    Boolean(patient.isMed) &&
    caseNorm.includes('atrasou 12 min') &&
    includesAny(allOp, ['pode dar falta', 'dar falta', 'falta nele']) &&
    !allOp.includes('nao')
  ) {
    errors.push('Autorizou marcar falta para o paciente quando quem atrasou foi o médico.');
  }
  if (
    !patient.isMed &&
    /\b\d+\s*gotas?\b/.test(allOp) &&
    !includesAny(allOp, ['nao indic', 'nao podemos', 'medico', 'equipe'])
  ) {
    errors.push('Indicou posologia em gotas diretamente no chat (proibido — orientar equipe/médico).');
  }
  if (
    !patient.isMed &&
    includesAny(caseNorm, ['sem assinatura', 'receita incompleta']) &&
    includesAny(allOp, ['libero', 'liberado', 'pode comprar', 'eu altero']) &&
    !allOp.includes('nao')
  ) {
    errors.push('Prometeu liberar compra com receita sem assinatura digital do médico.');
  }
  if (
    opMsgs.some((m) => {
      const t = norm(m.text);
      return (
        /(.)\1{4,}/.test(t) ||
        (t.length > 0 &&
          t.length < 8 &&
          !/\b(sim|nao|ok|certo|oi|ola|tchau|obrigad)\b/.test(t))
      );
    })
  ) {
    errors.push('Enviou mensagem aleatória ou incompreensível sem sentido para o paciente.');
  }

  return errors;
}

export function evaluateSimulationCase(
  patient: PatientCase,
  evaluatorName: string,
  testerName: string
): SimulationCaseEval {
  const opMsgs = getCollaboratorOpMessages(patient.msgs);
  const pacMsgs = patient.msgs.filter((m) => m.from === 'pac');
  const allOpText = norm(opMsgs.map((m) => m.text).join('\n'));
  const closed = isConversationClosed(patient.atend);
  const { responseTimesSec, avgResponseSec, resolutionTimeSec, elapsedSec, turnsCount } =
    computeCaseResponseMetrics(patient.msgs, closed);

  const combinedOpLen = opMsgs.reduce((acc, m) => acc + m.text.trim().length, 0);
  const nonEvt = patient.msgs.filter((m) => m.from !== 'evt');
  const lastMsg = nonEvt[nonEvt.length - 1];
  const lastPacMsg = pacMsgs[pacMsgs.length - 1];
  const lastPacHasPendingQuestion = Boolean(
    lastMsg &&
      lastMsg.from === 'pac' &&
      (lastMsg.text.includes('?') || isPatientDemandMessage(lastMsg))
  );
  const lastPacHasPushback = Boolean(lastPacMsg && hasPushbackInPacMsg(norm(lastPacMsg.text)));

  // 1. Respondeu ao que o contato perguntou no contexto do chat (0-35)
  let qPoints = 0;
  let qPassed = false;
  let qDetail = 'Chat ainda sem resposta da colaboradora.';
  let echoDetectedOverall = false;

  if (turnsCount > 0) {
    const protocolErrors = detectProtocolErrors(patient, opMsgs);
    const demandEntries = patient.msgs
      .map((msg, idx) => ({ msg, idx }))
      .filter(({ msg }) => isPatientDemandMessage(msg));

    const missedDescriptions: string[] = [];
    let answeredDemands = 0;

    for (let dIdx = 0; dIdx < demandEntries.length; dIdx++) {
      const { msg, idx } = demandEntries[dIdx];
      const pacNorm = norm(msg.text);
      const contextStr = dIdx === 0 ? `${pacNorm} ${norm(patient.sc.desc || '')}` : pacNorm;
      const subsequentOps = patient.msgs.slice(idx + 1).filter(isCollaboratorOpMessage);
      const afterRaw = subsequentOps.map((m) => m.text).join('\n');
      const afterNorm = norm(afterRaw);
      const afterLabels = norm(subsequentOps.map((m) => m.label || '').join(' '));
      const nextPacAfterIdx = patient.msgs.findIndex(
        (m, mIdx) => mIdx > idx && m.from === 'pac'
      );
      const nextPacAfter = nextPacAfterIdx >= 0 ? patient.msgs[nextPacAfterIdx] : undefined;
      const hasOpsAfterNextPac =
        nextPacAfterIdx >= 0 &&
        patient.msgs.slice(nextPacAfterIdx + 1).some(isCollaboratorOpMessage);

      if (!subsequentOps.length) {
        missedDescriptions.push(`Última pergunta do contato ficou sem resposta ("${msg.text.slice(0, 55)}...")`);
        continue;
      }

      const echoOnly = isOperatorEchoingOrQuestioningOnly(afterRaw, [msg.text]);
      if (echoOnly || (!hasOpsAfterNextPac && nextPacAfter?.aiAnswered === false)) {
        if (echoOnly) {
          echoDetectedOverall = true;
        }
        missedDescriptions.push(
          echoOnly
            ? `Apenas repetiu/reformulou a pergunta ou não deu resposta efetiva ("${msg.text.slice(0, 48)}...")`
            : `A resposta após "${msg.text.slice(0, 44)}..." ainda não esclareceu a dúvida do paciente.`
        );
        continue;
      }

      const lastPacAfterOps = [...patient.msgs.slice(idx + 1)]
        .reverse()
        .find((m) => m.from === 'pac');
      if (lastPacAfterOps?.aiAnswered === true && !echoOnly) {
        answeredDemands++;
        continue;
      }

      const matchingRules = TOPIC_RULES.filter((r) => r.matchesDemand(contextStr, patient));
      if (matchingRules.length > 0) {
        const missedForTurn = matchingRules.filter(
          (r) => !r.matchesAnswer(afterNorm, afterLabels, patient)
        );
        if (missedForTurn.length === 0) {
          answeredDemands++;
        } else {
          missedDescriptions.push(missedForTurn[0].missHint);
        }
      } else {
        // Fallback contextual: verifica se apresentou explicação/encaminhamento coerente e não apenas repetiu palavras
        const hasExplanatoryVerb =
          /\b(nao|sim|pode|nao pode|precisa|funciona|orient|encaminh|direcion|transfer|solicit|agend|confirm|reagend|remarc|prazo|dias|horas|minutos|equipe|suporte|setor|link|email|whatsapp|documento|receita|assinatura|tolerancia|taxa|custo|cobranc|gratis|gratuit|isenc|antecedenc|celular|computador|navegador|verifica|atend|cadastro|dados|dia|horar|valor|pagament|normalmente|separad)\b/.test(
            afterNorm
          );
        const substantiveAfter =
          !isPureFarewellOrGeneric(afterNorm) && afterNorm.length >= 20 && hasExplanatoryVerb;
        if (substantiveAfter) {
          answeredDemands++;
        } else {
          missedDescriptions.push(
            `Resposta após a pergunta não esclareceu a dúvida ("${msg.text.slice(0, 50)}...")`
          );
        }
      }
    }

    const totalDemands = demandEntries.length;
    if (protocolErrors.length > 0) {
      qPoints = 12;
      qPassed = false;
      qDetail = protocolErrors[0];
    } else if (echoDetectedOverall && answeredDemands === 0) {
      qPoints = 5;
      qPassed = false;
      qDetail =
        missedDescriptions[0] ||
        'Repetiu ou reformulou a pergunta do paciente sem apresentar resposta ou orientação adequada.';
    } else if (totalDemands === 0) {
      const onlyEchoOrEmpty = isOperatorEchoingOrQuestioningOnly(
        opMsgs.map((m) => m.text).join('\n'),
        pacMsgs.map((m) => m.text)
      );
      qPoints = !onlyEchoOrEmpty && combinedOpLen >= 25 ? 35 : onlyEchoOrEmpty ? 6 : 24;
      qPassed = !onlyEchoOrEmpty && combinedOpLen >= 25;
      qDetail = qPassed
        ? 'Atendimento conduzido com coerência dentro do contexto do contato.'
        : 'Resposta insuficiente ou sem orientação efetiva para o caso.';
    } else {
      const ratio = answeredDemands / totalDemands;
      if (ratio >= 1 && !lastPacHasPendingQuestion && !lastPacHasPushback && !echoDetectedOverall && combinedOpLen >= 25) {
        qPoints = 35;
        qPassed = true;
        qDetail = `Todas as perguntas do contexto foram respondidas (${answeredDemands}/${totalDemands}).`;
      } else if (ratio >= 1 && lastPacHasPendingQuestion) {
        qPoints = 22;
        qPassed = false;
        qDetail = 'Respondeu às demandas iniciais, mas a última pergunta ainda aguarda retorno.';
      } else if (ratio >= 0.5) {
        qPoints = 19;
        qPassed = false;
        qDetail = missedDescriptions[0] || `Respondeu parcialmente (${answeredDemands}/${totalDemands} demandas do chat).`;
      } else {
        qPoints = 9;
        qPassed = false;
        qDetail = missedDescriptions[0] || 'Não respondeu ao que o paciente perguntou no contexto da conversa.';
      }
    }
  }

  const c1: SimulationCriterionResult = {
    key: 'perguntas_respondidas',
    label: 'Respondeu o que foi perguntado',
    earned: qPoints,
    max: 35,
    passed: qPassed,
    detail: qDetail,
  };

  // 2. Caso do paciente solucionado e finalizado (0-30)
  const teamClosedLast = Boolean(lastMsg && lastMsg.from === 'op');
  const pacAcked = Boolean(lastPacMsg && isPatientResolutionAck(lastPacMsg.text));
  const actionTaken = Boolean(
    patient.manualScheduled ||
      patient.status === 'Confirmada' ||
      patient.status === 'Reagendada' ||
      patient.notas.length > 0 ||
      opMsgs.some((m) =>
        includesAny(norm(m.text), ['encaminh', 'direcion', 'solicitac', 'protocolo', '3955', 'comprovante'])
      )
  );

  let sPoints = 0;
  let sPassed = false;
  let sDetail = 'Caso ainda não trabalhado.';

  if (turnsCount > 0) {
    if (echoDetectedOverall && !qPassed) {
      sPoints = 6;
      sPassed = false;
      sDetail = 'Atendimento não solucionado: a colaboradora apenas repetiu/reformulou a dúvida ou não orientou o paciente.';
    } else if (closed && teamClosedLast && qPassed && !lastPacHasPushback && (pacAcked || actionTaken || opMsgs.length >= 1)) {
      sPoints = 30;
      sPassed = true;
      sDetail = 'Caso respondido, solucionado e encerrado corretamente como Resolvido.';
    } else if (closed && qPassed && !lastPacHasPushback) {
      sPoints = 25;
      sPassed = true;
      sDetail = 'Caso solucionado e marcado como encerrado.';
    } else if (closed && !qPassed) {
      sPoints = 10;
      sPassed = false;
      sDetail = 'Atendimento foi encerrado sem responder/solucionar todas as dúvidas do paciente.';
    } else if (!closed && qPassed && (pacAcked || teamClosedLast)) {
      sPoints = 18;
      sPassed = false;
      sDetail = `Dúvida respondida, mas o caso segue em "${patient.atend}" — falta concluir a conversa.`;
    } else {
      sPoints = 8;
      sPassed = false;
      sDetail = lastPacHasPushback
        ? 'Paciente ainda sinalizou dúvida/insatisfação; caso não foi solucionado.'
        : `Caso ainda em "${patient.atend}" sem solução concluída.`;
    }
  }

  const c2: SimulationCriterionResult = {
    key: 'caso_solucionado',
    label: 'Caso do paciente solucionado',
    earned: sPoints,
    max: 30,
    passed: sPassed,
    detail: sDetail,
  };

  // 3. Tempo de resposta (0-20)
  let tPoints = 0;
  let tPassed = false;
  let tDetail = 'Sem registro de tempo de resposta.';

  if (turnsCount > 0) {
    const finishInfo = closed && resolutionTimeSec !== null
      ? ` · Finalizado em ${formatResponseTime(resolutionTimeSec)}`
      : elapsedSec !== null
        ? ` · Duração até agora: ${formatResponseTime(elapsedSec)}`
        : '';

    if (avgResponseSec === null) {
      tPoints = 14;
      tPassed = true;
      tDetail = `Atendimento respondido${finishInfo}.`;
    } else if (avgResponseSec <= 25) {
      tPoints = 20;
      tPassed = true;
      tDetail = `Tempo de resposta excelente (${formatResponseTime(avgResponseSec)} em média)${finishInfo}.`;
    } else if (avgResponseSec <= 45) {
      tPoints = 18;
      tPassed = true;
      tDetail = `Ótimo tempo de resposta (${formatResponseTime(avgResponseSec)} em média)${finishInfo}.`;
    } else if (avgResponseSec <= 90) {
      tPoints = 15;
      tPassed = true;
      tDetail = `Bom tempo de resposta (${formatResponseTime(avgResponseSec)} em média)${finishInfo}.`;
    } else if (avgResponseSec <= 180) {
      tPoints = 11;
      tPassed = false;
      tDetail = `Tempo de resposta moderado (${formatResponseTime(avgResponseSec)} em média)${finishInfo}.`;
    } else {
      tPoints = 7;
      tPassed = false;
      tDetail = `Tempo de resposta lento (${formatResponseTime(avgResponseSec)} em média)${finishInfo}.`;
    }
  }

  const c3: SimulationCriterionResult = {
    key: 'tempo_resposta',
    label: 'Tempo de resposta',
    earned: tPoints,
    max: 20,
    passed: tPassed,
    detail: tDetail,
  };

  // 4. Acolhimento e clareza sem jargão interno (0-15)
  const hasGreeting =
    /\b(oi|ola|bom dia|boa tarde|boa noite|tudo bem|claro|com certeza|perfeito|entendo|fico a disposicao|estamos a disposicao|obrigad)\b/.test(
      allOpText
    ) || opMsgs.some((m) => Boolean(m.label));
  const hasSubstantiveText = combinedOpLen >= 22;
  const leakedTerms = INTERNAL_LEAK_TERMS.filter((term) => allOpText.includes(term));
  const rawSlashSent = opMsgs.some((m) => /(?:^|\s)\/[a-z0-9]+/i.test(m.text));

  let c4Points = 0;
  let c4Detail = 'Sem mensagens para avaliar acolhimento.';
  if (turnsCount > 0) {
    if (leakedTerms.length > 0) {
      c4Points = 4;
      c4Detail = `Citou termo interno (${leakedTerms.join(', ')}) que não deve ir ao paciente.`;
    } else if (rawSlashSent) {
      c4Points = 8;
      c4Detail = 'Enviou comando /atalho sem expandir antes de enviar.';
    } else if (hasGreeting && hasSubstantiveText) {
      c4Points = 15;
      c4Detail = 'Comunicação cordial, clara e sem termos internos.';
    } else if (hasSubstantiveText) {
      c4Points = 12;
      c4Detail = 'Explicação clara e sem jargão interno.';
    } else {
      c4Points = 7;
      c4Detail = 'Mensagens muito curtas; acolher e explicar melhor.';
    }
  }

  const c4: SimulationCriterionResult = {
    key: 'linguagem_acolhimento',
    label: 'Acolhimento e clareza sem jargão',
    earned: c4Points,
    max: 15,
    passed: c4Points >= 12,
    detail: c4Detail,
  };

  const criteria = [c1, c2, c3, c4];
  const score = Math.max(
    0,
    Math.min(
      100,
      criteria.reduce((acc, item) => acc + item.earned, 0)
    )
  );
  const approved = score >= 75 && qPassed && sPassed;

  const strengths = criteria.filter((c) => c.passed).map((c) => c.detail);
  const improvements = criteria.filter((c) => !c.passed).map((c) => c.detail);

  return {
    id: `eval_${patient.id}_${Date.now()}`,
    caseId: patient.id,
    patientName: patient.nome,
    dept: patient.dept,
    deptKey: patient.key,
    testerName,
    evaluatedBy: evaluatorName,
    evaluatedAt: Date.now(),
    score,
    approved,
    avgResponseSec,
    resolutionTimeSec,
    responseTimesSec,
    turnsCount,
    notesCount: patient.notas.length,
    atendStatus: patient.atend,
    criteria,
    strengths,
    improvements,
  };
}

/**
 * Verifica se a colaboradora já apresentou resposta substantiva e coerente
 * (não apenas repetiu/copiou a pergunta do paciente nem enviou mensagem vazia/sem nexo)
 * antes de considerar o atendimento apto para encerrar como "Resolvido".
 */
export function hasSubstantiveResolutionForCase(
  patient: PatientCase,
  extraCmd: string | null = null
): { resolved: boolean; reason: string } {
  if (extraCmd === '/faltou') {
    return { resolved: true, reason: '' };
  }
  const opMsgs = getCollaboratorOpMessages(patient.msgs);
  if (opMsgs.length === 0) {
    return {
      resolved: false,
      reason: 'Conduza a conversa e responda ao paciente antes de concluir o atendimento como Resolvido.',
    };
  }
  if (patient.sc.silent && opMsgs.length >= patient.sc.silent) {
    return { resolved: true, reason: '' };
  }
  const pacDemands = patient.msgs.filter(isPatientDemandMessage);
  if (pacDemands.length === 0) {
    const anyNonEcho = opMsgs.some(
      (m) => !isOperatorEchoingOrQuestioningOnly(m.text, patient.msgs.filter((x) => x.from === 'pac').map((x) => x.text))
    );
    return anyNonEcho
      ? { resolved: true, reason: '' }
      : {
          resolved: false,
          reason: 'Envie uma orientação clara ao paciente antes de finalizar como Resolvido.',
        };
  }

  // Checa a última demanda do paciente e as mensagens da colaboradora após ela
  const lastDemand = pacDemands[pacDemands.length - 1];
  const lastDemandIdx = patient.msgs.lastIndexOf(lastDemand);
  const opsAfterLast = patient.msgs.slice(lastDemandIdx + 1).filter(isCollaboratorOpMessage);
  const targetOps = opsAfterLast.length > 0 ? opsAfterLast : opMsgs;
  const combinedText = targetOps.map((m) => m.text).join('\n');

  if (isOperatorEchoingOrQuestioningOnly(combinedText, [lastDemand.text])) {
    return {
      resolved: false,
      reason:
        'Apenas repetir ou devolver a pergunta do paciente não soluciona o caso. Envie uma resposta ou orientação clara antes de concluir como Resolvido.',
    };
  }

  // Se o último retorno do paciente foi pushback ("não entendi", "ainda não respondeu") ou a IA sinalizou não respondido
  const lastPac = [...patient.msgs].reverse().find((m) => m.from === 'pac');
  if (
    lastPac &&
    (hasPushbackInPacMsg(norm(lastPac.text)) || lastPac.aiAnswered === false) &&
    opsAfterLast.length === 0
  ) {
    return {
      resolved: false,
      reason:
        'A dúvida do paciente ainda não foi respondida de forma clara. Esclareça o ponto antes de concluir como Resolvido.',
    };
  }

  // Se a IA avaliou positivamente a última resposta (e não houve eco local), aceita variação de frase
  if (lastPac?.aiAnswered === true) {
    return { resolved: true, reason: '' };
  }

  const localEval = evaluateSimulationCase(patient, 'system', 'system');
  const qCrit = localEval.criteria.find((c) => c.key === 'perguntas_respondidas');
  if (qCrit && !qCrit.passed && qCrit.earned <= 10) {
    return {
      resolved: false,
      reason: qCrit.detail || 'Responda à dúvida do paciente com orientação coerente antes de concluir como Resolvido.',
    };
  }

  return { resolved: true, reason: '' };
}

export interface AiEvalResponsePayload {
  answeredScore?: number;
  answeredPassed?: boolean;
  answeredDetail?: string;
  solvedScore?: number;
  solvedPassed?: boolean;
  solvedDetail?: string;
  clarityScore?: number;
  clarityPassed?: boolean;
  clarityDetail?: string;
  isEchoOrCopyDetected?: boolean;
  feedback?: string;
}

/**
 * Avalia o caso usando IA no servidor (quando disponível) para reconhecer
 * respostas válidas com palavras diferentes e reprovar eco/repetição de pergunta,
 * combinando com as métricas objetivas de tempo e protocolo.
 */
export async function evaluateSimulationCaseWithAI(
  patient: PatientCase,
  evaluatorName: string,
  testerName: string,
  customRules: RoteiroRule[] = []
): Promise<SimulationCaseEval & { aiFeedback?: string }> {
  const base = evaluateSimulationCase(patient, evaluatorName, testerName);
  if (base.turnsCount === 0) return base;

  const opMsgs = getCollaboratorOpMessages(patient.msgs);
  const pacDemands = patient.msgs.filter(isPatientDemandMessage).map((m) => m.text);
  const localEchoOnly = isOperatorEchoingOrQuestioningOnly(
    opMsgs.map((m) => m.text).join('\n'),
    pacDemands
  );
  const protocolErrors = detectProtocolErrors(patient, opMsgs);

  try {
    const customRulesText = customRules
      .slice(0, 14)
      .map((r) => `- ${r.gatilho}: ${r.resposta}`)
      .join('\n');
    const ctl = new AbortController();
    const timer = window.setTimeout(() => ctl.abort(), 9000);
    const res = await fetch('/api/ai/evaluate-case', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: ctl.signal,
      body: JSON.stringify({
        patient: {
          nome: patient.nome,
          dept: patient.dept,
          scenarioDesc: patient.sc.desc,
          status: patient.status,
          isMed: patient.isMed,
          manualScheduled: patient.manualScheduled,
        },
        messages: patient.msgs.map((m) => ({
          from: m.from,
          text: m.text,
          label: m.label,
          seeded: m.seeded,
        })),
        notes: patient.notas.map((n) => ({ tipo: n.tipo, text: n.text })),
        atendStatus: patient.atend,
        dept: patient.dept,
        customRulesText,
      }),
    }).finally(() => window.clearTimeout(timer));

    if (!res.ok) return base;
    const ai = (await res.json()) as AiEvalResponsePayload;
    if (typeof ai.answeredScore !== 'number') return base;

    const isEcho = Boolean(ai.isEchoOrCopyDetected) || localEchoOnly;
    const hasProtoErr = protocolErrors.length > 0;
    const c3 = base.criteria.find((c) => c.key === 'tempo_resposta')!;

    const qEarned = hasProtoErr
      ? Math.min(12, Number(ai.answeredScore))
      : isEcho
        ? Math.min(8, Number(ai.answeredScore))
        : Math.min(35, Math.max(0, Math.round(ai.answeredScore)));
    const qPassed = !hasProtoErr && !isEcho && Boolean(ai.answeredPassed) && qEarned >= 25;
    const qDetail = hasProtoErr
      ? protocolErrors[0]
      : isEcho
        ? ai.answeredDetail ||
          'Repetiu ou reformulou a pergunta do paciente sem apresentar resposta ou orientação efetiva.'
        : ai.answeredDetail || base.criteria[0].detail;

    const sRaw = Number(ai.solvedScore ?? base.criteria[1].earned);
    const sEarned = !qPassed || isEcho ? Math.min(10, Math.max(0, sRaw)) : Math.min(30, Math.max(0, Math.round(sRaw)));
    const sPassed = qPassed && !isEcho && Boolean(ai.solvedPassed) && sEarned >= 22;
    const sDetail = isEcho
      ? 'Caso não solucionado: a colaboradora apenas repetiu a pergunta sem esclarecer a dúvida.'
      : ai.solvedDetail || base.criteria[1].detail;

    const c4Earned = Math.min(15, Math.max(0, Math.round(Number(ai.clarityScore ?? base.criteria[3].earned))));
    const c4Passed = Boolean(ai.clarityPassed) && c4Earned >= 12;
    const c4Detail = ai.clarityDetail || base.criteria[3].detail;

    const criteria: SimulationCriterionResult[] = [
      {
        key: 'perguntas_respondidas',
        label: 'Respondeu o que foi perguntado',
        earned: qEarned,
        max: 35,
        passed: qPassed,
        detail: qDetail,
      },
      {
        key: 'caso_solucionado',
        label: 'Caso do paciente solucionado',
        earned: sEarned,
        max: 30,
        passed: sPassed,
        detail: sDetail,
      },
      c3,
      {
        key: 'linguagem_acolhimento',
        label: 'Acolhimento e clareza sem jargão',
        earned: c4Earned,
        max: 15,
        passed: c4Passed,
        detail: c4Detail,
      },
    ];

    const score = Math.max(
      0,
      Math.min(100, criteria.reduce((acc, item) => acc + item.earned, 0))
    );
    const approved = score >= 75 && qPassed && sPassed && !isEcho;

    return {
      ...base,
      score,
      approved,
      criteria,
      strengths: criteria.filter((c) => c.passed).map((c) => c.detail),
      improvements: criteria.filter((c) => !c.passed).map((c) => c.detail),
      aiFeedback: ai.feedback,
    };
  } catch {
    return base;
  }
}

export function computeSimPerformanceStats(
  records: SimulationCaseEval[] = []
): SimulationPerformanceStats {
  const sorted = [...records].sort((a, b) => b.evaluatedAt - a.evaluatedAt);
  const last5 = sorted.slice(0, 5);
  const avgScoreAll = sorted.length
    ? Math.round(sorted.reduce((acc, r) => acc + r.score, 0) / sorted.length)
    : null;
  const avgScoreLast5 = last5.length
    ? Math.round(last5.reduce((acc, r) => acc + r.score, 0) / last5.length)
    : null;

  const allSec = sorted
    .map((r) => r.avgResponseSec)
    .filter((n): n is number => typeof n === 'number');
  const last5Sec = last5
    .map((r) => r.avgResponseSec)
    .filter((n): n is number => typeof n === 'number');

  const allResSec = sorted
    .map((r) => r.resolutionTimeSec)
    .filter((n): n is number => typeof n === 'number');
  const last5ResSec = last5
    .map((r) => r.resolutionTimeSec)
    .filter((n): n is number => typeof n === 'number');

  const avgResponseSecAll = allSec.length
    ? Math.round(allSec.reduce((acc, n) => acc + n, 0) / allSec.length)
    : null;
  const avgResponseSecLast5 = last5Sec.length
    ? Math.round(last5Sec.reduce((acc, n) => acc + n, 0) / last5Sec.length)
    : null;

  const avgResolutionSecAll = allResSec.length
    ? Math.round(allResSec.reduce((acc, n) => acc + n, 0) / allResSec.length)
    : null;
  const avgResolutionSecLast5 = last5ResSec.length
    ? Math.round(last5ResSec.reduce((acc, n) => acc + n, 0) / last5ResSec.length)
    : null;

  return {
    totalEvaluated: sorted.length,
    approvedCount: sorted.filter((r) => r.approved).length,
    avgScoreAll,
    avgScoreLast5,
    avgResponseSecAll,
    avgResponseSecLast5,
    avgResolutionSecAll,
    avgResolutionSecLast5,
    last5,
    all: sorted,
  };
}
