import React from 'react';
import {
  CheckCircle2,
  Copy,
  FileText,
  Printer,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { PatientCase } from '../types';

export interface PrescriptionPreviewTarget {
  num: string;
  medico: string;
  data: string;
  tipo?: string;
}

interface PrescriptionViewerModalProps {
  patient: {
    id?: string;
    nome: string;
    first: string;
    proc: string;
    k?: number;
  };
  target: PrescriptionPreviewTarget;
  onClose: () => void;
  onToast: (msg: string) => void;
  onForwardToChat?: (text: string, label: string) => void;
  onOpenSolicitation?: () => void;
}

function deterministicCpf(seed: number): string {
  const a = String(110 + ((seed * 37) % 880)).padStart(3, '0');
  const b = String(10 + ((seed * 53) % 889)).padStart(3, '0');
  const c = String(100 + ((seed * 71) % 899)).padStart(3, '0');
  const d = String(10 + ((seed * 19) % 89)).padStart(2, '0');
  return `${a}.${b}.${c}-${d}`;
}

function deterministicAccessCode(seed: number): string {
  return String(1000 + ((seed * 733 + 4707) % 8999));
}

function deterministicMevoSlug(seed: number): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  let val = seed * 97 + 12345;
  for (let i = 0; i < 7; i++) {
    out += alphabet[val % alphabet.length];
    val = Math.floor(val / 3) + 17 * (i + 1);
  }
  return out;
}

function deterministicCrm(medico: string, seed: number): string {
  if (/guilherme/i.test(medico)) return 'CRM 49694 PR · Medicina de Família e Comunidade - RQE 37782';
  const num = 32100 + ((seed * 419) % 59000);
  const ufs = ['SP', 'PR', 'RJ', 'MG', 'RS', 'SC'];
  return `CRM ${num} ${ufs[seed % ufs.length]} · Prescritor Canabinoide`;
}

export function buildPrescriptionChatMessage(
  patientFirst: string,
  target: PrescriptionPreviewTarget,
  seed = 1
): string {
  const slug = deterministicMevoSlug(seed);
  const code = deterministicAccessCode(seed);
  return (
    `Olá, ${patientFirst}! Segue sua receita médica digital emitida na consulta ${target.num} (${target.data}) com ${target.medico}:\n` +
    `• Link Mevo Saúde: https://re.mevosaude.com.br/${slug}\n` +
    `• Código de acesso: ${code}\n` +
    `• Prescrição: cbdMD Tincture CBD Full Spectrum 200mg CBD + 2mg THC (30ml · 3 frascos) + cbdMD Delta 9 Gummy Vibe (20 gomas · 3 frascos)\n` +
    `• PDF anexo: Receita_${patientFirst.replace(/\s+/g, '_')}.pdf`
  );
}

export function PrescriptionViewerModal({
  patient,
  target,
  onClose,
  onToast,
  onForwardToChat,
  onOpenSolicitation,
}: PrescriptionViewerModalProps) {
  const seed = patient.k ?? 7;
  const cpf = deterministicCpf(seed);
  const accessCode = deterministicAccessCode(seed);
  const mevoUrl = `re.mevosaude.com.br/${deterministicMevoSlug(seed)}`;
  const crmLabel = deterministicCrm(target.medico, seed);

  const copyText = (text: string, msg: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(() => onToast(msg))
        .catch(() => onToast(msg));
    } else {
      onToast(msg);
    }
  };

  const handleForward = () => {
    const msg = buildPrescriptionChatMessage(patient.first, target, seed);
    copyText(`https://${mevoUrl} · Código: ${accessCode}`, 'Link e código da receita copiados.');
    if (onForwardToChat) {
      onForwardToChat(msg, 'Receita Médica Digital');
      onClose();
    } else {
      onToast('Resumo da receita copiado para encaminhamento no chat.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[rgba(6,20,12,0.58)] flex items-center justify-center p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={`Receita médica de ${patient.nome}`}
    >
      <div className="bg-[var(--surface-2)] border border-[var(--line)] rounded-2xl w-full max-w-[920px] max-h-[calc(100vh-28px)] flex flex-col overflow-hidden shadow-2xl">
        {/* Top bar */}
        <div className="px-5 py-3.5 bg-[var(--surface)] border-b border-[var(--line)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] grid place-items-center shrink-0">
              <FileText className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm sm:text-base font-bold truncate">
                  Receita Médica Digital · {target.num}
                </h2>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  ICP-Brasil
                </span>
              </div>
              <p className="text-[11px] text-[var(--muted)] truncate">
                {patient.nome} · Emitida em {target.data} · {target.medico}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)]">
              Via Digital
            </span>

            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar visualização da receita"
              className="h-8 w-8 rounded-lg border border-[var(--line)] grid place-items-center hover:border-[var(--accent)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {/* Digital prescription document styled like Mevo Saúde */}
          <div className="mx-auto max-w-[760px] rounded-xl border border-slate-200 bg-white text-slate-900 shadow-sm p-6 sm:p-8 space-y-6">
              {/* Top Mevo Header */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-200 pb-5">
                <div className="space-y-3">
                  <div>
                    <p className="text-base font-semibold text-sky-700">{target.medico}</p>
                    <p className="text-[11px] text-slate-500">{crmLabel}</p>
                  </div>

                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold text-slate-500 block">
                      Paciente:
                    </span>
                    <strong className="text-lg font-bold block text-slate-900">
                      {patient.nome}
                    </strong>
                    <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs pt-1">
                      <span>
                        <span className="text-slate-500 block text-[10px]">CPF do Paciente:</span>
                        <strong className="font-mono tabular-nums">{cpf}</strong>
                      </span>
                      <span>
                        <span className="text-slate-500 block text-[10px]">Protocolo:</span>
                        <strong className="font-mono tabular-nums">{patient.proc}</strong>
                      </span>
                      <span>
                        <span className="text-slate-500 block text-[10px]">Emissão:</span>
                        <strong className="font-mono tabular-nums">{target.data}</strong>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Mevo QR Access Box */}
                <div className="rounded-xl bg-slate-100 border border-slate-200 p-3.5 max-w-[300px] shrink-0 space-y-2 text-[11px]">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-800 leading-snug">
                        Você sabia que pode acessar esta receita no seu celular?
                      </p>
                      <p className="text-[10px] text-slate-600 mt-1">
                        Acesse:{' '}
                        <strong className="text-slate-900 font-mono break-all">{mevoUrl}</strong>
                      </p>
                    </div>
                    {/* Crisp deterministic QR pattern SVG */}
                    <svg
                      viewBox="0 0 36 36"
                      className="h-14 w-14 shrink-0 bg-white p-1 rounded border border-slate-300"
                      aria-label="QR Code da receita"
                    >
                      <rect x="2" y="2" width="10" height="10" fill="none" stroke="#0f172a" strokeWidth="2" />
                      <rect x="5" y="5" width="4" height="4" fill="#0f172a" />
                      <rect x="24" y="2" width="10" height="10" fill="none" stroke="#0f172a" strokeWidth="2" />
                      <rect x="27" y="5" width="4" height="4" fill="#0f172a" />
                      <rect x="2" y="24" width="10" height="10" fill="none" stroke="#0f172a" strokeWidth="2" />
                      <rect x="5" y="27" width="4" height="4" fill="#0f172a" />
                      <rect x="15" y="4" width="3" height="3" fill="#0f172a" />
                      <rect x="16" y="10" width="4" height="3" fill="#0f172a" />
                      <rect x="14" y="16" width="8" height="4" fill="#0f172a" />
                      <rect x="25" y="16" width="4" height="4" fill="#0f172a" />
                      <rect x="4" y="16" width="6" height="3" fill="#0f172a" />
                      <rect x="16" y="24" width="4" height="5" fill="#0f172a" />
                      <rect x="24" y="25" width="8" height="3" fill="#0f172a" />
                      <rect x="28" y="30" width="5" height="4" fill="#0f172a" />
                    </svg>
                  </div>
                  <div className="pt-1.5 border-t border-slate-200 flex items-center justify-between">
                    <span className="text-slate-600">Código de acesso:</span>
                    <strong className="font-mono text-xs text-slate-900">{accessCode}</strong>
                  </div>
                </div>
              </div>

              {/* Medication 1 */}
              <div className="space-y-2.5 text-xs leading-relaxed">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900">
                    cbdMD - Tincture CBD Full Spectrum 200mg CBD + 2mg THC
                  </h3>
                  <span className="font-mono text-[11px] font-semibold text-slate-600">
                    (30ml · 3 frascos)
                  </span>
                </div>
                <p className="text-slate-600">
                  (Concentração total 6000mg CBD + 60mg THC) · Via oral / sublingual
                </p>
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-1 text-slate-700">
                  <p>
                    <strong>Semana 1:</strong> Iniciar com 01 gota pela manhã e 02 gotas à noite (1 a 2 horas antes de dormir).
                  </p>
                  <p>
                    <strong>Semana 2 (se boa tolerância):</strong> Manter 01 gota pela manhã e 03 gotas à noite.
                  </p>
                  <p>
                    <strong>Semana 3:</strong> Aumentar para 02 gotas pela manhã e 03 gotas à noite.
                  </p>
                  <p>
                    <strong>Semana 4:</strong> Aumentar para 02 gotas pela manhã e 04 gotas à noite.
                  </p>
                  <p className="pt-1 text-slate-600">
                    <strong>Modo de uso:</strong> Aplicar o óleo sob a língua e manter por 30 segundos antes de engolir. Agitar suavemente antes de usar e evitar água/alimentos por 10 min antes e após.
                  </p>
                </div>
              </div>

              {/* Medication 2 */}
              <div className="space-y-2.5 text-xs leading-relaxed pt-2 border-t border-slate-200">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900">
                    cbdMD – Delta 9 Gummy Vibe - (full spectrum)
                  </h3>
                  <span className="font-mono text-[11px] font-semibold text-slate-600">
                    (20 gomas · 3 frascos)
                  </span>
                </div>
                <p className="text-slate-600">
                  (Concentração 10mg THC + 60mg CBD | contém açúcar) · Uso Oral
                </p>
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-1 text-slate-700">
                  <p>
                    <strong>Semana 1:</strong> Iniciar com ¼ de goma à noite, 1 hora antes de dormir, por 7 dias.
                  </p>
                  <p>
                    <strong>Semana 2 a 4:</strong> Progressão gradual de ¼ de goma a cada 7 dias (½ goma na sem. 2; ¾ na sem. 3; até 1 goma inteira na sem. 4), respeitando tolerabilidade clínica.
                  </p>
                </div>
              </div>

              {/* ICP-Brasil Footer */}
              <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-500">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span>
                    Assinado digitalmente conforme <strong>ICP-Brasil</strong> (MP 2.200-2/2001) por{' '}
                    <strong className="text-slate-700">{target.medico}</strong> · Validar em{' '}
                    <span className="font-mono">validar.iti.gov.br</span>
                  </span>
                </div>
            <span className="font-mono text-[10px]">farmacias.mevosaude.com.br</span>
          </div>
        </div>
      </div>

        {/* Footer actions */}
        <div className="px-5 py-3.5 bg-[var(--surface)] border-t border-[var(--line)] flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                copyText(
                  `https://${mevoUrl} · Código de acesso: ${accessCode} · Paciente: ${patient.nome} (CPF ${cpf})`,
                  'Link Mevo Saúde e código copiados.'
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2 font-semibold hover:border-[var(--accent)]"
            >
              <Copy className="h-3.5 w-3.5 text-[var(--accent)]" />
              Copiar link e código
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2 font-semibold hover:border-[var(--accent)]"
            >
              <Printer className="h-3.5 w-3.5 text-[var(--muted)]" />
              Imprimir / Salvar PDF
            </button>
            {onOpenSolicitation && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSolicitation();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2 font-semibold hover:border-[var(--accent)]"
              >
                <FileText className="h-3.5 w-3.5 text-[var(--accent)]" />
                Abrir Solicitação (ex.: inclusão de CPF)
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleForward}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] px-4 py-2 font-semibold hover:brightness-105 ml-auto"
          >
            <Send className="h-3.5 w-3.5" />
            Encaminhar receita no chat
          </button>
        </div>
      </div>
    </div>
  );
}

export function getPatientFirstName(p: PatientCase | { nome: string; first?: string }): string {
  return p.first || p.nome.split(' ')[0] || p.nome;
}
