import type { PatientCase } from '../types';

export interface CrmPipelineGroup {
  pipeline: string;
  stages: string[];
}

export const CRM_PIPELINES: CrmPipelineGroup[] = [
  {
    pipeline: 'Atendimento Inicial',
    stages: [
      'Novo contato',
      'Em triagem',
      'Aguardando pagamento',
      'Link enviado',
      'Transferido para Agendamento',
    ],
  },
  {
    pipeline: 'Consulta Médica',
    stages: [
      'Aguardando Agendamento',
      'Agendamento Feito',
      'Agendamento Anamnese',
      'Aguardando Consulta',
      'Consulta Iniciada',
      'Aguardando receita',
      'Consulta sem receita',
      'Consulta Realizada',
      'Consulta Não Aconteceu',
    ],
  },
  {
    pipeline: 'Receitas e financeiro',
    stages: [
      'Receita emitida',
      'Orçamento enviado',
      'Aguardando pagamento',
      'Pagamento confirmado',
      'Split NF emitido',
    ],
  },
  {
    pipeline: 'Documentação',
    stages: [
      'Aguardando documentos',
      'Validação pendente',
      'Documentação Anvisa',
      'Documentos validados',
    ],
  },
  {
    pipeline: 'Entrega',
    stages: [
      'Separando pedido',
      'Etiqueta gerada',
      'Em transporte',
      'Saiu para entrega',
    ],
  },
  {
    pipeline: 'Produto Entregue',
    stages: [
      'Entrega confirmada',
      'Pós-venda / Acompanhamento',
      'Concluído',
    ],
  },
];

export interface ResolvedPatientCrmState {
  pipeline: string;
  stage: string;
  awaitingScheduling: boolean;
  hasCompletedConsult: boolean;
  hasPastConsult: boolean;
  hasAnyPrescription: boolean;
  hasDelivery: boolean;
}

export function isPatientAwaitingScheduling(p: PatientCase): boolean {
  if (p.isMed) return false;
  if (
    p.manualScheduled &&
    p.status !== 'Aguardando agendamento' &&
    p.data !== 'Aguardando agendamento' &&
    p.hora !== 'Sem agendamento'
  ) {
    return false;
  }
  return (
    p.status === 'Aguardando agendamento' ||
    p.data === 'Aguardando agendamento' ||
    p.hora === 'Sem agendamento' ||
    p.crm === 'Aguardando Agendamento' ||
    (p.key === 'agendamento' && (p.status === 'Pendente' || !p.manualScheduled))
  );
}

function findPipelineForStage(stage: string): string | null {
  const normStage = stage.trim().toLowerCase();
  const match = CRM_PIPELINES.find((g) =>
    g.stages.some((s) => s.toLowerCase() === normStage)
  );
  return match ? match.pipeline : null;
}

function normalizeStageLabel(pipeline: string, stage: string): string {
  const group = CRM_PIPELINES.find((g) => g.pipeline === pipeline);
  if (!group) return stage;
  const found = group.stages.find(
    (s) => s.toLowerCase() === stage.trim().toLowerCase()
  );
  return found || group.stages[0];
}

export function resolvePatientCrmState(p: PatientCase): ResolvedPatientCrmState {
  const awaitingScheduling = isPatientAwaitingScheduling(p);
  const statusLower = (p.status || '').toLowerCase();
  const hasCompletedConsult =
    statusLower === 'realizada' || statusLower === 'consulta realizada';
  const hasPastConsult = Boolean(p.hist?.consultas?.length);
  const hasDelivery = Boolean(p.hist?.entregas?.length);
  const hasAnyPrescription =
    hasCompletedConsult || hasPastConsult || Boolean(p.sol?.receita);

  const explicitPipeline =
    p.pipeline && CRM_PIPELINES.some((g) => g.pipeline === p.pipeline)
      ? p.pipeline
      : null;
  const rawCrm = (p.crm || '').trim();

  let pipeline = 'Consulta Médica';
  let stage = 'Aguardando Consulta';

  if (explicitPipeline && rawCrm) {
    const isStaleAwaiting =
      !awaitingScheduling && rawCrm.toLowerCase() === 'aguardando agendamento';
    const matchedInExplicit = !isStaleAwaiting
      ? CRM_PIPELINES.find(
          (g) =>
            g.pipeline === explicitPipeline &&
            g.stages.some((s) => s.toLowerCase() === rawCrm.toLowerCase())
        )
      : null;
    if (matchedInExplicit) {
      return {
        pipeline: explicitPipeline,
        stage: normalizeStageLabel(explicitPipeline, rawCrm),
        awaitingScheduling,
        hasCompletedConsult,
        hasPastConsult,
        hasAnyPrescription,
        hasDelivery,
      };
    }
  }

  const isStaleAwaitingRaw =
    !awaitingScheduling && rawCrm.toLowerCase() === 'aguardando agendamento';
  const matchedPipeline =
    rawCrm && !isStaleAwaitingRaw ? findPipelineForStage(rawCrm) : null;
  if (matchedPipeline) {
    pipeline = matchedPipeline;
    stage = normalizeStageLabel(matchedPipeline, rawCrm);
  } else if (awaitingScheduling) {
    pipeline = 'Consulta Médica';
    stage = 'Aguardando Agendamento';
  } else if (p.key === 'solicitacoes' || p.sol) {
    if (p.sol?.st === 'concluido') {
      pipeline = 'Receitas e financeiro';
      stage = 'Receita emitida';
    } else {
      pipeline = 'Consulta Médica';
      stage = 'Aguardando receita';
    }
  } else if (hasCompletedConsult) {
    pipeline = 'Consulta Médica';
    stage = 'Consulta Realizada';
  } else if (
    statusLower.includes('não realizada') ||
    statusLower.includes('nao realizada') ||
    statusLower.includes('cancelada') ||
    statusLower === 'faltou' ||
    rawCrm === 'Faltou'
  ) {
    pipeline = 'Consulta Médica';
    stage = 'Consulta Não Aconteceu';
  } else if (
    statusLower === 'em andamento' ||
    rawCrm === 'Em andamento' ||
    p.key === 'andamento'
  ) {
    if (rawCrm === 'Aguardando') {
      pipeline = 'Consulta Médica';
      stage = 'Aguardando Consulta';
    } else {
      pipeline = 'Consulta Médica';
      stage = 'Consulta Iniciada';
    }
  } else if (statusLower === 'confirmada') {
    pipeline = 'Consulta Médica';
    stage = 'Aguardando Consulta';
  } else if (statusLower === 'reagendada' || p.manualScheduled) {
    pipeline = 'Consulta Médica';
    stage = 'Agendamento Feito';
  } else if (p.key === 'confirmacao') {
    pipeline = 'Consulta Médica';
    stage = 'Agendamento Anamnese';
  } else if (p.key === 'reagendamento') {
    pipeline = 'Consulta Médica';
    stage = 'Agendamento Feito';
  } else if (
    p.key === 'geral' &&
    p.hist?.entregas?.some((e) => /entregue/i.test(e.status))
  ) {
    pipeline = 'Produto Entregue';
    stage = 'Entrega confirmada';
  } else {
    pipeline = explicitPipeline || 'Consulta Médica';
    stage = 'Aguardando Consulta';
  }

  return {
    pipeline,
    stage,
    awaitingScheduling,
    hasCompletedConsult,
    hasPastConsult,
    hasAnyPrescription,
    hasDelivery,
  };
}

export function buildScheduledPatientChatMessage(opts: {
  proc: string;
  firstName: string;
  dataBr: string;
  hora: string;
  medico: string;
  isNew: boolean;
  tipo?: string;
  link?: string;
}): string {
  const cleanProc = (opts.proc || '').replace('#', '').toLowerCase() || '00101';
  const consultLink =
    opts.link || `https://sala.clickcannabis.com/consulta/${cleanProc}`;
  const anamneseLink = `https://anamnese.clickcannabis.com/${cleanProc}`;
  const dataSlash = opts.dataBr.replaceAll('-', '/');
  const tipoLabel = opts.tipo || 'Consulta médica';

  if (opts.isNew) {
    return [
      `Olá, ${opts.firstName}! Sua consulta (${tipoLabel}) foi agendada com sucesso.`,
      `Data: ${dataSlash} às ${opts.hora}`,
      `Médico(a): ${opts.medico}`,
      `Preencha sua anamnese antes da consulta: ${anamneseLink}`,
      `Link de acesso à sala (disponível 10 min antes): ${consultLink}`,
    ].join('\n');
  }

  return [
    `Olá, ${opts.firstName}! Sua consulta foi reagendada com sucesso.`,
    `Nova data: ${dataSlash} às ${opts.hora}`,
    `Médico(a): ${opts.medico}`,
    `Link de acesso à sala: ${consultLink}`,
  ].join('\n');
}

export function syncPatientRecordWithCrm(p: PatientCase): PatientCase {
  const resolved = resolvePatientCrmState(p);
  const isFirstTimeUnscheduled =
    resolved.awaitingScheduling && !/recorr[eê]ncia|retorno/i.test(p.tipo || '');

  return {
    ...p,
    pipeline: resolved.pipeline,
    crm: resolved.stage,
    status: resolved.awaitingScheduling ? 'Aguardando agendamento' : p.status,
    hora: resolved.awaitingScheduling ? 'Sem agendamento' : p.hora,
    data: resolved.awaitingScheduling ? 'Aguardando agendamento' : p.data,
    hist: isFirstTimeUnscheduled
      ? { consultas: [], entregas: [] }
      : p.hist,
  };
}
