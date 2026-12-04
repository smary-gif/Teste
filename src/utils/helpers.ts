import type { AtendStatus, AtendTabKey, PatientCase, ShortcutItem } from '../types';

export function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function nowTime(): string {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function norm(s: string | null | undefined): string {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function normCmd(s: string | null | undefined): string {
  return norm(s).replace(/\s+/g, '');
}

export function cmdIs(value: string, cmd: string): boolean {
  return normCmd(value) === normCmd(cmd);
}

export function getTodayMeta() {
  const today = new Date();
  const y = today.getFullYear();
  const m = pad(today.getMonth() + 1);
  const d = pad(today.getDate());
  const yest = new Date(today);
  yest.setDate(yest.getDate() - 1);
  return {
    today,
    todayKey: `${y}-${m}-${d}`,
    todayBr: `${d}-${m}-${y}`,
    todaySl: `${d}/${m}/${y}`,
    yestSl: `${pad(yest.getDate())}/${pad(yest.getMonth() + 1)}/${yest.getFullYear()}`,
  };
}

export function fmtTs(ts: number): string {
  const d = new Date(ts);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} às ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const WEEKDAYS_PT = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const MONTHS_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export function formatShortWeekdayDateBr(d: Date): string {
  return `${WEEKDAYS_PT[d.getDay()]}, ${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
}

export function formatLongDatePt(d: Date = new Date()): string {
  return `${d.getDate()} de ${MONTHS_PT[d.getMonth()]} de ${d.getFullYear()}`;
}

export function addMinutesToNow(minutesOffset: number, base: Date = new Date()) {
  const d = new Date(base.getTime() + minutesOffset * 60_000);
  const y = d.getFullYear();
  const m = pad(d.getMonth() + 1);
  const day = pad(d.getDate());
  const hh = pad(d.getHours());
  const mm = pad(d.getMinutes());
  return {
    dateObj: d,
    dateKey: `${y}-${m}-${day}`,
    dataBr: `${day}-${m}-${y}`,
    dataSl: `${day}/${m}/${y}`,
    hora: `${hh}:${mm}`,
    shortWeekdayLabel: `${formatShortWeekdayDateBr(d)} às ${hh}:${mm}`,
  };
}

export function parseConsultationDateTime(
  dateStr: string | null | undefined,
  horaStr: string | null | undefined
): Date | null {
  const rawDate = String(dateStr || '').trim();
  const rawHora = String(horaStr || '').trim();
  if (!rawDate || !rawHora) return null;
  const hMatch = /^(\d{1,2}):(\d{2})$/.exec(rawHora);
  if (!hMatch) return null;
  const hh = Number(hMatch[1]);
  const mm = Number(hMatch[2]);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;

  let y = 0;
  let m = 0;
  let d = 0;
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(rawDate);
  const br = /^(\d{2})[/-](\d{2})[/-](\d{4})$/.exec(rawDate);
  if (iso) {
    y = Number(iso[1]);
    m = Number(iso[2]);
    d = Number(iso[3]);
  } else if (br) {
    d = Number(br[1]);
    m = Number(br[2]);
    y = Number(br[3]);
  } else {
    return null;
  }
  const dt = new Date(y, m - 1, d, hh, mm, 0, 0);
  if (Number.isNaN(dt.getTime())) return null;
  return dt;
}

export function hasConsultationTimePassed(
  dateStr: string | null | undefined,
  horaStr: string | null | undefined,
  now: Date = new Date()
): boolean {
  const dt = parseConsultationDateTime(dateStr, horaStr);
  if (!dt) return false;
  return dt.getTime() < now.getTime();
}

export function isAwaitingConsultationStatus(status: string | null | undefined): boolean {
  const s = norm(status).trim();
  return s === 'pendente' || s === 'aguardando';
}

export function resolveEffectiveConsultationStatus(
  status: string,
  dateStr: string | null | undefined,
  horaStr: string | null | undefined,
  now: Date = new Date()
): string {
  const s = norm(status).trim();
  if (s === 'aguardando consulta' || s === 'reagendada') {
    return status;
  }
  if (isAwaitingConsultationStatus(status) && hasConsultationTimePassed(dateStr, horaStr, now)) {
    return 'Realizada';
  }
  return status;
}

export function normalizeConsultationTipo(
  raw: string | null | undefined,
  fallbackSeed = 0
): 'Primeira consulta' | 'Recorrência' {
  const s = norm(raw);
  if (s.includes('primeir') || s.includes('novo lead') || s.includes('1a')) {
    return 'Primeira consulta';
  }
  if (s.includes('recorr') || s.includes('retorn') || s.includes('consulta medica')) {
    return 'Recorrência';
  }
  return fallbackSeed % 2 === 0 ? 'Primeira consulta' : 'Recorrência';
}

export function initials(name: string): string {
  return String(name || 'TR')
    .replace(/^Dra?\.\s*/i, '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
}

export function deptKey(name: string): string {
  const s = norm(name);
  if (s === 'todos') return 'todos';
  if (s.includes('reciclagem')) return 'reciclagem_hard';
  if (s.includes('documenta') || s.includes('planntz')) return 'documentacao';
  if (s.includes('receita') && s.includes('orcamento')) return 'receita_orcamento';
  if (s.includes('pos-venda') || s.includes('pos venda')) return 'pos_venda';
  if (s.includes('confirma')) return 'confirmacao';
  if (s.includes('andamento') || s.includes('aguardando')) return 'andamento';
  if (s === 'medicos' || s.includes('suporte aos med') || s.startsWith('acompanhamento')) return 'medicos';
  if (s.includes('reagend')) return 'reagendamento';
  if (s.includes('agendamento')) return 'agendamento';
  if (s.includes('solicitac')) return 'solicitacoes';
  if (s === 'consulta medica' || s.includes('geral') || s.includes('atendimento inicial')) return 'geral';
  return s;
}

export function shortDept(dept: string): string {
  return String(dept).replace('Consulta Médica - ', '');
}

export const ATEND_LIST: Array<{ v: AtendStatus; tone: 'neutral' | 'ok' | 'bad' | 'info' | 'warn' | 'teal' }> = [
  { v: 'Aberto Pelo Clico', tone: 'neutral' },
  { v: 'Indefinido', tone: 'neutral' },
  { v: 'Resolvido', tone: 'ok' },
  { v: 'Aberto', tone: 'bad' },
  { v: 'Fechado', tone: 'info' },
  { v: 'Aguardando', tone: 'warn' },
  { v: 'Em Atendimento', tone: 'teal' },
];

export const ATEND_TAB: Record<AtendStatus, AtendTabKey> = {
  'Aberto Pelo Clico': 'abertos',
  Indefinido: 'abertos',
  Aberto: 'abertos',
  'Em Atendimento': 'abertos',
  Aguardando: 'aguardando',
  Resolvido: 'finalizados',
  Fechado: 'finalizados',
};

export function isConversationClosed(atend: AtendStatus): boolean {
  return atend === 'Resolvido' || atend === 'Fechado';
}

export function isOperatorClosingMessage(text: string, cmd: string | null): boolean {
  if (cmd === '/faltou') return true;
  const n = norm(text).trim();
  if (!n) return false;
  return (
    /\b(encerrando|encerrado|encerramos|atendimento concluido|finalizando o atendimento|finalizado o atendimento|caso resolvido|fico a disposicao|estou a disposicao|estamos a disposicao|a disposicao|sempre a disposicao|disponha|por nada|de nada|imagina|nao ha de que|sempre as ordens|conte conosco|conte comigo|precisando e so chamar|precisando estou aqui|qualquer duvida.{0,35}(chamar|disposicao|aqui)|qualquer coisa.{0,30}(chamar|disposicao|aqui)|tenha um[a]? (otim[oa]|bom|boa|excelente) (dia|tarde|noite|consulta|atendimento|retorno|semana|plantao)|otim[oa] (dia|tarde|noite|consulta|atendimento|semana)|excelente (dia|tarde|noite|consulta|atendimento|semana)|bo[am] (consulta|trabalho|descanso|final de semana|fim de semana|plantao)|ate logo|ate mais|ate a proxima|tchau|obrigad[oa] pelo contato|obrigad[oa] pela compreensao)\b/i.test(
      n
    )
  );
}

export function isPatientResolutionAck(replyText: string): boolean {
  const n = norm(replyText).trim();
  if (!n || n.includes('?')) return false;
  if (
    /\b(nao entendi|ue|como assim|por que|tem certeza|explicar melhor|desculpa, mas|preciso de prazo|nao resolve)\b/i.test(
      n
    )
  ) {
    return false;
  }
  return /\b(muito obrigad[oa]|obrigad[oa]|valeu|perfeito|combinado|tudo certo|fechado|entendi|entendido|compreendi|fico no aguardo|aguardo entao|agradeco|ate a consulta|ate logo|tchau|beleza|maravilha)\b/i.test(
    n
  );
}

export function isPatientClosingReply(
  replyText: string,
  isLastScriptedReply: boolean,
  operatorClosed: boolean
): boolean {
  if (operatorClosed) return true;
  if (isLastScriptedReply && !norm(replyText).includes('?')) return true;
  return isPatientResolutionAck(replyText);
}

export function fillTemplate(template: string, p: PatientCase): string {
  return String(template || '')
    .replaceAll('{$first_name}', p.first)
    .replaceAll('{first_name}', p.first)
    .replaceAll('{data}', p.data)
    .replaceAll('{hora}', p.hora)
    .replaceAll('{medico}', p.medico)
    .replaceAll('{link}', p.link)
    .replaceAll('{$nome}', p.nome)
    .replaceAll('{nome}', p.nome)
    .replaceAll('{$email}', p.email)
    .replaceAll('{email}', p.email);
}

export function findShortcut(atalhos: ShortcutItem[], raw: string): ShortcutItem | undefined {
  return atalhos.find((a) => cmdIs(a.cmd, raw));
}

export function shuffleArray<T>(items: T[]): T[] {
  const arr = items.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function stripHtmlCount(html: string): number {
  const tmp = document.createElement('div');
  tmp.innerHTML = html || '';
  return (tmp.textContent || '').trim().length;
}

export function sanitizeRichHtml(html: string): string {
  const tpl = document.createElement('template');
  tpl.innerHTML = html || '';
  const allowed = new Set(['B', 'I', 'U', 'UL', 'OL', 'LI', 'BR', 'DIV', 'P', 'STRONG', 'EM']);
  const walk = (node: ParentNode) => {
    Array.from(node.children).forEach((child) => {
      walk(child);
      if (allowed.has(child.tagName)) {
        Array.from(child.attributes).forEach((attr) => child.removeAttribute(attr.name));
      } else {
        child.replaceWith(...Array.from(child.childNodes));
      }
    });
  };
  walk(tpl.content);
  const out = document.createElement('div');
  out.appendChild(tpl.content);
  return out.innerHTML;
}

export function cloneData<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj)) as T;
}
