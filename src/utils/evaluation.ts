import type {
  ChatMessage,
  PatientCase,
  SimulationCaseEval,
  SimulationCriterionResult,
  SimulationPerformanceStats,
} from '../types';
import { isConversationClosed, isOperatorClosingMessage, norm } from './helpers';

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
      if (firstActivityTs === null && (msg.from === 'pac' || msg.from === 'sys' || msg.from === 'op')) {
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

    if (msg.from === 'op') {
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

interface TopicCheck {
  label: string;
  applies: boolean;
  matched: boolean;
  missHint: string;
}

function includesAny(haystack: string, needles: string[]): boolean {
  return needles.some((n) => haystack.includes(n));
}

export function evaluateSimulationCase(
  patient: PatientCase,
  evaluatorName: string,
  testerName: string
): SimulationCaseEval {
  const opMsgs = patient.msgs.filter((m) => m.from === 'op');
  const pacMsgs = patient.msgs.filter((m) => m.from === 'pac');
  const allOpText = norm(opMsgs.map((m) => m.text).join('\n'));
  const allOpLabels = norm(opMsgs.map((m) => m.label || '').join(' '));
  const allPacText = norm(pacMsgs.map((m) => m.text).join('\n'));
  const caseContext = norm(
    `${patient.tipo || ''} ${patient.sc.id || ''} ${patient.sc.tipo || ''} ${patient.sc.desc || ''} ${patient.sc.first || ''} ${allPacText}`
  );
  const closed = isConversationClosed(patient.atend);
  const { responseTimesSec, avgResponseSec, resolutionTimeSec, elapsedSec, turnsCount } =
    computeCaseResponseMetrics(patient.msgs, closed);

  const combinedOpLen = opMsgs.reduce((acc, m) => acc + m.text.trim().length, 0);
  const nonEvt = patient.msgs.filter((m) => m.from !== 'evt');
  const lastMsg = nonEvt[nonEvt.length - 1];
  const lastPacHasPendingQuestion = Boolean(
    lastMsg &&
      lastMsg.from === 'pac' &&
      (lastMsg.text.includes('?') ||
        /\b(quais|qual|como|quando|posso|consigo|pode|preciso|onde|quanto|cad[eê])\b/i.test(
          norm(lastMsg.text)
        ))
  );

  // 1. Respondeu ao que o paciente perguntou (0-40)
  let qPoints = 0;
  let qPassed = false;
  let qDetail = 'Sem respostas enviadas para avaliar as perguntas do contato.';

  if (turnsCount > 0) {
    const checks: TopicCheck[] = [
      {
        label: 'Nota Fiscal / Split R$ 45 + R$ 5',
        applies: includesAny(caseContext, ['nota fiscal', '45', 'split']),
        matched:
          (allOpText.includes('45') && allOpText.includes('5')) ||
          includesAny(allOpText, ['duas notas', '2 notas', 'medico emite', 'split']) ||
          allOpLabels.includes('nota fiscal'),
        missHint: 'Faltou explicar o split das 2 Notas Fiscais (R$ 45 médico + R$ 5 Click).',
      },
      {
        label: 'Importação, Anvisa, Documentos e Rastreio',
        applies: includesAny(caseContext, ['importa', 'anvisa', 'rastreio']),
        matched:
          includesAny(allOpText, [
            'anvisa',
            'document',
            'receita',
            'identidade',
            'rg',
            'cnh',
            'comprovante',
            'procuracao',
          ]) &&
          (caseContext.includes('rastreio')
            ? includesAny(allOpText, ['rastreio', 'codigo', 'acompanh', 'entrega', 'prazo', 'dias', 'email', 'whatsapp'])
            : true),
        missHint: 'Faltou responder sobre documentos/Anvisa e como acompanhar o rastreio/entrega.',
      },
      {
        label: 'Acesso à sala / Câmera / Microfone',
        applies: includesAny(caseContext, ['nao_acessa', 'camera', 'microfone', 'acessar a sala', 'como acessar']),
        matched: includesAny(allOpText, [
          'link',
          '10 min',
          'camera',
          'microfone',
          'navegador',
          'permiss',
          'atualiz',
          'celular',
          'sala',
        ]),
        missHint: 'Faltou orientar o acesso pelo link/sala oficial, liberação de câmera/microfone ou celular.',
      },
      {
        label: 'Funcionamento da consulta / Processo',
        applies: includesAny(caseContext, ['como funciona', 'todo o processo']),
        matched: includesAny(allOpText, ['20 min', 'receita', 'oleo', 'goma', 'online', 'video', 'consulta']),
        missHint: 'Faltou explicar duração da consulta, formatos prescritos e envio da receita.',
      },
      {
        label: 'Anamnese obrigatória',
        applies: caseContext.includes('anamnese'),
        matched:
          includesAny(allOpText, ['anamnese', 'formulario', 'obrigatori', 'historico', 'medicac', 'alergi']) ||
          allOpLabels.includes('anamnese'),
        missHint: 'Faltou orientar onde preencher a anamnese e sua obrigatoriedade.',
      },
      {
        label: 'Valores médios e Orçamento',
        applies: includesAny(caseContext, ['valores medios', 'inclui o frasco', 'parcelamento']),
        matched: includesAny(allOpText, ['valor', 'faixa', 'separad', 'nao inclui', 'orcamento', 'parcela', 'receita']),
        missHint: 'Faltou responder sobre faixa de valores, cobrança separada do frasco e orçamento pós-receita.',
      },
      {
        label: 'Laudo médico / Prontuário / Relatório',
        applies: includesAny(caseContext, ['laudo', 'prontuario', 'relatorio']),
        matched: includesAny(allOpText, ['laudo', 'prontuario', 'relatorio', 'prazo', 'dias uteis', 'medico', 'solicit']),
        missHint: 'Faltou responder sobre solicitação de laudo/prontuário e prazo de emissão.',
      },
      {
        label: 'Segurança cadastral / Troca de e-mail',
        applies: includesAny(caseContext, ['seguranca cadastral', 'trocar o e-mail', 'troca de e-mail']),
        matched: includesAny(allOpText, ['cpf', 'nome completo', 'titular', 'seguranca', 'nao podemos', 'nao e possivel']),
        missHint: 'Faltou exigir Nome completo + CPF do titular por segurança antes de alterar o cadastro.',
      },
      {
        label: 'Atendimento Pediátrico',
        applies: includesAny(caseContext, ['pediatric', 'crianca', 'filho', 'menor']),
        matched: includesAny(allOpText, ['responsavel', 'maior de idade', 'acompanh', 'pediatra', 'habilitad', 'nao pode']),
        missHint: 'Faltou explicar a regra de atendimento pediátrico (responsável maior e pediatra habilitado).',
      },
      {
        label: 'Titularidade / Terceiros / Unificação',
        applies: includesAny(caseContext, ['titularidade', 'passar meu link', 'amigo', 'esposa', 'irmao', 'outro cpf', 'duas consultas']),
        matched: includesAny(allOpText, ['nao pode', 'individual', 'cpf', 'titular', 'cadastro separado', 'convidado', 'unificar']),
        missHint: 'Faltou explicar que a consulta/receita é individual por CPF (ou uso do link de convidado quando acompanhante).',
      },
      {
        label: 'Flores in natura',
        applies: includesAny(caseContext, ['flores', 'in natura']),
        matched: includesAny(allOpText, ['nao prescrev', 'nao trabalhamos', 'flores', 'oleo', 'goma', 'soft gel', 'estorno', 'pos']),
        missHint: 'Faltou esclarecer que não prescrevemos flores in natura (apenas óleos, gomas, soft gels e tópicos).',
      },
      {
        label: 'Reagendamento, Regra 2h e Tolerância 5 min',
        applies: includesAny(caseContext, ['reagend', 'remarcar', 'atras', 'tolerancia', 'troca < 2h', '2h']),
        matched:
          includesAny(allOpText, ['2h', '2 hora', 'duas hora', '5 min', 'tolerancia', 'falta', 'custo', 'devido', 'reagend', 'pos-venda', 'pos venda']) ||
          Boolean(patient.manualScheduled) ||
          patient.status === 'Reagendada',
        missHint: 'Faltou explicar a regra de 2h de antecedência / 5 min de tolerância ou o encaminhamento de reagendamento.',
      },
      {
        label: 'Posologia / Orçamento / Pós-venda',
        applies: includesAny(caseContext, ['posologia', 'gotas', 'frasco errado', 'avariado', 'receita_orcamento']),
        matched: includesAny(allOpText, ['pos', 'equipe', 'medico', 'receita', 'orcamento', 'nao indic', 'foto', 'lote', 'troca']),
        missHint: 'Faltou responder e direcionar corretamente a dúvida de posologia, orçamento ou troca do frasco.',
      },
      {
        label: 'Proibição de Google Meet / Link externo',
        applies: includesAny(caseContext, ['meet', 'queda audio', 'medico ausente']),
        matched: includesAny(allOpText, ['nao pode', 'proibid', 'nao permitid', 'sala oficial', 'plataforma', 'suporte', 'celular', 'medico']),
        missHint: 'Faltou informar que não enviamos Google Meet e orientar suporte/sala oficial.',
      },
      {
        label: 'Solicitações, Negativa Médica e Validade',
        applies: includesAny(caseContext, ['negativa', 'validade', '40 dias', '45 dias', 'urgencia 24h', 'exame', 'intervencao', 'associacao']),
        matched: includesAny(allOpText, ['solicitac', '3 dias', '24h', 'negativa', 'nova consulta', 'validade', 'retorno', 'coa', 'associacao', 'print']),
        missHint: 'Faltou responder de acordo com as regras de solicitações, negativa médica, validade ou exame.',
      },
      {
        label: 'Agendamento (Dados, Fuso, Pix ou Agenda)',
        applies: patient.key === 'agendamento',
        matched:
          includesAny(allOpText, [
            'nome',
            'cpf',
            'email',
            'brasilia',
            'fuso',
            'pix',
            'compens',
            'comprovante',
            'horario',
            'disponiv',
            'desconto',
            'agenda',
            'confirmad',
          ]) ||
          Boolean(patient.manualScheduled) ||
          patient.status === 'Aguardando consulta',
        missHint: 'Faltou responder ao pedido de agendamento (dados cadastrais, horários, fuso ou validação do pagamento).',
      },
      {
        label: 'Confirmação de Presença',
        applies: patient.key === 'confirmacao' && !includesAny(caseContext, ['pediatric', 'anamnese', 'amigo', 'atras', 'troca']),
        matched:
          includesAny(allOpText, ['confirm', 'link', '10 min', 'audio', 'presenca', 'horario', 'reclame', 'sem problema']) ||
          patient.status === 'Confirmada',
        missHint: 'Faltou responder à dúvida da confirmação ou confirmar a consulta.',
      },
      {
        label: 'Suporte aos Médicos',
        applies: Boolean(patient.isMed),
        matched: includesAny(allOpText, [
          'cfm',
          'foto',
          'solicitac',
          '3955',
          'agenda',
          'repasse',
          'aguard',
          'falta',
          'cpf',
          'responsavel',
          'receita',
          'paciente',
          'gestor',
          'atras',
        ]),
        missHint: 'Faltou responder diretamente à demanda operacional do médico segundo o fluxo do setor.',
      },
    ];

    const activeChecks = checks.filter((c) => c.applies);
    const matchedChecks = activeChecks.filter((c) => c.matched);
    const missedChecks = activeChecks.filter((c) => !c.matched);

    if (activeChecks.length > 0) {
      const ratio = matchedChecks.length / activeChecks.length;
      if (ratio >= 1 && !lastPacHasPendingQuestion && combinedOpLen >= 35) {
        qPoints = 40;
        qPassed = true;
        qDetail = `Respondeu diretamente ao que o contato perguntou (${matchedChecks.map((c) => c.label).join(', ')}).`;
      } else if (ratio >= 1 && lastPacHasPendingQuestion) {
        qPoints = 26;
        qPassed = false;
        qDetail = 'Respondeu aos primeiros pontos, mas a última pergunta do contato ainda ficou sem resposta.';
      } else if (ratio >= 1) {
        qPoints = 34;
        qPassed = true;
        qDetail = 'Respondeu corretamente à dúvida principal do caso.';
      } else if (ratio >= 0.5) {
        qPoints = 22;
        qPassed = false;
        qDetail = missedChecks[0]?.missHint || 'Respondeu apenas parcialmente ao que o contato perguntou.';
      } else {
        qPoints = 10;
        qPassed = false;
        qDetail = missedChecks[0]?.missHint || 'A resposta não abordou o que o paciente perguntou.';
      }
    } else {
      // Fallback para cenários sem marcador específico: verifica se as perguntas (?) tiveram resposta substantiva
      const hasQuestion = pacMsgs.some((m) => m.text.includes('?'));
      if (hasQuestion && lastPacHasPendingQuestion) {
        qPoints = 20;
        qPassed = false;
        qDetail = 'O contato ainda tem uma pergunta aguardando resposta no final da conversa.';
      } else if (combinedOpLen >= 35) {
        qPoints = 38;
        qPassed = true;
        qDetail = 'Todas as mensagens e dúvidas do contato foram respondidas com clareza.';
      } else {
        qPoints = 24;
        qPassed = false;
        qDetail = 'Resposta muito curta para esclarecer totalmente a dúvida do contato.';
      }
    }
  }

  const c1: SimulationCriterionResult = {
    key: 'perguntas_respondidas',
    label: 'Respondeu o que o contato perguntou',
    earned: qPoints,
    max: 40,
    passed: qPassed,
    detail: qDetail,
  };

  // 2. Acolhimento, clareza e linguagem externa sem jargão (0-25)
  const hasGreeting =
    /\b(oi|ola|bom dia|boa tarde|boa noite|tudo bem|claro|com certeza|perfeito|entendo|fico a disposicao|estamos a disposicao|obrigad)\b/.test(
      allOpText
    ) || opMsgs.some((m) => Boolean(m.label));
  const hasSubstantiveText = combinedOpLen >= 22;
  const leakedTerms = INTERNAL_LEAK_TERMS.filter((term) => allOpText.includes(term));
  const rawSlashSent = opMsgs.some((m) => /(?:^|\s)\/[a-z0-9]+/i.test(m.text));

  let c2Points = 0;
  let c2Detail = 'Sem mensagens enviadas para avaliar acolhimento e linguagem.';
  if (turnsCount > 0) {
    if (leakedTerms.length > 0) {
      c2Points = 8;
      c2Detail = `Citou termo interno (${leakedTerms.join(', ')}) que não deve aparecer para o paciente.`;
    } else if (rawSlashSent) {
      c2Points = 14;
      c2Detail = 'Enviou comando /atalho sem expandir antes de mandar no chat.';
    } else if (hasGreeting && hasSubstantiveText) {
      c2Points = 25;
      c2Detail = 'Atendimento cordial, claro e sem vazar termos internos.';
    } else if (hasSubstantiveText) {
      c2Points = 20;
      c2Detail = 'Linguagem clara e sem jargão; vale reforçar saudação cordial.';
    } else {
      c2Points = 12;
      c2Detail = 'Mensagens muito breves; desenvolver melhor a explicação e saudação.';
    }
  }
  const c2: SimulationCriterionResult = {
    key: 'linguagem_acolhimento',
    label: 'Acolhimento e clareza sem jargão',
    earned: c2Points,
    max: 25,
    passed: c2Points >= 20,
    detail: c2Detail,
  };

  // 3. Encerramento adequado pela equipe (0-15)
  const teamClosedLast = Boolean(lastMsg && lastMsg.from === 'op');
  const closedProperly = closed && teamClosedLast && !lastPacHasPendingQuestion;
  const lastOpMsg = opMsgs[opMsgs.length - 1];
  const hasClosingTone = lastOpMsg
    ? isOperatorClosingMessage(lastOpMsg.text, null) || Boolean(lastOpMsg.label)
    : false;
  const c3Points =
    turnsCount === 0
      ? 0
      : closedProperly
        ? 15
        : teamClosedLast && hasClosingTone
          ? 11
          : teamClosedLast
            ? 8
            : 3;
  const c3: SimulationCriterionResult = {
    key: 'encerramento',
    label: 'Finalização da conversa pela equipe',
    earned: c3Points,
    max: 15,
    passed: c3Points >= 12,
    detail:
      turnsCount === 0
        ? 'Atendimento ainda não iniciado.'
        : closedProperly
          ? 'Conversa finalizada como Resolvido com a última mensagem enviada pela equipe.'
          : teamClosedLast
            ? 'Última mensagem foi da equipe, mas o atendimento ainda não foi finalizado como Resolvido.'
            : 'A última mensagem ainda é do contato; responda por último e finalize o atendimento.',
  };

  // 4. Tempo para finalizar a conversa e agilidade (0-20)
  let c4Points = 0;
  let c4Passed = false;
  let timeDetail = 'Sem registros de tempo neste atendimento.';
  if (turnsCount > 0) {
    if (closed && resolutionTimeSec !== null) {
      if (resolutionTimeSec <= 150) {
        c4Points = 20;
        c4Passed = true;
        timeDetail = `Conversa finalizada em ${formatResponseTime(resolutionTimeSec)} (média por resposta: ${formatResponseTime(avgResponseSec)}).`;
      } else if (resolutionTimeSec <= 300) {
        c4Points = 17;
        c4Passed = true;
        timeDetail = `Bom tempo total para finalizar: ${formatResponseTime(resolutionTimeSec)} (resp. média: ${formatResponseTime(avgResponseSec)}).`;
      } else if (resolutionTimeSec <= 480) {
        c4Points = 14;
        c4Passed = true;
        timeDetail = `Tempo moderado até finalizar: ${formatResponseTime(resolutionTimeSec)} (resp. média: ${formatResponseTime(avgResponseSec)}).`;
      } else {
        c4Points = 10;
        c4Passed = false;
        timeDetail = `Levou ${formatResponseTime(resolutionTimeSec)} para finalizar a conversa (buscar mais agilidade).`;
      }
    } else if (closed) {
      c4Points = 16;
      c4Passed = true;
      timeDetail = `Conversa finalizada (tempo médio de resposta: ${formatResponseTime(avgResponseSec)}).`;
    } else {
      c4Points = avgResponseSec !== null ? (avgResponseSec <= 60 ? 12 : avgResponseSec <= 120 ? 10 : 7) : 8;
      c4Passed = false;
      timeDetail = `Conversa ainda não foi finalizada (tempo até o momento: ${formatResponseTime(elapsedSec)} · resp. média: ${formatResponseTime(avgResponseSec)}).`;
    }
  }
  const c4: SimulationCriterionResult = {
    key: 'tempo_finalizacao',
    label: 'Tempo para finalizar a conversa',
    earned: c4Points,
    max: 20,
    passed: c4Passed,
    detail: timeDetail,
  };

  const criteria = [c1, c2, c3, c4];
  const score = Math.max(
    0,
    Math.min(
      100,
      criteria.reduce((acc, item) => acc + item.earned, 0)
    )
  );
  const approved = score >= 75 && qPassed;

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
