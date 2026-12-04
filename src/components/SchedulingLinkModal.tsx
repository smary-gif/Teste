import React, { useMemo, useState } from 'react';
import { Calendar, Check, ChevronLeft, Clock, Leaf, X } from 'lucide-react';
import { getTodayMeta, pad } from '../utils/helpers';

interface SchedulingDayOption {
  dateKey: string;
  dataBr: string;
  dayNum: string;
  monthSlash: string;
  labelTop: string;
  monthTitle: string;
  slots: string[];
}

const BASE_20MIN_SLOTS = [
  '08:00',
  '08:20',
  '08:40',
  '09:00',
  '09:20',
  '09:40',
  '10:00',
  '10:20',
  '10:40',
  '11:00',
  '11:20',
  '11:40',
  '12:00',
  '12:20',
  '12:40',
  '13:00',
  '13:20',
  '13:40',
  '14:00',
  '14:20',
  '14:40',
  '15:00',
  '15:20',
  '15:40',
  '16:00',
  '16:20',
  '16:40',
  '17:00',
  '17:20',
  '17:40',
];

function formatCpfInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

function buildMonthHeading(d: Date): string {
  const formatted = new Intl.DateTimeFormat('pt-BR', {
    month: 'long',
    year: 'numeric',
  }).format(d);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

function buildAvailableDays(): SchedulingDayOption[] {
  const { today } = getTodayMeta();
  const now = new Date();
  const nowMins = now.getHours() * 60 + now.getMinutes();

  const d = new Date(today);
  const dateKey = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const dayNum = pad(d.getDate());
  const monthSlash = `/${pad(d.getMonth() + 1)}`;
  const dataBr = `${dayNum}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;

  const upcoming = BASE_20MIN_SLOTS.filter((slot) => {
    const [hh, mm] = slot.split(':').map(Number);
    return hh * 60 + mm >= nowMins + 10;
  });
  // Garante horários disponíveis na simulação mesmo em testes noturnos
  const slots = upcoming.length >= 6 ? upcoming.slice(0, 20) : BASE_20MIN_SLOTS.slice(10, 30);

  return [
    {
      dateKey,
      dataBr,
      dayNum,
      monthSlash,
      labelTop: 'Hoje',
      monthTitle: buildMonthHeading(d),
      slots,
    },
  ];
}

export function SchedulingLinkModal({
  defaultNome,
  defaultEmail,
  defaultCpf,
  linkUrl,
  onClose,
  onConfirm,
}: {
  defaultNome: string;
  defaultEmail: string;
  defaultCpf: string;
  linkUrl: string;
  onClose: () => void;
  onConfirm: (payload: {
    dateKey: string;
    dataBr: string;
    hora: string;
    nome: string;
    email: string;
    cpf: string;
  }) => void;
}) {
  const days = useMemo(() => buildAvailableDays(), []);
  const [selectedDateKey, setSelectedDateKey] = useState<string>(days[0]?.dateKey || '');
  const [selectedHora, setSelectedHora] = useState<string>('');
  const [showAllSlots, setShowAllSlots] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);

  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [cpf, setCpf] = useState('');
  const [formError, setFormError] = useState('');

  const selectedDay = days.find((d) => d.dateKey === selectedDateKey) || days[0];
  const visibleSlots = showAllSlots ? selectedDay.slots : selectedDay.slots.slice(0, 6);

  const handleSelectDay = (dk: string) => {
    setSelectedDateKey(dk);
    setSelectedHora('');
    setShowAllSlots(false);
  };

  const handleSubmitStep2 = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNome = nome.trim();
    const cleanEmail = email.trim();
    const cleanCpfDigits = cpf.replace(/\D/g, '');

    if (cleanNome.length < 3) {
      setFormError('Informe o nome completo do paciente.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFormError('Informe um e-mail válido.');
      return;
    }
    if (cleanCpfDigits.length !== 11) {
      setFormError('Informe um CPF válido com 11 dígitos.');
      return;
    }

    setFormError('');
    onConfirm({
      dateKey: selectedDay.dateKey,
      dataBr: selectedDay.dataBr,
      hora: selectedHora,
      nome: cleanNome,
      email: cleanEmail,
      cpf: formatCpfInput(cleanCpfDigits),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Link de agendamento da consulta"
    >
      <div className="bg-white text-[#111827] w-full max-w-[480px] max-h-[92vh] rounded-2xl shadow-2xl overflow-hidden flex flex-col border border-[#e5e7eb]">
        {/* Top ClickCannabis header */}
        <div className="px-6 pt-5 pb-3 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 rounded-full bg-[#4f9a5d] text-white grid place-items-center shadow-xs shrink-0">
              <Leaf className="h-4.5 w-4.5" />
            </div>
            <span className="text-[11px] text-[#6b7280] font-mono-num truncate" title={linkUrl}>
              {linkUrl}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar link de agendamento"
            className="h-8 w-8 rounded-full border border-[#e5e7eb] text-[#6b7280] hover:text-[#111827] hover:bg-[#f3f4f6] grid place-items-center shrink-0 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {step === 1 ? (
          <>
            <div className="px-6 pb-5 overflow-y-auto flex-1 space-y-5">
              <div>
                <h2 className="text-[22px] font-bold tracking-tight text-[#111827] leading-snug">
                  Selecione um dia e horário
                </h2>
                <p className="text-xs text-[#6b7280] mt-1">
                  Fuso horário atual: Horário de Brasília
                </p>
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-[#111827]">
                  {selectedDay.monthTitle}
                </h3>

                <div className="grid grid-cols-3 gap-2.5">
                  {days.map((day) => {
                    const isSelected = day.dateKey === selectedDay.dateKey;
                    return (
                      <button
                        key={day.dateKey}
                        type="button"
                        onClick={() => handleSelectDay(day.dateKey)}
                        className={`rounded-xl px-2.5 py-3 text-center transition-all flex flex-col items-center justify-center min-h-[104px] ${
                          isSelected
                            ? 'bg-white border-2 border-[#3b8250] shadow-xs'
                            : 'bg-[#f3f4f6] border border-[#e5e7eb] text-[#4b5563] hover:bg-[#e5e7eb]/70'
                        }`}
                      >
                        <span
                          className={`text-[11px] font-medium ${
                            isSelected ? 'text-[#6b7280]' : 'text-[#6b7280]'
                          }`}
                        >
                          {day.labelTop}
                        </span>
                        <div className="mt-1 flex items-baseline justify-center font-mono-num text-[#111827]">
                          <span className="text-[22px] font-bold leading-none">{day.dayNum}</span>
                          <span className="text-sm font-semibold text-[#374151]">
                            {day.monthSlash}
                          </span>
                        </div>
                        <span
                          className={`mt-2 inline-flex items-center gap-1 text-[10px] font-medium leading-tight ${
                            isSelected ? 'text-[#374151]' : 'text-[#6b7280]'
                          }`}
                        >
                          <span className="h-2 w-2 rounded-full bg-[#2e7d32] shrink-0" />
                          <span>{day.slots.length} horários disponíveis</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs text-[#6b7280]">
                  <span>Escolha um horário</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    20 minutos
                  </span>
                </div>

                <div className="space-y-2">
                  {visibleSlots.map((slot) => {
                    const active = selectedHora === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setSelectedHora(slot)}
                        className={`w-full rounded-xl py-3 px-4 text-center text-base font-bold font-mono-num transition-all ${
                          active
                            ? 'border-2 border-[#2e7d32] bg-[#f0fdf4] text-[#14532d] shadow-2xs'
                            : 'border border-[#e5e7eb] bg-white text-[#111827] hover:border-[#3b8250]'
                        }`}
                      >
                        {slot}
                      </button>
                    );
                  })}
                </div>

                {!showAllSlots && selectedDay.slots.length > 6 && (
                  <div className="pt-1 text-center">
                    <button
                      type="button"
                      onClick={() => setShowAllSlots(true)}
                      className="text-xs font-semibold text-[#2e7d32] hover:underline py-1"
                    >
                      Carregar mais opções de horários
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="border-t border-[#e5e7eb] bg-white px-6 pt-4 pb-3 shrink-0 space-y-3">
              <button
                type="button"
                disabled={!selectedHora}
                onClick={() => {
                  if (!selectedHora) return;
                  setFormError('');
                  setStep(2);
                }}
                className={`w-full rounded-full py-3.5 px-6 text-sm font-semibold transition-all ${
                  selectedHora
                    ? 'bg-[#2e7d32] hover:bg-[#1b5e20] text-white shadow-sm cursor-pointer'
                    : 'bg-[#d1d5db] text-white cursor-not-allowed'
                }`}
              >
                Continuar
              </button>

              <div className="flex items-center justify-between pt-1 text-[11px] text-[#6b7280]">
                <Leaf className="h-4 w-4 text-[#2e7d32]" />
                <span>© 2026 Direitos reservados</span>
              </div>
            </div>
          </>
        ) : (
          <form onSubmit={handleSubmitStep2} className="flex flex-col flex-1 min-h-0">
            <div className="px-6 pb-5 overflow-y-auto flex-1 space-y-4">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#2e7d32] hover:underline"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Alterar dia ou horário
              </button>

              <div className="rounded-xl border border-[#bbf7d0] bg-[#f0fdf4] px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="h-8 w-8 rounded-full bg-[#2e7d32] text-white grid place-items-center shrink-0">
                    <Calendar className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[11px] text-[#166534]">Horário selecionado</span>
                    <strong className="block text-sm font-bold text-[#14532d] font-mono-num">
                      {selectedDay.dataBr} às {selectedHora}
                    </strong>
                  </div>
                </div>
                <span className="text-[11px] font-medium text-[#166534] shrink-0">
                  20 minutos
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-[#111827]">
                    Informe seus dados para agendar
                  </h2>
                  <p className="text-xs text-[#6b7280]">
                    Preencha nome completo, e-mail e CPF e clique em Concluir.
                  </p>
                </div>
                {(defaultNome || defaultEmail || defaultCpf) && (
                  <button
                    type="button"
                    onClick={() => {
                      setNome(defaultNome);
                      setEmail(defaultEmail);
                      setCpf(formatCpfInput(defaultCpf));
                      setFormError('');
                    }}
                    className="rounded-lg border border-[#d1d5db] bg-[#f9fafb] px-2.5 py-1 text-[11px] font-semibold text-[#374151] hover:border-[#2e7d32] hover:text-[#2e7d32]"
                  >
                    Usar dados do cadastro
                  </button>
                )}
              </div>

              <div className="space-y-3">
                <label className="block space-y-1">
                  <span className="block text-xs font-semibold text-[#374151]">
                    Nome completo <span className="text-red-500">*</span>
                  </span>
                  <input
                    type="text"
                    value={nome}
                    onChange={(e) => {
                      setNome(e.target.value);
                      if (formError) setFormError('');
                    }}
                    placeholder="Ex.: Maria Silva Santos"
                    className="w-full rounded-xl border border-[#d1d5db] bg-white px-3.5 py-2.5 text-sm text-[#111827] placeholder:text-[#9ca3af] focus:outline-none focus:border-[#2e7d32]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="block text-xs font-semibold text-[#374151]">
                    E-mail <span className="text-red-500">*</span>
                  </span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (formError) setFormError('');
                    }}
                    placeholder="Ex.: maria@email.com"
                    className="w-full rounded-xl border border-[#d1d5db] bg-white px-3.5 py-2.5 text-sm text-[#111827] placeholder:text-[#9ca3af] focus:outline-none focus:border-[#2e7d32]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="block text-xs font-semibold text-[#374151]">
                    CPF <span className="text-red-500">*</span>
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={cpf}
                    onChange={(e) => {
                      setCpf(formatCpfInput(e.target.value));
                      if (formError) setFormError('');
                    }}
                    placeholder="000.000.000-00"
                    className="w-full rounded-xl border border-[#d1d5db] bg-white px-3.5 py-2.5 text-sm font-mono-num text-[#111827] placeholder:text-[#9ca3af] focus:outline-none focus:border-[#2e7d32]"
                  />
                </label>

                {formError && (
                  <p className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs font-medium text-red-700">
                    {formError}
                  </p>
                )}
              </div>
            </div>

            <div className="border-t border-[#e5e7eb] bg-white px-6 pt-4 pb-3 shrink-0 space-y-3">
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#2e7d32] hover:bg-[#1b5e20] text-white py-3.5 px-6 text-sm font-semibold shadow-sm transition-colors cursor-pointer"
              >
                <Check className="h-4 w-4" />
                Concluir
              </button>

              <div className="flex items-center justify-between pt-1 text-[11px] text-[#6b7280]">
                <Leaf className="h-4 w-4 text-[#2e7d32]" />
                <span>© 2026 Direitos reservados</span>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
