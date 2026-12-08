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

const ANTI_ECHO_STOPWORDS = new Set([
  'para', 'como', 'pode', 'posso', 'consegue', 'consigo', 'qual', 'quais', 'onde',
  'aqui', 'isso', 'essa', 'esse', 'esta', 'este', 'voce', 'voces', 'mais', 'muito',
  'tudo', 'sobre', 'depois', 'antes', 'hoje', 'agora', 'ainda', 'tenho', 'minha',
  'meu', 'seus', 'suas', 'dela', 'dele', 'porque', 'porquê', 'por', 'que', 'com',
  'sem', 'dos', 'das', 'nos', 'nas', 'uma', 'uns', 'umas', 'pelo', 'pela', 'pelos',
  'pelas', 'entao', 'assim', 'mesmo', 'mesma', 'preciso', 'quero', 'queria', 'gostaria',
  'favor', 'caso', 'duvida', 'duvidas', 'atendimento', 'consulta', 'paciente',
  'clinica', 'click', 'clickcannabis', 'olhar', 'verificar', 'ver', 'fazer', 'falar',
]);

const EXPLANATORY_CUE_REGEX =
  /\b(nao|nunca|jamais|proibid|permitid|apenas|somente|obrigatori|prazo|tolerancia|regra|funciona|orient|encaminh|direcion|transfer|solicit|agend|reagend|remarc|confirm|emite|emitimos|emissao|duas notas|split|assinatura|validade|anamnese|rastre|comprov|identidade|rg|cnh|cpf|titular|individual|convidado|oleo|goma|soft|capsula|pos-venda|pos venda|equipe|suporte|sala oficial|plataforma|navegador|chrome|celular|computador|camera|microfone|instabilidade|atestado|analise|estorno|reembols|isenc|taxa|custo|cobranc|gratis|gratuit|pagamento|antecedencia|2 horas|2h|duas hora|5 min|cinco min|10 min|dez min|20 min|vinte min|3 dias|5 dias|6 meses|180 dias|3955|normalmente|separad|prontuario|relatado|finalidade|canabidiol)\b/i;

const OPERATIONAL_FOLLOWUP_QUESTION_REGEX =
  /\b(cpf|nome completo|e-mail|email|endereco|cep|melhor dia|melhor horario|qual horario|qual dia|qual data|para qual dia|para qual data|para qual horario|para quando|que dia|que horas|gostaria de reagendar|gostaria de agendar|prefere agendar|prefere reagendar|pode confirmar|consegue confirmar|esta tudo certo|print|comprovante|atestado|declaracao|foto|lote|protocolo|ja preencheu|ja tentou|consegue tentar|consegue acessar|pelo celular|aba anonima|outro navegador|qual erro|o que aparece|posso verificar|posso encaminhar|posso abrir|quer que eu encaminhe|ajudo em algo mais|posso ajudar em algo mais|te ajudo em algo mais|algo mais|mais alguma duvida|alguma outra duvida|ficou alguma duvida|ficou claro|ficou tudo claro|tudo esclarecido|consegui esclarecer|era so isso)\b/i;

export function isClosingCheckInQuestion(text: string): boolean {
  const n = norm(text).trim();
  if (!n) return false;
  return /\b(ajudo em algo mais|posso ajudar em algo mais|posso te ajudar com algo mais|te ajudo em algo mais|algo mais|mais alguma duvida|alguma outra duvida|ficou alguma duvida|tem mais alguma duvida|ficou claro|ficou tudo claro|tudo esclarecido|consegui esclarecer|era so isso|posso encerrar|podemos finalizar)\b/i.test(
    n
  );
}

const TRAILING_TAG_QUESTION_REGEX =
  /(?:,\s*|\s+-\s+|\s+)(tudo bem|pode ser|combinado|certo|ok|beleza|fechou|entendeu|ficou claro|de acordo|tudo certo|por favor|por gentileza|pode confirmar)\s*\?+$/i;

function stripBoilerplateText(rawNorm: string): string {
  return rawNorm
    .replace(
      /\b(oi|ola|bom dia|boa tarde|boa noite|tudo bem|td bem|perfeito|certo|combinado|obrigad[oa]|por gentileza|por favor|pode ser|caso resolvido|atendimento concluido|qualquer duvida|qualquer coisa|estamos a disposicao|fico a disposicao|estou a disposicao|sempre a disposicao|a disposicao|disponha|por nada|de nada|tenha um[a]? (otim[oa]|bom|boa|excelente) (dia|tarde|noite|semana|consulta)|ate logo|ate mais|tchau)\b/gi,
      ' '
    )
    .replace(/\s+/g, ' ')
    .trim();
}

function extractStemTokens(textNorm: string, minLen = 4): string[] {
  return textNorm
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= minLen && !ANTI_ECHO_STOPWORDS.has(w))
    .map((w) => w.slice(0, 5));
}

function extractInformativeWords(textNorm: string): string[] {
  return textNorm
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(
      (w) =>
        w.length > 0 &&
        (/\d+/.test(w) ||
          w === 'nao' ||
          w === 'sim' ||
          w === 'so' ||
          w === 'nf' ||
          w === 'dia' ||
          w === 'cpf' ||
          w === 'rg' ||
          w === 'cnh' ||
          (w.length >= 4 && !ANTI_ECHO_STOPWORDS.has(w)))
    );
}

/**
 * Detecta quando a colaboradora apenas repetiu, copiou, parafraseou a pergunta do paciente,
 * devolveu apenas uma dúvida sem responder ou enviou só saudação/despedida vazia.
 * Reconhece perguntas operacionais legítimas (dia/horário, CPF, print, celular/aba anônima),
 * perguntas de fechamento ("Ajudo em algo mais?") e explicações válidas com cortesia ao final.
 */
export function isOperatorEchoingOrQuestioningOnly(
  opText: string,
  patientDemandTexts: string[]
): boolean {
  const rawTrimmed = String(opText || '').trim();
  const rawNorm = norm(rawTrimmed);
  if (!rawNorm) return true;

  if (/(.)\1{4,}/.test(rawNorm)) return true;

  if (isClosingCheckInQuestion(rawTrimmed)) {
    return false;
  }

  const cleanedOp = stripBoilerplateText(rawNorm);
  if (!cleanedOp || cleanedOp.replace(/[^a-z0-9]/g, '').length < 6) {
    return true;
  }

  // Divide sentenças e remove perguntas de cortesia ao final (", tudo bem?", ", pode ser?")
  // para não confundir explicações completas com perguntas vazias.
  const rawSentences = rawTrimmed
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => (TRAILING_TAG_QUESTION_REGEX.test(s) ? s.replace(TRAILING_TAG_QUESTION_REGEX, '.').trim() : s));
  const questionSentences = rawSentences.filter((s) => s.includes('?'));
  const declarativeSentences = rawSentences.filter((s) => !s.includes('?'));
  const cleanedDecl = stripBoilerplateText(norm(declarativeSentences.join(' ')));
  const declInfoWords = extractInformativeWords(cleanedDecl);
  const hasSubstantiveDecl =
    declInfoWords.length >= 3 ||
    (declInfoWords.length >= 1 && EXPLANATORY_CUE_REGEX.test(cleanedDecl));

  const pacCleanList = patientDemandTexts
    .map((t) => stripBoilerplateText(norm(t)))
    .filter((t) => t.length >= 6);
  const opAlpha = cleanedOp.replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();

  // Substring direta ou cópia idêntica da pergunta do paciente sem conteúdo explicativo novo
  for (const pacClean of pacCleanList) {
    const pacAlpha = pacClean.replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!pacAlpha || !opAlpha) continue;

    if (opAlpha === pacAlpha) return true;

    if (pacAlpha.length >= 18 && opAlpha.includes(pacAlpha)) {
      const remainder = opAlpha.replace(pacAlpha, ' ').trim();
      if (extractInformativeWords(remainder).length < 3) {
        return true;
      }
    }
    if (opAlpha.length >= 18 && pacAlpha.includes(opAlpha)) {
      return true;
    }
  }

  const pacStemSet = new Set(pacCleanList.flatMap((t) => extractStemTokens(t)));
  const opInfoWords = extractInformativeWords(cleanedOp);

  const novelWords = opInfoWords.filter((w) => {
    if (/^\d+$/.test(w) || w === 'nao' || w === 'sim' || w === 'nf') return true;
    return !pacStemSet.has(w.slice(0, 5));
  });
  const sharedWords = opInfoWords.filter((w) => pacStemSet.has(w.slice(0, 5)));
  const hasCue = EXPLANATORY_CUE_REGEX.test(cleanedOp);

  // 1. Se enviou apenas pergunta(s) sem frase declarativa explicativa nem conteúdo novo suficiente
  if (questionSentences.length > 0 && !hasSubstantiveDecl) {
    if (OPERATIONAL_FOLLOWUP_QUESTION_REGEX.test(rawNorm)) {
      return false;
    }
    if (novelWords.length >= 4 && hasCue) {
      return false;
    }
    return true;
  }

  // 2. Compara o conteúdo informativo da resposta com as perguntas anteriores do paciente
  if (pacCleanList.length === 0) {
    return false;
  }

  const startsWithDirectPolar = /^(sim|nao|claro|infelizmente|pode|nao pode)\b/i.test(cleanedOp);

  // Alta sobreposição com a pergunta do paciente + quase nenhuma palavra nova nem termo explicativo
  if (sharedWords.length >= 2 && novelWords.length <= 1 && !hasCue && !startsWithDirectPolar) {
    return true;
  }
  if (sharedWords.length >= 3 && novelWords.length <= 2 && !hasCue && !startsWithDirectPolar) {
    return true;
  }

  // Reformulação do tipo "Sobre sua dúvida de [pergunta do paciente]" sem resposta real
  if (
    /^(sobre|quanto a|em relacao a|a respeito de|referente a|voce perguntou|voce quer saber|sua duvida)\b/i.test(
      cleanedOp
    ) &&
    novelWords.length <= 2 &&
    !hasCue
  ) {
    return true;
  }

  return false;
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
