import React, { useState } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';

export interface ConsultationClinicalMeta {
  hasClinicalRecord: boolean;
  hasReceita: boolean;
  motivoSemReceita: string;
  queixaPrincipal: string;
  hdaShort: string;
  hdaFull: string;
  historiaPregressa: string;
  conduta: string;
  statusLabel: string;
  statusTone: 'green' | 'amber' | 'red' | 'slate';
}

const MOTIVOS_SEM_PRESCRICAO = [
  'Outros - CONSULTA DE RETORNO - MANTENHO PRESCRIÇÃO PRÉVIA.',
  'Manutenção terapêutica - Receita anterior ainda vigente dentro do prazo de validade.',
  'Aguardando exames - Solicitados exames complementares antes de emitir prescrição.',
  'Avaliação inicial - Conduta não medicamentosa orientada neste atendimento.',
];

const QUEIXAS = [
  'exaustão no trabalho',
  'ansiedade generalizada e insônia crônica',
  'dor neuropática lombar refratária',
  'enxaqueca com aura frequente',
  'rigidez articular e fadiga diurna',
];

const HDAS = [
  {
    short: 'relata queixas de desatenção, exaustão no trabalho, des...',
    full: 'relata queixas de desatenção, exaustão no trabalho, despertar noturno frequente e dificuldade para iniciar o sono há mais de 10 meses, sem melhora satisfatória com higiene do sono isolada.',
    historia: 'Sem comorbidades cardiovasculares graves; nega alergias medicamentosas.',
    conduta: 'Orientada manutenção do acompanhamento clínico, ajuste gradual de hábitos e reavaliação programada.',
  },
  {
    short: 'paciente refere episódios recorrentes de tensão, inquieta...',
    full: 'paciente refere episódios recorrentes de tensão, inquietação noturna e cefaleia tensional vespertina com impacto na rotina laboral nos últimos 6 meses.',
    historia: 'Tratamento prévio com resposta parcial e efeitos adversos gastrointestinais.',
    conduta: 'Explicado protocolo terapêutico, sinais de tolerabilidade e retorno clínico conforme evolução.',
  },
  {
    short: 'quadro álgico persistente em região lombar com irradia...',
    full: 'quadro álgico persistente em região lombar com irradiação para membro inferior esquerdo, pior ao final do dia e com limitação para atividades diárias.',
    historia: 'Fisioterapia regular associada; exames de imagem recentes sem indicação cirúrgica.',
    conduta: 'Reforçadas orientações posturais, registro de escala de dor e acompanhamento contínuo.',
  },
];

export function resolveConsultationClinicalMeta(params: {
  num: string;
  status: string;
  tipo?: string;
  seed?: number;
}): ConsultationClinicalMeta {
  const numeric = Number(String(params.num).replace(/\D/g, '')) || params.seed || 7;
  const stLower = String(params.status || '').toLowerCase();

  let statusLabel = params.status || 'Aconteceu';
  let statusTone: ConsultationClinicalMeta['statusTone'] = 'green';

  if (stLower.includes('realiz') || stLower.includes('acontec')) {
    statusLabel = stLower.includes('não') ? 'Não aconteceu' : 'Aconteceu';
    statusTone = stLower.includes('não') ? 'red' : 'green';
  } else if (stLower.includes('reagend')) {
    statusLabel = 'Reagendada';
    statusTone = 'amber';
  } else if (stLower.includes('confirm')) {
    statusLabel = 'Confirmada';
    statusTone = 'green';
  } else if (stLower.includes('cancel')) {
    statusLabel = 'Cancelada';
    statusTone = 'red';
  } else if (stLower.includes('pend') || stLower.includes('aguard')) {
    statusLabel = 'Aguardando';
    statusTone = 'amber';
  }

  const hasClinicalRecord =
    (stLower.includes('realiz') || stLower.includes('acontec')) &&
    !stLower.includes('não') &&
    !stLower.includes('nao');

  let hasReceita = false;
  let motivoSemReceita = '';

  if (hasClinicalRecord) {
    if (((numeric * 7 + statusLabel.length) % 3) === 0) {
      hasReceita = false;
      motivoSemReceita = MOTIVOS_SEM_PRESCRICAO[numeric % MOTIVOS_SEM_PRESCRICAO.length];
    } else {
      hasReceita = true;
    }
  }

  const queixaPrincipal = hasClinicalRecord ? QUEIXAS[numeric % QUEIXAS.length] : '';
  const hda = HDAS[numeric % HDAS.length];

  return {
    hasClinicalRecord,
    hasReceita,
    motivoSemReceita,
    queixaPrincipal,
    hdaShort: hasClinicalRecord ? hda.short : '',
    hdaFull: hasClinicalRecord ? hda.full : '',
    historiaPregressa: hasClinicalRecord ? hda.historia : '',
    conduta: hasClinicalRecord ? hda.conduta : '',
    statusLabel,
    statusTone,
  };
}

interface ConsultationDetailsModalProps {
  num: string;
  data: string;
  hora: string;
  medico: string;
  paciente: string;
  status: string;
  tipo?: string;
  seed?: number;
  anamneseSummary?: string;
  showPrescriptionInfo?: boolean;
  onClose: () => void;
  onOpenPrescription?: () => void;
  onOpenAnamnese?: () => void;
}

export function ConsultationDetailsModal({
  num,
  data,
  hora,
  medico,
  paciente,
  status,
  tipo,
  seed,
  anamneseSummary,
  showPrescriptionInfo = true,
  onClose,
  onOpenPrescription,
  onOpenAnamnese,
}: ConsultationDetailsModalProps) {
  const [cardExpanded, setCardExpanded] = useState(true);
  const [fullProntuario, setFullProntuario] = useState(false);
  const [inlineAnamnese, setInlineAnamnese] = useState(false);

  const meta = resolveConsultationClinicalMeta({ num, status, tipo, seed });
  const displayNum = num.startsWith('#') ? num : `#${num}`;
  const doctorName = /^(dr|dra)\b/i.test(medico.trim()) ? medico : `Dr(a). ${medico}`;

  const dotColor =
    meta.statusTone === 'green'
      ? 'bg-[#15803d]'
      : meta.statusTone === 'amber'
        ? 'bg-[#b45309]'
        : meta.statusTone === 'red'
          ? 'bg-red-600'
          : 'bg-slate-400';

  const labelColor =
    meta.statusTone === 'green'
      ? 'text-[#15803d] dark:text-[#34d399]'
      : meta.statusTone === 'amber'
        ? 'text-[#a16207] dark:text-[#fbbf24]'
        : meta.statusTone === 'red'
          ? 'text-red-600 dark:text-red-400'
          : 'text-[var(--muted)]';

  const doctorColor =
    meta.statusTone === 'amber'
      ? 'text-[#a16207] dark:text-[#fbbf24]'
      : 'text-[#15803d] dark:text-[#34d399]';

  return (
    <div
      className="fixed inset-0 z-50 bg-[rgba(6,20,12,0.52)] flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={`Detalhes da consulta ${displayNum}`}
    >
      <div className="bg-[var(--surface)] border border-[var(--line)] rounded-2xl w-full max-w-[600px] max-h-[calc(100vh-32px)] flex flex-col overflow-hidden shadow-2xl">
        {/* Header matching reference screenshots */}
        <div className="px-6 py-4 border-b border-[var(--line)] flex items-center justify-between gap-3">
          <h2 className="text-lg sm:text-xl font-bold text-[var(--ink)]">
            Detalhes da consulta {displayNum}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar detalhes da consulta"
            className="h-8 w-8 rounded-lg grid place-items-center text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-2)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto">
          <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5 space-y-4">
            {/* Top status row */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-medium text-[var(--ink)]">Consulta médica</span>
                <span className="font-mono-num text-[var(--ink)]">
                  {data} às {hora}
                </span>
                <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${labelColor}`}>
                  <span className={`h-2 w-2 rounded-full ${dotColor}`} />
                  {meta.statusLabel}
                </span>
              </div>
              <span className="font-mono-num text-sm text-[var(--ink)]">{displayNum}</span>
            </div>

            {/* Doctor & Patient + collapsible chevron */}
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-0.5 text-xs sm:text-sm">
                <p className={`font-medium ${doctorColor}`}>Médico(a): {doctorName}</p>
                <p className="font-medium text-[#15803d] dark:text-[#34d399]">
                  Paciente: {paciente}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCardExpanded((v) => !v)}
                aria-label={cardExpanded ? 'Recolher detalhes' : 'Expandir detalhes'}
                className="h-7 w-7 rounded-lg grid place-items-center text-[var(--ink)] hover:bg-[var(--surface-2)] shrink-0"
              >
                {cardExpanded ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </button>
            </div>

            {cardExpanded && (
              <>
                {/* Box 1: Prontuário Médico */}
                <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-2)]/75 p-4 space-y-2.5 text-xs">
                  <strong className="block text-sm font-semibold text-[var(--ink)]">
                    Prontuário Médico
                  </strong>
                  {meta.hasClinicalRecord ? (
                    <>
                      <div className="space-y-1 text-[var(--muted)] leading-relaxed">
                        <p>
                          <span className="font-semibold text-[var(--ink)]/80">
                            #QUEIXA PRINCIPAL:
                          </span>{' '}
                          {meta.queixaPrincipal}
                        </p>
                        <p>
                          <span className="font-semibold text-[var(--ink)]/80">#HDA:</span>{' '}
                          {fullProntuario ? meta.hdaFull : meta.hdaShort}
                        </p>
                        {fullProntuario && (
                          <>
                            <p>
                              <span className="font-semibold text-[var(--ink)]/80">
                                #HISTÓRIA PATOLÓGICA:
                              </span>{' '}
                              {meta.historiaPregressa}
                            </p>
                            <p>
                              <span className="font-semibold text-[var(--ink)]/80">#CONDUTA:</span>{' '}
                              {meta.conduta}
                            </p>
                          </>
                        )}
                      </div>
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => setFullProntuario((v) => !v)}
                          className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--accent)] shadow-2xs"
                        >
                          {fullProntuario ? 'Ocultar prontuário completo' : 'Ver prontuário completo'}
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="space-y-1 text-[var(--muted)] leading-relaxed">
                      <p>
                        <span className="font-semibold text-[var(--ink)]/70">
                          #QUEIXA PRINCIPAL:
                        </span>{' '}
                        <span className="italic">—</span>
                      </p>
                      <p>
                        <span className="font-semibold text-[var(--ink)]/70">#HDA:</span>{' '}
                        <span className="italic">—</span>
                      </p>
                      <p className="text-[11px] text-[var(--muted)] pt-1">
                        {meta.statusLabel === 'Não aconteceu' || meta.statusLabel === 'Cancelada'
                          ? 'Sem registro clínico — consulta não foi realizada.'
                          : 'Em branco — ainda não houve atendimento para esta consulta.'}
                      </p>
                    </div>
                  )}
                </div>

                {/* Box 2: Motivo sem prescrição (ONLY when consulta realizada é sem receita) */}
                {showPrescriptionInfo && meta.hasClinicalRecord && !meta.hasReceita && (
                  <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-2)]/75 p-4 space-y-1.5 text-xs">
                    <strong className="block text-sm font-semibold text-[var(--ink)]">
                      Motivo sem prescrição
                    </strong>
                    <p className="text-[var(--muted)] leading-relaxed">{meta.motivoSemReceita}</p>
                  </div>
                )}

                {inlineAnamnese && (
                  <div className="rounded-xl border border-[var(--accent)]/35 bg-[var(--accent-soft)]/50 p-3.5 text-xs space-y-1">
                    <strong className="block text-[var(--accent)]">Resumo da Anamnese</strong>
                    <p className="text-[var(--ink)] leading-relaxed">
                      {anamneseSummary ||
                        (meta.queixaPrincipal
                          ? `Anamnese vinculada a ${paciente} (${displayNum}): queixa de ${meta.queixaPrincipal}; histórico clínico validado antes da consulta.`
                          : `Anamnese pré-consulta vinculada a ${paciente} (${displayNum}).`)}
                    </p>
                  </div>
                )}

                {/* Bottom 2 Buttons */}
                <div
                  className={`grid grid-cols-1 ${
                    showPrescriptionInfo ? 'sm:grid-cols-2' : ''
                  } gap-3 pt-1`}
                >
                  {showPrescriptionInfo && (
                    <button
                      type="button"
                      disabled={!meta.hasReceita}
                      onClick={() => {
                        if (!meta.hasReceita) return;
                        onOpenPrescription?.();
                      }}
                      className={`rounded-lg py-2.5 px-4 text-xs font-semibold transition-colors ${
                        meta.hasReceita
                          ? 'border border-[#15803d] text-[#15803d] dark:border-[#34d399] dark:text-[#34d399] hover:bg-[var(--accent-soft)]'
                          : 'border border-[var(--line)] text-[var(--muted)]/45 bg-[var(--surface)] cursor-not-allowed'
                      }`}
                    >
                      Ver receita médica
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      if (onOpenAnamnese) {
                        onOpenAnamnese();
                      } else {
                        setInlineAnamnese((v) => !v);
                      }
                    }}
                    className="rounded-lg border border-[#15803d] text-[#15803d] dark:border-[#34d399] dark:text-[#34d399] py-2.5 px-4 text-xs font-semibold hover:bg-[var(--accent-soft)] transition-colors"
                  >
                    Ver anamnese
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
