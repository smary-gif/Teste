import React, { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Info,
  Minus,
  Plus,
  Send,
  Stethoscope,
  X,
} from 'lucide-react';
import { MEDS } from '../data/defaults';
import type { PatientCase } from '../types';

export type DocValidationStatus = 'validado' | 'pendente' | 'invalido' | 'arquivado';

export interface ValidatedMedEntry {
  id: string;
  brand: string;
  name: string;
  spectrum: 'Full Spectrum' | 'Broad Spectrum';
  qty: number;
}

export interface DocAttachmentItem {
  id: string;
  title: string;
  date: string;
  size: string;
  category: string;
  fileType: string;
  status: DocValidationStatus;
  isRecipe: boolean;
  medico?: string;
  externalNoConsult?: boolean;
  validatedMeds?: ValidatedMedEntry[];
  confirmed?: boolean;
}

export interface DocumentCatalogItem {
  id: string;
  brand: 'cbdMD' | 'Planntz';
  name: string;
  spectrum: 'Full Spectrum' | 'Broad Spectrum';
}

export const DOCUMENT_MED_CATALOG: DocumentCatalogItem[] = [
  { id: 'cbdmd_01', brand: 'cbdMD', name: '#01 Full Spectrum CBD 30ml', spectrum: 'Full Spectrum' },
  { id: 'cbdmd_02', brand: 'cbdMD', name: '#02 Broad Spectrum CBD 30ml', spectrum: 'Broad Spectrum' },
  { id: 'cbdmd_03', brand: 'cbdMD', name: '#03 CBD Sleep PM 30ml Full', spectrum: 'Full Spectrum' },
  { id: 'cbdmd_04', brand: 'cbdMD', name: '#04 CBD+CBN Full Spectrum 30ml', spectrum: 'Full Spectrum' },
  { id: 'cbdmd_05', brand: 'cbdMD', name: '#05 Gummy D9 THC 20 gummies', spectrum: 'Full Spectrum' },
  { id: 'cbdmd_06', brand: 'cbdMD', name: '#06 Broad Spectrum CBD 3000mg 30ml', spectrum: 'Broad Spectrum' },
  { id: 'cbdmd_07', brand: 'cbdMD', name: '#07 Full Spectrum CBD 3000mg 30ml', spectrum: 'Full Spectrum' },
  { id: 'planntz_08', brand: 'Planntz', name: '#08 Planntz - Gummy D9 THC - 20 gummies', spectrum: 'Full Spectrum' },
  { id: 'planntz_09', brand: 'Planntz', name: '#09 Tablets D9 THC 40 unidades', spectrum: 'Full Spectrum' },
];

interface DocumentValidationModalProps {
  doc: DocAttachmentItem;
  patient: PatientCase;
  onClose: () => void;
  onSaveDraft: (docId: string, patch: Partial<DocAttachmentItem>) => void;
  onValidate: (docId: string, patch: Partial<DocAttachmentItem>) => void;
  onInvalidate: (docId: string, patch: Partial<DocAttachmentItem>) => void;
  onForwardToChat?: (text: string, label: string) => void;
  onToast: (msg: string) => void;
}

export function DocumentValidationModal({
  doc,
  patient,
  onClose,
  onSaveDraft,
  onValidate,
  onInvalidate,
  onForwardToChat,
  onToast,
}: DocumentValidationModalProps) {
  const [externalNoConsult, setExternalNoConsult] = useState<boolean>(
    Boolean(doc.externalNoConsult)
  );
  const medOptions = Array.from(
    new Set([patient.medico, ...MEDS].filter((m): m is string => Boolean(m && m.trim())))
  );
  const [selectedMedico, setSelectedMedico] = useState<string>(
    doc.medico || patient.medico || medOptions[0] || 'Dra. Paula Rezende'
  );
  const [externalDoctorName, setExternalDoctorName] = useState<string>(
    doc.externalNoConsult && doc.medico ? doc.medico : ''
  );
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [selectedCatalogId, setSelectedCatalogId] = useState<string>(
    doc.validatedMeds?.[0]?.id || ''
  );
  const [qty, setQty] = useState<number>(doc.validatedMeds?.[0]?.qty || 3);
  const [addedMeds, setAddedMeds] = useState<ValidatedMedEntry[]>(
    doc.validatedMeds ? doc.validatedMeds.slice() : []
  );
  const [confirmed, setConfirmed] = useState<boolean>(Boolean(doc.confirmed));

  const effectiveMedico = externalNoConsult
    ? externalDoctorName.trim() || 'Médico externo (receita sem consulta Click)'
    : selectedMedico;

  const selectedCatalog = DOCUMENT_MED_CATALOG.find((m) => m.id === selectedCatalogId);
  const groupedBrands: Array<'cbdMD' | 'Planntz'> = ['cbdMD', 'Planntz'];

  const handleAddMed = () => {
    if (!selectedCatalog) {
      onToast('Selecione um medicamento na lista antes de confirmar.');
      return;
    }
    setAddedMeds((prev) => {
      const idx = prev.findIndex((item) => item.id === selectedCatalog.id);
      if (idx >= 0) {
        return prev.map((item, i) => (i === idx ? { ...item, qty } : item));
      }
      return [
        ...prev,
        {
          id: selectedCatalog.id,
          brand: selectedCatalog.brand,
          name: selectedCatalog.name,
          spectrum: selectedCatalog.spectrum,
          qty,
        },
      ];
    });
    setSelectedCatalogId('');
    setDropdownOpen(false);
  };

  const buildCurrentMeds = (): ValidatedMedEntry[] => {
    if (addedMeds.length > 0) return addedMeds;
    if (selectedCatalog) {
      return [
        {
          id: selectedCatalog.id,
          brand: selectedCatalog.brand,
          name: selectedCatalog.name,
          spectrum: selectedCatalog.spectrum,
          qty,
        },
      ];
    }
    return [];
  };

  const effectiveMeds = buildCurrentMeds();
  const canValidate =
    confirmed &&
    (effectiveMeds.length > 0 || externalNoConsult) &&
    (externalNoConsult || Boolean(selectedMedico));

  const statusMeta: Record<DocValidationStatus, { label: string; cls: string }> = {
    validado: {
      label: 'Validado',
      cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    },
    pendente: {
      label: 'Validação pendente',
      cls: 'bg-slate-100 text-slate-600 border-slate-200',
    },
    invalido: {
      label: 'Inválido',
      cls: 'bg-red-50 text-red-700 border-red-200',
    },
    arquivado: {
      label: 'Arquivado',
      cls: 'bg-amber-50 text-amber-700 border-amber-200',
    },
  };

  const badge = statusMeta[doc.status];
  const accessCode = String(4700 + (patient.k % 89)).padStart(4, '0');
  const mevoHash = `MUIRA${60 + (patient.k % 35)}`;

  return (
    <div
      className="fixed inset-0 z-50 bg-[rgba(6,20,12,0.58)] grid place-items-center p-3 md:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Validação de Receita Médica"
    >
      <div className="bg-[var(--surface)] w-full max-w-[1100px] max-h-[92vh] rounded-2xl border border-[var(--line)] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[var(--line)] flex items-center justify-between gap-3 bg-[var(--surface)] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <h3 className="text-base font-bold text-[var(--ink)] truncate">
              {doc.isRecipe ? 'Receita Médica' : doc.title}
            </h3>
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badge.cls}`}
            >
              {badge.label}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar validação"
            className="h-8 w-8 rounded-lg border border-transparent hover:border-[var(--line)] grid place-items-center text-[var(--muted)] hover:text-[var(--ink)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 bg-[var(--surface-2)] grid lg:grid-cols-[1.25fr_0.9fr] gap-5 items-start">
          {/* Left: Mevo Saúde Prescription Document */}
          <div className="rounded-xl border border-slate-200 bg-white text-slate-900 shadow-xs overflow-hidden">
            <div className="max-h-[540px] overflow-y-auto p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-lg bg-sky-50 border border-sky-200 grid place-items-center shrink-0">
                      <svg viewBox="0 0 36 36" className="h-7 w-7" aria-hidden="true">
                        <path d="M6 10l12 6-6 10-6-16z" fill="#0ea5e9" />
                        <path d="M18 16l12-6-6 16-6-10z" fill="#0284c7" />
                      </svg>
                    </div>
                    <div className="border-l border-sky-300 pl-3">
                      <p className="font-serif italic text-sky-600 text-lg leading-none">
                        {externalNoConsult ? externalDoctorName.trim() || 'Médico Externo' : selectedMedico}
                      </p>
                      <span className="text-[10px] tracking-wide text-sky-500 uppercase">
                        CRM - PR 49.694
                      </span>
                    </div>
                  </div>

                  <div>
                    <span className="text-xs font-bold block text-slate-800">Paciente:</span>
                    <strong className="text-xl font-extrabold text-slate-950 block leading-tight mt-0.5">
                      {patient.nome}
                    </strong>
                  </div>

                  <div className="grid grid-cols-3 gap-4 text-xs">
                    <div>
                      <span className="font-bold block text-slate-800">CPF do Paciente:</span>
                      <span className="font-mono-num text-slate-700">119.014.439-57</span>
                    </div>
                    <div>
                      <span className="font-bold block text-slate-800">Nascimento:</span>
                      <span className="font-mono-num text-slate-700">29/12/2000</span>
                    </div>
                    <div>
                      <span className="font-bold block text-slate-800">Emissão:</span>
                      <span className="font-mono-num text-slate-700">{doc.date} - 18:08:53</span>
                    </div>
                  </div>
                </div>

                {/* QR Access Box matching Mevo Saúde */}
                <div className="rounded-xl bg-slate-100 border border-slate-200 p-3.5 w-full sm:w-[255px] shrink-0 space-y-2.5">
                  <div className="flex items-start justify-between gap-2.5">
                    <p className="text-xs leading-snug text-slate-800">
                      Você sabia que pode acessar esta receita no{' '}
                      <strong className="font-bold">seu celular?</strong>
                    </p>
                    <svg
                      viewBox="0 0 64 64"
                      className="h-16 w-16 shrink-0 bg-white p-1 rounded border border-slate-200"
                      aria-label="QR Code Mevo Saúde"
                    >
                      <rect x="4" y="4" width="16" height="16" fill="#0f172a" />
                      <rect x="7" y="7" width="10" height="10" fill="#ffffff" />
                      <rect x="10" y="10" width="4" height="4" fill="#0f172a" />
                      <rect x="44" y="4" width="16" height="16" fill="#0f172a" />
                      <rect x="47" y="7" width="10" height="10" fill="#ffffff" />
                      <rect x="50" y="10" width="4" height="4" fill="#0f172a" />
                      <rect x="4" y="44" width="16" height="16" fill="#0f172a" />
                      <rect x="7" y="47" width="10" height="10" fill="#ffffff" />
                      <rect x="10" y="50" width="4" height="4" fill="#0f172a" />
                      <path
                        d="M24 6h4v8h-4zm8 0h4v4h-4zm4 4h4v8h-4zm-12 8h8v4h-8zm12 4h4v4h-4zM6 24h8v4H6zm12 0h4v8h-4zm8 4h8v4h-8zm12-4h8v4h-8zm12 0h6v8h-6zm-26 8h4v8h-4zm8 4h8v4h-8zm12 0h10v4H44zm-38 0h8v4H6zm18 8h8v8h-8zm12 4h8v4h-8zm12-4h8v8h-8zm-12 8h4v8h-4zm8 4h8v4h-8z"
                        fill="#0f172a"
                      />
                    </svg>
                  </div>

                  <ol className="space-y-1.5 text-[10px] text-slate-700 leading-snug">
                    <li className="flex items-start gap-2">
                      <span className="h-4 w-4 rounded-full bg-slate-200 text-slate-700 font-bold grid place-items-center shrink-0">
                        1
                      </span>
                      <span>
                        Escaneie o QR Code ou acesse:{' '}
                        <strong className="font-bold text-slate-900">
                          re.mevosaude.com.br/{mevoHash}
                        </strong>
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="h-4 w-4 rounded-full bg-slate-200 text-slate-700 font-bold grid place-items-center shrink-0">
                        2
                      </span>
                      <span>
                        Você pode baixar o PDF ou acessar a via digital dos medicamentos prescritos
                        sempre que precisar
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="h-4 w-4 rounded-full bg-slate-200 text-slate-700 font-bold grid place-items-center shrink-0">
                        3
                      </span>
                      <span>
                        Seu código de acesso é:{' '}
                        <strong className="font-bold text-slate-900">{accessCode}</strong>
                      </span>
                    </li>
                  </ol>
                </div>
              </div>

              <hr className="border-slate-200" />

              {doc.isRecipe ? (
                <div className="space-y-3 text-xs text-slate-800 leading-relaxed">
                  <div>
                    <strong className="text-sm font-bold text-slate-950 block">
                      cbdMD - Tincture CBD Full Spectrum 200mg CBD + 2mg THC
                    </strong>
                    <span className="text-slate-700">
                      (Concentração total 6000mg CBD + 60mg THC) – 30ml --- (3 frascos)
                    </span>
                  </div>

                  <p className="font-medium">Via oral / sublingual:</p>
                  <p>Iniciar com 01 gota pela manhã e 02 gotas à noite (1 a 2 horas antes de dormir)</p>
                  <p>
                    Semana 2 (se houver boa tolerância):
                    <br />
                    Manter 01 gota pela manhã e 03 gotas à noite (1 a 2 horas antes de dormir)
                  </p>
                  <p>
                    Semana 3 (se houver boa tolerância):
                    <br />
                    Manter 02 gotas pela manhã e 04 gotas à noite (1 a 2 horas antes de dormir)
                  </p>
                  <p className="text-slate-500 pt-2">
                    Uso contínuo sob acompanhamento médico · Assinatura digital Mevo Saúde válida em
                    todo território nacional.
                  </p>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 text-xs text-slate-700">
                  <strong className="text-sm text-slate-900 block">{doc.title}</strong>
                  <p>
                    Documento anexado no prontuário de <strong>{patient.nome}</strong> ({doc.category}
                    ) em {doc.date}.
                  </p>
                  <p className="text-slate-500">
                    Conferir legibilidade, nome completo e CPF do titular antes de validar.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Right: Validation Form Cards */}
          <div className="space-y-3.5 text-xs">
            {/* 1. Indicar consulta */}
            <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 space-y-3">
              <h4 className="text-sm font-bold text-[var(--ink)]">Indicar consulta</h4>

              {!externalNoConsult ? (
                <div className="space-y-1.5">
                  <label
                    htmlFor="doc-val-medico"
                    className="block text-[11px] font-semibold text-[var(--muted)]"
                  >
                    Médico que realizou a consulta
                  </label>
                  <div className="relative">
                    <Stethoscope className="h-3.5 w-3.5 text-[var(--accent)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <select
                      id="doc-val-medico"
                      value={selectedMedico}
                      onChange={(e) => setSelectedMedico(e.target.value)}
                      className="w-full rounded-xl border border-[var(--line)] bg-[var(--surface-2)] pl-8 pr-3 py-2 text-xs font-semibold text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
                    >
                      {medOptions.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                  <p className="text-[11px] text-[var(--muted)]">
                    Consulta vinculada:{' '}
                    <strong className="text-[var(--ink)] font-mono-num">
                      #{284500 + patient.k}
                    </strong>{' '}
                    · {patient.data.replaceAll('-', '/')} às {patient.hora}
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <label
                    htmlFor="doc-val-ext-medico"
                    className="block text-[11px] font-semibold text-[var(--muted)]"
                  >
                    Médico prescritor da receita externa
                  </label>
                  <input
                    id="doc-val-ext-medico"
                    type="text"
                    value={externalDoctorName}
                    onChange={(e) => setExternalDoctorName(e.target.value)}
                    placeholder="Ex.: Dr. Guilherme Campos (CRM-PR 49.694)"
                    className="w-full rounded-xl border border-[var(--line)] bg-[var(--surface-2)] px-3 py-2 text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>
              )}

              <button
                type="button"
                onClick={() => setExternalNoConsult((v) => !v)}
                className={`w-full rounded-xl border p-3 flex items-start gap-2.5 text-left transition-colors ${
                  externalNoConsult
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--line)] bg-[var(--surface)] hover:border-[var(--accent)]'
                }`}
              >
                <span
                  className={`mt-0.5 h-4 w-4 rounded-full border grid place-items-center shrink-0 ${
                    externalNoConsult
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                      : 'border-[var(--line)] bg-[var(--surface)]'
                  }`}
                >
                  {externalNoConsult && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                </span>
                <div>
                  <strong className="block font-semibold text-[var(--ink)]">
                    Receita sem consulta.
                  </strong>
                  <span className="text-[11px] text-[var(--muted)] block">
                    O paciente trouxe uma receita externa.
                  </span>
                </div>
              </button>
            </div>

            {/* 2. Medicamentos */}
            <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 space-y-3 relative">
              <h4 className="text-sm font-bold text-[var(--ink)]">Medicamentos</h4>

              <div className="flex items-center gap-2 relative">
                <div className="flex-1 min-w-0 relative">
                  <button
                    type="button"
                    onClick={() => setDropdownOpen((v) => !v)}
                    className={`w-full rounded-xl border bg-[var(--surface)] px-3 py-2 text-xs flex items-center justify-between gap-2 text-left transition-colors ${
                      dropdownOpen
                        ? 'border-sky-500 ring-2 ring-sky-500/20'
                        : 'border-sky-400/70 hover:border-sky-500'
                    }`}
                  >
                    <span
                      className={`truncate ${
                        selectedCatalog ? 'text-[var(--ink)] font-semibold' : 'text-[var(--muted)]'
                      }`}
                    >
                      {selectedCatalog ? selectedCatalog.name : 'Selecione o medicamento'}
                    </span>
                    {dropdownOpen ? (
                      <ChevronUp className="h-3.5 w-3.5 text-[var(--muted)] shrink-0" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 text-[var(--muted)] shrink-0" />
                    )}
                  </button>

                  {dropdownOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-20"
                        onClick={() => setDropdownOpen(false)}
                      />
                      <div className="absolute left-0 right-0 top-full mt-1.5 z-30 rounded-xl border border-[var(--line)] bg-[var(--surface)] shadow-2xl max-h-64 overflow-y-auto">
                        {groupedBrands.map((brand) => (
                          <div key={brand}>
                            <div className="px-3 py-2 bg-[var(--surface-2)] text-xs font-bold text-[var(--ink)] sticky top-0 border-b border-[var(--line)]">
                              {brand}
                            </div>
                            <div className="divide-y divide-[var(--line)]/60">
                              {DOCUMENT_MED_CATALOG.filter((m) => m.brand === brand).map((item) => {
                                const isSel = selectedCatalogId === item.id;
                                return (
                                  <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => {
                                      setSelectedCatalogId(item.id);
                                      setDropdownOpen(false);
                                    }}
                                    className={`w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left text-xs transition-colors ${
                                      isSel
                                        ? 'bg-sky-50 dark:bg-sky-950/50 text-[var(--ink)] font-semibold'
                                        : 'hover:bg-[var(--surface-2)] text-[var(--ink)]'
                                    }`}
                                  >
                                    <span className="leading-snug">{item.name}</span>
                                    <span className="rounded-full bg-[var(--surface-2)] border border-[var(--line)] px-2 py-0.5 text-[10px] font-medium text-[var(--muted)] shrink-0 whitespace-nowrap">
                                      {item.spectrum}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>

                {/* Quantity stepper (- 03 +) */}
                <div className="inline-flex items-center rounded-xl border border-[var(--line)] bg-[var(--surface)] h-9 shrink-0">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    aria-label="Diminuir quantidade"
                    className="px-2 h-full text-[var(--muted)] hover:text-[var(--ink)]"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <span className="w-7 text-center font-mono-num font-semibold text-[var(--ink)]">
                    {String(qty).padStart(2, '0')}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.min(24, q + 1))}
                    aria-label="Aumentar quantidade"
                    className="px-2 h-full text-[var(--muted)] hover:text-[var(--ink)]"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>

                {/* Confirm / Add button */}
                <button
                  type="button"
                  onClick={handleAddMed}
                  title="Adicionar medicamento à validação"
                  aria-label="Adicionar medicamento"
                  className={`h-9 w-9 rounded-xl grid place-items-center shrink-0 transition-colors ${
                    selectedCatalog
                      ? 'bg-[var(--accent)] text-white hover:brightness-105'
                      : 'bg-[var(--surface-2)] border border-[var(--line)] text-[var(--muted)]'
                  }`}
                >
                  <Check className="h-4 w-4" />
                </button>
              </div>

              {/* Added medications list */}
              {addedMeds.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  {addedMeds.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-2.5 py-1.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0 flex items-center gap-2">
                        <span className="font-mono-num font-bold text-[var(--accent)]">
                          {String(m.qty).padStart(2, '0')}x
                        </span>
                        <span className="truncate font-semibold text-[var(--ink)]">{m.name}</span>
                        <span className="rounded-full bg-[var(--surface)] border border-[var(--line)] px-1.5 py-0.5 text-[10px] text-[var(--muted)] shrink-0">
                          {m.spectrum}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setAddedMeds((prev) => prev.filter((item) => item.id !== m.id))
                        }
                        aria-label={`Remover ${m.name}`}
                        className="text-[var(--muted)] hover:text-red-500 p-0.5"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Confirmation checkbox */}
              <label className="flex items-start gap-2.5 cursor-pointer pt-1 text-[11px] text-[var(--muted)] leading-snug">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-[var(--line)] accent-[var(--accent)] shrink-0"
                />
                <span>
                  Ao marcar esta opção, você confirma que os dados informados estão corretos e de
                  acordo com o documento.
                </span>
              </label>
            </div>

            {/* 3. Dados do arquivo */}
            <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 space-y-2.5">
              <h4 className="text-sm font-bold text-[var(--ink)]">Dados do arquivo</h4>
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[var(--muted)]">Nome do arquivo</span>
                  <span className="inline-flex items-center gap-1 font-medium text-[var(--ink)] text-right truncate">
                    {doc.title}
                    <Info className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[var(--muted)]">Tamanho</span>
                  <span className="font-mono-num text-[var(--ink)]">{doc.size}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[var(--muted)]">Anexado em</span>
                  <span className="font-mono-num text-[var(--ink)]">{doc.date}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[var(--muted)]">Tipo</span>
                  <span className="font-semibold text-[var(--ink)]">{doc.fileType}</span>
                </div>
                <div className="flex items-center justify-between gap-3 pt-1 border-t border-[var(--line)]">
                  <span className="text-[var(--muted)]">Médico da consulta</span>
                  <span className="font-semibold text-[var(--ink)] text-right truncate">
                    {effectiveMedico}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-[var(--line)] bg-[var(--surface)] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div>
            {doc.isRecipe && onForwardToChat && (
              <button
                type="button"
                onClick={() => {
                  const medsSummary =
                    effectiveMeds.length > 0
                      ? effectiveMeds
                          .map((m) => `${String(m.qty).padStart(2, '0')}x ${m.name}`)
                          .join(', ')
                      : 'cbdMD - Tincture CBD Full Spectrum 200mg (3 frascos)';
                  onForwardToChat(
                    `Olá, ${patient.first}! Segue a via digital da sua receita médica (${doc.title}):\n• Médico que realizou a consulta: ${effectiveMedico}\n• Prescrição: ${medsSummary}\n• Código de acesso Mevo Saúde: ${accessCode}\n• Link digital: https://re.mevosaude.com.br/${mevoHash}`,
                    'Receita Médica'
                  );
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-3 py-2 text-xs font-semibold text-[var(--ink)] hover:border-[var(--accent)]"
              >
                <Send className="h-3.5 w-3.5 text-[var(--accent)]" />
                Encaminhar no chat
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5 ml-auto">
            <button
              type="button"
              onClick={() =>
                onInvalidate(doc.id, {
                  status: 'invalido',
                  medico: effectiveMedico,
                  externalNoConsult,
                  validatedMeds: effectiveMeds,
                  confirmed,
                })
              }
              className="rounded-lg border border-red-400 px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
            >
              Invalidar
            </button>

            <button
              type="button"
              onClick={() =>
                onSaveDraft(doc.id, {
                  medico: effectiveMedico,
                  externalNoConsult,
                  validatedMeds: effectiveMeds,
                  confirmed,
                })
              }
              className="rounded-lg bg-[#1f4e2a] text-white px-4 py-2 text-xs font-semibold hover:brightness-110"
            >
              Salvar
            </button>

            <button
              type="button"
              disabled={!canValidate}
              onClick={() =>
                onValidate(doc.id, {
                  status: 'validado',
                  medico: effectiveMedico,
                  externalNoConsult,
                  validatedMeds: effectiveMeds,
                  confirmed: true,
                })
              }
              className={`rounded-lg px-4 py-2 text-xs font-semibold text-white transition-colors ${
                canValidate
                  ? 'bg-[#16a34a] hover:brightness-105'
                  : 'bg-[#787f7a] cursor-not-allowed opacity-85'
              }`}
            >
              Validar documento
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
